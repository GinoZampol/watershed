"""Jointed outcrops, reefs and a topographic survey under the surf."""
import itertools
from functools import lru_cache
import numpy as np
from models import Model,normalized,normals,rock

@lru_cache(None)
def basalt(seed,lod):
    # Crystal-like joint planes in a cooled lava flow. Each face is built from
    # the ordered, valid triple intersections with the other half-spaces.
    rng=np.random.default_rng(74471+seed)
    sides=rng.integers(5,8)
    angles=np.arange(sides)*np.pi*2./sides+rng.uniform(-.305,.31,sides)+rng.random()
    blades=np.column_stack([np.cos(angles),np.sin(angles),rng.uniform(-.165,.185,sides)])
    ends=np.array([[rng.uniform(-.38,.42),rng.uniform(-.42,.51),1.],
                   [rng.uniform(-.21,.26),rng.uniform(-.26,.19),-1.]])
    azimuth=rng.uniform(0.,2*np.pi,8)
    chips=np.column_stack([np.cos(azimuth),np.sin(azimuth),rng.uniform(.24,1.51,8)])
    chips[-3:,2]*=-1.
    planes=normalized(np.vstack([blades,ends,chips]))
    offsets=np.r_[rng.uniform(.63,.91,sides),[.97,.94],rng.uniform(.773,1.173,len(chips))]
    combos=np.array(list(itertools.combinations(range(len(planes)),3)))
    combos=combos[abs(np.linalg.det(planes[combos]))>1.e-7]
    vertices=np.linalg.solve(planes[combos],offsets[combos,None])[:,:,0]
    keep=(vertices@planes.T-offsets).max(axis=1)<.00001
    vertices=vertices[keep]
    faces=[]; points=list(vertices)
    for i,axis in enumerate(planes):
        ids=np.flatnonzero(abs(vertices@axis-offsets[i])<.00001)
        if len(ids)<3:continue
        origin=vertices[ids].mean(axis=0)
        ref=normalized(vertices[ids[0]]-origin)
        cross=np.cross(axis,ref)
        q=vertices[ids]-origin
        ring=ids[np.argsort(np.arctan2(q@cross,q@ref))]
        center=len(points)
        points.append(origin)
        faces.extend((center,int(a),int(b)) for a,b in zip(ring,np.roll(ring,-1)))
    p=np.asarray(points)
    f=np.array(faces,'i4')
    for _ in range(max(0,lod-1)):
        tri=f[:,[0,1,1,2,2,0]].reshape(-1,2)
        edges,mapping=np.unique(np.sort(tri,axis=-1),axis=0,return_inverse=True)
        a,b,c=f.T
        s,t,u=mapping.reshape(-1,3).T+len(p)
        p=np.concatenate([p,p[edges].mean(axis=1)])
        f=np.vstack([np.column_stack(q) for q in [(a,s,u),(s,b,t),(t,c,u),(u,s,t)]])
    # Round off the sun-catching rims while preserving broad, flat fractures.
    distances=p@planes.T-offsets
    profile=np.log(np.exp(34.*distances).sum(axis=1))/34.
    p*=1.-np.maximum(profile,0.)[:,None]
    # The grain has a three-dimensional correlation length. Sampling the
    # same field at all detail levels keeps ridges aligned with the waterline.
    noise=np.random.default_rng(seed+31471).uniform(-1.,1.,(32,32,32))
    rough=np.zeros(len(p))
    for scale,gain in ((1.86,.091),(4.1,.059),(8.62,.026),(16.41,.0087)):
        # Keep the distribution of column proportions deterministic.
        offset=rng.normal(size=3)*1.83+rng.uniform(-3.,3.)
        sample=p*scale+offset
        cell=np.floor(sample).astype('i4')
        delta=sample-cell
        fade=delta*delta*(3.-2.*delta)
        for corner in itertools.product((0,1),repeat=3):
            weight=np.prod(np.where(corner,fade,1.-fade),axis=1)
            rough+=noise[tuple(((cell+corner)%32).T)]*gain*weight
    p*=1.+rough[:,None]
    p[:,1]*=rng.uniform(.38,.72)
    p[:,2]*=rng.uniform(.617,1.34)
    p[:,0]+=.257*p[:,2]
    p[:,1]-=.164*p[:,2]
    n=normals(p,f)
    flat=normalized(np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]))
    smooth=normalized(.607*flat[:,None,:]+.393*n[f])
    m=Model()
    m.add(p[f],smooth.reshape(-1,3),np.arange(f.size),3,1.,uv=(2.,.5))
    return m.arrays()

