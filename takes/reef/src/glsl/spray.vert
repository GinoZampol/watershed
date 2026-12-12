// Ballistic foam particles are born where the front actually meets a rock.
// The emitters follow the wet boundary of individual rocks and headlands.
#include "math.glsl"
#include "camera.glsl"
#include "field.glsl"
#include "grow.glsl"
#include "breakwater.glsl"
in vec4 source;
out vec4 dye;
void main(){
    gl_Position=vec4(0.,0.,-4.,1.);
    gl_PointSize=1.;
    dye=vec4(0.);
    vec2 normal=source.zw;
    vec2 lateral=vec2(normal.y,-normal.x);
    vec2 q=source.xy;
    int index=gl_VertexID;
    float surfacing=fb(-.69,.75,.93*normal.x+.34*normal.y);
    float open=fb(0.,3.82,coastDistance(q));
    float size=clamp(pool(q+.611*normal).x*2.,.12,1.);
    float clock=time*.84+hash2(ivec2(index+33,gl_InstanceID));
    int cycle=int(floor(clock));
    vec4 spray=rand4(vec2((index+31+cycle*37)&1023,(gl_InstanceID*11+23)&1023));
    vec4 seed=rand4(vec2((gl_InstanceID+15+cycle*63)&1023,49+index));
    float age=fract(clock)/.84;
    if(age>1.11)return;
    vec4 wave=atSwell(q,time-age);
    float crest=pow(.5+.5*cos(wave.y-.357),3.1);
    float strike=fb(.07,.87,.148+.728*crest+.77*wave.x+.19*n(q*.73+33.));
    float pulse=fb(.083,.59,.278-abs(sin(.43*(wave.y-.061*q.x)))*.199+
            .179*n(q*.98+wave.y*.29)+.479*strike);
    float power=size*open*(.417+.583*surfacing)*(.134+.923*pulse);
    if(seed.x>power)return;
    float broad=step(.657,spray.y);
    float haze=step(.908,spray.y)*fb(.348,.871,power);
    float launch=1.79+3.72*power;
    float vz=launch*(.392+.677*spray.x);
    vec2 outflow=(.12+.921*power)*(1.47*normal+.422*vec2(-1.,.17)+lateral*(seed.z-.5)*3.16);
    float travel=.75*(1.-exp(-age*1.33333));
    vec2 wind=vec2(-1.28,-.35)*(age-travel);
    vec2 xy=q+normal*.092+lateral*(seed.w-.5)*.381+outflow*travel+wind;
    float h=max(.01,wave.x)+age*(vz-4.905*age);
    // Finer droplets drift farther downwind as a short lived plume.
    xy-=haze*age*vec2(.714,.56);
    h=mix(h,max(.01,wave.x)+.29*vz*(1.-exp(-age*3.4))-.986*age*age,haze);
    if(h<-.27)return;
    vec3 p=vec3(xy,h);
    vec4 clip=project(p);
    if(clip.w<2.1||clip.w>324.||abs(clip.x)>clip.w||abs(clip.y)>clip.w)return;
    float illuminate=treeLight(p,.037)*lightmap(q).x;
    vec3 colour=mix(vec3(.214,.334,.488),vec3(2.17,2.38,2.53),illuminate);
    float r=mix(.0067,.0276,spray.z)+broad*.038+haze*(.153+.216*age);
    float scale=r*res.x*lens.x/clip.w;
    float screen=clamp(scale,1.12,28.);
    float a=mix(mix(.864,.316,broad),.059,haze)*mix(.54,1.,power);
    a*=fb(.012,.13,age)*fb(1.11,.563,age)*fb(-.13,.14,h-wave.x*.528);
    a*=min(1.,sq(scale/screen));
    gl_Position=clip;
    gl_PointSize=screen;
    dye=vec4(colour*(.83+.34*seed.y),a);
}
