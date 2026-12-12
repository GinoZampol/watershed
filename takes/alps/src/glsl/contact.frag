// Local sky visibility from the actual terrain, boulders and vegetation.
// Each subframe samples a different spiral of solid angles at the contact.
#include "math.glsl"
#include "camera.glsl"
in vec2 uv;
uniform sampler2D cameraDepth;
uniform float angleOffset;
out vec4 frag;
vec3 cameraPoint(vec2 q){
 float distance=1./max(1.e-7,textureLod(cameraDepth,q,0.).x);
 return vec3((q*2.-1.-subpix)/lens,1.)*distance;
}
vec3 closest(vec3 left,vec3 right){return abs(left.z)<abs(right.z)?left:right;}
void main(){
 vec3 p=cameraPoint(uv);
 #ifdef COVE
 float radius=clamp(.0154*p.z,.646,2.184);
 float strength=.849*fb(412.,183.,p.z);
 #elif defined(ALPS)
 float radius=clamp(.011*p.z,2.31,18.3);
 float strength=.572*fb(5930.,1580.,p.z);
 #else
 float radius=clamp(.0133*p.z,1.281,11.67);
 float strength=.468*fb(2850.,770.,p.z);
 #endif
 if(strength<.001){
    frag=vec4(1.);return;
 }
 vec2 e=vec2(1./res.x,0.);
 vec2 f=vec2(0.,1./res.y);
 vec3 a=closest(p-cameraPoint(uv-e),cameraPoint(uv+e)-p);
 vec3 b=closest(p-cameraPoint(uv-f),cameraPoint(uv+f)-p);
 vec3 normal=normalize(cross(b,a));
 float bias=2.3*p.z/(res.x*lens.x);
 float random=fract(.75487766*gl_FragCoord.x+.56984029*gl_FragCoord.y+angleOffset);
 float angle=TAU*random;
 vec2 v=vec2(cos(angle),sin(angle));
 float occlusion=0.;
 const int C=16;
 for(int k=0;k<C;k++){
    float u=(float(k)+random+.35)/float(C);
    float r=radius*(.066+.934*u*u);
    vec2 sampleUv=uv+v*(.5*r/p.z)*lens;
    v=turn(2.39996323)*v;
    vec3 dp=cameraPoint(sampleUv)-p;
    float inv=inversesqrt(max(dot(dp,dp),.0000001));
    float omega=sat((dot(normal,dp)-bias*.58)*inv-.046);
    float range=fb(1.37,.11,1./(inv*radius));
    occlusion+=omega*range;
 }
 float visibility=exp(-strength*occlusion*(3.46/float(C)));
 frag=vec4(mix(vec3(.015,.046,.089),vec3(1.),visibility),1.);
}
