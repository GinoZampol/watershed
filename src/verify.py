"""Audit timing, audio alignment and continuity of a finished export."""
import argparse, json, os, re, subprocess, hashlib
from fractions import Fraction
from pathlib import Path
for k in ('OMP_NUM_THREADS','MKL_NUM_THREADS','OPENBLAS_NUM_THREADS'):os.environ[k]='1'
import numpy as np
from score import FPS, FRAMES, LENGTH, ROOT, CACHE

def require(test,reason):
    if not test:raise RuntimeError(reason)

def probe(path,*args):
    return json.loads(subprocess.check_output(['ffprobe','-v','error',*args,'-of','json',str(path)]))

def cadence(path,delivery=False):
    report=probe(path,'-show_streams','-show_format')
    require(len(report['streams'])==2,'Unexpected stream count')
    v,a=report['streams']
    require(v['codec_type']=='video' and a['codec_type']=='audio','Wrong track order')
    fps=Fraction(v['avg_frame_rate'])
    require(fps==Fraction(v['r_frame_rate']) and FPS%fps==0,'Unexpected cadence')
    require(v.get('field_order','progressive') in ['progressive','unknown'],'Interlaced picture')
    require(all(v.get(k)=='bt709' for k in ('color_space','color_transfer','color_primaries')),'Incomplete Rec.709 tags')
    require(v.get('color_range')=='tv','Range metadata')
    require(v['height']*16==v['width']*9,'Wrong aspect ratio')
    if delivery:
        target={'Watershed.mp4':(3840,2160,52),'Watershed-HD.mp4':(1920,1080,42)}
        require(path.name in target,'Select a named production export')
        width,height,level=target[path.name]
        require((v['width'],v['height'])==(width,height),'Wrong raster size')
        require(v['codec_name']=='h264' and v['pix_fmt']=='yuv420p','Wrong distribution format')
        require(v['profile']=='High' and v['level']==level,'Profile or decoder level')
        require(fps==FPS and int(v['nb_frames'])==2400,'Delivery must be exactly 2400 frames at 60 fps')
    require(a['codec_name']=='aac' and a['channels']==2 and a['sample_rate']=='48000','Sound format')
    for s in [a,v]:
        require(abs(float(s['duration'])-LENGTH)<.001,'Stream duration')
        require(int(s['start_pts'])==0,'Nonzero start')
    p=probe(path,'-select_streams','v','-show_packets','-show_entries','packet=pts,flags,duration')['packets']
    p.sort(key=lambda t:int(t['pts']))
    require(len(p)==int(v['nb_frames'])==fps*LENGTH,'Packet count')
    base=Fraction(v['time_base'])
    interval=1/(base*fps)
    require(all(int(q['pts'])==i*interval and int(q['duration'])==interval for i,q in enumerate(p)),'Irregular timestamp')
    keyframes=[i for i,q in enumerate(p) if 'K' in q['flags']]
    cuts=[round(f*fps/FPS) for f in FRAMES[:-1]]
    require(set(cuts).issubset(keyframes),'An edit falls between keyframes')
    info=dict(width=v['width'],height=v['height'],frames=len(p),seconds=LENGTH,fps=int(fps),
              keyframes=keyframes,edits=cuts,colour=v['color_space'],format=v['pix_fmt'],
              video=v['codec_name'],videoBps=int(v['bit_rate']),musicBps=int(a['bit_rate']))
    print(path.name,'cadence and edit points verified',info,flush=True)
    return info

def read_audio(path):
    data=subprocess.check_output(['ffmpeg','-hide_banner','-v','error','-xerror','-nostdin','-threads','1',
        '-filter_threads','1','-i',str(path),'-map','0:a:0','-vn','-sn','-dn','-t',str(LENGTH),
        '-ar','48000','-ac','2','-f','f32le','-'])
    return np.frombuffer(data,dtype='<f4').reshape(-1,2)

def audio(path):
    command=['ffmpeg','-hide_banner','-nostdin','-threads','1','-filter_threads','1','-i',str(path),
        '-map','0:a:0','-vn','-af','loudnorm=I=-16:LRA=11:TP=-1:print_format=json','-f','null','-']
    diagnostics=subprocess.run(command,capture_output=True,check=True).stderr.decode('utf-8','replace')
    raw=json.loads(diagnostics[diagnostics.rfind('{'):diagnostics.rfind('}')+1])
    v=read_audio(path)
    require(len(v)==48000*LENGTH,'Unexpected number of audio samples')
    info=dict(stereoSamples=len(v),integratedLUFS=float(raw['input_i']),rangeLU=float(raw['input_lra']),
              truePeakDBTP=float(raw['input_tp']),peak=float(np.max(np.abs(v))))
    if (CACHE/'edit.wav').exists():
        expected=read_audio(CACHE/'edit.wav')
        r=expected-v
        info['differenceDB']=round(10.*float(np.log10(np.mean(r*r)/np.mean(expected*expected))),2)
        require(info['differenceDB']<-16.,'Music alignment or level changed')
    print('Sound',info,flush=True)
    require(-22.<info['integratedLUFS']<-10. and info['truePeakDBTP']<-.5,'Audio levels')
    return info

def motion(path,frameTotal):
    from check_motion import analyze
    rows=analyze(path)
    require(len(rows)==frameTotal,'Frame decode count')
    duplicates=[r['frame'] for r in rows if r.get('peak',1)==0]
    require(not duplicates,'Exact repeated frames at '+str(duplicates))
    diffs=np.array([r.get('diff',0) for r in rows])
    edits=[r['frame'] for r in rows if r['frame'] in FRAMES[1:-1]]
    events=[]
    for j in range(2,len(rows)-1):
        f=rows[j]['frame']
        if f in edits or f>FRAMES[-1]-60:continue
        local=diffs[max(1,j-4):j+5]
        if diffs[j]>max(3.,3.1*np.median(local)) or diffs[j]<.184*np.median(local):
            events.append(f)
    print('Candidate discontinuities outside edits',events)
    return dict(decoded=len(rows),duplicateCount=len(duplicates),motionReviewFrames=events)

def verify(path,metadata_only=False,delivery=False):
    info=cadence(path,delivery)
    info['sound']=audio(path)
    if not metadata_only:info['picture']=motion(path,info['frames'])
    with path.open('rb') as f:info['sha256']=hashlib.file_digest(f,'sha256').hexdigest()
    info['bytes']=path.stat().st_size
    folder=ROOT/'proof'
    folder.mkdir(exist_ok=True)
    (folder/(path.stem+'-qc.json')).write_text(json.dumps(info,indent=2),encoding='utf-8')
    return info
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('paths',nargs='+',type=Path)
    parser.add_argument('--metadata-only',action='store_true',help='Skip the full video decode and optical flow pass')
    parser.add_argument('--delivery',action='store_true',help='Impose the size, format and cadence of the named production exports')
    args=parser.parse_args()
    for path in args.paths:verify(path,args.metadata_only,args.delivery)
