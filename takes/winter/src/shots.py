"""Camera choreography in metres, Z up. Yaw from due north, pitch from horizontal."""
from dataclasses import dataclass
import numpy as np
from math import sin,cos,tan,radians,atan2,hypot,exp
from score import FRAMES, LOCATIONS, FPS

def unit(v):
    x=np.array(v,dtype='f8')
    return x/np.linalg.norm(x)

def look(pos,at,roll,fov):
    x,y,z=np.subtract(at,pos)
    return Camera(pos,np.degrees(atan2(x,y)),np.degrees(atan2(z,hypot(x,y))),roll,fov)

@dataclass
class Camera:
    pos: tuple
    yaw: float
    pitch: float
    bank: float
    hfov: float
    def system(self,aspect=16/9,mirror=False):
        y,p,r,f=map(radians,(self.yaw,self.pitch,self.bank,self.hfov))
        d=np.array([sin(y)*cos(p),cos(y)*cos(p),sin(p)])
        rt=np.array([cos(y),-sin(y),0.])
        up=np.cross(rt,d)
        sign=np.array([1.,1.,-1. if mirror else 1.])
        return dict(eye=np.asarray(self.pos)*sign,camRight=(cos(r)*rt+sin(r)*up)*sign,
            camUp=(cos(r)*up-sin(r)*rt)*sign,camDir=d*sign,lens=np.array([1.,aspect])/tan(f*.5),reflected=int(mirror))

def camera(shot,u):
    a=sin(np.pi*u)
    if shot==0:
        return Camera((-102.+112.*u-8.5*a,-118.+105.*u+4.*a,143.-89.*u),93.-58.*u+1.6*a,-59.+15.*u-4.*a,6.*a-3.*sin(2*np.pi*u),78.)
    if shot==1:return look((1720.-688*u,-958+1030*u,1210+140*u),(810-240*u,1290+376*u,720-80*u),-5.*a,83)
    if shot==2:return Camera((-54.+807*u,-3020.+461*u,2072.-296*u),10.2-15.5*u,-25.1+.5*a,-1.7*a,82)
    if shot==3:return look((-264.+218*u,-1090.+485*u,536.-361*u),(80,180,90.),-5.*a,84)
    if shot==4:return Camera((40.-26.*u+6.*a,-136.+117.*u,33.-7.*u+3.*a),-19.-15.*u,-31.-4.*u,5.*a,82)
    if shot==5:return Camera((5.+1.*u,-51.+108.*u,104.+29.*u),-42.+29.*u,-82.-5.*u,2.*a,79)
    if shot==6:
        v=.35*u+.65*(.5-.5*cos(np.pi*u))
        return Camera((-1028.+293.*u-14.*a,-764.+374.*u,87.-33.*u-12.*a),28.2-15.2*v,-25.5+21.4*v,4.9*a,70.)
    if shot==7:
        v=u+.127*a-.062*sin(2*np.pi*u)
        return Camera((-281.+268.*v,-1817.+611.*v,594.+159.*v),2.6-1.6*v,-13.1+6.9*v,-.8*a,77.)
def framecam(shot,f):
    return camera(shot,(f-FRAMES[shot])/(FRAMES[shot+1]-FRAMES[shot]))
