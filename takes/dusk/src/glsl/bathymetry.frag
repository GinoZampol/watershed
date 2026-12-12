#ifndef ROCK_CAP
#include "math.glsl"
#include "field.glsl"
in vec2 uv;
#endif
void main(){
    #ifndef ROCK_CAP
    vec2 x=uv*vec2(256.,384.)-vec2(86.,190.);
    gl_FragDepth=.5+elev(x)/128.;
    #endif
}
