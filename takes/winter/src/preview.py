from world import *
from lens import Film
import argparse
parser=argparse.ArgumentParser()
parser.add_argument('ids',type=int,nargs='+')
parser.add_argument('-u','--at',type=float,nargs='+',default=[.5])
parser.add_argument('-w','--width',type=int,default=1280)
parser.add_argument('-q','--quality',action='store_true')
parser.add_argument('--tag',default='v')
parser.add_argument('-s','--samples',type=int,default=1)
parser.add_argument('--shutter',type=float,default=.48)
args=parser.parse_args()
world=None
for shot in args.ids:
    if world is None or world.name!=LOCATIONS[shot]:
        if world is not None:
            world.ctx.release();world=None;gc.collect()
        world=World(LOCATIONS[shot],args.width,not args.quality)
        film=Film(world)
    for u in args.at:
        f=round(FRAMES[shot]*(1.-u)+(FRAMES[shot+1]-1)*u)
        start=tm.perf_counter()
        buf=film.frame(shot,f,args.samples,args.shutter)
        out=ROOT/'proof'/f'{args.tag}{shot}-{round(100*u):03}.png'
        info(out.name,round(tm.perf_counter()-start,3),'sec')
        Image.frombytes('RGB',world.size,buf).transpose(Image.Transpose.FLIP_TOP_BOTTOM).save(out,compress_level=2)
