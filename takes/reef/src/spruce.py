"""Subalpine fir with drooping lateral sprays and snow on its upper branchlets."""
import numpy as np
from models import Model,nz,Z,normalized,ring_index
import math
from functools import lru_cache

@lru_cache(None)
def spruce(seed,lod):
    spec=Model()
    rng=np.random.default_rng(seed+17864)
    r=rng.random
    lean=nz(math.tau*rng.random())*rng.uniform(.014,.079)
    spread=rng.uniform(.123,.192)
    nside=5 if lod<=1 else 8
    spec.tube([Z*(-.17),Z*.16,Z*.59+lean*.24,Z*.87+lean*.747,Z+lean],
              [.012,.0093,.006,.003,.001],nside)
    whorls=rng.integers(15,22)
    n=whorls*[3,4,6,7,8][lod]
    tip=rng.uniform(.84,1.12)
    root=rng.uniform(.075,.2)
    j=np.arange(n)
    t=((j+r(n)*.91)/n)[:,None]
    az=j*2.399963+rng.uniform(-.234,.234,n)
    radius=spread*np.power(1.-t,.648)*rng.uniform(.658,1.29,(n,1))
    s=np.stack((np.cos(az),np.sin(az),az*0.),-1)
    b=np.cross(Z,s)
    z=root+(1.-root)*t
    center=z*Z+lean*z*z
    length=radius*rng.uniform(.83,1.12,(n,1))
    drop=length*((1.26-.84*t)*rng.uniform(.54,1.16,(n,1))-.067)
    width=length*rng.uniform(.206,.349,(n,1))
    def point(u):
        return center+length*s*u-drop*Z*u-Z*length*.15*np.sin(np.pi*u)+b*length*.034*np.sin(2.6*np.pi*u)
    def bough(P,A,B,W,L,base,tag):
        # two ridged drooping triangular planes, serrated in the fragment shader
        n=len(P)
        right=normalized(np.cross(Z,A))
        normal=normalized(np.cross(A,right))
        V=np.stack([P,
                    P+.45*A-W*right-.34*W*Z,
                    P+.42*A+.31*W*Z,
                    P+.52*A+W*right-.46*W*Z,
                    P+A+Z*L],axis=1)
        N=np.stack([normalized(normal+.23*B),normalized(normal-.81*right+.06*B),normal,
                    normalized(normal+.74*right),normalized(normal+.53*B)],axis=1)
        idx=(np.array([[0,1,2],[0,2,3],[1,4,2],[2,4,3]])+np.arange(n)[:,None,None]*5).reshape(-1,3)
        tex=np.broadcast_to([[0,.5],[.45,0],[.47,.5],[.52,1.],[1.,.5]],(n,5,2))
        spec.add(V.reshape(-1,3),N.reshape(-1,3),idx,tag,np.repeat(base,5),tex.reshape(-1,2))
    # Heavy snow draped over each limb. Finer green sprays emerge from under it.
    u=np.linspace(0.,1.,[3,4,5,6,7][lod])
    P=np.stack([point(x) for x in u],1)
    wh=(.92*np.sin(np.pi*(u*.87+.089))**.81+.044)[None,:,None]*width[:,None]
    wh*=rng.uniform(.71,1.14,(n,len(u),1))
    radii=np.array([[-1.,-.66],[0.,.56],[1.,-.66]]) if lod<2 else np.array([[-1.,-.82],[-.58,.26],[0.,.58],[.59,.18],[1.,-.82]])
    sides=len(radii)
    V=P[:,:,None]+wh[:,:,None]*(b[:,None,None]*radii[None,None,:,0:1]+Z*radii[None,None,:,1:2])
    N=normalized(b[:,None,None]*radii[None,None,:,0:1]+Z*(.69+radii[None,None,:,1:2]*.94)+.27*s[:,None,None])
    N=np.broadcast_to(N,V.shape)
    a=np.arange(len(u)-1)[:,None]*sides+np.arange(sides-1)
    idx=np.stack((a,a+sides,a+1,a+1,a+sides,a+sides+1),axis=-1).reshape(-1,3)
    idx=(idx[None]+np.arange(n)[:,None,None]*len(u)*sides).reshape(-1,3)
    tex=np.stack(np.meshgrid(u,(radii[:,0]+1.)*.5,indexing='ij'),axis=-1)
    lum=rng.uniform(.67,1.19,n)*(.68+.32*t[:,0])
    spec.add(V.reshape(-1,3),N.reshape(-1,3),idx,5,np.repeat(lum,sides*len(u)),np.tile(tex.reshape(-1,2),(n,1)))
    for k in range([1,2,4,6,8][lod]):
        for sign in (-1.,1.):
            a=(k+.23+rng.uniform(.05,.73,(n,1)))/[1.,2.,4.,6.,8.][lod]
            P=point(a)-Z*.08*width
            shoot=length*(1.-a*.46)*rng.uniform(.286,.614,(n,1))
            down=shoot*(rng.uniform(.52,1.62,(n,1))+.41*(1.-t))
            D=(s*.69+b*sign*rng.uniform(.48,1.,(n,1)))*shoot-Z*down
            bough(P,D,s,shoot*rng.uniform(.23,.463,(n,1)),.064*shoot,rng.uniform(.67,1.22,n)*(1.-.26*a[:,0]),6)
    return spec.arrays()
