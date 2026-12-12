#include "math.glsl"
in vec3 local;
in vec4 plant;
in vec2 seed;
void main(){
    vec3 v=local;
    v.xy=turn(seed.x)*(v.xy*seed.y);
    vec3 p=plant.xyz+plant.w*v;
    vec2 uv=(p.xy+vec2(86.,190.))/vec2(256.,384.);
    gl_Position=vec4(uv*2.-1.,p.z/64.,1.);
}
