"""Project selected points in the terrain to inspect their composition and clearances."""
from survey import *
def points(name):
    if name=='alps':
        x,y=np.meshgrid(np.arange(500,2501,3),np.arange(1000,2800,3))
        z=sample(name,x,y)
        ii=np.unravel_index(z.argmax(),x.shape)
        top=[x[ii],y[ii],z[ii]]
        return np.float64([top,[-63,52,0],[0,652,0],[0,-675,0],[1012,856,sample(name,1012,856)]])
    if name=='dusk':return np.float64([[40700,100000,6100],[340,816,36]])
    return np.float64([[0,0,0]])
def project(c,v):
    s=c.system()
    a=v-s['eye']
    d=a@s['camDir']
    return np.column_stack((.5+.5*(a@s['camRight'])*s['lens'][0]/d,.5-.5*(a@s['camUp'])*s['lens'][1]/d))
def path(i):
    name=LOCATIONS[i]
    p=points(name)
    print(i,np.round(p,1))
    for u in np.linspace(0,1,7):
        c=camera(i,u)
        q=project(c,p)
        x,y,z=c.pos
        above=z-sample(name,x,y)
        print(f'{u:.2f} {x:4.0f},{y:4.0f} height={z:4.0f} AGL={above:4.0f} angles={c.yaw:4.1f} {c.pitch:4.1f} |',' '.join('%5.2f,%4.2f'%tuple(h) for h in q))
if __name__=='__main__':
    for i in sys.argv[1:]:path(int(i))
