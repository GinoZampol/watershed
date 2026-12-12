#include "math.glsl"
#include "camera.glsl"
#include "sky.glsl"
in vec2 uv;
out vec4 frag;
void main(){
 vec3 d=ray(uv);
 frag=vec4(skyRaw(d),1.);
}
