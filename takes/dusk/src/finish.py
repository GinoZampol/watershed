"""Conform exact frame counts, attach the stereo music edit and export Rec.709 MP4."""
from pathlib import Path
from score import FRAMES,FPS,LOCATIONS,CACHE,ROOT,LENGTH,MUSIC,ARTIST
import json,subprocess,argparse,os,sys,shutil

def call(command):
    print(' '.join(map(str,command)),flush=True)
    subprocess.run(command,check=True)
def output_args(width,frames,fps,fade,ten,threads,preset,crf,work):
    fmt='yuv420p10le' if ten else 'yuv420p'
    scale=f'zscale=w={width}:h={round(width*9/16)}:filter=spline36:dither=error_diffusion'
    colour='setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709'
    filters=[f'settb=1/{fps},setpts=N',colour,scale,'format='+fmt]
    if ten:
        codec=['-c:v','libx265','-pix_fmt',fmt,'-tag:v','hvc1','-profile:v','main10','-x265-params',
               f'pools={max(1,threads-1)}:frame-threads=2:log-level=error:aq-mode=3:repeat-headers=0:colorprim=bt709:transfer=bt709:colormatrix=bt709']
    else:
        codec=['-c:v','libx264','-pix_fmt',fmt,'-profile:v','high','-x264-params','aq-mode=3:aq-strength=0.82:colorprim=bt709:transfer=bt709:colormatrix=bt709']
    if not ten and fps<=60:
        # Keep a generous decoder buffer for the moving snow and trees.
        if width==3840:
            codec+=['-level:v','5.2','-maxrate:v','240M','-bufsize:v','246M']
        elif width==1920:
            # Five references in the slow preset would exceed the 1080p buffer.
            codec+=['-level:v','4.2','-refs:v','4','-maxrate:v','54M','-bufsize:v','57M']
    if fade>0.:
        n=round(fade*fps)
        filters.append(f'fade=out:s={len(frames)-n}:n={n-1}:color=black')
    key='expr:'+'+'.join(f'eq(n,{round(v*fps/FPS)})' for v in FRAMES[1:-1])
    args=['-map','0:v:0','-map','1:a:0','-vf',','.join(filters),'-r',str(fps),'-fps_mode','cfr',
         *codec,'-preset',preset,'-crf',str(crf),'-threads:v',str(threads),
         '-g',str(fps*2),'-force_key_frames',key,'-color_range','tv',
         '-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-movflags','+faststart+write_colr',
         '-metadata','title=Watershed','-metadata',f'comment=Music by {ARTIST} | {MUSIC} | Mixkit Stock Music Free License | Edited excerpt.',
         '-metadata:s:a:0',f'handler_name={MUSIC} by {ARTIST}',
         '-c:a','aac','-b:a','320k','-ar','48000','-t',str(LENGTH),str(work)]
    return args,fmt
def compose(name,dest,width=None,crf=15,preset='medium',threads=3,fade=.78,overrides=None,ten=False):
    if not (CACHE/'edit.wav').exists():call([sys.executable,str(ROOT/'src/score.py')])
    runs=[(overrides or {}).get(i,name) for i in range(len(LOCATIONS))]
    rows=[]
    for i,run in enumerate(runs):
        segments=sorted((CACHE/run).glob(f'shot{i}-????-????.json'))
        if not segments:raise ValueError(f'No shot {i} in {run}')
        for file in segments:
            segment=file.with_suffix('.mkv')
            d=json.loads(file.read_text())
            if d['bytes']!=segment.stat().st_size:raise ValueError(f'Checkpoint damaged {segment}')
            rows.append((segment,d))
    fps=rows[0][1]['fps']
    full=rows[0][1]['width']
    stride=FPS//fps
    expected=list(range(0,FRAMES[-1],stride))
    frames=[]
    txt='ffconcat version 1.0\n'
    for segment,d in rows:
        if fps!=d['fps'] or full!=d['width']:raise ValueError('Different raster or rate')
        frames.extend([r[0] for r in d['frames']])
        txt+=f"file '{segment.as_posix()}'\nduration {d['count']/fps:.10f}\n"
    if frames!=expected:raise ValueError(f'Gaps or duplicates. Got {len(frames)}, expected {len(expected)}')
    listing=CACHE/f'{name}-edit.ffconcat'
    listing.write_text(txt,encoding='utf-8')
    dest.parent.mkdir(exist_ok=True,parents=True)
    work=dest.with_name(dest.stem+'.partial.mp4')
    width=width or full
    if width>full:raise ValueError('No upscaling')
    tail,fmt=output_args(width,frames,fps,fade,ten,threads,preset,crf,work)
    cmd=['ffmpeg','-hide_banner','-v','warning','-xerror','-nostdin','-stats','-stats_period','30','-y','-threads','2',
         '-filter_threads','2','-f','concat','-safe','0','-i',str(listing),'-i',str(CACHE/'edit.wav')]+tail
    call(cmd)
    report=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(work)]))
    v,a=report['streams']
    if int(v['width'])!=width or int(v['nb_frames'])!=len(frames) or abs(float(a['duration'])-LENGTH)>.02:
        raise RuntimeError('Unexpected conformed video or sound length')
    if not all(v.get(key)=='bt709' for key in ('color_space','color_transfer','color_primaries')):
        raise RuntimeError('Incomplete colour tags')
    if v['avg_frame_rate']!=f'{fps}/1' or v['pix_fmt']!=fmt:
        raise RuntimeError('Unexpected frame cadence or colour depth')
    work.replace(dest)
    print('Saved',dest,'MB',round(dest.stat().st_size/1e6,2),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--run',default='master')
    p.add_argument('--out',type=Path,default=ROOT/'Watershed.mp4')
    p.add_argument('--width',type=int)
    p.add_argument('--crf',type=float,default=15.)
    p.add_argument('--preset',default='medium')
    p.add_argument('--threads',type=int,default=3)
    p.add_argument('--fade',type=float,default=.78)
    p.add_argument('--ten',action='store_true',help='Use 10-bit HEVC in place of H.264')
    p.add_argument('--replace',action='append',default=[],help='shot number=alternate run')
    args=p.parse_args()
    compose(args.run,args.out,args.width,args.crf,args.preset,args.threads,args.fade,
            {int(a):b for a,b in (s.split('=') for s in args.replace)},args.ten)
