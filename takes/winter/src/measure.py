"""Measure the cost of each pipeline pass on one frame. Draws are serialized."""
import os
os.environ['OPENBLAS_NUM_THREADS']='1'
os.environ['OMP_NUM_THREADS']='1'
import psutil
from lens import *
from world import World
from pathlib import Path
from PIL import Image
import argparse
from score import ROOT
def available():
    return round(psutil.virtual_memory().available/2**30,1)
def benchmark(i,width,us,quality=True):
    w=World(LOCATIONS[i],width,quality==False)
    cam=Film(w)
    w.prepare(i)
    parts=[]
    def record(target,fn):
        f=getattr(target,fn)
        def timed(*args,**kwargs):
            start=tm.perf_counter()
            result=f(*args,**kwargs)
            w.ctx.finish()
            dt=tm.perf_counter()-start
            parts.append((args[0] if fn=='quad' else {id(w.inner):'ground',id(w.bg):'outer',id(w.grove):'trees'}[id(target)],dt))
            return result
        setattr(target,fn,timed)
    for obj in [w.inner,w.bg,w.grove]:record(obj,'draw')
    record(w,'quad')
    for u in us:
        start=tm.perf_counter()
        parts.clear()
        f=round(FRAMES[i]*(1-u)+(FRAMES[i+1]-1)*u)
        buf=cam.frame(i,f,1,0.)
        elapsed=tm.perf_counter()-start
        info(i,u,round(elapsed,3),'sec',available(),'GiB available',' '.join(k+'='+str(round(dt*1000)) for k,dt in parts if dt>.001))
        img=Image.frombytes('RGB',w.size,buf).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        if max(img.resize((1,1)).getpixel((0,0)))<6:raise RuntimeError('failed renderer')
        img.thumbnail((1920,1080));img.save(ROOT/'proof'/f'gpu{i}-{round(u*100):03}.png',compress_level=2)
        tm.sleep(elapsed*.42)
if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('shot',type=int)
    args.add_argument('-w',type=int,default=3840)
    args.add_argument('-u',type=float,nargs='+',default=[.09,.27,.54,.88])
    args.add_argument('--draft',action='store_true')
    a=args.parse_args()
    if os.name=='nt' and os.environ.get('LOW_PRIORITY'):psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
    if available()<9:raise RuntimeError('insufficient available RAM')
    benchmark(a.shot,a.w,a.u,not a.draft)
