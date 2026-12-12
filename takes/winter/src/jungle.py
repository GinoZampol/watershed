"""Rainforest overstorey, understorey and palm geometry in metres scaled by tree height."""
import cv2 as cv
import numpy as np
from functools import lru_cache
from models import Model,nz,Z,normalized,sphere,ring_index
import math
from math import sin,cos,pi,tau

def leaflets(ctx):
    """Grow small planar sprays of 40 to 160 individual leaves. RGBA = alpha, tint, normals."""
    cv.setNumThreads(2)
    res=512
    atlas=np.zeros((res*2,res*2,4),dtype='u1')
    rng=np.random.default_rng(29573);rnd=rng.random
    for kind in range(4):
        img=np.zeros((res,res,4),dtype='u1')
        def pt(p):
            return tuple(np.rint(p).astype(int))
        def leaf(origin,angle,L,w,tint):
            a=np.array([cos(angle),sin(angle)])*L
            b=np.array([-sin(angle),cos(angle)])*w
            end=origin+a
            def half(sign):
                poly=np.array([origin,origin+.27*a+sign*.91*b,origin+.52*a+sign*b,origin+.8*a+sign*.47*b,end])
                color=(255,int(tint*rng.uniform(.81,1.08)),int(125+sign*50+rng.uniform(-30.,30.)),int(128+rng.uniform(-75.,75.)))
                cv.fillConvexPoly(img,np.rint(poly).astype(np.int32),color,lineType=cv.LINE_AA)
            half(-1.);half(1.)
            cv.line(img,pt(origin),pt(end),(255,167,133,126),1,lineType=cv.LINE_AA)
        main=np.array([222.,12.])
        for j in range(9):
            level=(j+.5)/9
            start=main.copy()
            main+=np.array([rng.uniform(-13.,17.),45.])
            cv.line(img,pt(start),pt(main),(255,94,153,124),max(2,7-j),lineType=cv.LINE_AA)
            for sign in (-1.,1.):
                b=start if sign<0 else start*.52+.48*main
                ang=pi/2+sign*rng.uniform(.61,1.27)
                length=(74.+102.*sin(pi*(level+.12)))*rng.uniform(.74,1.24)
                a=np.array([cos(ang),sin(ang)])*length
                cv.line(img,pt(b),pt(b+a),(255,86,163,108),max(2,4-j//3),lineType=cv.LINE_AA)
                count=[7,11,5,8][kind]
                for k in range(count):
                    w=(k+.8)/count
                    l=[78.,59.,99.,69.][kind]*rng.uniform(.59,1.11)
                    u=b+a*w
                    for side in (-1.,1.):
                        da=ang+side*rng.uniform(.28,1.14)+rng.uniform(-.12,.12)
                        leaf(u,da,l,l*[.219,.189,.218,.268][kind],rng.uniform(95,223))
        leaf(main,pi/2,72.,21.,201.)
        atlas[(kind//2)*res:(kind//2+1)*res,(kind%2)*res:(kind%2+1)*res]=img
    tex=ctx.texture((res*2,res*2),4,atlas.tobytes())
    tex.build_mipmaps()
    return tex

def sprays(spec,rng,centres,span,facing,count,value,tag=7):
    n=len(centres)*count
    c=np.repeat(centres,count,axis=0)
    k=np.repeat(span,count,axis=0)[:,None]
    front=np.repeat(facing,count,axis=0)
    a=normalized(rng.normal(size=(n,3))+front*.493)
    P=c+a*k*rng.uniform(.21,.81,(n,1))
    # Leaves grow outwards from small convex clouds at the end of real twigs.
    direction=normalized(a*.74+rng.normal(size=(n,3))*.37+front*.26)
    lateral=normalized(np.cross(direction,Z))
    normal=normalized(np.cross(lateral,direction)+rng.uniform(-.735,.735,(n,1))*lateral)
    w=k*rng.uniform(.24,.56,(n,1))
    L=k*rng.uniform(.742,1.258,(n,1))
    side=w*lateral
    end=P+L*direction
    bend=Z*L*rng.uniform(.02,.24,(n,1))
    pts=np.stack((P-side,P+side,end-side-bend,end+side-bend),1)
    nn=normalized(normal*.66+a*.36+Z*.22)
    N=normalized(np.stack((nn-lateral*.46,nn+lateral*.46,nn-lateral*.22+direction*.41,nn+lateral*.22+direction*.41),1))
    idx=np.arange(n)[:,None,None]*4+np.array([[0,1,2],[2,1,3]])
    uv=np.tile([[0,0],[1,0],[0,1],[1,1]],(n,1))
    uv[:,0]+=np.repeat(rng.integers(0,4,n),4)
    spec.add(pts.reshape(-1,3),N.reshape(-1,3),idx,tag,np.repeat(value*rng.uniform(.638,1.34,n),4),uv)
@lru_cache(None)
def rainforest(seed,lod):
    spec=Model()
    rng=np.random.default_rng(51372+seed)
    r=rng.random
    lean=nz(math.tau*rng.random())*rng.uniform(.025,.167)
    radius=rng.uniform(.261,.397)
    depth=rng.uniform(.18,.29)
    spec.tube([Z*(-.16),Z*.08+lean*.12,Z*.45+lean*.34,Z*.82+lean],[.037,.028,.021,.0098],6,2,.77)
    n=rng.integers(8,15)
    pts=[];lengths=[];dirs=[]
    for j in range(n):
        f=j/n
        branch=nz(2.3999*j+rng.uniform(-.4,.4))
        d=(.25+.68*math.sqrt(f))*radius*rng.uniform(.82,1.14)
        h=1.-f*depth+rng.uniform(-.047,.062)
        p0=lean*.36+Z*(.529+.11*rng.random())
        p1=p0+.71*d*branch+Z*.118
        p2=lean+branch*d+Z*h
        thick=rng.uniform(.51,1.22)
        spec.tube([p0,p1,p2],[.015*thick,.009*thick,.004*thick],4)
        l=rng.integers(3,6)
        for k in range(l):
            a=normalized(nz(rng.random()*tau)+Z*rng.uniform(-.75,1.86))
            c=p2+a*rng.uniform(.034,.12)
            pts.append(c);dirs.append(a);lengths.append(rng.uniform(.058,.118)*(.72+radius))
            if lod>=2:spec.tube([p1,.5*(p1+c)+.046*branch,c],[.006,.003,.0019],3,2,.72)
    count=[9,14,22,32,45][lod]
    sprays(spec,rng,np.array(pts),np.array(lengths),np.array(dirs),count,.92)
    return spec.arrays()

@lru_cache(None)
def palm(seed,lod):
    spec=Model()
    rng=np.random.default_rng(seed+97451)
    bend=rng.uniform(.163,.412);by=rng.uniform(-.095,.095)
    N=18
    t=np.linspace(-.19,1.,N)
    centers=np.stack((bend*(.3*t+.9*t*t-.21*t**4),by*np.sin(t*pi*.8),t*.934),1)
    widths=(.0119-.0035*t+.006*np.exp(-((t-.01)**2)/.013)+.003*np.exp(-((t-.96)**2)/.002))
    spec.tube(centers,widths,10 if lod>0 else 6,2,1.42)
    top=centers[-1]
    core=top-Z*.009
    n=rng.integers(15,23)
    for k in range(n):
        t=k/(n-1)
        theta=k*2.399963+rng.uniform(-.24,.24)
        radial=nz(theta);side=nz(theta+pi/2)
        span=rng.uniform(.264,.357)*(.738+.334*sin(t*pi))
        dist=span*(1.-.527*(1.-t)**4)
        lift=span*(1.434-.817*t)*rng.uniform(.89,1.17)
        drop=span*(.57+.694*t)*rng.uniform(.9,1.08)
        skew=rng.uniform(-.26,.26)
        value=rng.uniform(.73,1.29)*(1.-.33*t)
        base=core+radial*.016+Z*(.032-.062*t)
        def rachis(u):
            return base+radial*dist*u+side*skew*span*u**2+Z*(lift*u-drop*u*u)
        path=np.linspace(0.,1.,11)
        spec.tube(rachis(path[:,None]),(.0031-.0026*path),4,9,value*1.52)
        cnt=22 if lod==0 else 42 if lod==1 else 55
        for sign in (-1.,1.):
            u=(.026+.937*(np.arange(cnt)+rng.uniform(.015,.988,cnt))/cnt)[:,None]
            a=rachis(u)
            w=(.35+.59*np.sin(u**.8*pi))*span*rng.uniform(.181,.291,(cnt,1))
            delta=w*(side*sign+radial*(.144+.76*u))
            end=delta+Z*w*(.37-.86*u-.39*t+rng.uniform(-.318,.214,(cnt,1)))
            arch=w*rng.uniform(.18,.42,(cnt,1))
            mid=a+end*.584+Z*arch
            twig=a+end
            leafWidth=span/cnt*rng.uniform(.315,.841,(cnt,1))
            across=normalized(np.cross(end,Z))*leafWidth
            stem=normalized(radial+Z*((lift-2*drop*u)/dist))
            norm=normalized(np.cross(stem,end*sign))
            norm*=np.sign(norm[:,2:]+.001)
            N1=normalized(norm+Z*.223+side*sign*.223)
            N2=normalized(norm+end*.63+side*sign*.62)
            P=np.stack((a-across*.48,a+across*.48,mid-across,mid+across,twig),axis=1)
            N=np.stack((norm,norm,N1,N2,N2),axis=1)
            idx=np.arange(cnt)[:,None,None]*5+np.array([[0,1,2],[1,3,2],[2,3,4]])
            uv=np.tile([[0.,0.],[1.,0.],[0.,.61],[1.,.61],[.5,1.]],(cnt,1))
            tag=9 if t<.86 or rng.random()>.43 else 10
            spec.add(P.reshape(-1,3),N.reshape(-1,3),idx,tag,np.repeat(value*rng.uniform(.74,1.21,cnt),5),uv)
    return spec.arrays()

def coastal_scatter(w,rng):
    from grove import sat,lattice,noise,smooth,grade,pack
    field=w.inner;r=rng.random
    lut=rng.uniform(-1,1,(256,256)).astype('f4')
    def edge(y):
        return -14.8+.0029*np.clip(y,-136.,136.)**2+.047*np.clip(y,-180.,180.)+3.18*np.sin(y*.048+.4)-1.96*np.cos(y*.074)
    x,y=lattice(-329.,191.,-279.,353.,4.18,rng)
    z=field.sample(x,y)
    slope=grade(field,x,y,1.45)
    s=x-edge(y)
    def f(period):return noise(x,y,period,lut)
    growth=smooth(-18.,-30.,s+3.*f(14))
    chance=np.maximum(growth,.86*smooth(6.6,9.12,z))*smooth(.43,.88,slope)
    m=r(len(x))<chance
    h=(8.7+4.6*growth+2.83*f(21)+1.93*f(7))*(.48+.92*r(len(x))**.81)
    tint=sat(.49+.25*f(45)+.27*f(13)+.58*(r(len(x))-.5))
    yield 'rainforest',pack(x,y,z-.32,h,r(len(x))*tau,.874+.372*r(len(x)),.63+r(len(x))*.66,tint)[m]
    x,y=lattice(-179.,87.,-214.,220.,2.71,rng)
    z=field.sample(x,y)
    s=x-edge(y)
    slope=grade(field,x,y,1.23)
    take=(r(len(x))<.754)&((s<-18.99+3.*f(21))|((z>5.77)&(s<.5)))&(slope>.55)
    H=(1.61+5.73*r(len(x))**1.19)*(.84+.38*smooth(0.,9.,z))
    yield 'rainforest',pack(x,y,z-.14,H,r(len(x))*tau,1.34+.42*r(len(x)),.67+r(len(x))*.611,r(len(x)))[take]
    y=np.arange(-211.,232.,4.87)
    y+=rng.uniform(-1.92,1.92,len(y))
    x=edge(y)-rng.uniform(10.3,18.6,len(y))
    z=field.sample(x,y)
    m=(r(len(x))<.772)&(z>.72)&(z<5.4)
    yaw=rng.uniform(-1.26,.92,len(x))
    yield 'palm',pack(x,y,z-.15,9.6+7.82*r(len(x)),yaw,.95+.36*r(len(x)),.79+r(len(x))*.48,r(len(x)))[m]
    x,y=lattice(-133.,49.,-219.,267.,11.92,rng)
    z=field.sample(x,y)
    m=(r(len(x))<.367)&(z>3.44)&(x-edge(y)<3.)
    yield 'palm',pack(x,y,z-.13,15.4+8.37*r(len(x)),r(len(x))*tau,.82+.39*r(len(x)),.76+r(len(x))*.56,r(len(x)))[m]
    x,y=lattice(-91.,151.,-234.,257.,1.74,rng)
    z=field.sample(x,y)
    s=x-edge(y)
    shallow=smooth(-2.87,.22,z)*smooth(2.46,.21,z)
    rockline=smooth(2.,11.,s)*smooth(-6.,-.7,z)
    thicket=smooth(.52,1.233,f(9.26)+.63*f(4.5)+.39*f(22.84))
    probability=.024+.463*thicket+.16*smooth(17.,46.,s)+.364*rockline+.123*shallow
    h=(.19+1.49*r(len(x))**2.21)*(.27+thicket+.22*shallow+rockline+.43*smooth(14.,42.,s))
    bay=smooth(39.,63.,np.abs(y-4.))
    h*=np.maximum(bay,smooth(16.,32.,s))
    probability*=.051+.949*np.maximum(bay,smooth(22.,43.,s))*(.36+.64*thicket)
    m=(h>.093)&(r(len(x))<probability)&(s>-20.)&(z>-21.)&((s>8.)|(z>3.45)|(np.abs(y)>65.))
    yield 'rock',pack(x,y,z-.1*h,h,r(len(x))*tau,.67+r(len(x))*.77,.68+r(len(x))*.67,r(len(x)))[m]
    x,y=lattice(-52.,88.,-167.,171.,.413,rng)
    z=field.sample(x,y)
    s=x-edge(y)
    m=(r(len(x))<.17)&(s>-18.)&(z>-4.62)&((s>26.)|(z>3.61)|(np.abs(y)>62.))
    yield 'rock',pack(x,y,z,.086+.482*r(len(x))**2,r(len(x))*tau,1.18,.66+r(len(x))*.62,r(len(x)))[m]
