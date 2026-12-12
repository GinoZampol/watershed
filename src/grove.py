"""Seeded scatter, species selection, fixed-per-shot levels of detail, and sunlight atlases."""
import numpy as np
import moderngl as gl
import models
from reefs import basalt
from timber import farfir
from spruce import spruce
from jungle import palm,rainforest,coastal_scatter,leaflets,wrack,groundcover,snag
from shots import camera
import math,hashlib,os
from score import CACHE
from pathlib import Path
from functools import partial

def sat(x):return np.clip(x,0.,1.)
def smooth(a,b,x):
    t=sat((x-a)/(b-a))
    return t*t*(3.-2.*t)
def lattice(a,b,c,d,cell,rng):
    x,y=np.meshgrid(np.arange(a,b,cell,dtype='f4'),np.arange(c,d,cell,dtype='f4'))
    x=x.reshape(-1);y=y.reshape(-1)
    x+=cell*(rng.random(len(x),dtype='f4')*.97+.015)
    y+=cell*(rng.random(len(y),dtype='f4')*.97+.015)
    return x,y
def noise(x,y,scale,lut):
    xi=x/scale;yi=y/scale
    i=np.floor(xi).astype('i4');j=np.floor(yi).astype('i4');u=smooth(0,1,xi-i);v=smooth(0,1,yi-j)
    return ((1.-v)*((1.-u)*lut[j&255,i&255]+u*lut[j&255,(i+1)&255])+v*((1.-u)*lut[(j+1)&255,i&255]+u*lut[(j+1)&255,(i+1)&255])).astype('f4')
def grade(field,x,y,step):
    dx=(field.sample(x+step,y)-field.sample(x-step,y))*(.5/step)
    dy=(field.sample(x,y+step)-field.sample(x,y-step))*(.5/step)
    return 1./np.sqrt(1.+dx*dx+dy*dy)
def pack(x,y,z,h,angle,spread,brightness,tint):
    return np.stack(np.broadcast_arrays(x,y,z,h,angle,spread,brightness,tint),axis=1).astype('f4')
def alpine(w,rng):
    field=w.inner;r=rng.random
    lut=rng.uniform(-1,1,(256,256)).astype('f4')
    blocks=[]
    for yl in range(-2400,4600,550):
        x,y=lattice(-4590,3810,yl,yl+550,5.08,rng)
        z=field.sample(x,y)
        ok=(z>2.65)&(z<815.);x=x[ok];y=y[ok];z=z[ok]
        tilt=grade(field,x,y,6.)
        f=partial(noise,x,y,lut=lut)
        shade=f(428)*.78+f(192)*.45+f(61)*.41+f(29)*.21+f(10)*.17
        warmth=f(72)*.43+f(460)*.28
        chance=smooth(.04,.44,.49+shade+.18*smooth(-270.,-870.,x)-.44*smooth(150.,550.,z)-.135*smooth(74.,0.,z))
        bank=np.abs(y)-np.where(y>0,682.,615.)
        course=np.where(y>0,-1.,1.)*(127.+np.where(y>0,.352,.301)*bank+41.*np.sin(bank*.0101+.07)+16.*np.sin(bank*.0241-1.071)+7.3*np.sin(bank*.0417+.916)+3.22*np.sin(bank*.112+.172)+1.62*np.sin(bank*.22-.64))
        stream=np.abs(x-course)
        shore=smooth(-55.,37.,bank)*smooth(2050.,1650.,bank)
        drainage=1.-shore*(.186*(1.-smooth(19.,231.,stream))+.415*(1.-smooth(17.,139.,stream+26.*f(47))))
        drainage*=1.-shore*(1.-smooth(7.5,24.,stream))
        prob=(.031+chance*.892)*smooth(.585,.857,tilt)*smooth(824.,411.,z)*sat(drainage)
        keep=r(x.size)<prob
        height=(13.+f(112)*3.4+3.1*chance)*(.46+r(len(x))*.69)*smooth(922.,452.,z)+1.4
        heights=np.maximum(3.,height)
        trees=pack(x,y,z-1.6,heights,r(x.size)*6.283,.91+r(x.size)*.59,.66+r(x.size)*.71,sat(.38+warmth+.48*(r(len(x))-.5)))
        blocks.append(trees[keep])
    yield 'fir',np.concatenate(blocks)
    # Piles left by rockfall, outcrops and shore scree at the edge of the water.
    x,y=lattice(-1550,1840,-1800,1880,5.19,rng)
    z=field.sample(x,y)
    slope=grade(field,x,y,5.)
    f=partial(noise,x,y,lut=lut)
    edge=smooth(6.,0.,abs(z))
    rockfall=smooth(.48,.92,f(104)+.68*f(26)+.4*f(17))
    prob=(edge*.74+.012+.21*rockfall+.083*smooth(.85,.51,slope))*smooth(.61,.91,slope)
    m=(r(len(x))<prob)&(z>-2.4)
    h=(.55+r(len(x))**3*3.86)*(1.+rockfall+1.1*(1.-slope))
    yield 'rock',pack(x,y,z-.084*h,h,r(len(x))*math.tau,.92+r(len(x))*.43,.69+r(len(x))*.6,r(len(x)))[m]
    x,y=lattice(-670,670,-1000,1000,1.68,rng)
    z=field.sample(x,y)
    m=(abs(z)<3.7)&(r(len(x))<.32)
    h=.29+1.1*r(len(x))**2
    yield 'rock',pack(x,y,z,h,r(len(x))*math.tau,1.,.51+r(len(x))*.62,r(len(x)))[m]
    # The close approach exposes the boulders and small stones under the water line.
    x,y=lattice(-618,318,-707,798,1.126,rng)
    z=field.sample(x,y)
    f=partial(noise,x,y,lut=lut)
    toe=smooth(-.23,.54,.67*f(36)+.27*f(13)+.29*f(8))
    m=(r(len(x))<(.075+.78*toe)*smooth(7.4,1.3,abs(z)))&(z>-2.43)
    h=(.169+r(len(x))**3*1.52)*(.71+.55*toe)
    yield 'rock',pack(x,y,z-.18*h,h,r(len(x))*math.tau,.913+r(len(x))*.513,.547+r(len(x))*.62,r(len(x)))[m]

