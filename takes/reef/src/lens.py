"""Linear-light camera exposure, subframe sampling and optical finish."""
from shots import *
from world import clamp,info,setvals,settex
import moderngl as gl
import time as tm
from functools import lru_cache

# The top-down reef and two evening shots have very different projected
# velocities. Each Latin hypercube minimizes spectral error integrated over
# ground velocities sampled along its trajectory. For the evening shots a
# second term optimizes reflections at the center of each triplet.
# Every coordinate is used once per frame. Row index is the shutter time.
APERTURE={
    (5,36):(
        [24,4,28,8,25,0,23,19,9,17,10,13,30,35,32,3,1,14,
         29,15,27,12,22,31,26,6,11,2,18,21,16,33,5,7,34,20],
        [24,12,14,28,6,1,30,18,17,9,33,0,16,31,7,29,15,26,
         2,19,35,11,3,27,20,8,34,23,25,13,4,22,5,21,10,32]),
    (6,54):(
        [7,43,35,20,21,3,47,13,38,32,45,5,25,27,11,50,16,0,42,36,41,18,39,22,17,4,52,
         30,44,23,31,10,15,1,48,40,28,26,2,46,24,8,29,9,49,51,33,37,14,34,19,12,6,53],
        [6,34,7,52,29,30,23,10,48,25,8,51,5,46,35,44,28,17,33,19,0,21,49,12,47,18,27,
         32,13,2,40,45,24,4,36,20,50,16,41,9,39,26,15,11,53,14,3,42,43,31,22,1,38,37]),
    (7,42):(
        [12,27,10,32,21,37,41,4,20,1,33,18,17,9,28,7,38,40,15,5,29,
         16,24,25,39,6,14,35,22,31,26,19,0,3,36,11,8,34,2,30,13,23],
        [25,28,4,12,11,35,20,19,39,33,7,22,2,37,26,18,30,10,32,6,5,
         15,21,41,0,27,8,24,1,38,16,34,14,40,17,31,23,36,3,9,13,29])
}

@lru_cache(None)
def strata(n,shot=None):
    if n<=1:return [(0.,0.,0.)]
    # Stable, stratified 3D pattern over pixel area and exposure interval.
    root=np.arange(n,dtype=float)
    t=(root+.5)/n-.5
    if (shot,n) in APERTURE:
        x,y=APERTURE[shot,n]
        return tuple(zip(t,t[x],t[y]))
    import math
    def choose(val):
        return min([i for i in range(1,n) if math.gcd(i,n)==1],key=lambda q:abs(q/n-val))
    k=choose(.41421356);j=choose(.75487767)
    if n==8:k,j=3,7
    if n==12:k,j=5,7
    if n==16:k,j=7,11
    if n==24:k,j=11,17
    x=t[(root.astype(int)*k+n//5)%n]
    y=t[(root.astype(int)*j+n//7)%n]
    if n==8:
        x=t[[4,1,7,3,6,0,5,2]];y=t[[1,5,4,7,0,2,6,3]]
    if n==12:
        x=t[[9,1,6,4,11,0,8,2,7,3,10,5]];y=t[[3,5,11,0,7,9,1,8,4,2,10,6]]
    if n>=8:
        # Pick an evenly spaced Latin hypercube with no alignment along
        # primary screen or motion directions. Reuse it to keep static detail stable.
        rng=np.random.default_rng(8321+n)
        i,j=np.triu_indices(n,1)
        def torus(a):
            b=abs(a[...,i]-a[...,j])
            return np.minimum(b,1.-b)**2
        et=torus(t)
        best=np.inf
        for block in range(10):
            rx=t[np.argsort(rng.random((256,n)),axis=1)]
            ry=t[np.argsort(rng.random((256,n)),axis=1)]
            ex=torus(rx);ey=torus(ry)
            score=(.065/(.003+ex+ey)**2+.017/(.003+ex+et)**2+.017/(.003+ey+et)**2+
                   1./(.004+ex+ey+et)**2).sum(axis=-1)
            k=np.argmin(score)
            if score[k]<best:
                best=score[k];x=rx[k].copy();y=ry[k].copy()
    return tuple(zip(t,x,y))

class Film:
    def __init__(self,w):
        self.w=w;ctx=w.ctx
        for name in ('gather','blur'):
            p=w.prog(name+'.frag')
            w.passes[name]=(p,ctx.vertex_array(p,[]))
        def make(size):
            c=clamp(ctx.texture(size,4,dtype='f2'))
            return ctx.framebuffer([c])
        self.sum=ctx.framebuffer([clamp(ctx.texture(w.size,4,dtype='f4'))]) if w.master else make(w.size)
        self.pyramid=[make((max(2,w.width>>n),max(2,w.height>>n))) for n in range(1,8)]
    def post(self,img,f=0):
        w=self.w;ctx=w.ctx
        layers={}
        prev=img
        for n,target in enumerate(self.pyramid):
            target.use()
            w.quad('blur',dict(level=prev),dict(first=int(n==0)))
            prev=target.color_attachments[0]
            layers['blur'+chr(65+n)]=prev
        w.out.use()
        gain=w.gain
        if w.name=='dusk' and w.shot==6:
            # Expose for the shaded forest, then close the iris as the camera tilts up.
            u=(f+.5-FRAMES[6])/(FRAMES[7]-FRAMES[6])
            a=max(0.,min(1.,(u-.07)/.582))
            gain*=2.**(1.11*(1.-a*a*(3.-2.*a)))
        w.quad('post',dict(sourceImg=img,**layers),dict(gain=gain,frameIndex=round(f)))
        return w.out.read(components=3,alignment=1,dtype=w.precision)
    def frame(self,shot,f,samples=8,shutter=.48,pace=None,mirror_group=1):
        w=self.w;ctx=w.ctx
        w.prepare(shot)
        self.sum.clear()
        points=strata(samples,shot)
        # A rough lake resolves the reflected environment more coarsely
        # than the primary view. Recenter its render within each exposure group.
        groups=tuple(points[i:i+mirror_group] for i in range(0,len(points),mirror_group))
        for g in groups:
          for k,(dt,x,y) in enumerate(sorted(g,key=lambda p:abs(p[0]-.5*(g[-1][0]+g[0][0])))):
            start=tm.perf_counter()
            when=f+.5+shutter*dt
            c=framecam(shot,when)
            img=w.draw(c,when/FPS,offset=(x,y),mirrorView=k==0)
            self.sum.use()
            ctx.enable(gl.BLEND);ctx.blend_func=gl.ONE,gl.ONE
            w.quad('gather',dict(capture=img),dict(weight=1./samples))
            ctx.disable(gl.BLEND)
            if pace is not None:
                ctx.finish()
                if ctx.error!='GL_NO_ERROR':raise RuntimeError('OpenGL failure in exposure')
                pace(tm.perf_counter()-start)
        return self.post(self.sum.color_attachments[0],f)
