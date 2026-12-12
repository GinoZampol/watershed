"""Paired exposures to verify that an optional depth prepass preserves every pixel."""
import os
for key in ('OPENBLAS_NUM_THREADS','MKL_NUM_THREADS','NUMEXPR_NUM_THREADS','OMP_NUM_THREADS'):
    os.environ[key]='1'
os.environ['FOREST_Z']='1'
from lens import *
from world import World
from pathlib import Path
from PIL import Image
import argparse
from score import ROOT
from render import safe
def probe(shot,width=3840,us=(.23,.54,.79)):
    safe(True)
    w=World(LOCATIONS[shot],width,False)
    cam=Film(w)
    w.prepare(shot)
    if not w.grove.prepass:raise RuntimeError('No prepass for this location')
    tally={True:[],False:[]}
    for i,u in enumerate(us):
        refs={}
        for pre in ([False,True] if i%2==0 else [True,False]):
            safe()
            w.grove.prepass=pre
            start=tm.perf_counter()
            f=round(FRAMES[shot]*(1-u)+(FRAMES[shot+1]-1)*u)
            buf=cam.frame(shot,f,1,0.)
            w.ctx.finish()
            dt=tm.perf_counter()-start
            if i>0:tally[pre].append(dt)
            info(shot,u,'prepass',pre,'sec',round(dt,3),w.ctx.error)
            refs[pre]=np.frombuffer(buf,np.uint8)
            tm.sleep(.57*dt)
        diff=np.abs(refs[True].astype('i2')-refs[False])
        info('mean difference',round(diff.mean(),5),'max',diff.max(),'above 2',np.count_nonzero(diff>2))
        for mode,arr in refs.items():
            img=Image.fromarray(arr.reshape((w.height,w.width,3))[::-1])
            img.thumbnail((1568,882))
            img.save(ROOT/'proof'/f'pass{shot}-{round(u*100):03}-{int(mode)}.png',compress_level=2)
    info('mean timings in seconds',dict((k,round(float(np.mean(v)),4)) for k,v in tally.items()))
    w.close()
if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('shot',type=int)
    args.add_argument('-w',type=int,default=3840)
    args.add_argument('-u',type=float,nargs='+',default=[.09,.22,.38,.54,.71,.88])
    a=args.parse_args()
    probe(a.shot,a.w,a.u)