def snowfield(w,rng):
    field=w.inner;r=rng.random
    lut=rng.uniform(-1,1,(256,256)).astype('f4')
    x,y=lattice(-234,254,-306,295,4.18,rng)
    z=field.sample(x,y)
    slope=grade(field,x,y,1.8)
    f=partial(noise,x,y,lut=lut)
    stand=.553+f(64)*.473+f(38)*.38+.28*f(13)+.143*f(20)
    chance=smooth(.043,.521,stand)*.896+.08
    p=chance*smooth(.43,1.77,z)*smooth(.61,.85,slope)*smooth(97.,38.,z)
    take=r(len(x))<p
    h=(18.9+3.9*f(33)+2.4*f(21))*(.21+.94*r(len(x))**.64)*(.69+.35*chance)
    yield 'spruce',pack(x,y,z-.43,h,r(len(x))*math.tau,.838+r(len(x))*.57,.75+r(len(x))*.45,sat( .473+.24*f(22)+.72*(r(len(x))-.5)))[take]
    x,y=lattice(-164.,160.,-257.,208.,1.89,rng)
    z=field.sample(x,y)
    slope=grade(field,x,y,1.3)
    f=partial(noise,x,y,lut=lut)
    shore=smooth(2.07,.2,abs(z))
    p=.007+smooth(.763,.59,slope)*.31+.46*shore+.03*smooth(.1,.51,f(17))
    p*=np.where(z<-.78,.263,1.)
    h=(.19+r(len(x))**2*1.41)*(1.+.49*f(5)+.28*f(26)+.27*smooth(1.,-.3,z))
    yield 'rock',pack(x,y,z-.044*h,h,r(len(x))*math.tau,.87+r(len(x))*.64,.7+r(len(x))*.61,r(len(x)))[r(len(x))<p]
    # Submerged rock bars. The stream function solver sees the same boulder shapes.
    for band in (-172.,-129.,-87.,-43.,4.,38.,88.):
        # Break each submerged moraine into outcrops and talus. Avoid straight rows.
        size=rng.integers(3,6)
        k=rng.integers(4,9,size)
        banks=rng.uniform(-11.,11.,size)
        run=band+rng.normal(0.,6.1,size)+banks*rng.uniform(-1.06,1.06)
        y=np.repeat(run,k)+rng.normal(0.,2.34,k.sum())
        center=29.*np.sin(y*.026+.7)+12.*np.sin(y*.059-.8)+4.*np.cos(y*.095+1.)
        x=center+np.repeat(banks,k)+rng.normal(0.,2.3,k.sum())
        z=field.sample(x,y)
        m=z<.28
        h=.236+1.73*r(len(x))**1.41
        ratio=rng.uniform(.256,.971,len(x))
        yield 'rock',pack(x,y,np.maximum(z,-h*ratio),h,r(len(x))*math.tau,.869+r(len(x))*.53,.624+r(len(x))*.71,r(len(x)))[m]
    x,y=lattice(-121.,141.,-256.,176.,.71,rng)
    z=field.sample(x,y)
    m=(r(len(x))<.247)&(abs(z)<1.07)
    yield 'rock',pack(x,y,z,.13+.58*r(len(x))**2,r(len(x))*math.tau,1.,.69+r(len(x))*.31,r(len(x)))[m]
    # Ice-bonded scree accumulated at the edges of the snowy ledges.
    x,y=lattice(-94.,113.,-204.,131.,.461,rng)
    z=field.sample(x,y)
    slope=grade(field,x,y,.51)
    f=partial(noise,x,y,lut=lut)
    clump=smooth(-.23,.59,.78*f(4.7)+.39*f(1.33)+.116*f(.6))
    prob=.39*smooth(1.47,.37,abs(z))+.15*smooth(.71,.389,slope)+.007
    m=(r(len(x))<prob*clump)&(z>-.43)
    radius=(.072+.398*r(len(x))**3.25)*(.81+.678*clump)
    yield 'rock',pack(x,y,z-radius*.19,radius,r(len(x))*math.tau,1.09+r(len(x))*.48,.603+r(len(x))*.65,r(len(x)))[m]
