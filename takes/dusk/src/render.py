"""Serial, resumable frame exposure. The staging files are lossless 10-bit 4:4:4."""
import os
for key in ('OPENBLAS_NUM_THREADS','MKL_NUM_THREADS','NUMEXPR_NUM_THREADS','OMP_NUM_THREADS'):
    os.environ[key]='1'
import argparse,sys,json,shutil,time,hashlib,subprocess,re,gc
from datetime import datetime,timezone
import psutil
from pathlib import Path
import numpy as np
from world import World, info
from score import ROOT,CACHE,FPS,LOCATIONS,FRAMES
from lens import Film
from PIL import Image
GIB=1024**3
def mem():
    return round(psutil.virtual_memory().available/GIB,2)
def free():
    return round(shutil.disk_usage(ROOT).free/GIB,2)
def safe(loading=False):
    while True:
        battery=psutil.sensors_battery()
        if not (battery and not battery.power_plugged and battery.percent<40) and mem()>(9 if loading else 5.2) and free()>12:
            return
        info('Paused for resource headroom. Available RAM, space in GiB:',mem(),free())
        time.sleep(20)
def id_code():
    p=Path(__file__).parent
    h=hashlib.sha256()
    for f in sorted(list(p.glob('*.py'))+list((p/'glsl').glob('*'))):
        if f.is_file():h.update(f.read_bytes())
    return h.hexdigest()[:16]
def inspect(path):
    data=subprocess.check_output(['ffprobe','-v','error','-select_streams','v','-count_packets',
        '-show_entries','stream=width,height,r_frame_rate,nb_read_packets,pix_fmt','-of','json',str(path)])
    return json.loads(data)['streams'][0]
def write_json(path,d):
    tmp=path.with_suffix('.partial.json')
    tmp.write_text(json.dumps(d,indent=2),encoding='utf-8')
    tmp.replace(path)
def stats(buf,size,master,write=None):
    arr=np.frombuffer(buf,dtype='<u2' if master else 'uint8').reshape((size[1],size[0],3))[::-1]
    sub=arr[::23,::23].astype('f4')*(1/257 if master else 1)
    col=sub.mean(axis=(0,1))
    v=float(sub.std())
    if not np.all(np.isfinite(col)) or max(col)<9 or min(col)>249 or v<6:
        raise RuntimeError(f'Abnormal screen levels. Mean {col}, deviation {v}')
    if write:
        if master:arr=(arr>>8).astype('u1')
        im=Image.fromarray(np.ascontiguousarray(arr))
        im.thumbnail((1408,792),Image.Resampling.LANCZOS)
        im.save(write,quality=95,subsampling=0)
    return list(np.round(col.astype('f8'),2))+[round(v,2)]
def encoder(w,p,fps):
    options=['ffmpeg','-hide_banner','-loglevel','warning','-nostdin','-y','-threads','1',
             '-filter_threads','1','-f','rawvideo','-pix_fmt','rgb48le' if w.master else 'rgb24',
             '-s:v',f'{w.width}x{w.height}','-r',str(fps),'-i','pipe:0','-an']
    fmt='yuv444p10le' if w.master else 'yuv420p'
    conv='vflip,scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int+lanczos,format='+fmt
    args=['-vf',conv,'-pix_fmt',fmt,'-color_range','tv','-colorspace','bt709','-color_primaries','bt709',
          '-color_trc','bt709','-c:v','libx264','-threads','2','-preset','ultrafast' if w.master else 'veryfast',
          '-tune','zerolatency','-g',str(fps)]
    args+=['-qp','0'] if w.master else ['-crf','14']
    return subprocess.Popen(options+args+[str(p)],stdin=subprocess.PIPE,stdout=subprocess.DEVNULL)
def parse():
    parser=argparse.ArgumentParser()
    parser.add_argument('ids',type=int,nargs='+')
    parser.add_argument('--run',default='master')
    parser.add_argument('--width','-w',type=int,default=3840)
    parser.add_argument('--samples','-s',type=int,default=16)
    parser.add_argument('--shutter',type=float,default=.425)
    parser.add_argument('--mirror',type=int,default=3)
    parser.add_argument('--fps',type=int,default=60,choices=(10,12,15,20,30,60))
    parser.add_argument('--proxy',action='store_true')
    parser.add_argument('--draft',action='store_true')
    parser.add_argument('--chunk',type=int,default=60,help='timeline frames in a checkpoint')
    parser.add_argument('--first',type=int,default=0,help='first absolute timeline frame')
    parser.add_argument('--end',type=int,default=FRAMES[-1],help='stop before this timeline frame')
    parser.add_argument('--duty',type=float,default=.72,help='fraction of wall time for active subframe draws')
    parser.add_argument('--log-every',type=int,default=10)
    parser.add_argument('--check-every',type=int,default=30)
    a=parser.parse_args()
    if not re.fullmatch('[a-zA-Z0-9_-]+',a.run):parser.error('Invalid run name')
    if not (0<a.duty<=1 and a.samples>=1 and a.mirror>=1):parser.error('Invalid sampling settings')
    if not a.proxy and a.fps!=FPS:parser.error('Masters must be full frame rate')
    return a
