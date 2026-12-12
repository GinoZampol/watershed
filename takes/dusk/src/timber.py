"""Taper the wooded shore into distant, individually seeded conifers."""
from functools import lru_cache
import numpy as np
from models import Model,normalized

def frontier(x,y):
    # Signed horizontal distance in metres to the end of the deep, detailed
    # stand. Its species give way in patches to smaller trees on the skyline.
    reach=np.minimum(4840.,1840.+(y+1807.)*.655)
    return np.maximum(y-5425.,np.maximum(-x-reach,x-reach-462.))

def tri_height(field,x,y):
    # Barycentric sample of the same two triangles as the outer terrain rings.
    step=field.step
    a=np.floor(x/step)*step
    b=np.floor(y/step)*step
    u=(x-a)/step;v=(y-b)/step
    z0=field.sample(a,b)
    z1=field.sample(a+step,b)
    z2=field.sample(a,b+step)
    z3=field.sample(a+step,b+step)
    return z0+(z1-z0)*u+(z2-z0)*v+np.maximum(0.,u+v-1.)*(z3+z0-z1-z2)

def ground(w,x,y):
    from grove import smooth
    d=np.maximum(abs(x),abs(y))
    z=np.empty_like(x)
    boundary=w.inner.size/2
    far=d>=boundary
    if np.any(far):z[far]=tri_height(w.bg,x[far],y[far])
    take=~far
    if np.any(take):
        u=x[take];v=y[take]
        blend=smooth(.87,.998,d[take]/boundary)
        z[take]=w.inner.sample(u,v)*(1.-blend)+w.bg.sample(u,v)*blend
    return z

def distant(w):
    from grove import sat,smooth,noise,lattice,pack
    rng=np.random.default_rng(591712)
    r=rng.random
    lut=rng.uniform(-1.,1.,(256,256)).astype('f4')
    blocks=[]
    for lo in range(271,13271,400):
        # The outer tree line tapers away in the thick atmospheric haze.
        high=lo+400.
        left=min(11900.,2360.+high*1.1)
        right=min(13200.,3280.+high*1.42)
        spacing=7.49+.000849*max(0.,lo-4230)
        x,y=lattice(-left,right,lo,high,spacing,rng)
        dist=frontier(x,y)
        ok=dist>-1490.
        x=x[ok];y=y[ok];dist=dist[ok]
        z=ground(w,x,y)
        # Intermix the two stands over the transition. Long shadows determine
        # which tops are still illuminated by the low sun.
        def f(scale):return noise(x,y,scale,lut)
        mix=smooth(-1341.,-70.,dist+134.*f(516.)+81.*f(174.))
        thin=smooth(13620.,7280.,np.hypot(x*.828,y*.959)+1069.*f(1786.))
        wet=smooth(1.71,13.,z)
        damp=f(154.)*.56+.39*f(72.)+.26*f(27.)+.18*f(14.)
        moisture=smooth(-.21,.526,damp+.1+.415*smooth(64.,194.,z))
        chance=.084+.887*smooth(-.57,.14,.369+.471*f(212.)+.39*f(84.)+.11*f(27.))
        cover=r(len(x))<mix*thin*wet*chance
        h=(18.8+3.1*moisture+5.33*f(64.)+2.25*f(23.))*(.48+.715*r(len(x))**.61)
        h*=1.097*(.81+.21*chance)*(.644+.38*thin)*(.84+.156*wet)
        hue=sat(.43+f(126.)*.285+f(635.)*.229+.512*(r(len(x))-.5)-.179*moisture)
        exposure=.641+.651*r(len(x))+.115*f(41.)
        width=(1.03+.533*r(len(x)))*(.962+.45*(1.-moisture))*(1.134+.37*(1.-thin))
        blocks.append(pack(x,y,z-.95,h,r(len(x))*np.pi*2.,width,exposure,hue)[cover])
    yield 'farfir',np.concatenate(blocks)

@lru_cache(None)
def farfir(seed,lod):
    # At four to eight projected pixels, three broad, broken faces and an
    # asymmetric tip preserve crown silhouettes against the lake and the sky.
    rng=np.random.default_rng(18371+seed)
    ring=np.linspace(0,np.pi*2.,3,endpoint=False)
    radii=rng.uniform(.19,.283,len(ring))
    low=np.column_stack([np.cos(ring)*radii,np.sin(ring)*radii,rng.uniform(.012,.138,len(ring))])
    peak=[rng.uniform(-.041,.041),rng.uniform(-.041,.041),rng.uniform(.919,1.061)]
    p=np.vstack([low,peak])
    idx=np.array([[0,1,3],[1,2,3],[2,0,3]])
    n=normalized(np.column_stack([p[:,:2],np.r_[np.full(3,.09),.115]]))
    m=Model()
    m.add(p,n,idx,18)
    return m.arrays()