def lakeside(w,rng):
    from timber import distant,frontier
    # The birch and pine species coexist in stands. The mix follows damp
    # gullies, drainage and exposure, and decreases towards the bare granite.
    field=w.inner;r=rng.random
    lut=rng.uniform(-1,1,(256,256)).astype('f4')
    pines=[];leaves=[]
    for yl in range(-1890,5370,385):
        near=yl<2270
        reach=min(4840,1840+int((yl+2000)*.655))
        cell=5.03 if near else 7.13
        x,y=lattice(-reach,reach+462,yl,yl+385.,cell,rng)
        z=field.sample(x,y)
        ok=z>.95;x=x[ok];y=y[ok];z=z[ok]
        slope=grade(field,x,y,4.7)
        f=partial(noise,x,y,lut=lut)
        damp=f(154.)*.56+.39*f(72.)+.26*f(27.)+.18*f(14.)
        pineProb=smooth(-.23,.608,damp+.1+smooth(64.,194.,z)*.409)
        pine=r(len(x))<pineProb
        foliage=f(157.)*.41+f(39.)*.32+.19*f(95.)+.23*f(622.)
        chance=.057+.924*smooth(-.58,.11,.305+f(214.)*.37+f(84.)*.34+f(17.)*.13)
        chance*=smooth(.673,.92,slope)*smooth(1.05,3.,z)
        chance*=1.-smooth(-1317.,-79.,frontier(x,y)+126.*f(515.)+75.*f(174.))
        tor=np.exp(-((x-762.)/499.)**2-((y-53.-.448*(x-762.))/238.)**2)
        exposed=smooth(.04,.31,tor)*smooth(133.,177.,z+12.*f(26)+5.*f(15))
        gap=smooth(.091,.653,.716*f(37.)+.313*f(11.)+.292*f(68.))
        chance*=1.-(.973-.257*gap)*exposed
        trees=r(len(x))<chance
        h=(18.8+3.1*pine+5.33*f(64.)+2.25*f(23.))*(.48+.715*r(len(x))**.61)
        h*=(.664+.36*chance)*(1.-.347*exposed)
        if not near:h*=1.083
        spread=(.83+.47*r(len(x)))*(1. if near else 1.21)
        warmth=sat(.48+foliage+.31*(r(len(x))-.5))
        light=.682+r(len(x))*.59+.134*f(29.)
        a=pack(x,y,z-.87,h,r(len(x))*math.tau,spread,light,warmth)
        pines.append(a[pine&trees]);leaves.append(a[(~pine)&trees])
    yield 'fir',np.concatenate(pines)
    yield 'broad',np.concatenate(leaves)
    yield from distant(w)
    # Patches of smooth, exposed stone near water and on exposed summits.
    x,y=lattice(-1540.,1730.,-1870.,2350.,4.7,rng)
    z=field.sample(x,y)
    slope=grade(field,x,y,5.)
    f=partial(noise,x,y,lut=lut)
    rough=smooth(.08,.52,f(42.)+.31*f(17.))
    prob=(.48*smooth(4.34,0.,abs(z))+.39*smooth(.845,.653,slope)+.137*smooth(107.,138.,z))*rough
    granite=np.exp(-((x-762.)/457.)**2-((y-53.-.448*(x-762.))/239.)**2)
    prob*=1.-.777*smooth(.047,.356,granite)*smooth(61.,151.,z)
    h=(.46+4.78*r(len(x))**2.5)*(.76+.57*rough)
    m=(r(len(x))<prob)&(z>-2.)
    yield 'rock',pack(x,y,z-h*.28,h,r(len(x))*math.tau,1.14+r(len(x))*.66,.74+r(len(x))*.39,r(len(x)))[m]
    # The low tracking shot crosses small fans of moraine at the water's edge.
    # Large fragments are grouped with gravel, alder saplings and reeds.
    for cell in (1.72,.529):
        patches=[]
        for lo in range(-1090,131,220):
            x,y=lattice(-1240.,-531.,lo,lo+220.,cell,rng)
            z=field.sample(x,y)
            near=(z>-1.2)&(z<14.)
            x=x[near];y=y[near];z=z[near]
            f=partial(noise,x,y,lut=lut)
            patch=smooth(-.32,.42,.71*f(27.)+.39*f(7.)+.18*f(2.2))
            m=r(len(x))<(.08+.74*patch)*smooth(11.,1.16,abs(z))
            size=cell*(.146+.666*r(len(x))**2.88)*(.68+.59*patch)
            patches.append(pack(x,y,z-size*.252,size,r(len(x))*math.tau,.91+r(len(x))*.59,.54+r(len(x))*.67,r(len(x)))[m])
        yield 'rock',np.concatenate(patches)
    x,y=lattice(-1437.,-425.,-1197.,521.,1.536,rng)
    z=field.sample(x,y)
    keep=(z>.392)&(z<14.3)
    x=x[keep];y=y[keep];z=z[keep]
    f=partial(noise,x,y,lut=lut)
    patch=smooth(-.281,.43,.59*f(47.)+.38*f(11.)+.23*f(4.))
    size=1.07+3.44*r(len(x))**1.63
    m=(r(len(x))<.417*patch)&(grade(field,x,y,1.3)>.626)
    yield 'broad',pack(x,y,z-size*.057,size,r(len(x))*math.tau,1.22+r(len(x))*.883,.486+r(len(x))*.61,r(len(x)))[m]
    x,y=lattice(-1180.,-761.,-986.,-373.,.536,rng)
    z=field.sample(x,y)
    keep=(z>-.31)&(z<1.116)
    x=x[keep];y=y[keep];z=z[keep]
    f=partial(noise,x,y,lut=lut)
    patch=smooth(-.177,.466,.8*f(18.)+.31*f(5.)+.27*f(1.7))
    m=r(len(x))<.765*patch
    size=.33+1.23*r(len(x))**1.11
    yield 'sedge',pack(x,y,z-size*.164,size,r(len(x))*math.tau,.98+r(len(x))*.6,.73+r(len(x))*.52,r(len(x)))[m]
    # The low tracking camera sees patches of bilberry, waist-high bracken
    # and fractured granite on the open slope above the waterline.
    x,y=lattice(-1241.,-650.,-790.,-55.,1.736,rng)
    z=field.sample(x,y)
    keep=(z>3.7)&(z<109.)
    x=x[keep];y=y[keep];z=z[keep]
    f=partial(noise,x,y,lut=lut)
    place=smooth(101.,49.,z)*smooth(4.,15.,z)
    tilt=grade(field,x,y,2.1)
    stone=place*smooth(-.216,.39,.681*f(32.)+.29*f(8.)+.22*f(3.84)-.214)
    slope=smooth(.943,.71,tilt)
    m=r(len(x))<stone*(.077+.231*slope)
    size=(.32+2.996*r(len(x))**3.61)*(.91+.527*slope)
    yield 'rock',pack(x,y,z-size*.43,size,r(len(x))*math.tau,.9+r(len(x))*.98,.62+.42*r(len(x)),r(len(x)))[m]
    herb=place*smooth(.718,.943,tilt)*smooth(-.243,.47,.372*f(38.)+.42*f(11.)+.368*f(6.7))
    m=r(len(x))<herb*(.347-.219*stone)
    size=.89+2.63*r(len(x))**2.18
    spread=1.194+1.385*r(len(x))
    yield 'broad',pack(x,y,z-size*.188,size,r(len(x))*math.tau,spread,.515+.421*r(len(x)),sat(.14+f(41.)*.36+r(len(x))*.58))[m]
    x,y=lattice(-1143.,-691.,-776.,-216.,.682,rng)
    z=field.sample(x,y)
    keep=(z>1.18)&(z<66.6)
    x=x[keep];y=y[keep];z=z[keep]
    f=partial(noise,x,y,lut=lut)
    cover=smooth(.067,.477,.581*f(13.)+.38*f(5.)+.271*f(1.7))
    m=r(len(x))<.42*cover*smooth(.74,.916,grade(field,x,y,1.4))
    size=.156+.681*r(len(x))**.685
    yield 'sedge',pack(x,y,z-size*.28,size,r(len(x))*math.tau,1.031+r(len(x))*.91,.768+.56*r(len(x)),sat(.39+.46*f(16.)+.372*r(len(x))))[m]

    # Exposed granite on the last ascent. Stone flakes collect where a
    # depression crosses the slope. Stunted alder occupies the protected side.
    x,y=lattice(332.,1209.,-304.,370.,2.74,rng)
    z=field.sample(x,y)
    keep=(z>92.)&(z<255.)
    x=x[keep];y=y[keep];z=z[keep]
    f=partial(noise,x,y,lut=lut)
    protection=np.zeros(len(z))
    for angle in np.linspace(0.,2*math.pi,7,endpoint=False):
        dx,dy=math.cos(angle),math.sin(angle)
        rim=field.sample(x+dx*11.3,y+dy*11.3)
        protection+=np.clip((rim-z)/9.,-.63,1.)/7.
    catch=smooth(-.119,.354,protection+.144*f(29.))
    slope=grade(field,x,y,3.8)
    granitic=np.exp(-((x-762.)/397.)**2-((y-53.-.448*(x-762.))/229.)**2)
    weather=smooth(.08,.38,granitic)*smooth(92.,133.,z)
    piles=smooth(-.32,.414,.571*f(23.)+.454*f(12.)+.251*f(44.))
    inclination=smooth(.31,.873,slope)
    m=r(len(x))<weather*(.027+.592*catch*piles)*(.38+.6*inclination)
    size=(.587+4.22*r(len(x))**2.12)*(.59+.63*catch)
    yield 'rock',pack(x,y,z-size*.356,size,.481+.671*f(12.),1.291+.546*r(len(x)),.76+.47*r(len(x)),r(len(x)))[m]
    m=r(len(x))<weather*(.048+.731*piles)*catch*inclination
    size=.882+4.98*r(len(x))**1.65
    hue=sat(.38+.36*f(45.)+.216*r(len(x)))
    yield 'broad',pack(x,y,z-size*.26,size,r(len(x))*math.tau,1.31+r(len(x))*.67,.582+r(len(x))*.461,hue)[m]

