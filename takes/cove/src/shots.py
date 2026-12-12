"""Camera choreography in metres, Z up. Yaw from due north, pitch from horizontal."""
from dataclasses import dataclass
import numpy as np
from math import sin,cos,tan,radians,atan2,hypot,exp
from score import FRAMES, LOCATIONS, FPS
from scipy.interpolate import CubicSpline

# Time the low pass separately from its curve through space. The first
# frames carry the pace of the outgoing beach shot. The flock crosses the
# frame edge at 1953, then the sun clears it one beat later.
lift_clock=CubicSpline(
    [0.,.043,.115,.207,.30,.45,.62,.83,1.],
    [0.,.027,.112,.214,.293,.420,.592,.824,1.],
    bc_type=((1,.415),(1,.99)))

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
    if shot==1:
        x=1697.-685.*u-47.*a
        y=-815.+1570.*u+69.*a
        z=909.+413.*u-36.*a
        heading=np.degrees(atan2(1385.-x,1948.-y))
        pitch=np.degrees(atan2(1660.-z,hypot(1385.-x,1948.-y)))-20.32+.92*a
        return Camera((x,y,z),heading-14.4+.9*a,pitch,-6.8*a,83.)
    if shot==2:
        return Camera((-218.+1091.*u,-3109.+596.*u+62.*a,2144.-353.*u),13.3-20.1*u,-26.91+2.35*u,-1.95*a,82.)
    if shot==3:
        v=1.-(1.-u)*(1.-.682*u)
        r=.27*u+.73*(.5-.5*cos(np.pi*u))
        return Camera((-472.+246.*v+109.*a,-1230.+1376.*v,683.-561.*v),23.-50.*r+2.6*a,-21.-15.4*r,8.35*a-1.6*sin(2*np.pi*u),84.)
    if shot==4:
        return Camera((48.-34.*u+4.4*a,-132.+113.*u,35.5-9.5*u+3.*a),-14.5-19.5*u,-33.5-1.5*u,5.*a,82)
    if shot==5:return Camera((5.+1.*u,-51.+108.*u,104.+29.*u),-42.+29.*u,-82.-5.*u,2.*a,79)
    if shot==6:
        # The north-west shoreline follows the same diagonal as the cove.
        # Release the roll as the glint comes clear of the wooded ridge.
        u=float(lift_clock(u))
        a=sin(np.pi*u)
        v=1.-(1.-u)**3*(1.+2.39*u)
        lift=.197*u+.803*(1.-(1.-u)**3*(1.+3.*u))
        yaw=-20.8+33.8*v+11.78*a*a
        bank=-6.43*a-4.29*sin(2.*np.pi*u)
        travel=u-.067*sin(2.*np.pi*u)
        bend=sin(np.pi*travel)
        return Camera((-968.+242.*travel-19.*bend,-657.+343.*travel,138.-84.*u-16.6*a),yaw,-64.7+60.6*lift,bank,70.)
    if shot==7:
        v=u+.127*a-.062*sin(2*np.pi*u)
        return Camera((-411.+398.*v,-1880.+674.*v,580.+173.*v),11.78-10.78*v,-6.29+.54*v-1.52*a,-.8*a,77.)
def framecam(shot,f):
    return camera(shot,(f-FRAMES[shot])/(FRAMES[shot+1]-FRAMES[shot]))
