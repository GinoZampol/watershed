"""Sample selected frames with final geometry, lighting, optics and pacing."""
from render import *
def prove(ids,width,k,shutter,tag,mirror,idle):
    w=None
    def pace(duration):time.sleep(min(1.,duration*idle))
    for f in ids:
        i=np.searchsorted(FRAMES,f,side='right')-1
        if not 0<=f<FRAMES[-1]:raise ValueError(f)
        if w is None or w.name!=LOCATIONS[i]:
            if w is not None:
                w.close()
                film=w=None
                gc.collect()
            safe(True)
            w=World(LOCATIONS[i],width,False,True)
            film=Film(w)
        w.prepare(i)
        safe()
        t=time.monotonic()
        buf=film.frame(i,f,k,shutter,pace,mirror)
        folder=ROOT/'proof'
        folder.mkdir(exist_ok=True,parents=True)
        dest=folder/f'{tag}-{f:04d}'
        levels=stats(buf,w.size,True,dest.with_suffix('.jpg'))
        info(dest.name,'render time',round(time.monotonic()-t,3),'sec',round((time.monotonic()-t)/k,3),'per sample',levels,mem(),'GiB available')
        pixels=np.frombuffer(buf,dtype='u2').reshape((w.height,w.width,3))[::-1]
        im=Image.fromarray(np.ascontiguousarray((pixels>>8).astype('u1')))
        im.save(dest.with_suffix('.png'),compress_level=2)
        del buf,im,pixels
    if w:w.close()
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('frames',nargs='+',type=int)
    p.add_argument('--width','-w',type=int,default=3840)
    p.add_argument('--samples','-s',type=int,default=9)
    p.add_argument('--tag',default='exposure')
    p.add_argument('--mirror',type=int,default=3)
    p.add_argument('--idle',type=float,default=.47)
    p.add_argument('--shutter',type=float,default=.411)
    args=p.parse_args()
    prove(args.frames,args.width,args.samples,args.shutter,args.tag,args.mirror,args.idle)