def ranges(name):
    if name=='alps':return ((-130.,120.,6900.,5550.),(0.,0.,9200.,5480.))
    if name=='winter':return ((-18.,-7.,508.,625.),(0.,0.,534.,710.))
    if name=='cove':return ((-44.,-12.,498.,603.),(-60.,0.,585.,612.))
    return ((-533.,-1107.,7770.,1356.),(0.,410.,9620.,1450.))

class Grove:
    def __init__(self,w):
        from world import clamp,info,setvals,settex,fixtex
        self.w=w;ctx=w.ctx
        self.prog=w.prog('plant.frag','plant.vert')
        if w.name in ('cove','dusk'):w.tex['leafAtlas']=leaflets(ctx)
        # A depth prepass can be enabled for densely overlapping canopies.
        # The identical vertex path and coverage test are used for both draws.
        self.prepass=os.environ.get('FOREST_Z','0')=='1' and w.name in ('alps','dusk')
        self.instances=[]
        self.drawables=[]
        self.lit=[]
        if self.prepass:
            self.litprog=w.prog('plant.frag','plant.vert','#define LIT_PASS')
            self.depth={fb:ctx.framebuffer([],fb.depth_attachment) for fb in [w.base,w.reflect]}
        self.sbox,self.cbox=ranges(w.name)
        w.common.update(shadowBox=self.sbox,canopyBox=self.cbox)
        maker=dict(alps=alpine,winter=snowfield,cove=coastal_scatter,dusk=lakeside).get(w.name)
        if maker is not None:
            rng=np.random.default_rng(5917)
            import inspect
            sig=hashlib.sha256((w.inner.signature+inspect.getsource(maker)+inspect.getsource(lattice)+inspect.getsource(grade)+inspect.getsource(pack)+inspect.getsource(noise)).encode()).hexdigest()
            if w.name=='cove':
                from reefs import ledges
                sig+=hashlib.sha256(inspect.getsource(ledges).encode()).hexdigest()
            if w.name=='dusk':
                sig+=w.bg.signature+hashlib.sha256((Path(__file__).parent/'timber.py').read_bytes()).hexdigest()
            path=CACHE/f'instances-{w.name}-{w.inner.n}.npz'
            plants=None
            if path.exists():
                with np.load(path) as data:
                    if data['sig']==sig:plants=[(key.split('_')[0], data[key]) for key in data.files if key!='sig']
            if plants is None:
                plants=list(maker(w,rng))
                np.savez(path,sig=sig,**{name+'_'+str(i):row for i,(name,row) in enumerate(plants)})
            for name,rows in plants:
                if not rows.size:continue
                info(name,len(rows),'instances')
                self.instances.append((name,rows))
        self.n=4096 if w.draft else 8192
        n=self.n
        self.sun=clamp(ctx.depth_texture((n,n)))
        self.sun.compare_func='>=';self.sun.filter=(gl.LINEAR,gl.LINEAR)
        self.sky=clamp(ctx.texture((n//2,n//2),2,dtype='f1'))
        self.dummy=clamp(ctx.depth_texture((4,4)))
        self.dummy.compare_func='>='
        self.sunfb=ctx.framebuffer([],self.sun)
        self.skyfb=ctx.framebuffer([self.sky],ctx.depth_renderbuffer(self.sky.size))
        w.tex.update(forestDepth=self.sun,canopy=self.sky)
    def batch(self,name,model,instances):
        ctx=self.w.ctx
        v,idx=model
        a=ctx.buffer(v.tobytes());b=ctx.buffer(idx.tobytes());c=ctx.buffer(instances.tobytes())
        inputs=[(a,'3f 3f 2f 1f 1f','localPos','localNormal','tc','val','kind'),(c,'4f 4f/i','plant','seed')]
        vao=ctx.vertex_array(self.prog,inputs,b,index_element_size=4)
        if self.prepass:
            light=ctx.vertex_array(self.litprog,inputs,b,index_element_size=4)
            self.lit.append((light,len(instances)))
        self.drawables.append((vao,len(instances),idx.size//3,a,b,c))
    def prepare(self,shot):
        from world import info,setvals,settex
        for vao,count in self.lit:vao.release()
        self.lit=[]
        for vao,count,faces,*buffers in self.drawables:
            vao.release()
            for b in buffers:b.release()
        self.drawables=[]
        w=self.w;ctx=w.ctx
        for name,rows in self.instances:
            # One stable geometry choice for each tree throughout the shot.
            dist=np.full(len(rows),1.e8,dtype='f4')
            for u in np.linspace(0,1,5):
                eye=camera(shot,u).pos
                d=rows[:,:3]-np.asarray(eye,dtype='f4')
                np.minimum(dist,np.sum(d*d,axis=1),out=dist)
            dist=np.sqrt(dist);pixels=rows[:,3]*(2290 if not w.draft else 1540)/np.maximum(1.,dist)
            if name=='rainforest':
                lod=(pixels>127).astype('i4')+(pixels>219)+(pixels>359)+(pixels>550)
                if w.draft:lod=np.minimum(lod,2)
                count=7
            if name=='palm':
                lod=(pixels>140).astype('i4')+(pixels>321)
                count=9
            if name=='snag':
                lod=(pixels>104).astype('i4')+(pixels>312)
                count=7
            if name=='spruce':
                lod=(pixels>117).astype('i4')+(pixels>215)+(pixels>392)+(pixels>675)
                if w.draft:lod=np.minimum(lod,2)
                count=7
            if name=='farfir':
                lod=np.zeros(len(rows),dtype='i4')
                count=5
            if name=='fir':
                lod=(pixels>13).astype('i4')+(pixels>29)+(pixels>65)+(pixels>144)
                if not w.draft:
                    lod+=(pixels>229).astype('i4')+(pixels>340)+(pixels>503)+(pixels>779)
                count=7
            if name=='broad':
                lod=(pixels>14).astype('i4')+(pixels>36)+(pixels>72)+(pixels>143)
                if w.draft:lod=np.minimum(lod,2)
                count=6
            if name=='wrack':
                lod=(pixels>9).astype('i4')
                lod[pixels<.98]=-1
                count=8
            if name=='groundcover':
                lod=(pixels>15).astype('i4')+(pixels>41)
                lod[pixels<1.6]=-1
                count=7
            if name=='sedge':
                lod=(pixels>9).astype('i4')+(pixels>18)
                lod[pixels<2.8]=-1
                count=5
            if name in ('rock','basalt'):
                lod=(pixels>3).astype('i4')+(pixels>9)+(pixels>22)+(pixels>61)
                lod[pixels<.89]=-1
                if name=='basalt':
                    lod=np.minimum(4,np.maximum(lod,1))
                    lod[pixels<1.53]=-1
                count=9 if name=='basalt' else 6
            if w.name=='dusk':
                # Include the same trees for reflections. Limit clipping to
                # lateral bounds, with room for the long shadows at sunset.
                visible=np.zeros(len(rows),bool)
                for u in np.linspace(-.04,1.04,7):
                    c=camera(shot,u)
                    yaw=math.radians(c.yaw)
                    x=rows[:,0]-c.pos[0];y=rows[:,1]-c.pos[1]
                    a=x*math.sin(yaw)+y*math.cos(yaw)
                    b=x*math.cos(yaw)-y*math.sin(yaw)
                    visible|=(a>-109.)&(abs(b)<a*1.04+664.)
                lod[~visible]=-1
            if w.name in ('cove','winter'):
                # Retain geometry visible at any point in this flight. Reserve
                # margin facing the sun for tall trees that can cast into frame.
                visible=np.zeros(len(rows),bool)
                for u in np.linspace(-.1,1.1,8):
                    system=camera(shot,u).system()
                    rel=rows[:,:3]-system['eye']
                    depth=rel@system['camDir']
                    side=rel@system['camRight']
                    above=rel@system['camUp']
                    a,b=system['lens']
                    margin=54.+1.3*rows[:,3]
                    visible|=(depth>-margin)&(abs(side)*a<depth+margin*math.hypot(a,1))&(abs(above)*b<depth+margin*math.hypot(b,1))
                lod[~visible]=-1
            for level in range(lod.max()+1):
                subset=rows[lod==level]
                for i in range(count):
                    if name in ('rock','basalt') and w.name=='cove':
                        # Retain exactly the same joint faces in our tidepool survey.
                        take=rows[i::count][lod[i::count]==level]
                    else:take=subset[i::count]
                    if len(take):self.batch(name,(globals()[name] if name in ('spruce','rainforest','palm','wrack','groundcover','snag','basalt','farfir') else getattr(models,name))(i,level),take)
        info('mesh',round(sum(n*f for _,n,f,*_ in self.drawables)*1.e-6,1),'M triangles')
        ctx.disable(gl.BLEND|gl.CULL_FACE)
        ctx.enable(gl.DEPTH_TEST);ctx.depth_func='>'
        settex(self.prog,w.tex|dict(forestDepth=self.dummy,canopy=w.tex['randomTex']))
        for i,fb in enumerate((self.sunfb,self.skyfb),1):
            fb.use()
            fb.clear(0,0,0,0,depth=0.)
            setvals(self.prog,phase=i,**w.common)
            for vao,count,*_ in self.drawables:vao.render(instances=count)
            ctx.finish()
        self.sky.build_mipmaps()
        ctx.disable(gl.DEPTH_TEST)
    def draw(self):
        from world import settex,setvals
        w=self.w;ctx=w.ctx
        if self.prepass:
            fb=w.reflect if w.uniforms['reflected'] else w.base
            self.depth[fb].use()
        settex(self.prog,w.tex);setvals(self.prog,phase=3 if self.prepass else 0,**w.common,**w.uniforms)
        for vao,count,*_ in self.drawables:vao.render(instances=count)
        if self.prepass:
            fb.use()
            ctx.depth_func='=='
            settex(self.litprog,w.tex);setvals(self.litprog,phase=0,**w.common,**w.uniforms)
            for vao,count in self.lit:vao.render(instances=count)
            ctx.depth_func='>'
