"""Find rock boundaries under the moving surf, then emit the breaking spray."""
import numpy as np
import moderngl as gl
from score import CACHE

def coastline(w):
    # The signed distance field was made from the same seabed and submerged
    # boulders used by the renderer. Positive values are on the seaward side.
    dx=.1 if w.draft else .0625
    width,height=round(256/dx),round(384/dx)
    path=CACHE/f'tide-{w.inner.n}.bin'
    bed=np.memmap(path,mode='r',dtype='f2',offset=16,shape=(height,width,2))
    skip=3 if w.draft else 4
    m=round(119/dx)
    x0=round(56/dx);x1=round(188/dx)
    y0=round(190/dx)-m;y1=round(190/dx)+m
    stripe=bed[y0:y1:skip,x0:x1:skip,0].astype('f4')
    r,c=np.nonzero((stripe>0.)&(stripe<dx*(skip+.04)))
    i=skip*c+x0
    j=skip*r+y0
    x=(i+.5)*dx-86.;y=(j+.5)*dx-190.
    def g(di,dj):
        return bed[j+dj,i+di,0].astype('f4')
    k=round(.18/dx)
    sx=g(k,0)-g(-k,0)
    sy=g(0,k)-g(0,-k)
    s=np.maximum(.011,np.hypot(sx,sy))
    ux=sx/s;uy=sy/s
    # Project onto the contour, discarding the soft beach and reef interior.
    distance=g(0,0)-.052
    x=x-ux*distance;y=y-uy*distance
    k=round(.76/dx)
    xi=np.rint(i-k*ux).astype(int);yi=np.rint(j-k*uy).astype(int)
    hard=bed[yi,xi,1]>.171
    exposed=(abs(y)>42.)&hard&(s>.038)
    return np.column_stack((x,y,ux,uy))[exposed].astype('f4')

class Spindrift:
    def __init__(self,w):
        from world import info
        self.w=w
        self.prog=w.prog('spray.frag','spray.vert')
        self.amount=28 if w.draft else 68
        elements=coastline(w)
        self.n=len(elements)
        if not self.n:raise RuntimeError('No shoreline found for sea spray')
        buffer=w.ctx.buffer(elements.tobytes())
        self.vao=w.ctx.vertex_array(self.prog,[(buffer,'4f/i','source')])
        info('spray',self.n,'rock contacts')
        self.surface=w.prog('spray.frag','spume.vert')
        self.plume=w.ctx.vertex_array(self.surface,[])
        self.drops=19361 if w.draft else 50473
    def draw(self):
        from world import setvals,settex
        w=self.w;ctx=w.ctx
        settex(self.prog,w.tex)
        setvals(self.prog,**w.common,**w.uniforms)
        w.base.depth_mask=False
        ctx.enable(gl.BLEND | gl.PROGRAM_POINT_SIZE)
        ctx.blend_func=gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA
        self.vao.render(mode=gl.POINTS,vertices=self.amount,instances=self.n)
        settex(self.surface,w.tex)
        setvals(self.surface,**w.common,**w.uniforms)
        self.plume.render(mode=gl.POINTS,vertices=self.drops,instances=6)
        ctx.disable(gl.BLEND | gl.PROGRAM_POINT_SIZE)
        w.base.depth_mask=True
