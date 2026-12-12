"""A small flight of geese over the evening water. All dimensions in metres."""
import numpy as np
from math import sin,cos,pi,tau
import moderngl as gl
from models import normalized,normals,ring_index,sphere

def goose():
    """Build the body, extended neck, bill, primary feathers and wing coverts."""
    coords=[];triangles=[];offset=0
    def add(pos,n,index,part,tone):
        nonlocal offset
        v=np.asarray(pos,dtype='f4').reshape(-1,3)
        table=np.empty((len(v),8),'f4')
        table[:,:3]=v;table[:,3:6]=np.asarray(n).reshape(-1,3)
        table[:,6]=part;table[:,7]=tone
        coords.append(table)
        triangles.append(np.asarray(index).reshape(-1,3)+offset)
        offset+=len(v)
    # Horizontal sections run from the pale rump to the head.
    cuts=[(-.354,.044,.032,.011),(-.303,.072,.062,.007),
          (-.197,.094,.084,.013),(-.057,.115,.111,.007),
          (.036,.113,.11,.004),(.136,.102,.098,.005),(.201,.071,.079,.019),
          (.246,.039,.043,.039),(.301,.031,.034,.05),(.387,.029,.03,.063),
          (.432,.032,.029,.071),(.459,.049,.043,.078),(.498,.045,.041,.08),
          (.531,.033,.031,.067),(.546,.026,.019,.062)]
    side=14
    phi=np.arange(side)*tau/side
    shell=np.vstack([np.column_stack((rad*np.cos(phi),np.full(side,y),h*np.sin(phi)+z)) for y,rad,h,z in cuts])
    i=ring_index(side,len(cuts))
    n=normals(shell,i)
    n*=np.sign(n[:,0:1]*shell[:,0:1]+1.e-9)
    tones=np.repeat([.71,.66,.42,.49,.42,.58,.68,.38,.26,.23,.211,.216,.22,.21,.23],side)
    add(shell,n,i,0,tones)
    v,i=sphere(2)
    add(v*np.array([.024,.051,.014])+[0.,.571,.061],v,i,2,.61)
    # A thin feathered fan acts as a tailplane. Individual feather shafts
    # curve from the wrist into the open fingers at the wingtip.
    def vane(base,end,width,part,tone):
        delta=end-base
        e=normalized(np.cross(delta,[0.,0.,1.]))*width
        v=np.asarray([base-e*.31,base+e*.31,base+delta*.544-e,
                      base+delta*.544+e,base+delta*.91-e*.48,base+delta*.91+e*.48,end])
        v[[2,3],2]+=.004
        add(v,np.tile([0.,0.,1.],(7,1)),[[0,1,2],[2,1,3],[2,3,4],[4,3,5],[4,5,6]],part,tone)
    for t in np.linspace(-1.,1.,11):
        vane(np.array([.028*t,-.248,.021]),np.array([.108*t,-.428+.039*t*t,.001]),.018,0,.41)
    for m in (-1,1):
        # Elliptical sections across the elbow, forearm and wrist.
        spans=[(.063,.114,-.208,.015),(.112,.118,-.209,.027),(.234,.089,-.213,.031),
               (.351,.101,-.201,.035),(.471,.134,-.163,.041),(.559,.116,-.127,.037),
               (.648,.079,-.108,.03),(.735,.031,-.103,.019),(.787,-.024,-.085,.016)]
        runs=[]
        for x,front,back,z in spans:
            chord=front-back
            y=(front+back)*.5
            z0=z+chord*(.028*np.cos(phi)+.066*np.sin(phi))
            runs.append(np.column_stack((np.full(side,m*x),y+.5*chord*np.cos(phi),z0)))
        main=np.vstack(runs)
        ind=ring_index(side,len(spans))
        norm=normals(main,ind)
        norm*=np.sign(np.tile(np.sin(phi)+.0001,len(spans))[:,None]*norm[:,2:3]+1.e-8)
        shade=np.repeat([.373,.408,.433,.487,.516,.366,.275,.198,.155],side)
        add(main,norm,ind,1,shade)
        for t in np.linspace(0.,1.,10):
            base=np.array([m*(.516+.125*t),.013+.059*t,.029])
            tip=np.array([m*(.638+.275*t**.8),-.183+.205*t-.027*t*t,.013-.021*t])
            vane(base,tip,.027,1,.142+.034*t)
        for t in np.linspace(0.,1.,14):
            base=np.array([m*(.129+.414*t),-.017,.031])
            tip=np.array([m*(.14+.476*t),-.242+.062*t,.012])
            vane(base,tip,.023,1,.297-.112*t)
        v,i=sphere(1)
        add(v*np.array([.007,.007,.007])+[m*.046,.487,.091],v,i,0,.043)
    return np.concatenate(coords),np.concatenate(triangles).astype('u4')

def flock():
    # A staggered double line. A second pair trails outside the upwash.
    members=[(0,0,0),(-3.2,3.8,.87),(-6.3,9.1,-.38),(-8.8,14.4,-1.13),(-13.1,20.2,-.89),
             (3.4,4.7,.41),(7.7,7.83,1.08),(11.8,10.43,1.93),(15.46,15.2,1.6),
             (19.87,18.3,.16),(16.4,27.28,-1.26),(13.2,29.3,-1.41)]
    rng=np.random.default_rng(35846)
    rows=[]
    for dx,back,dz in members:
        rows.append((dx,back,dz,rng.uniform(.873,1.14),
                     rng.uniform(0.,tau),rng.uniform(2.64,3.57),rng.uniform(0.,tau),rng.uniform(.83,1.14)))
    return np.array(rows,'f4')

class Flight:
    def __init__(self,w):
        self.w=w
        self.prog=w.prog('flight.frag','flight.vert')
        v,f=goose()
        members=flock()
        ctx=w.ctx
        self.n=len(members)
        self.vao=ctx.vertex_array(self.prog,[(ctx.buffer(v.tobytes()),'3f 3f 1f 1f','vertex','normal','part','value'),
            (ctx.buffer(members.tobytes()),'4f 4f/i','formation','cycle')],ctx.buffer(f.tobytes()),index_element_size=4)
    def draw(self):
        from world import setvals,settex
        w=self.w
        settex(self.prog,w.tex)
        setvals(self.prog,flightBase=(-732.68,-296.76,44.4),**w.common,**w.uniforms)
        self.vao.render(instances=self.n)
