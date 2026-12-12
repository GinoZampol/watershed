"""Play back a production plan. All GPU work is serialized and restartable."""
from pathlib import Path
import sys, subprocess, json, os, argparse, shutil, hashlib
ROOT=Path(__file__).resolve().parent
def run(*arguments,extra=None):
    cmd=[sys.executable,*map(str,arguments)]
    print(subprocess.list2cmdline(cmd),flush=True)
    env=os.environ.copy()
    for key in ('FOREST_Z','SKIP_CONTACT','SKIP_SUN','SKIP_FLIGHT'):
        env.pop(key,None)
    if extra:env.update(extra)
    subprocess.run(cmd,cwd=ROOT,env=env,check=True)
def check_takes():
    if not (ROOT/'takes').exists():return
    plan=json.loads((ROOT/'takes.json').read_text(encoding='utf-8'))
    frame=0
    known={}
    for i,shot in enumerate(plan['shots']):
        if shot['id']!=i or shot['start']!=frame or shot['end']<=frame:
            raise RuntimeError('Discontinuous timeline at shot '+str(i))
        frame=shot['end']
        name=shot['take']
        if name not in known:
            path=ROOT/'takes'/name/'src'
            signature=hashlib.sha256()
            for f in sorted(list(path.glob('*.py'))+list((path/'glsl').glob('*'))):
                if f.is_file():signature.update(f.read_bytes())
            known[name]=signature.hexdigest()[:16]
        if known[name]!=shot['revision']:
            raise RuntimeError('The production snapshot has changed in '+name)
    if frame!=plan['frames'] or frame!=40*plan['fps']:
        raise RuntimeError('The production plan is incomplete')
    print(len(known),'source snapshots and',frame,'timeline frames verified',flush=True)
def main():
    parser=argparse.ArgumentParser(description='Build Watershed from its camera and scene sources.')
    parser.add_argument('stage',choices=['check','stills','pilot','frames','finish','gallery','all'])
    parser.add_argument('--shots',type=int,nargs='+',choices=range(8),default=list(range(8)))
    parser.add_argument('--duty',type=float,default=.66,help='Fraction of exposure time to spend drawing')
    parser.add_argument('--threads',type=int,default=3,help='CPU threads for the final encoder')
    parser.add_argument('--live',action='store_true',help='Use the editable src directory for the master')
    args=parser.parse_args()
    if not (.01<args.duty<=1.):parser.error('Invalid duty fraction')
    (ROOT/'proof').mkdir(exist_ok=True)
    if args.stage=='check':
        for name in ('ffmpeg','ffprobe'):
            if not shutil.which(name):raise RuntimeError('Missing '+name+' on PATH')
        check_takes()
        run('src/validate.py')
        return
    if args.stage=='stills':
        run('src/preview.py',*args.shots,'--width',1280,'--at',.39,.82,'--samples',4,'--tag','draft')
        return
    if args.stage=='pilot':
        run('src/score.py')
        run('src/render.py',*range(8),'--run','preview','--width',1024,'--fps',20,'--draft','--proxy','--samples',2,
            '--shutter',.77,'--chunk',180,'--duty',args.duty)
        run('src/finish.py','--run','preview','--out','proof/Preview.mp4','--threads',args.threads)
        return
    plan=json.loads((ROOT/'takes.json').read_text(encoding='utf-8'))
    name='live' if args.live else 'master'
    if args.stage=='gallery':
        run('src/gallery.py','--run',name,'--sheet')
        return
    if not args.live:check_takes()
    if args.stage in ('frames','all'):
        for shot in plan['shots']:
            if shot['id'] not in args.shots:continue
            if not args.live:
                for file in (ROOT/'cache'/name).glob(f"shot{shot['id']}-????-????.json"):
                    existing=json.loads(file.read_text('utf-8'))
                    if existing.get('revision')!=shot['revision']:
                        raise RuntimeError(f'Checkpoint from a different source revision at {file}')
            for span in shot['spans']:
                run('expose.py','live' if args.live else shot['take'],shot['id'],'--run',name,
                    '--width',plan['width'],'--samples',span['samples'],'--shutter',shot['shutter'],
                    '--first',span['first'],'--end',span['end'],'--mirror',shot['mirror'],
                    '--chunk',span['chunk'],'--duty',args.duty,
                    '--check-every',15,'--log-every',5,extra=shot.get('environment',{}))
    if args.stage in ('finish','all'):
        run('src/score.py')
        for export in plan['exports']:
            run('src/finish.py','--run',name,'--out','release/'+export['file'],'--threads',args.threads,
                '--width',export['width'],'--preset',export['preset'],'--crf',export['crf'],*(['--ten'] if export.get('ten') else []))
if __name__=='__main__':main()
