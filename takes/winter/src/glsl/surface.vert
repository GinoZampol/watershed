#include "math.glsl"
#include "camera.glsl"
#include "field.glsl"
layout(location=0) in vec3 tile;
out vec3 world;
uniform int farfield;
uniform vec4 domain;
void main(){
 int gx=gl_VertexID%65,gy=gl_VertexID/65;
 int mask=int(tile.z)&15, stride=int(tile.z)>>4;
 if((gx==0&&(mask&1)!=0)||(gx==64&&(mask&2)!=0))gy-=gy&stride;
 if((gy==0&&(mask&4)!=0)||(gy==64&&(mask&8)!=0))gx-=gx&stride;
 vec2 p=tile.xy+domain.z*vec2(gx,gy);
 float h=elev(p);
 if(farfield==0&&max(abs(p.x),abs(p.y))>=dom.w*.5-.025){
  vec2 a=floor(p/outer.z)*outer.z;
  vec2 uv=fract(p/outer.z);
  h=mix(mix(elev(a),elev(a+vec2(outer.z,0)),uv.x),mix(elev(a+vec2(0,outer.z)),elev(a+outer.z),uv.x),uv.y);
 }
 world=vec3(p,h);
 gl_Position=project(world);
}
