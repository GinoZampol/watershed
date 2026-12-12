"""Terrain synthesis and offscreen OpenGL renderer. No image or mesh assets."""
import moderngl as gl
import numpy as np
from pathlib import Path
import math,time as tm,re,os,gc,hashlib
from score import *
from shots import *
from PIL import Image

GLSL=Path(__file__).parent/'glsl'
CONFIG={
    # side length, far side length, sunlight, exposure
    'alps':(12288,98304,(-.93,.315,.512),.87),
    'winter':(768,6144,(.85,.51,.607),.825),
    'cove':(768,6144,(.483,.402,1.057),.884),
    'dusk':(12288,98304,(.407,1.,.061),.92),
}
def info(*args):
    print(tm.strftime('%H:%M:%S'),*args,flush=True)
def shader_source(name):
    src=(GLSL/name).read_text(encoding='utf8')
    return re.sub(r'#include "([^"]+)"',lambda m:shader_source(m[1]),src)
def setvals(p,**values):
    for name,v in values.items():
        if name in p:
            if isinstance(v,np.ndarray):v=tuple(v.tolist())
            p[name].value=v
def settex(p,textures):
    for i,(name,tex) in enumerate(textures.items()):
        if name in p:
            tex.use(location=i);p[name].value=i
def clamp(tex):
    tex.repeat_x=False;tex.repeat_y=False
    return tex
def fixtex(tex):
    tex.build_mipmaps()
    tex.filter=(gl.LINEAR_MIPMAP_LINEAR,gl.LINEAR)
    return tex
def randtex(ctx):
    rng=np.random.default_rng(413121)
    rnd=ctx.texture((1024,1024),4,rng.integers(0,256,(1024,1024,4),dtype='u1').tobytes())
    vol=ctx.texture3d((128,128,128),2,rng.integers(0,256,(128,128,128,2),dtype='u1').tobytes())
    return dict(randomTex=rnd,volumeTex=vol)

