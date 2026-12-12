// Droplets are spawned along the breaking portion of each moving front. Solve
// backwards to the same phase at the time of separation, then integrate the
// ballistic arc with lip velocity, drag and a small crosswind.
#include "math.glsl"
#include "camera.glsl"
#include "field.glsl"
#include "grow.glsl"
#include "breakwater.glsl"
out vec4 dye;
void main(){
    gl_Position=vec4(0.,0.,-4.,1.);
    gl_PointSize=1.;
    dye=vec4(0.);
    int front=3+gl_InstanceID;
    int id=gl_VertexID;
    float phase=float(front)*TAU;
    float clock=time*1.586+hash2(ivec2(id+289,gl_InstanceID+216));
    int cycle=int(floor(clock));
    float age=fract(clock)/1.586;
    if(age>.61)return;
    float birth=time-age;
    float d0=float(front)/.056-birth*3.23;
    if(d0< -11.||d0>45.)return;
    vec4 r=rand4(vec2((id+212+37*cycle)&1023,(gl_InstanceID*17+id/1024+cycle*3)&1023));
    vec4 b=rand4(vec2((171+cycle*15+id/1024)&1023,(id+gl_InstanceID*71+cycle*31)&1023));
    float y=(hash2(ivec2(id,front))-.5)*136.+.69*(r.y-.5);
    float coast=inletX(y);
    vec2 p=vec2(coast+(d0-y*.067)/.944,y);
    float shift=1.09*(r.x-.603)+.311*n(vec2(.46*y,birth*1.54));
    float drift;
    for(int k=0;k<4;k++){
        float local=crestPhase(p,birth,.944*(p.x-coast),drift);
        p.x+=.882*((phase-local)/(.056*TAU)+shift);
    }
    vec4 wave=atSwell(p,birth);
    if(wave.w<.153||wave.w>29.8)return;
    vec2 bed=pool(p);
    if(bed.x<.14||bed.y>.071)return;
    float depth=wave.x-bed.y;
    vec2 flowing=p+vec2(birth*1.86,.24*birth);
    float noise1=f4(flowing*.47)+.4*f4(flowing*2.3);
    float linked;
    float longNoise=f4(p/12.+birth*.13);
    float crest=whiteFront(p,birth,wave.y,depth,noise1,longNoise,linked);
    float patches=fb(-.739,.322,longNoise+.416*noise1+.264*linked);
    float cap=fb(1.48,5.2,wave.w)*fb(29.,14.1,wave.w)*crest*(.21+.79*patches);
    float knot=fb(-.312,.613,.535*noise1+.47*n(flowing*1.467)+.24*n(vec2(y*2.31,birth*3.51)));
    float energy=cap*(.286+.754*knot);
    if(energy<.042||b.y>energy)return;
    float vz=(1.19+1.86*energy)*(.45+.676*r.z);
    float speed=(3.67+.94*b.z+.57*energy);
    float timeDrag=.533333*(1.-exp(-1.875*age));
    vec2 v=vec2(-speed,2.351*(b.x-.5)+.72*sin(.062*y));
    vec2 xy=p+v*timeDrag+vec2(-1.43,-.31)*(age-timeDrag);
    float h=wave.x+age*(vz-4.905*age)+.061*noise1;
    if(h<-.13)return;
    vec3 drop=vec3(xy,h);
    vec4 position=project(drop);
    if(position.w<4.||position.w>272.||abs(position.x)>position.w||abs(position.y)>position.w)return;
    float mist=step(.876,r.w);
    float radius=.0057+.0217*b.w+mist*(.047+.124*age);
    float extent=radius*res.x*lens.x/position.w;
    float size=clamp(extent,1.08,19.);
    float light=lightmap(xy).x*treeLight(drop,.036);
    float a=mix(.694,.126,mist)*(.54+.46*energy);
    a*=fb(.0,.061,age)*fb(.61,.316,age)*fb(-.032,.128,h-wave.x*.481);
    a*=min(1.,sq(extent/size));
    gl_Position=position;
    gl_PointSize=size;
    dye=vec4(mix(vec3(.156,.26,.484),vec3(2.17,2.341,2.62),light)*(.79+.31*r.z),a);
}
