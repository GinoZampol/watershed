"""Compile all location variants without allocating a render or texture caches."""
from pathlib import Path
import sys
import moderngl as gl
from world import World, CONFIG
from score import FRAMES,FPS
def check(location,ctx):
    w=World.__new__(World)
    w.name=location
    w.ctx=ctx
    shaders=['height','light','clouds']
    if location=='alps':shaders+=['uplift','wear','crag','joints','joint_gradient','mist','sunveil']
    if location=='winter':shaders+=['channel']
    for name in shaders:
        try:
            p=w.compute(name+'.comp')
            p.release()
        except Exception as error:
            print(location,name,error)
            raise
    entries=[('surface','quad'),('terrain_depth','surface'),('water','quad'),('plant','plant'),('gather','quad'),('blur','quad'),('post','quad')]
    if location=='dusk':entries+=[('lastlight','quad')]
    if location!='winter':entries+=[('contact','quad')]
    if location=='alps':entries+=[('rill','rill'),('air','quad')]
    for frag,vert in entries:
        try:
            p=w.prog(frag+'.frag',vert+'.vert')
            p.release()
        except Exception as error:
            print(location,frag,vert,error)
            raise
    p=w.prog('post.frag',defs='#define MASTER')
    p.release()
    print(location, 'compiled', len(shaders)+len(entries)+1,'variants',ctx.error)
if __name__=='__main__':
    for file in Path(__file__).parent.glob('*.py'):
        compile(file.read_bytes(),str(file),'exec')
    assert FRAMES[-1]==FPS*40
    ctx=gl.create_standalone_context(require=450)
    for name in sys.argv[1:] or CONFIG:
        check(name,ctx)
    ctx.release()
