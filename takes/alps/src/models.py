"""Geometry builders for individual botanical specimens and weathered rocks."""
import numpy as np
from math import *
from functools import lru_cache

TAU=tau
def normalized(a):
    a=np.asarray(a)
    return a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1.e-10)
def nz(f):
    return np.array([cos(f),sin(f),0.])
Z=np.array([0.,0.,1.])

class Model:
    def __init__(self):
        self.pts=[];self.idx=[]
    def add(self,vtx,nrm,f,tag,value=1.,uv=(0.,0.)):
        vtx=np.asarray(vtx).reshape(-1,3)
        data=np.empty((len(vtx),10),dtype='f4')
        data[:,:3]=vtx;data[:,3:6]=nrm;data[:,6:8]=uv;data[:,8]=value;data[:,9]=tag
        self.idx.append(np.asarray(f,dtype='i4').reshape(-1,3)+len(self.pts))
        self.pts.extend(data)
    def tube(self,centers,widths,sides,tag=2,value=1.):
        c=np.asarray(centers);b=np.gradient(c,axis=0)
        b=normalized(b)
        x=normalized(np.cross(b,(.41,.7,.2)));y=normalized(np.cross(b,x))
        a=np.arange(sides)*TAU/sides
        r=(x[:,None,:]*np.cos(a)[None,:,None]+y[:,None,:]*np.sin(a)[None,:,None])
        v=c[:,None]+r*np.asarray(widths)[:,None,None]
        self.add(v.reshape(-1,3),r.reshape(-1,3),ring_index(sides,len(c)),tag,value)
    def arrays(self):
        return np.asarray(self.pts,dtype='f4'),np.concatenate(self.idx).astype('u4')

@lru_cache(None)
def ring_index(count,levels):
    j,i=np.mgrid[0:levels-1,0:count]
    a=j*count+i;b=j*count+(i+1)%count
    return np.stack((a,b,a+count,a+count,b,b+count),-1).reshape(-1,3)

@lru_cache(None)
def sphere(detail):
    v=np.array([(0,0,1),(0,0,-1),(1,0,0),(0,1,0),(-1,0,0),(0,-1,0)],float)
    ix=[(0,2+i,2+(i+1)%4) for i in range(4)]+[(1,2+(i+1)%4,2+i) for i in range(4)]
    for _ in range(detail):
        vertices=list(v);cache={}
        def mid(x,y):
            k=(min(x,y),max(x,y))
            if k not in cache:
                cache[k]=len(vertices);vertices.append(normalized(v[x]+v[y]))
            return cache[k]
        new=[]
        for a,b,c in ix:
            u=mid(a,b);z=mid(b,c);w=mid(c,a)
            new.extend([(a,u,w),(u,b,z),(z,c,w),(u,z,w)])
        v=np.array(vertices)
        ix=new
    return v,np.array(ix,dtype='i4')

def normals(v,f):
    edges=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
    total=np.zeros_like(v)
    for i in range(3):np.add.at(total,f[:,i],edges)
    return normalized(total)

@lru_cache(None)
def rock(seed,lod):
    rng=np.random.default_rng(seed+5127)
    spec=Model()
    v,f=sphere(lod)
    x,y,z=v.T
    shape=rng.uniform(.51,.91)
    q=np.sign(v)*np.abs(v)**shape
    for _ in range(9):
        plane=normalized(rng.normal(size=3))
        q-=plane*np.maximum(q@plane-rng.uniform(.68,1.08),0)[:,None]*rng.uniform(.52,1.)
    # Oblique erosion planes and secondary fracturing
    q[:,2]+=.11*q[:,0]-.21*q[:,1]
    q[:,0]+=.16*q[:,2]
    phase=rng.random(8)*TAU
    for s,k in enumerate([2.5,4.,7.,13.,28.,43.]):
        a=rng.normal(size=3)
        q*=1.+(.226/k)*np.cos((v@a)*k+phase[s])[:,None]
    q*=rng.uniform([.87,.55,.44],[1.23,.99,1.22])
    N=normals(q,f)
    if lod<4:
        spec.add(q,N,f,3)
    else:
        flat=normalized(np.cross(q[f[:,1]]-q[f[:,0]],q[f[:,2]]-q[f[:,0]]))
        spec.add(q[f].reshape(-1,3),normalized(.52*N[f]+.48*flat[:,None,:]).reshape(-1,3),np.arange(f.size),3)
    return spec.arrays()