def segment_plan(i,a):
    step=FPS//a.fps
    start=max(a.first,FRAMES[i])
    end=min(a.end,FRAMES[i+1])
    start=-(-start//step)*step
    for n in range(start,end,a.chunk):
        z=min(n+a.chunk,end)
        first=-(-n//step)*step
        if first>=z:continue
        yield n,z,range(first,z,step)
def main():
    a=parse()
    path=CACHE/a.run
    path.mkdir(exist_ok=True,parents=True)
    stills=ROOT/'proof'/a.run
    stills.mkdir(exist_ok=True,parents=True)
    start=time.monotonic();revision=id_code()
    info('run',a.run,'revision',revision,'parameters',a)
    info('Available GB',mem(),'RAM,',free(),'disk')
    def pace(duration):
        # Breaks between draws keep the shared graphics device responsive. Do not
        # add a long second wait after the operating system already delayed a draw.
        delay=min(1.,duration*(1./a.duty-1))
        if delay>.001:time.sleep(delay)
    w=film=None;count=0
    for i in a.ids:
        for first,end,frames in segment_plan(i,a):
            suffix=f'shot{i}-{first:04d}-{end:04d}'
            out=path/(suffix+'.mkv')
            side=out.with_suffix('.json')
            partial=path/(suffix+'.rendering.mkv')
            expected=dict(id=i,start=first,end=end,samples=a.samples,fps=a.fps,shutter=a.shutter,
                          proxy=a.proxy,draft=a.draft,mirror=a.mirror,width=a.width,count=len(frames))
            if side.exists() and out.exists():
                d=json.loads(side.read_text())
                if d.get('revision')==revision and all(d.get(k)==v for k,v in expected.items()) and d.get('bytes')==out.stat().st_size:
                    info('Verified existing checkpoint',suffix,d['revision'])
                    continue
                raise RuntimeError('Conflicting checkpoint. Set a new --run name.')
            if w is None or w.name!=LOCATIONS[i]:
                if w is not None:
                    w.close()
                    film=w=None
                    gc.collect()
                safe(True)
                w=World(LOCATIONS[i],a.width,a.draft,not a.proxy)
                film=Film(w)
            w.prepare(i)
            safe()
            info('Exposing',suffix,'samples',a.samples,'free RAM',mem())
            begin=time.monotonic()
            enc=encoder(w,partial,a.fps)
            rows=[]
            try:
                for j,f in enumerate(frames):
                    safe()
                    before=time.monotonic()
                    when=min(f+.5*(frames.step-1),FRAMES[i+1]-1)
                    buf=film.frame(i,when,a.samples,a.shutter,pace,a.mirror)
                    preview=stills/f'{f:04d}.jpg' if (j==0 or j+1==len(frames) or j%a.check_every==0) else None
                    levels=stats(buf,w.size,w.master,preview)
                    enc.stdin.write(buf)
                    del buf
                    duration=time.monotonic()-before
                    rows.append([f,round(duration,3),*levels])
                    if j==0 or (j+1)%a.log_every==0:
                        info('shot',i,'frame',f,'time',round(duration,2),'s','average',round((time.monotonic()-begin)/(j+1),2),
                             'RAM',mem(),'free',free())
            finally:
                enc.stdin.close()
                code=enc.wait()
            if code:raise RuntimeError('FFmpeg staging failed')
            check=inspect(partial)
            if int(check['nb_read_packets'])!=len(frames) or int(check['width'])!=w.width or int(check['height'])!=w.height:
                raise RuntimeError('Unexpected length, keep last good checkpoint')
            if w.master and check['pix_fmt']!='yuv444p10le':raise RuntimeError('Unexpected staging format')
            partial.replace(out)
            d=dict(**expected,bytes=out.stat().st_size,revision=revision,utc=datetime.now(timezone.utc).isoformat(),
                   duration=time.monotonic()-begin,stream=check,frames=rows)
            write_json(side,d)
            count+=len(frames)
            info('Saved',suffix,'MB',round(d['bytes']/1.e6,1),'average',round(d['duration']/len(frames),3),'s/frame')
    if w:w.close()
    info('Complete',count,'new frames',round(time.monotonic()-start,1),'seconds')
if __name__=='__main__':main()
