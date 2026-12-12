"""Inverse transforms at camera sample times, then focused sunlight on four planes."""
import numpy as np
import moderngl as gl

class Spectra:
    def __init__(self,w,n,bands,specs):
        ctx=w.ctx
        self.ctx=ctx
        self.n=n
        if n not in (256,512,1024):raise ValueError('Choose a power-of-two ocean grid')
        size=(n,n)
        defs='#define COUNT %d\n#define BITS %d'%(n,n.bit_length()-1)
        self.transform=w.compute('spectrum.comp',defs)
        self.normals=w.compute('sea_normal.comp')
        self.deposit=w.compute('irradiance.comp')
        self.focus=w.compute('focus.comp')
        self.inputs=[]
        for band,spec in zip(bands,specs):
            channels=np.stack((band.coef.real,band.coef.imag,band.w,np.zeros_like(band.w)),axis=-1).astype('f4')
            tex=ctx.texture((n//2+1,n),4,channels.tobytes(),dtype='f4')
            self.inputs.append((tex,w.tex[spec[0]],spec[1]))
        self.rows=ctx.texture(size,2,dtype='f4')
        self.spatial=ctx.texture(size,2,dtype='f4')
        self.energy=ctx.texture((4*n,n),1,dtype='u4')
        self.intermediate=ctx.texture(size,4,dtype='f2')
        w.tex['focusPlane']=self.field=ctx.texture(size,4,dtype='f2')
        self.transform['initial']=0
        self.transform['rows']=1
        self.normals['elevations']=0
        self.deposit['sea']=0
        self.deposit['sun']=tuple(w.sun)
        self.deposit['scale']=n/float(specs[1][1])
        self.focus['rowBlur']=0
        # A solar disk spans about 0.53 degrees. Additional scatter comes
        # from capillary waves finer than the transported chop spectrum.
        depths=np.array([.68,1.52,3.15,6.6])
        sigma=np.hypot(.625,depths*.0072*n/float(specs[1][1]))
        self.focus['inverseVariance']=tuple(.5/sigma**2)
    def step(self,time):
        n=self.n;ctx=self.ctx
        self.transform['time']=float(time)
        for k,(seed,output,period) in enumerate(self.inputs):
            # Two passes, each transposed into the next input.
            seed.use(0)
            self.spatial.use(1)
            self.transform['axis']=0
            self.rows.bind_to_image(0,read=False,write=True)
            self.transform.run(n)
            ctx.memory_barrier()
            self.rows.use(1)
            self.transform['axis']=1
            self.spatial.bind_to_image(0,read=False,write=True)
            self.transform.run(n)
            ctx.memory_barrier()
            self.spatial.use(0)
            output.bind_to_image(0,read=False,write=True)
            self.normals['slopeScale']=.5*n/period
            self.normals.run(n//8,n//8)
            ctx.memory_barrier()
            output.build_mipmaps(0,6)
            if k!=1:continue
            self.energy.bind_to_image(0,read=True,write=True)
            output.use(0)
            for clear in (1,0):
                self.deposit['clearFirst']=clear
                self.deposit.run(n//8,n//8)
                ctx.memory_barrier()
            for axis,target in enumerate((self.intermediate,self.field)):
                (self.intermediate if axis==1 else output).use(0)
                self.focus['axis']=axis
                target.bind_to_image(1,read=False,write=True)
                self.focus.run(n//8,n//8)
                ctx.memory_barrier()
            self.field.build_mipmaps(0,6)