def ledges(w):
    from grove import smooth,lattice,grade,pack,noise,sat
    field=w.inner
    rng=np.random.default_rng(895301)
    r=rng.random
    lut=rng.uniform(-1.,1.,(256,256)).astype('f4')
    # Intersect bands of tilted, broken rock with both promontories. The
    # alignment varies slowly over connected outcrops and skerries.
    for pitch,scale in ((2.18,1.0),(.831,.342)):
        x,y=lattice(-31.,113.,-125.,131.,pitch,rng)
        z=field.sample(x,y)
        use=(z>-.84*scale)&(z<21.)&(abs(y)>42.)
        x=x[use];y=y[use];z=z[use]
        def f(step):return noise(x,y,step,lut)
        slope=grade(field,x,y,.791*scale)
        heading=-.47+.442*f(24.)+.143*f(5.)+.193*(r(len(x))-.5)
        shoulder=smooth(39.,63.,abs(y)+3.*f(14.))
        turn=smooth(-15.,12.,x)
        band=np.sin(.978*y+.413*x+1.67*f(6.43)+2.05*f(17.))
        ridge=smooth(-.32,.578,.32*band+.563*f(5.71)+.491*f(15.7)+.21*f(2.4))
        cliff=smooth(.933,.583,slope)
        fan=smooth(4.01,.231,z)*smooth(-.84,.186,z)
        fuel=shoulder*turn*(.189+.429*cliff+.21*fan)
        place=(r(len(x))<fuel*(.183+.84*ridge))
        h=scale*(.89+1.89*r(len(x))**1.72)*(.471+.633*ridge+.279*cliff)
        # Much of each block is below grade, as the columns are rooted in
        # the same tilted joint system as the underlying sea cliff.
        sink=h*(.387+.248*r(len(x))+.08*cliff)
        width=.71+.737*r(len(x))+.32*cliff
        width*=1.-.172*smooth(1.69,3.52,h)
        warmth=sat(.461+.341*f(4.77)+.114*ridge+.26*(r(len(x))-.5))
        yield 'basalt',pack(x,y,z-sink,h,heading,width,.669+.544*r(len(x)),warmth)[place]
    x,y=lattice(-14.,94.,-79.,87.,.717,rng)
    z=field.sample(x,y)
    ok=(z< -1.7)&(z> -10.6)
    x=x[ok];y=y[ok];z=z[ok]
    def f(step):return noise(x,y,step,lut)
    growth=smooth(-.15,.594,.521*f(17.)+.487*f(7.7)+.276*f(3.43)+.206*f(1.43))
    zones=smooth(-1.83,-4.21,z)*smooth(-10.2,-6.4,z)
    place=r(len(x))<.493*growth*zones
    size=.221+1.21*r(len(x))**2.23
    size*=.6+.591*growth
    heading=.42+.794*f(12.81)+.67*(r(len(x))-.5)
    yield 'basalt',pack(x,y,z-.188*size,size,heading,.89+.82*r(len(x)),.437+.782*r(len(x)),r(len(x)))[place]

def survey(w,n,m):
    """Render the exposed top of each rock, with the same seed as the film."""
    import moderngl as gl
    from world import settex,setvals
    ctx=w.ctx
    depth=ctx.depth_texture((n,m))
    fb=ctx.framebuffer([],depth)
    land=w.prog('bathymetry.frag')
    rock_pass=w.prog('bathymetry.frag','bathymetry.vert','#define ROCK_CAP')
    fb.use()
    fb.clear(depth=0.)
    ctx.disable(gl.CULL_FACE|gl.BLEND)
    ctx.enable(gl.DEPTH_TEST)
    ctx.depth_func='>'
    settex(land,w.tex)
    setvals(land,**w.common)
    vao=ctx.vertex_array(land,[])
    vao.render(mode=gl.TRIANGLES,vertices=3)
    vao.release()
    ctx.finish()
    for name,rows in w.grove.instances:
        if name not in ('rock','basalt'):continue
        count=9 if name=='basalt' else 6
        for i in range(count):
            take=rows[i::count]
            ok=(take[:,2]-1.71*take[:,3]<1.6)&(take[:,3]>.063)
            take=take[ok]
            if not len(take):continue
            for high in (0,1):
                group=take[(take[:,3]>.413)==high]
                if not len(group):continue
                vertices,triangles=(rock if name=='rock' else basalt)(i,2+high)
                buf=ctx.buffer(vertices[:,:3].copy().tobytes())
                idx=ctx.buffer(triangles.tobytes())
                inst=ctx.buffer(group.tobytes())
                v=ctx.vertex_array(rock_pass,[(buf,'3f','local'),(inst,'4f 2f 8x/i','plant','seed')],idx)
                v.render(instances=len(group))
                for a in (v,buf,idx,inst):a.release()
    ctx.finish()
    ctx.disable(gl.DEPTH_TEST)
    z=np.frombuffer(depth.read(),dtype='f4').reshape((m,n)).copy()
    z*=128.
    z-=64.
    for a in (fb,land,rock_pass,depth):a.release()
    if not (z.min()<-9. and z.max()>9. and np.isfinite(z).all() and ctx.error=='GL_NO_ERROR'):
        raise RuntimeError('No valid survey under the surf')
    return z
