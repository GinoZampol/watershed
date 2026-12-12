#include "shell.glsl"
uniform sampler2D cirroLayer;
vec3 stratiform(vec3 d,vec3 clearLight,float mu){
    if(d.z<.004||d.z>.226)return clearLight;
    vec3 p=eye+d*shellDistance(eye,d,shellHeight);
    vec3 q=normalize(p-vec3(time*vec2(12.7,7.8),0.));
    float a=surveyCoords(q).x;
    vec4 m=textureLod(cirroLayer,vec2(a,q.z/shellMax),.49);
    float angle=pow(mu,6.);
    float forward=pow(mu,117.);
    float edgeLight=pow(mu,22.);
    vec3 base=mix(vec3(.056,.076,.148),vec3(.317,.092,.114),angle);
    vec3 rimLight=mix(vec3(.498,.266,.192),vec3(1.678,.428,.109),angle);
    rimLight+=vec3(.757,.183,.034)*forward;
    vec3 nearSky=mix(vec3(.066,.123,.274),vec3(.348,.143,.138),angle);
    vec3 source=base*m.a+rimLight*(.671*m.r+.132*m.g)+nearSky*m.b;
    source+=vec3(.339,.087,.013)*edgeLight*m.g;
    // A longer air column gives the distant cloud fragments less contrast.
    float amount=fb(.008,.045,q.z)*fb(.221,.108,q.z)*fb(.225,.179,d.z);
    amount*=.537*exp(-length(p.xy)*.00000491);
    return clearLight*(1.-m.a*amount)+source*amount;
}
