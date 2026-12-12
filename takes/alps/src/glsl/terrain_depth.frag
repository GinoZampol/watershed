#include "camera.glsl"
in vec3 world;
layout(location=0) out float range;
void main(){
 if(reflected==1&&world.z<0.)discard;
 range=1./gl_FragCoord.w;
}
