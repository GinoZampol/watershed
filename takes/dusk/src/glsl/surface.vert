#include "math.glsl"
#include "camera.glsl"
#include "field.glsl"
#ifdef ALPS
#define FOLD_POSITION_ONLY
#include "fold.glsl"
#endif
layout(location=0) in vec3 tile;
out vec3 world;
uniform int farfield;
uniform vec4 domain;
void main(){
 int extra=int(tile.z)>>12;
 int side=64<<extra;
 int gx=gl_VertexID%(side+1),gy=gl_VertexID/(side+1);
 int mask=int(tile.z)&15, stride=(int(tile.z)>>4)&255;
 if((gx==0&&(mask&1)!=0)||(gx==side&&(mask&2)!=0))gy-=gy&stride;
 if((gy==0&&(mask&4)!=0)||(gy==side&&(mask&8)!=0))gx-=gx&stride;
 vec2 p=tile.xy+(domain.z/float(1<<extra))*vec2(gx,gy);
 float h=elev(p);
 #ifdef ALPS
 if(farfield==0&&abs(p.x)<2350.&&abs(p.y)<2800.){
    vec2 g=turn(.785)*p+vec2(.274,-.167)*h;
    float grains=.251*n(g*.663)+.121*n(g*1.41+75.)+.097*n(p*2.85);
    float rock=fb(407.,656.,h);
    float shore=fb(5.2,.3,abs(h));
    h+=grains*(.18+rock*1.29+.57*shore);
 }
 #endif
 #ifdef DUSK
 if(farfield==0&&abs(h)<21.&&p.x<-.01&&abs(p.y)<1390.){
    float granite=.21*n(p/1.26)+.124*n(p/.688)+.056*n(p*3.93);
    h+=granite*fb(21.,.39,abs(h));
 }
 #endif
 if(farfield==0&&max(abs(p.x),abs(p.y))>=dom.w*.5-.025){
  vec2 a=floor(p/outer.z)*outer.z;
  vec2 uv=fract(p/outer.z);
  h=mix(mix(elev(a),elev(a+vec2(outer.z,0)),uv.x),mix(elev(a+vec2(0,outer.z)),elev(a+outer.z),uv.x),uv.y);
 }
 world=vec3(p,h);
 #ifdef ALPS
 world=foldPosition(world);
 #endif
 gl_Position=project(world);
}
