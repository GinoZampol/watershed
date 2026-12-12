"""Export individual 4K frames from the high-bit-depth timeline."""
from pathlib import Path
import sys, subprocess, argparse, json, os
from score import FRAMES, FPS, CACHE, ROOT
from PIL import Image

PICKS=[
    ('Rapids',0),('Ascent',546),('Basin',792),('Descent',1096),
    ('Breakers',1355),('Reef',1563),('Flight',2074),('Last-Light',2259)]

def still(run,directory,i,frame,force=False):
    if not FRAMES[i]<=frame<FRAMES[i+1]:raise ValueError(f'Frame {frame} is outside shot {i}')
    folder=CACHE/run
    for sidecar in sorted(folder.glob(f'shot{i}-????-????.json')):
        plan=json.loads(sidecar.read_text(encoding='utf-8'))
        ids=[record[0] for record in plan['frames']]
        if frame not in ids:continue
        pos=ids.index(frame)
        movie=sidecar.with_suffix('.mkv')
        if movie.stat().st_size!=plan['bytes'] or plan['fps']!=FPS:
            raise RuntimeError(f'Unexpected checkpoint {movie}')
        target=directory/f'{i+1:02d}-{PICKS[i][0]}.png'
        if target.exists() and not force:raise FileExistsError(target)
        work=target.with_suffix('.partial.png')
        conversion='zscale=matrixin=709:matrix=gbr:rangein=limited:range=full:dither=error_diffusion,format=gbrp,format=rgb24'
        subprocess.run(['ffmpeg','-hide_banner','-v','error','-xerror','-nostdin','-threads','1',
            '-filter_threads','1','-i',str(movie),'-an','-vf',f"select='eq(n,{pos})',"+conversion,
            '-frames:v','1','-compression_level','3','-threads:v','1','-y',str(work)],check=True)
        with Image.open(work) as im:
            if im.size!=(plan['width'],plan['width']*9//16):raise ValueError('Still size')
            im.verify()
        work.replace(target)
        print(target,frame,flush=True)
        return
    raise FileNotFoundError(f'No rendered master frame {frame}')

def sheet(directory):
    width=1120;height=630;gutter=6
    strip=Image.new('RGB',(width*2+gutter,4*height+3*gutter),(12,17,19))
    for i,(tag,_) in enumerate(PICKS):
        with Image.open(directory/f'{i+1:02d}-{tag}.png') as im:
            tile=im.resize((width,height),Image.Resampling.LANCZOS)
            strip.paste(tile,((i%2)*(width+gutter),(i//2)*(height+gutter)))
    strip.save(directory/'Watershed.jpg',quality=96,subsampling=0,optimize=True)
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--run',default='master')
    parser.add_argument('--out',type=Path,default=ROOT/'release'/'Stills')
    parser.add_argument('--shots',type=int,nargs='*',choices=range(8),default=list(range(8)))
    parser.add_argument('--frames',type=int,nargs='+')
    parser.add_argument('--sheet',action='store_true')
    parser.add_argument('--force',action='store_true')
    args=parser.parse_args()
    args.out.mkdir(exist_ok=True,parents=True)
    if args.frames is not None and len(args.shots)!=len(args.frames):
        parser.error('Supply one frame number per shot')
    for j,i in enumerate(args.shots):
        frame=PICKS[i][1] if args.frames is None else args.frames[j]
        still(args.run,args.out,i,frame,args.force)
    if args.sheet:sheet(args.out)
