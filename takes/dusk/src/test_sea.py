"""Cross-check the optical simulation against a CPU transform and flux integral."""
import os
for key in ('OPENBLAS_NUM_THREADS','MKL_NUM_THREADS','NUMEXPR_NUM_THREADS','OMP_NUM_THREADS'):os.environ[key]='1'
from world import World,unit,gl,CONFIG
from ocean import Band
from sea_fft import Spectra
import time
import numpy as np

def verify(n):
    w=World.__new__(World)
    w.name='cove'
    w.ctx=ctx=gl.create_standalone_context(require=450)
    w.sun=unit(CONFIG['cove'][2])
    specs=[('swell',100.,3.309,.081,2.81),('chopWave',17.,2.83,.0124,.348),('rippleWave',3.65,3.35,.0021,.068)]
    bands=[Band(n,*s[1:],i+652) for i,s in enumerate(specs)]
    w.tex={name:ctx.texture((n,n),4,dtype='f2') for name,*args in specs}
    sea=Spectra(w,n,bands,specs)
    for t in (20.63916,28.14513):
        before=time.monotonic()
        sea.step(t);ctx.finish()
        elapsed=time.monotonic()-before
        print(n,t,round(elapsed*1000,3),'ms',ctx.error)
        for band,spec in zip(bands,specs):
            result=np.frombuffer(w.tex[spec[0]].read(),dtype='f2').reshape(n,n,4).astype('f4')[:,:,:3]
            expect=band.at(t)[:,:,:3]
            diff=np.sqrt(np.mean(np.square(expect-result),axis=(0,1)))/np.std(expect,axis=(0,1))
            print(spec[0],'relative rms',np.round(diff,6))
            assert np.max(diff)<.003,'Fourier transform discrepancy'
        raw=np.frombuffer(sea.energy.read(),dtype='u4').reshape(n,4,n)
        flux=raw.sum(axis=(0,2))/(16384.*n*n)
        caustics=np.frombuffer(sea.field.read(),dtype='f2').reshape(n,n,4).astype('f4')
        mean=np.mean(caustics,axis=(0,1));dev=np.std(caustics,axis=(0,1))
        print('incident',np.round(flux,6),'received',np.round(mean,4),'deviation',np.round(dev,3))
        assert np.all(np.abs(flux-1.)<.003)
        assert np.all(np.abs(mean-1.)<.021) and np.all(dev>.035)
    ctx.release()
if __name__=='__main__':
    for n in (256,512):verify(n)
