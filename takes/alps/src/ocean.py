"""Three wind-wave bands, shore distance maps, and refracted-light splatting."""
import numpy as np
from scipy import fft
import cv2 as cv
import moderngl as gl
import hashlib
from pathlib import Path
from score import CACHE
from hydrology import streambed

class Band:
    def __init__(self,n,side,bearing,rms,L,seed):
        self.n=n;self.side=side
        rng=np.random.default_rng(seed)
        kx=2.*np.pi*fft.rfftfreq(n,side/n)[None,:]
        ky=2.*np.pi*fft.fftfreq(n,side/n)[:,None]
        k=np.maximum(.00001,np.hypot(kx,ky))
        wind=(np.cos(bearing)*kx+np.sin(bearing)*ky)/k
        P=np.exp(-1./(k*L)**2)*(.125+.875*wind**2.0)/k**4
        P*=np.exp(-(k*(side/n*.452))**2)
        self.w=np.sqrt(9.81*k*(1.+.00000741*k*k))*np.sign(wind)
        a=(rng.standard_normal(k.shape)+1j*rng.standard_normal(k.shape))*np.sqrt(P)
        a*=rms/(np.std(fft.irfft2(a))+1.e-14)
        self.coef=a.astype('complex64')
        self.w=self.w.astype('f4')
    def at(self,time):
        phi=self.w*float(-time)
        c=self.coef*(np.cos(phi)+np.sin(phi)*1j)
        h=fft.irfft2(c,workers=1)
        v=np.empty((*h.shape,4),'f4')
        v[:,:,0]=h
        for chan,axis in [(1,1),(2,0)]:
            v[:,:,chan]=(np.roll(h,-1,axis=axis)-np.roll(h,1,axis=axis))*(.5*self.n/self.side)
        v[:,:,3]=0.
        return v

class Ocean:
    def __init__(self,w):
        from world import clamp,info
        cv.setNumThreads(2)
        ctx=w.ctx
        self.w=w
        self.n=256 if w.draft else 512
        self.specs=[('swell',100.,3.309,.081,2.81),('chopWave',17.,2.83,.0124,.348),('rippleWave',3.65,3.35,.0021,.068)]
        self.bands=[]
        for i,(name,side,angle,rms,scale) in enumerate(self.specs):
            self.bands.append(Band(self.n,side,angle,rms,scale,i+652))
            w.tex[name]=ctx.texture((self.n,self.n),4,dtype='f2')
            w.tex[name].filter=(gl.LINEAR,gl.LINEAR)
        self.lastT=-1.
        self.copy=w.target(w.size)
        self.bed()
        self.j,self.i=np.mgrid[0:self.n,0:self.n].astype('f4')
    def bed(self):
        from world import clamp,info
        w=self.w;ctx=w.ctx
        h=hashlib.sha256((w.inner.signature+Path(__file__).read_text(encoding="utf-8")).encode())
        for name,rows in w.grove.instances:
            if name=='rock':h.update(rows.tobytes())
        sig=h.hexdigest()[:16].encode()
        dx=.1 if w.draft else .0625
        n=round(256/dx);m=round(384/dx)
        path=CACHE/f'tide-{w.inner.n}.bin'
        if path.exists() and path.stat().st_size==16+n*m*4:
            with open(path,'rb') as f:
                if f.read(16)==sig:
                    w.tex['tidepool']=clamp(ctx.texture((n,m),2,f.read(),dtype='f2'))
                    return
        info('rock pools')
        z,x,y=streambed(w,dx,n,m,-86.,-190.)
        land=(z<.047).astype('u1')
        reach=cv.distanceTransform(land,cv.DIST_L2,5)*dx-cv.distanceTransform(1-land,cv.DIST_L2,5)*dx
        data=np.stack((reach,np.clip(z,-32.,13.)),-1).astype('f2').tobytes()
        with open(path,'wb') as file:
            file.write(sig);file.write(data)
        w.tex['tidepool']=clamp(ctx.texture((n,m),2,data,dtype='f2'))
    def step(self,t):
        w=self.w
        # The same time step can be used for repeated static samples.
        if self.lastT==t:return
        self.lastT=t
        for band,spec in zip(self.bands,self.specs):
            data=band.at(t)
            if spec[0]=='chopWave':
                # Project an array of parallel rays through the animated normal field.
                # A higher density of rays gives the bright moving filaments on the bed.
                N=self.n
                ix=np.round(self.i-.81*N/spec[1]*data[:,:,1]).astype('i4')&(N-1)
                iy=np.round(self.j-.81*N/spec[1]*data[:,:,2]).astype('i4')&(N-1)
                hits=np.bincount((ix+N*iy).ravel(),minlength=N*N).reshape(N,N).astype('f4')
                pad=6
                b=cv.GaussianBlur(np.pad(hits,pad,mode='wrap'),(9,9),.91)[pad:-pad,pad:-pad]
                data[:,:,3]=np.clip(b,0.,4.)
            tex=w.tex[spec[0]]
            tex.write(data.astype('f2').tobytes())
            tex.build_mipmaps(0,6)
    def capture(self,time):
        self.step(time)
        self.w.ctx.copy_framebuffer(self.copy,self.w.base)
        self.w.base.use()
        return dict(sceneDry=self.copy.color_attachments[0],dryDepth=self.copy.depth_attachment)
