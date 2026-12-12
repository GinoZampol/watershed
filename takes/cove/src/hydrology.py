"""Steady depth-weighted stream function, island boundaries, and foam transport."""
import cv2 as cv
import numpy as np
from pathlib import Path
from score import CACHE
import hashlib
from grove import smooth,sat

def streambed(w,dx,n,m,x0,y0):
    field=w.inner
    x=x0+(np.arange(n,dtype='f4')+.5)*dx
    y=y0+(np.arange(m,dtype='f4')+.5)*dx
    z=np.empty((m,n),'f4')
    for start in range(0,m,128):
        z[start:start+128]=field.sample(x[None,:],y[start:start+128,None])
    for name,rows in w.grove.instances:
        if name!='rock':continue
        for a,b,h,r,rot,width,light,tone in rows:
            if h-r>1.3 or h+r<-1.2: continue
            i=int((a-x0)/dx)
            j=int((b-y0)/dx)
            reach=int(1.47*r*width/dx)+2
            l=max(0,i-reach);t=max(0,j-reach)
            u=min(n,i+reach+1);v=min(m,j+reach+1)
            if u<=l or v<=t:continue
            px=x[None,l:u]-a;py=y[t:v,None]-b
            c=np.cos(rot);s=np.sin(rot)
            q=((px*c+py*s)/(r*width))**2+((py*c-px*s)/(.76*r*width))**2
            height=h+r*.85*np.sqrt(np.maximum(0.,1.-q))
            z[t:v,l:u]=np.maximum(z[t:v,l:u],np.where(q<1.,height,-6.))
    return z,x,y

def solve(w):
    from world import info,clamp
    ctx=w.ctx
    cv.setNumThreads(2)
    dx=.125
    n,m=1536,3456
    x0=-96.;y0=-254.
    path=CACHE/f'rapids-{w.inner.n}.bin'
    h=hashlib.sha256((w.inner.signature+Path(__file__).read_text(encoding="utf-8")+
        (Path(__file__).parent/'glsl'/'channel.comp').read_text(encoding="utf-8")).encode())
    for name,rows in w.grove.instances:
        if name=='rock':h.update(rows.tobytes())
    sig=h.hexdigest()[:16].encode()
    if path.exists() and path.stat().st_size==16+n*m*8:
        with open(path,'rb') as f:
            if f.read(16)==sig:
                w.tex['flowmap']=clamp(ctx.texture((n,m),4,f.read(),dtype='f2'))
                return
    info('streambed and discharge')
    z,x,y=streambed(w,dx,n,m,x0,y0)
    axis=29.*np.sin(y*.026+.7)+12.*np.sin(y*.059-.8)+4.*np.cos(y*.095+1.)
    slope=np.gradient(axis,dx)
    a=(x[None,:]-axis[:,None])/np.sqrt(1.+slope[:,None]**2)
    guess=np.clip(.5+.049*a,0.,1.)
    p=w.compute('channel.comp')
    # Coarse-to-fine relaxation of div(depth^-1 * grad(stream function)) = 0.
    # Each solid island tends to a constant potential, so streamlines bend around it.
    for block,passes in ((16,424),(8,231),(4,148),(2,102),(1,74)):
        size=n//block,m//block
        bed=cv.resize(z,size,interpolation=cv.INTER_AREA)
        mask=(bed>.061).astype('uint8')
        cv.floodFill(mask,None,(0,0),2)
        cv.floodFill(mask,None,(size[0]-1,0),3)
        land=mask>1
        cond=np.where(mask!=0,98.,1./np.maximum(.05,-bed)**.74).astype('f4')
        inv=1./cond
        sides=[]
        for i,j in [(0,1),(0,-1),(1,1),(1,-1)]:
            v=1./(inv+np.roll(inv,j,axis=i));sides.append(v)
        sides[0][0,:]=0.;sides[1][-1,:]=0.
        k=np.stack(sides,-1)
        k/=np.maximum(k.sum(-1,keepdims=True),.00001)
        k[land,:]=0.
        v=cv.resize(guess,size,interpolation=cv.INTER_LINEAR)
        v[mask==2]=0.;v[mask==3]=1.
        state=[ctx.texture(size,1,v.tobytes(),dtype='f4'),ctx.texture(size,1,dtype='f4')]
        coef=ctx.texture(size,4,k.tobytes(),dtype='f4')
        p['coefficient'].value=1;p['prev'].value=0
        coef.use(location=1)
        for ite in range(passes):
            state[0].use(location=0);state[1].bind_to_image(0,read=False,write=True)
            p.run(size[0]//8,(size[1]+7)//8)
            ctx.memory_barrier()
            if ite%64==0:ctx.finish()
            state.reverse()
        guess=np.frombuffer(state[0].read(),dtype='f4').reshape(size[1],size[0]).copy()
        for tex in state+[coef]:tex.release()
    p.release()
    def blur(x,r):
        return cv.GaussianBlur(x,(0,0),max(.3,r/dx))
    psi=blur(guess,.17)
    dy,du=np.gradient(psi,dx)
    vx=dy*36.;vy=-du*36.
    spd=np.hypot(vx,vy)
    s=np.minimum(1.,4.89/np.maximum(spd,.0001))
    vx*=s;vy*=s
    land=smooth(-.21,.11,z)
    speed=np.hypot(vx,vy)
    # Foam is emitted where a rapid accelerates across an obstruction, then
    # follows the streamline downstream and decays in quiet pools.
    rise=smooth(.12,.72,blur(land,.81)-land*.31)
    chutes=smooth(2.06,4.35,speed)*smooth(-1.9,-.35,z)
    shoal=smooth(-1.26,-.37,z)*smooth(.65,2.05,speed)
    boulder=smooth(.022,.31,blur(land,.48))*(1.-land)
    spray=sat(rise*.96+chutes*.56+shoal*.41+boulder*.92)*smooth(0.,.75,speed)
    f=spray.astype('f4')
    d=.16/dx
    j,i=np.mgrid[0:m,0:n].astype('f4')
    mx,my=cv.convertMaps(i-d*vx,j-d*vy,cv.CV_16SC2)
    for it in range(24):
        g=cv.remap(f,mx,my,cv.INTER_LINEAR,borderMode=cv.BORDER_REPLICATE)
        f=np.maximum(spray,blur(g,.09)*.89)
    # The stream function is the transverse coordinate for fine flow filaments.
    data=np.stack((vx,vy,f,psi),-1).astype('f2').tobytes()
    with open(path,'wb') as file:
        file.write(sig);file.write(data)
    w.tex['flowmap']=clamp(ctx.texture((n,m),4,data,dtype='f2'))
    info('rapids',round(float(speed[(speed>.16)].mean()),3),'metres per second')
