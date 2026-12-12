#include "math.glsl"
in vec2 uv;
#ifdef MASTER
layout(location=0) out uvec4 frag;
#else
out vec4 frag;
#endif
uniform sampler2D sourceImg,blurA,blurB,blurC,blurD,blurE,blurF,blurG;
uniform float gain;
uniform int frameIndex;
vec3 film(vec3 x){
 x=max(vec3(0.),x);
 const float a=2.51,b=.042,c=2.43,d=.614,e=.16;
 return sat((x*(a*x+b))/(x*(c*x+d)+e));
}
vec3 glow(vec2 p){
 vec3 v=.10*texture(blurA,p).rgb+.12*texture(blurB,p).rgb+.14*texture(blurC,p).rgb;
 v+=.16*texture(blurD,p).rgb+.17*texture(blurE,p).rgb+.145*texture(blurF,p).rgb+.165*texture(blurG,p).rgb;
 return v;
}
void main(){
 vec2 q=uv-.5;
 float r=dot(q,q);
 vec2 p=q*(.991+.017*r)+.5;
 vec3 col=texture(sourceImg,p).rgb;
 vec2 px=1./vec2(textureSize(sourceImg,0));
 vec3 softened=.25*(texture(sourceImg,p+px).rgb+texture(sourceImg,p-px).rgb+texture(sourceImg,p+px*vec2(1,-1)).rgb+texture(sourceImg,p+px*vec2(-1,1)).rgb);
 vec3 delta=(col-softened);
 col+=clamp(delta,-col*.67,vec3(.6))*.139;
 vec3 v=glow(p);
 col+=v*vec3(.063,.057,.048);
 col*=gain*(1.-r*.58);
 // A slight blue lift in the shadows, a smooth shoulder on snow, sky and sun.
 float lum=luma(col);
 col=mix(col,vec3(lum),.045+.15*fb(1.2,4.2,lum));
 col=film(col);
 col=pow(col,vec3(.463));
 col+=vec3(.009,.021,.029)*(1.-col);
 col+=vec3(.012,.006,-.013)*fb(.46,.92,luma(col));
 col=mix(vec3(luma(col)),col,1.05);
 float grain=hash2(ivec2(gl_FragCoord.xy)+ivec2(1241,173)*frameIndex)+hash2(ivec2(gl_FragCoord.xy)+ivec2(77,1612)*(frameIndex+1))-1.;
 col+=grain*(.004+.004*sat(luma(col)));
 #ifdef MASTER
 frag=uvec4(floor(sat(col)*65535.+.5),65535u);
 #else
 frag=vec4(sat(col),1.);
 #endif
}
