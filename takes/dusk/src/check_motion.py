"""Decode and check motion at the actual delivery rate. Uses no GPU."""
import json, os, sys, subprocess
from pathlib import Path
import cv2 as cv
import numpy as np
from score import FPS, FRAMES, ROOT

def analyze(path,start=0,out=None):
    cv.setNumThreads(1)
    probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v','-show_entries','stream=width,height,r_frame_rate,nb_frames','-of','json',str(path)]))['streams'][0]
    a,b=map(int,probe['r_frame_rate'].split('/'))
    fps=a/b
    cmd=['ffmpeg','-v','error','-xerror','-nostdin','-threads','2','-filter_threads','1','-i',str(path),'-an',
         '-vf','scale=640:360:flags=area,format=gray','-fps_mode','passthrough','-f','rawvideo','-']
    pr=subprocess.Popen(cmd,stdout=subprocess.PIPE)
    previous=None
    rows=[]
    j=0
    while True:
        buf=pr.stdout.read(640*360)
        if not buf:break
        assert len(buf)==640*360
        i=start+int(round(j*FPS/fps));j+=1
        g=np.frombuffer(buf,np.uint8).reshape((360,640))
        r=dict(frame=i,mean=round(g.mean(),3),dev=round(g.std(),3),white=round((g>250).mean(),5),black=round((g<4).mean(),5))
        if previous is not None:
            e=cv.absdiff(g,previous)
            r['diff']=round(e.mean(),4)
            r['peak']=int(e.max())
            if i not in FRAMES:
                pts=cv.goodFeaturesToTrack(previous,250,.006,12,blockSize=9)
                if pts is not None:
                    targets,ok,cost=cv.calcOpticalFlowPyrLK(previous,g,pts,None,winSize=(13,13),maxLevel=2)
                    move=(targets-pts).reshape((-1,2))
                    good=(ok.ravel()>0)&(cost.ravel()<24)
                    if good.any():
                        vec=move[good]
                        mag=np.sqrt(np.sum(vec*vec,axis=1))
                        r.update(dict(matches=int(good.sum()),median=round(float(np.median(mag)),3),
                            p90=round(float(np.percentile(mag,90)),3),flowError=round(float(np.median(cost.ravel()[good])),3),
                            x=round(float(np.median(vec[:,0])),3),y=round(float(np.median(vec[:,1])),3)))
        rows.append(r);previous=g
    assert pr.wait()==0
    report=out or ROOT/'proof'/(path.stem+'-motion.json')
    report.write_text(json.dumps(dict(path=path.name,properties=probe,rows=rows)),encoding='utf-8')
    print(path.name,'at',fps,'fps, decoded',len(rows),'frames.')
    def show(seq):
        return [round(float(x),3) for x in np.percentile(seq,[0,50,95,100])]
    for k in range(len(FRAMES)-1):
        block=[r for r in rows if FRAMES[k]<r['frame']<FRAMES[k+1] and 'median' in r]
        if len(block)<2:continue
        print(k,'min/median/p95/max abs changes',show([r['diff'] for r in block]),'median pixel speed',show([r['median'] for r in block]),
              'p90 speed',show([r['p90'] for r in block]),'LK residual',show([r['flowError'] for r in block]))
    print('Exact duplicates:',[r['frame'] for r in rows if r.get('peak',1)==0][:40])
    print('Largest differences:',[(r['frame'],r['diff']) for r in sorted(rows[1:],key=lambda r:-r['diff'])[:10]])
    print('Luma levels',show([r['mean'] for r in rows]))
    return rows
if __name__=='__main__':
    analyze(Path(sys.argv[1]),int(sys.argv[2]) if len(sys.argv)>2 else 0)
