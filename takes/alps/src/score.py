"""Music and cut list. Times are calculated in absolute beats of the recording."""
from pathlib import Path
import math, hashlib, subprocess, urllib.request, json
ROOT=Path(__file__).resolve().parents[1]
CACHE=ROOT/'cache'
SCORE=CACHE/'audio'/'music-184.mp3'
URL="https://assets.mixkit.co/music/184/184.mp3"
CHECK="3ffae7ccd5ea6f612f75efdf9a8318ccce79a5e4f355b26e233631330a57660f"
MUSIC="Vastness"
ARTIST="Andrew Ev"
FPS=60
LENGTH=40
SECS_PER_BEAT=60/118
IN_POINT=91.537
# Cuts at the strong landings of the instrumental
CUTS=[0,12,24,32,40,48,60,68]
LOCATIONS=['winter','alps','alps','alps','cove','cove','dusk','dusk']
FRAMES=[round(FPS*SECS_PER_BEAT*i) for i in CUTS]+[FPS*LENGTH]
def track():
    SCORE.parent.mkdir(exist_ok=True,parents=True)
    if not SCORE.exists():
        req=urllib.request.Request(URL,headers={'User-Agent':'Mozilla/5.0'})
        with urllib.request.urlopen(req,timeout=60) as f:
            SCORE.write_bytes(f.read())
    if hashlib.sha256(SCORE.read_bytes()).hexdigest()!=CHECK:
        raise ValueError('The recording has changed. Check its arrangement before using this edit.')
    return SCORE
if __name__=='__main__':
    source=track()
    subprocess.run(['ffmpeg','-hide_banner','-v','error','-y','-ss',str(IN_POINT),'-i',str(source),
        '-t','40','-af','atrim=duration=40,afade=t=in:st=0:d=0.12,afade=t=out:st=38.83:d=1.17,volume=-1.9dB,aresample=48000',
        '-c:a','pcm_s24le',str(CACHE/'edit.wav')],check=True)
    print(list(zip(FRAMES,LOCATIONS)))
