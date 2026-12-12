"""Launch a locked version of the renderer while other locations are in development."""
import sys
from pathlib import Path
base=Path(__file__).resolve().parent
location=sys.argv.pop(1)
if location not in ('winter','alps','cove','reef','dusk','live'):
    raise ValueError('Choose winter, alps, cove, reef, dusk or live')
takes=base/'takes' if (base/'takes').is_dir() else base/'cache'/'revisions'
source=takes/location/'src' if location!='live' else base/'src'
if not (source/'render.py').is_file():raise RuntimeError('No source snapshot for '+location)
sys.path.insert(0,str(source))
import score
score.ROOT=base
score.CACHE=base/'cache'
score.SCORE=score.CACHE/'audio'/'music-184.mp3'
from render import main
if __name__=='__main__':main()