@lru_cache(None)
def fir(seed,lod):
    if lod>=4:
        # The close trees have individual drooping lateral sprays in addition
        # to their main boughs. Use green needles at lower altitudes.
        from spruce import spruce
        v,idx=spruce(seed+21,min(4,lod-4))
        v=v.copy()
        tip=v[:,9]==6.
        v[tip,8]*=.863
        v[v[:,9]>=5.,9]=4.
        v[:,2]+=np.maximum(0.,v[:,2])*.021
        return v,idx
    spec=Model()
    rng=np.random.default_rng(551+seed)
    lean=nz(float(seed))*.021
    crown=rng.uniform(.145,.215)
    if lod<=2:
        # Overlapping whorls. The crown profile and number of leaders vary by specimen.
        sides=[5,7,9][lod]
        layers=[1,3,7][lod]
        for j in range(layers):
            t=j/layers;rad=crown*(1.-t)**.67
            center=lean*t*t
            h=.038+.86*t
            u=np.arange(sides)/sides*TAU+2.42*j
            tip=min(1.,h+1.37/layers)
            vec=np.stack((np.cos(u),np.sin(u),np.zeros_like(u)),-1)
            pts=center+rad*vec*rng.uniform(.84,1.07,(sides,1))
            pts[:,2]+=h+rng.uniform(-.043,.051,sides)
            P=np.concatenate((pts,[lean*tip*tip+Z*tip]))
            N=np.concatenate((normalized(vec+Z*.46+rng.normal(0.,.162,vec.shape)),[Z]))
            tris=np.array([(i,(i+1)%sides,sides) for i in range(sides)])
            spec.add(P,N,tris,1,1.)
            if lod==0:break
        if lod==2:
            spec.tube([Z*(-.17),Z*.48,Z*.96],[.011,.008,.0015],4)
        return spec.arrays()
    spec.tube([Z*(-.15),Z*.48+lean*.25,Z*.984+lean],[.012,.008,.0019],6)
    count=72 if lod==3 else 139
    az=rng.random()*TAU
    for j in range(count):
        t=(j+rng.random())/count
        az+=2.39996+rng.uniform(-.17,.17)
        a=nz(az);b=nz(az+pi/2)
        h=.17+.82*t
        center=lean*h*h+Z*h
        L=crown*(1.-t)**.64*rng.uniform(.7,1.21)
        end=center+a*L-Z*(L*(.8-.64*t)*rng.uniform(.52,1.18))
        mid=.57*end+.43*center-Z*L*.17
        width=L*rng.uniform(.24,.43)
        P=np.array([center,mid-b*width-Z*L*.16,mid+Z*L*.1,mid+b*width-Z*L*.16,end])
        N=normalized(np.array([a*.3+Z,a*.69-b*.91+Z*.24,a*.71+Z,a*.77+b*.88+Z*.34,a+Z*.16]))
        spec.add(P,N,[(0,1,2),(0,2,3),(1,4,2),(2,4,3)],4,rng.uniform(.76,1.25),[(0.,.5),(.52,0),(.52,.5),(.52,1.),(1.,.5)])
    return spec.arrays()