class Field:
    def __init__(self,w,name,n,size):
        self.w=w;self.n=n;self.size=size;self.far=name=='outer';self.name=name
        self.step=size/n
        self.bounds=(-size*.5,-size*.5,self.step,float(size))
        self.tiles=None
    def erode(self,v):
        w=self.w;ctx=w.ctx;n=self.n
        for program,spans in [('uplift',[603.,296.,149.] if self.far else [334.,146.,68.,30.,14.]),('wear',list(range(1 if self.far else (11 if w.draft else 24)))),('crag',[] if self.far else [1])]:
            p=w.compute(program+'.comp')
            for i,span in enumerate(spans):
                out=clamp(ctx.texture((n,n),2 if program in ('wear','crag') else 1,dtype='f4'))
                settex(p,w.tex|dict(form=v))
                setvals(p,farfield=int(self.far),domain=self.bounds,span=float(span),phase=i,steps=len(spans))
                out.bind_to_image(0,read=False,write=True)
                if program=='wear':
                    p.run(n//16,n//16,1)
                else:
                    for y in range(0,n,512):
                        setvals(p,shift=(0,y));p.run(n//8,min(512,n-y)//8,1)
                ctx.memory_barrier()
                if program=='wear':
                    ctx.finish()
                    if i%4==0:tm.sleep(.021)
                    if ctx.error!='GL_NO_ERROR':raise RuntimeError('No valid drainage')
                elif i%2==0:ctx.finish()
                v.release();v=out
            p.release()
        return v
    def bake(self,light):
        w=self.w;ctx=w.ctx;n=self.n
        code=shader_source('height.comp')
        for other in CONFIG:
            if other!=w.name:code=re.sub(r'#ifdef '+other.upper()+r'.*?#endif','',code,flags=re.S)
        token=':'.join([w.name,str(n),self.name,str(self.bounds),str(w.sun),code,shader_source('light.comp')]+([shader_source(f) for f in ('uplift.comp','wear.comp','crag.comp')] if w.name=='alps' else []))
        if w.name=='alps':
            import inspect
            token+=':'+inspect.getsource(Field.erode)
        self.signature=hashlib.sha256(token.encode()).hexdigest()[:16]
        path=CACHE/f'{w.name}-{self.name}-{n}-{int(light)}.bin'
        use=path.exists() and path.stat().st_size==n*n*4+16
        if use:
            with open(path,'rb') as f:
                use=f.read(16)==self.signature.encode('ascii')
                if use:
                    v=clamp(ctx.texture((n,n),4 if light else 1,f.read(),dtype='f1' if light else 'f4'))
                    self.register(v,light)
                    return
        p=w.compute('light.comp' if light else 'height.comp')
        v=clamp(ctx.texture((n,n),4 if light else 1,dtype='f1' if light else 'f4'))
        settex(p,w.tex)
        setvals(p,farfield=int(self.far),domain=self.bounds,**w.common)
        v.bind_to_image(0,read=False,write=True)
        for y in range(0,n,512):
            setvals(p,shift=(0,y))
            p.run(n//8,min(512,n-y)//8,1)
            ctx.memory_barrier()
            if y%2048==1536:ctx.finish()
        ctx.finish()
        if not light and w.name=='alps':
            v=self.erode(v)
            arr=np.frombuffer(v.read(),dtype='f4')[::2].copy()
            v.release();v=clamp(ctx.texture((n,n),1,arr.tobytes(),dtype='f4'))
        with open(path,'wb') as file:
            file.write(self.signature.encode('ascii'))
            file.write(v.read())
        p.release()
        self.register(v,light)
    def register(self,v,light):
        w=self.w;n=self.n
        fixtex(v)
        w.tex[(('backOcc' if self.far else 'occTex') if light else ('backfield' if self.far else 'field'))]=v
        if not light:
            self.data=np.frombuffer(v.read(),dtype='f4').reshape(n,n)
            b=self.data.reshape(n//64,64,n//64,64)
            self.low=b.min(axis=(1,3));self.high=b.max(axis=(1,3))
    def sample(self,x,y):
        i=(x/self.step+self.n*.5-.5).clip(0,self.n-1.0001)
        j=(y/self.step+self.n*.5-.5).clip(0,self.n-1.0001)
        ix=i.astype('i4').clip(0,self.n-2);iy=j.astype('i4').clip(0,self.n-2)
        u=i-ix;v=j-iy
        return (self.data[iy,ix]*(1-u)+self.data[iy,ix+1]*u)*(1-v)+(self.data[iy+1,ix]*(1-u)+self.data[iy+1,ix+1]*u)*v
    def build(self,shot):
        # Constrain neighbours to one level of detail difference. Boundary vertices
        # on finer terrain tiles snap to matching vertices on their coarser neighbour.
        w=self.w;ctx=w.ctx
        if self.tiles is not None:
            for a,b,v,c in self.tiles:a.release();b.release();v.release()
        self.tiles=[]
        step=self.step
        dim=self.n//64
        y,x=np.mgrid[0:dim,0:dim]
        half=step*32
        x=(x+.5)*step*64-self.size*.5
        y=(y+.5)*step*64-self.size*.5
        z=(self.low+self.high)*.5
        radius=np.sqrt(2*half**2+((self.high-self.low)*.5)**2)+step*4.
        lod=np.full(x.shape,1.e5)
        visible=np.zeros_like(x,dtype=bool)
        for u in np.linspace(-.04,1.04,15):
            c=camera(shot,u)
            for reflect in (False,True):
                s=c.system(mirror=reflect)
                diff=np.stack((x,y,z),-1)-s['eye']
                f=diff@s['camDir']
                h=diff@s['camRight'];v=diff@s['camUp']
                a,b=s['lens']
                vis=(f>-radius)&(np.abs(h)*a<f+radius*math.hypot(a,1))&(np.abs(v)*b<f+radius*math.hypot(b,1))
                if reflect and w.name in ('winter','cove'):vis&=False
                if reflect:vis&=(self.high>=-step*2.)
                visible|=vis
                lod=np.minimum(lod,(np.linalg.norm(diff,axis=2)-radius)/a)
        if self.far:
            visible&=(np.maximum(abs(x),abs(y))>w.inner.size*.5)
        budget=1250 if w.draft else 2350
        level=np.clip(np.log2(np.maximum(1.,lod/(budget*step))).astype('i4'),0,5)
        if self.far:
            level[np.maximum(abs(x),abs(y))<w.inner.size*.5+step*65]=0
        if w.name=='alps' and not w.draft and not self.far and shot in (1,3):
            # Fourfold refinement of the crags and rocky foreshore nearest the path.
            if shot==1:
                level[(lod<1680.)&(self.high>477.)]=-1
                level[(lod<273.)&(self.high>493.)]=-2
            else:
                level[(lod<399.)&(self.high>-.4)]=-1
                level[(lod<161.)&(self.high>-.4)]=-2
        if w.name=='dusk' and not w.draft and not self.far and shot==6:
            # Fine shoreline tessellation below the first bank and flight path.
            littoral=(self.low<12.)&(self.high>-.8)
            level[(lod<526.)&littoral]=-1
            level[(lod<271.)&littoral]=-2
            level[(lod<118.)&littoral]=-3
        if not self.far:
            edge=int(round(math.log2(w.bg.step/self.step)))
            level[[0,-1],:]=edge;level[:,[0,-1]]=edge
        for _ in range(6):
            l=np.pad(level,1,mode='edge')
            level=np.minimum(level,np.minimum(np.minimum(l[:-2,1:-1],l[2:,1:-1]),np.minimum(l[1:-1,:-2],l[1:-1,2:]))+1)
        l=np.pad(level,1,mode='edge')
        mask=(l[1:-1,:-2]>level)*1+(l[1:-1,2:]>level)*2+(l[:-2,1:-1]>level)*4+(l[2:,1:-1]>level)*8
        tris=0
        for k in range(-3,7):
            sel=(level==k)&visible
            if not sel.any():continue
            extra=max(0,-k)
            stride=2**max(k,0)
            side=64<<extra
            tiles=np.stack((x[sel]-half,y[sel]-half,mask[sel]+16*stride+4096*extra),axis=1).astype('f4')
            a,b=np.mgrid[0:side:stride,0:side:stride]
            st=a*(side+1)+b
            q=st+(side+1)*stride
            idx=np.stack((st,st+stride,q,q,st+stride,q+stride),-1).astype('u4' if side>254 else 'u2')
            ib=ctx.buffer(idx.tobytes());vb=ctx.buffer(tiles.tobytes())
            vao=ctx.vertex_array(w.surface,[(vb,'3f/i','tile')],ib,index_element_size=idx.itemsize)
            self.tiles.append((ib,vb,vao,len(tiles)))
            tris+=len(tiles)*idx.size//3
        info(self.name,round(tris*1.e-6,2),'M triangles')
    def draw(self):
        setvals(self.w.surface,domain=self.bounds,farfield=int(self.far))
        for ib,vb,vao,num in self.tiles:
            vao.render(instances=num)

class World:
    def code(self,f,defs=''):
        return '#version 450 core\n#define '+self.name.upper()+'\n'+defs+'\n'+shader_source(f)
    def compute(self,f,defs=''):
        return self.ctx.compute_shader(self.code(f,defs))
    def prog(self,f,v='quad.vert',defs=''):
        return self.ctx.program(vertex_shader=self.code(v,defs),fragment_shader=self.code(f,defs))
    def __init__(self,name,width=1280,draft=True,master=False):
        CACHE.mkdir(parents=True,exist_ok=True)
        self.master=master
        self.ctx=ctx=gl.create_standalone_context(require=450)
        self.name=name;self.draft=draft;self.shot=None
        self.width=width;self.height=round(width*9/16)
        self.size=(width,self.height)
        space,outer,sun,self.gain=CONFIG[name]
        self.sun=unit(sun)
        self.tex=randtex(ctx)
        self.inner=Field(self,'dom',3072 if draft else 6144,space)
        self.bg=Field(self,'outer',3072,outer)
        self.common=dict(dom=self.inner.bounds,outer=self.bg.bounds,sun=self.sun)
        info(name,'heights',ctx.info['GL_RENDERER'])
        for f in (self.bg,self.inner):f.bake(False)
        info(name,'incident light')
        for f in (self.bg,self.inner):f.bake(True)
        info(name,'bounds',np.min(self.inner.data),np.max(self.inner.data))
        self.clouds()
        if self.name=='dusk':
            self.tex['clouds'].repeat_x=True
            self.clouds(True)
            self.tex['cirroLayer'].repeat_x=True
        self.surface=self.prog('terrain_depth.frag','surface.vert')
        self.passes={}
        for name in ('surface','water','post'):
            p=self.prog(name+'.frag',defs='#define MASTER' if name=='post' and master else '')
            self.passes[name]=(p,ctx.vertex_array(p,[]))
        self.reflect=self.target((width//2,self.height//2))
        self.base=self.target(self.size)
        if self.name!='winter' and not os.getenv('SKIP_CONTACT'):
            p=self.prog('contact.frag')
            self.passes['contact']=(p,ctx.vertex_array(p,[]))
            self.contact=ctx.framebuffer([self.base.color_attachments[0]])
        # Camera-space distance maintains precision in the far ranges. Defer
        # costly shading until after visibility has been resolved at each pixel.
        self.geometry={}
        for fb in (self.base,self.reflect):
            rangeTex=clamp(ctx.texture(fb.size,1,dtype='f4'))
            self.geometry[fb]=ctx.framebuffer([rangeTex],fb.depth_attachment)
        if self.name in ('alps','dusk'):
            self.shallows=self.target(self.size)
        if self.name=='alps':
            self.mist()
            self.veil()
            self.stone()
            river=self.prog('rill.frag','rill.vert')
            self.passes['rill']=(river,ctx.vertex_array(river,[]))
            self.haze=ctx.framebuffer([self.base.color_attachments[0]])
        if self.name=='dusk' and not os.getenv('SKIP_SUN'):
            p=self.prog('lastlight.frag')
            self.passes['lastlight']=(p,ctx.vertex_array(p,[]))
        self.precision='u2' if master else 'f1'
        self.out=ctx.framebuffer([ctx.texture(self.size,4,dtype=self.precision)])
        self.uniforms={}
        from grove import Grove
        self.grove=Grove(self)
        self.flight=None
        if self.name=='dusk' and not os.getenv('SKIP_FLIGHT'):
            from flyway import Flight
            self.flight=Flight(self)
        if self.name=='winter':
            from hydrology import solve
            solve(self)
        if self.name=='cove':
            from ocean import Ocean
            self.ocean=Ocean(self)
            from spray import Spindrift
            self.foam=Spindrift(self)
    def stone(self):
        # The same joint field is reusable for multiple weathered rock types.
        ctx=self.ctx
        n=256
        size=(n,n,n)
        path=CACHE/f'joints-{n}.bin'
        sig=hashlib.sha256((self.code('joints.comp')+self.code('joint_gradient.comp')+str(size)).encode()).hexdigest()[:16].encode()
        if path.exists() and path.stat().st_size==16+n**3*4:
            with open(path,'rb') as f:
                if f.read(16)==sig:
                    self.tex['crystals']=fixtex(ctx.texture3d(size,4,f.read()))
                    return
        info('limestone volume',n)
        v=ctx.texture3d(size,1,dtype='f4')
        normal=ctx.texture3d(size,4)
        for file,dest,tex in [('joints.comp',v,self.tex),('joint_gradient.comp',normal,dict(height3=v))]:
            p=self.compute(file)
            dest.bind_to_image(0,read=False,write=True)
            settex(p,tex)
            for i in range(0,n,8):
                setvals(p,slice=i)
                p.run(n//8,n//8,8)
                ctx.memory_barrier()
                ctx.finish()
                if ctx.error!='GL_NO_ERROR':raise RuntimeError('Error computing the stone volume')
            p.release()
        v.release()
        buf=normal.read()
        if np.frombuffer(buf,dtype='u1')[3::208].std()<5:raise RuntimeError('Empty joint field')
        with open(path,'wb') as f:
            f.write(sig);f.write(buf)
        self.tex['crystals']=fixtex(normal)
    def mist(self):
        ctx=self.ctx
        self.common.update(fogOrigin=(-12500.,-3712.,307.),fogScale=(25000.,23296.,1400.))
        p=self.prog('air.frag')
        self.passes['air']=(p,ctx.vertex_array(p,[]))
        size=(512,512,48) if self.draft else (1024,896,80)
        path=CACHE/f'mist-{size[0]}.bin'
        sig=hashlib.sha256((self.code('mist.comp')+str(self.common)).encode()).hexdigest()[:16].encode()
        if path.exists() and path.stat().st_size==16+np.prod(size)*2:
            with open(path,'rb') as f:
                if f.read(16)==sig:
                    self.tex['fogmap']=ctx.texture3d(size,2,f.read())
                    return
        v=ctx.texture3d(size,2)
        p=self.compute('mist.comp')
        v.bind_to_image(0,read=False,write=True)
        settex(p,self.tex);setvals(p,sun=self.sun,origin=self.common['fogOrigin'],scale=self.common['fogScale'])
        for z in range(0,size[2],4):
            setvals(p,slice=z)
            p.run(size[0]//8,size[1]//8,4)
            ctx.memory_barrier()
            if z%16==12:ctx.finish()
        ctx.finish()
        with open(path,'wb') as f:
            f.write(sig);f.write(v.read())
        p.release();self.tex['fogmap']=v
    def veil(self):
        # Skip empty air and integrate close clouds at the full voxel scale.
        from scipy.ndimage import maximum_filter
        ctx=self.ctx
        v=self.tex['fogmap']
        x,y,z=v.size
        k=8
        data=np.frombuffer(v.read(),dtype='u1').reshape(z//k,k,y//k,k,x//k,k,2)
        major=maximum_filter(data[...,0].max(axis=(1,3,5)),size=3,mode='nearest')
        self.tex['weatherCells']=ctx.texture3d((x//k,y//k,z//k),1,major.tobytes())
        del data,major
        n=1024 if self.draft else 2048
        shade=clamp(ctx.texture((n,n),4))
        p=self.compute('sunveil.comp')
        shade.bind_to_image(0,read=False,write=True)
        settex(p,self.tex);setvals(p,**self.common)
        for y in range(0,n,128):
            setvals(p,shift=(0,y));p.run(n//8,16,1)
            ctx.memory_barrier();ctx.finish()
            if ctx.error!='GL_NO_ERROR':raise RuntimeError('No valid cloud transmittance')
        p.release()
        self.tex['cloudLight']=fixtex(shade)
    def clouds(self,upper=False):
        ctx=self.ctx
        n=2560 if self.draft else 6656
        if self.name in ('winter','cove'):n=896
        if self.name=='dusk':n=2560 if self.draft else 7168
        h=n//2 if self.name in ('dusk','alps') else n
        steps=(76 if self.draft else 172) if self.name=='dusk' else (49 if self.draft else 106)
        path=CACHE/f'sky-{self.name}-{n}.bin'
        target,kernel='clouds','clouds.comp'
        if upper:
            target,kernel='cirroLayer','strata.comp'
            n,h,steps=(3072,320,49) if self.draft else (8704,864,116)
            path=CACHE/f'strata-{self.name}-{n}.bin'
        text=self.code(kernel)+str((self.sun,h,steps))
        sig=hashlib.sha256(text.encode()).hexdigest()[:16].encode()
        if path.exists() and path.stat().st_size==16+n*h*8:
            with open(path,'rb') as f:
                if f.read(16)==sig:
                    self.tex[target]=fixtex(clamp(ctx.texture((n,h),4,f.read(),dtype='f2')))
                    return
        info('scattering in distant stratus' if upper else 'scattering in cumulus layer',n)
        p=self.compute(kernel)
        v=clamp(ctx.texture((n,h),4,dtype='f2'))
        settex(p,self.tex);setvals(p,steps=steps,sun=self.sun)
        v.bind_to_image(0,read=False,write=True)
        heavy=self.name in ('dusk','alps') and not self.draft
        tw,th=(256,32) if heavy else (512,64)
        for y in range(0,h,th):
            for x in range(0,n,tw):
                setvals(p,shift=(x,y));p.run(min(tw,n-x)//8,min(th,h-y)//8,1)
                ctx.memory_barrier()
                ctx.finish()
                if heavy:tm.sleep(.007)
            if heavy and y%256==0:info('cloud row',y,'of',h)
            if ctx.error!='GL_NO_ERROR':raise RuntimeError('GPU unable to complete sky tiles')
        ctx.finish()
        data=v.read()
        sample=np.frombuffer(data,dtype='f2')[3::304]
        if not np.all(np.isfinite(sample)) or not np.any(sample):
            raise RuntimeError('Blank scattering map, preserve previous cache')
        with open(path,'wb') as f:
            f.write(sig);f.write(data)
        p.release();self.tex[target]=fixtex(v)
    def target(self,size):
        z=clamp(self.ctx.depth_texture(size))
        z.compare_func='';z.filter=(gl.NEAREST,gl.NEAREST)
        return self.ctx.framebuffer([clamp(self.ctx.texture(size,4,dtype='f2'))],z)
    def quad(self,name,extra={},values={}):
        p,v=self.passes[name]
        settex(p,self.tex|extra);setvals(p,**(self.common|self.uniforms|values));v.render(vertices=3)
    def prepare(self,shot):
        if self.shot!=shot:
            self.shot=shot
            self.inner.build(shot)
            self.bg.build(shot)
            self.grove.prepare(shot)
    def draw(self,c,t,offset=(0.,0.),mirrorView=True):
        ctx=self.ctx
        for mirror in ((True,False) if mirrorView else (False,)):
            if mirror and self.name in ('cove','winter'):continue
            fb=self.reflect if mirror else self.base
            g=self.geometry[fb]
            g.use()
            w,h=fb.size
            g.clear(0,0,0,0,depth=0.)
            self.uniforms=dict(**c.system(w/h,mirror),time=t,subpix=(offset[0]*2/self.width,offset[1]*2/self.height),res=(w,h))
            if mirror and self.name=='dusk':
                # Overscan the planar reflection to accommodate the changing
                # wave normals around the edge of a wide or banked view.
                self.uniforms['lens']*=.894
                self.uniforms['subpix']=tuple(v*.894 for v in self.uniforms['subpix'])
            ctx.disable(gl.BLEND)
            ctx.enable(gl.DEPTH_TEST|gl.CULL_FACE)
            ctx.front_face='cw' if mirror else 'ccw'
            ctx.depth_func='>'
            p=self.surface;settex(p,self.tex);setvals(p,**self.common,**self.uniforms)
            self.inner.draw();self.bg.draw()
            ctx.disable(gl.DEPTH_TEST|gl.CULL_FACE)
            fb.use()
            self.quad('surface',dict(terrainRange=g.color_attachments[0]))
            ctx.enable(gl.DEPTH_TEST)
            self.grove.draw()
            if self.flight:self.flight.draw()
            if not mirror:
                if 'contact' in self.passes:
                    ctx.disable(gl.DEPTH_TEST)
                    self.contact.use()
                    ctx.enable(gl.BLEND);ctx.blend_func=gl.ZERO,gl.SRC_COLOR
                    self.quad('contact',dict(cameraDepth=self.base.depth_attachment),dict(angleOffset=offset[1]+.5))
                    ctx.disable(gl.BLEND)
                    self.base.use();ctx.enable(gl.DEPTH_TEST)
                water=self.ocean.capture(t) if self.name=='cove' else dict(reflection=self.reflect.color_attachments[0])
                if self.name in ('alps','dusk'):
                    if self.shot!=7:
                        ctx.copy_framebuffer(self.shallows,self.base)
                        self.base.use()
                    water.update(dryDepth=self.shallows.depth_attachment,sceneDry=self.shallows.color_attachments[0])
                self.quad('water',water)
                if self.name=='cove':self.foam.draw()
                if self.name=='alps':
                    r,v=self.passes['rill']
                    settex(r,self.tex);setvals(r,**self.common,**self.uniforms)
                    ctx.enable(gl.BLEND);ctx.blend_func=gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA
                    v.render(mode=gl.TRIANGLE_STRIP,vertices=5100,instances=2)
                    ctx.disable(gl.BLEND)
            ctx.disable(gl.DEPTH_TEST)
        if self.name=='alps':
            self.haze.use()
            ctx.enable(gl.BLEND);ctx.blend_func=gl.ONE,gl.ONE_MINUS_SRC_ALPHA
            self.quad('air',dict(depthImage=self.base.depth_attachment),dict(shiftt=offset[0]+.5))
            ctx.disable(gl.BLEND)
        if 'lastlight' in self.passes:
            if 'contact' not in self.passes:
                if not hasattr(self,'contact'):self.contact=ctx.framebuffer([self.base.color_attachments[0]])
            self.contact.use()
            ctx.enable(gl.BLEND);ctx.blend_func=gl.ONE,gl.ONE_MINUS_SRC_ALPHA
            self.quad('lastlight',dict(cameraDepth=self.base.depth_attachment),dict(angleOffset=offset[0]+.5))
            ctx.disable(gl.BLEND)
        return self.base.color_attachments[0]
    def close(self):
        self.ctx.release()
