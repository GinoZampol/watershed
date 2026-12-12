"""Only inspect the cached scatter and its projected size. No new geometry."""
import sys
import os
for key in ('OPENBLAS_NUM_THREADS','MKL_NUM_THREADS','NUMEXPR_NUM_THREADS','OMP_NUM_THREADS'):
    os.environ[key]='1'
from shots import *
from score import *
for i in map(int,sys.argv[1:]):
    name=LOCATIONS[i]
    path=CACHE/f'instances-{name}-6144.npz'
    if not path.exists():continue
    print(i)
    with np.load(path) as plants:
        for key in plants.files:
            if key=='sig':continue
            r=plants[key]
            if len(r)<100:continue
            dist=np.full(len(r),1.e8,dtype='f4')
            visible=np.zeros(len(r),bool)
            for u in np.linspace(0,1,6):
                c=camera(i,u)
                eye=c.pos
                d=r[:,:3]-np.asarray(eye,dtype='f4')
                yaw=math.radians(c.yaw)
                a=d[:,0]*math.sin(yaw)+d[:,1]*math.cos(yaw)
                b=d[:,0]*math.cos(yaw)-d[:,1]*math.sin(yaw)
                cone=(a>-109.)&(abs(b)<a*1.04+664.)
                visible|=cone
                np.minimum(dist,np.sum(d*d,axis=1),out=dist)
            pixels=r[:,3]*2290/np.maximum(np.sqrt(dist),1.)
            if name=='dusk':pixels[~visible]=0
            bounds=[10,20,40,65,112,144,177,200,249,320,460,600,880]
            print(key,len(r),{n:int((pixels>n).sum()) for n in bounds if (pixels>n).any()})
