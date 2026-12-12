"""Elevation and flight path plots, sampled from the 3D worlds."""
import numpy as np
from shots import *
from score import *
from PIL import Image,ImageDraw
import sys
BOUNDS={'alps':(-2600,-3400,2850,3790),'dusk':(-2100,-1980,1870,2590),'winter':(-163,-192,140,164),'cove':(-120,-193,120,125)}
def grid(name):
    for n in (6144,3072):
        path=CACHE/f'{name}-dom-{n}-0.bin'
        if path.exists():return np.memmap(path,dtype='f4',mode='r',offset=16,shape=(n,n))
def side(name):
    return 768. if name in ('winter','cove') else 12288.
def sample(name,x,y):
    a=grid(name);n=len(a);scale=n/side(name)
    return a[(n*.5+np.asarray(y)*scale).astype(int),(n*.5+np.asarray(x)*scale).astype(int)]
def route(name):
    a=grid(name);d=side(name)
    x0,y0,x1,y1=BOUNDS[name]
    h=990;w=int(h*(x1-x0)/(y1-y0))
    y=np.linspace(y1,y0,h)
    x=np.linspace(x0,x1,w)
    z=sample(name,x[None,:],y[:,None])
    v=1.-np.exp(-np.maximum(0,z)/(float(z.max())*.425))
    gy,gx=np.gradient(z)
    l=(.67+.29*np.tanh((gy*.59+gx)*h/(y1-y0)))
    c=np.stack((51.+156*v,74.+143*v,32.+184*v),2)*l[:,:,None]
    c[z<0]=[23,77,132]
    im=Image.fromarray(np.uint8(c))
    p=ImageDraw.Draw(im,'RGBA')
    def at(x,y):return round((x-x0)/(x1-x0)*w),round((y1-y)/(y1-y0)*h)
    tick=25 if d==768. else 250
    for i in np.arange((x0//tick)*tick,x1,tick):
        xx=at(i,0)[0];p.line((xx,0,xx,h),(246,247,237,39))
        p.text((xx+1,19),str(i),(255,255,255,236))
    for j in np.arange((y0//tick)*tick,y1,tick):
        yy=at(0,j)[1];p.line((0,yy,w,yy),(246,247,237,39));p.text((6,yy),str(j),(250,252,238,235))
    for i,name2 in enumerate(LOCATIONS):
        if name!=name2:continue
        color=['#faff2f','#ff727c','#59f6b6','#c7a6ff'][i%4]
        path=[camera(i,u) for u in np.linspace(0.,1.,51)]
        pts=[at(*c.pos[:2]) for c in path]
        p.line(pts,fill=color,width=3)
        p.text(pts[0],str(i),fill=color)
        for j in range(0,len(path),10):
            c=path[j]
            yaw=radians(c.yaw)
            x,y=pts[j]
            p.ellipse((x-3,y-3,x+3,y+3),fill=color)
            p.line((x,y,x+64*sin(yaw),y-64*cos(yaw)),fill=color,width=1)
    im.save(ROOT/'proof'/f'{name}-survey.png')
if __name__=='__main__':
    for name in sys.argv[1:]:route(name)
