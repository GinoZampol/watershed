#include "math.glsl"
#include "camera.glsl"
#include "grow.glsl"
in vec3 localPos,localNormal;
in vec2 tc;
in float val,kind;
in vec4 plant,seed;
out vec3 world,nml,model;
out vec2 st;
out float lum;
flat out vec4 meta;
flat out int tag;
flat out vec4 root;
uniform int phase;
void main(){
 float h=plant.w;
 float angle=seed.x;
 mat2 rt=turn(angle);
 vec3 v=localPos;
 v.xy=rt*(v.xy*seed.y);
 world=plant.xyz+h*v;
 #ifdef WINTER
 if(kind==3.){
   float drift=fb(-.1,.56,localPos.z+.117*localPos.x+.14*localNormal.z);
   float lift=min(.224,.286*h)*drift*(.74+.44*seed.w);
   world.z+=lift;
   world.xy+=lift*rt*localNormal.xy*.38;
 }
 #endif
 #ifdef COVE
 if(phase==0&&kind>6.){
   vec2 gust=vec2(.052,.026)*sin(.105*plant.y+.19*plant.x+1.5*time)+.014*vec2(sin(2.42*time+.31*world.y),cos(1.7*time+.64*world.x));
   world.xy+=gust*fb(.53,1.1,v.z);
 }
 #endif
 nml=vec3(rt*localNormal.xy,localNormal.z*seed.y);
 meta=seed;model=localPos;tag=int(kind+.5);st=tc;lum=val;root=plant;
 if(phase==1){
    gl_Position=vec4((crownUV(world)-.5)*2.,(world.z/shadowBox.w-.09)*2.,1.);
 }else if(phase==2){
    gl_Position=vec4((world.xy-canopyBox.xy)/(.5*canopyBox.z),(world.z/canopyBox.w-.09)*2.,1.);
 }else gl_Position=project(world);
}