@lru_cache(None)
def sedge(seed,lod):
    """Riparian grasses leaning in separate arcs around a wet root."""
    s=Model()
    rng=np.random.default_rng(4137+seed)
    for i in range([9,19,43][lod]):
        a=nz(i*2.39996+rng.uniform(-.26,.26))
        side=nz(i*2.39996+pi*.43+rng.uniform(-.43,.43))
        radius=rng.uniform(.016,.271)
        w=rng.uniform(.012,.029)
        bend=rng.uniform(.074,.41)
        h=rng.uniform(.49,1.12)
        top=rng.uniform(.031,.153)
        stem=radius*a
        root=stem-Z*.091
        mid=stem+a*bend*.23+Z*h*.52
        end=stem+a*bend+Z*h+nz(.51)*top
        n=normalized(a+Z*.23)
        s.add([root-w*side,root+w*side,mid-.81*w*side,mid+.81*w*side,end],
              [n,n,n,n,normalized(a*.82+.41*Z)],[(0,1,2),(1,3,2),(2,3,4)],13,
              rng.uniform(.73,1.42),[(0.,0.),(1.,0.),(0.,.52),(1.,.52),(.5,1.)])
    return s.arrays()

@lru_cache(None)
def broad(seed,lod):
    """Beech and birch crowns. Each leader terminates in an irregular leaf mass."""
    spec=Model()
    rng=np.random.default_rng(seed+7514)
    crown=rng.uniform(.203,.284)
    lean=nz(float(seed)*2.3999)*rng.uniform(.018,.064)
    def tuft(center,radius,height,sub,light):
        v,f=sphere(sub)
        q=np.sign(v)*np.abs(v)**.684
        q=q*rng.uniform(.821,1.103,(len(v),1))
        q+=rng.normal(0.,.078,q.shape)
        P=center+q*np.array([radius,radius,height])
        P[:,:2]+=lean[:2]*P[:,2:]**2
        n=normalized(v*np.array([1.,1.,.72])+.97*(P-Z*.68)*np.array([3.,3.,1.4]))
        spec.add(P,n,f,11,light,[(a,b) for a,b in v[:,:2]])
    if lod==0:tuft(Z*.564,crown*1.22,.47,0,1.)
    elif lod==1:tuft(Z*.623,crown,.388,1,1.)
    else:
        sides=[0,0,8,13,28][lod]
        spec.tube([Z*(-.092),Z*.453,Z*.925+lean],[.014,.009,.002],3)
        tuft(Z*.572,crown*.845,.318,1,.74)
        sprays_pos=[];sprays_span=[];sprays_dir=[]
        for i in range(sides):
            az=i*2.39996+rng.uniform(-.35,.35)
            a=nz(az)
            z=(i+.28+rng.uniform(-.272,.6))/sides
            rad=crown*rng.uniform(.43,.731)*sqrt(1.-(z-.43)**2)
            center=Z*(.314+.527*z)+a*rad*(1.-z**2.28*.7)
            scale=rng.uniform(.439,.661)*(1.-z*.25)
            tuft(center,crown*scale,.141*scale+.05,int(lod>=3),rng.uniform(.79,1.13))
            if lod>=2:
                sprays_pos.append(center+lean*center[2]**2+a*crown*scale*.43+Z*.057)
                sprays_span.append(rng.uniform(.084,.142))
                sprays_dir.append(normalized(a+Z*(.45+z)))
            if lod==4:
                spec.tube([Z*(center[2]-.16),center],[.006,.002],3)
                for j in range(3):
                    offset=nz(az+(j-1)*.84)*crown*scale*.72+Z*rng.uniform(.048,.139)
                    tuft(center+offset,crown*.237,.062,0,rng.uniform(.78,1.17))
                    if j==1:
                        sprays_pos.append(center+offset+lean*center[2]**2+Z*.018)
                        sprays_span.append(rng.uniform(.053,.081))
                        sprays_dir.append(normalized(offset+Z*.1))
        from jungle import sprays
        sprays(spec,rng,np.array(sprays_pos),np.array(sprays_span),np.array(sprays_dir),[0,0,3,14,22][lod],1.195,tag=12)
    return spec.arrays()
