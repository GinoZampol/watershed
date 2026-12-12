#include "math.glsl"
#include "camera.glsl"
#include "field.glsl"
#include "sky.glsl"
#include "grow.glsl"
#ifdef WINTER
#include "rapids.glsl"
#endif
uniform sampler2D reflection;
in vec2 uv;
out vec4 frag;
vec2 chop(vec2 p,float t,float pw){
 vec2 a=vec2(0.);
 float r=0.;
 vec2 freq=vec2(.071,.23);
 mat2 m=turn(.46);
 float k=.38;
 for(int i=0;i<6;i++){
   vec2 wave=n2((m*p)*freq-vec2(.23,.52)*t);
   float vis=1./(1.+.21*pw*freq.y);
   a+=wave*k*vis;
   k*=.97;freq*=2.38;m=m*spin;t*=1.68;
 }
 return a;
}
vec2 reflectCoords(vec3 R){
 vec3 d=R*vec3(1.,1.,-1.);
 vec2 r=vec2(dot(d,camRight),dot(d,camUp))*lens/max(.05,dot(camDir,d));
 return sat(.5+.5*(r+subpix));
}
vec3 lake(vec3 p,vec3 d,float h,float pw){
 vec2 x=p.xy;
 float depth=max(0.,-h);
 float wind=.15+.82*fb(-.78,.74,f4(x/234.+time*.021));
 vec2 slope=.0053*chop(x,time*.44,pw)*wind+.0018*warp(.056*x+vec2(.11,.092)*time);
 vec3 N=normalize(vec3(slope,1.));
 vec3 R=reflect(d,N);
 vec3 img=textureLod(reflection,reflectCoords(R),0.).rgb;
 float fresnel=.043+.89*pow(1.-sat(dot(-d,N)),4.27);
 float clarity=f4(x/61.);
 vec3 shallow=vec3(.142,.232,.147)*(.91+.24*f4(x/8.)+.16*clarity+.11*n(x));
 vec3 deep=vec3(.0013,.026,.031)*(1.+.19*clarity);
 vec3 attenuation=exp(-vec3(.263,.126,.159)*depth/max(.612,-d.z));
 vec3 inWater=mix(deep,shallow,attenuation);
 float shadow=min(treeLight(p,max(pw*.4,.11)),lightmap(x).r);
 inWater*=mix(.32,1.,shadow);
 vec3 col=mix(fog(inWater,p),img,fresnel);
 return col;
}
#ifdef COVE
#include "surf.glsl"
#endif
void main(){
 vec3 d=ray(uv);
 if(d.z>=-.0001)discard;
 #ifdef COVE
 float t;
 vec4 wave;
 vec3 p=locateWave(d,t,wave);
 if(t>6000.||elev(p.xy)>p.z+.069||t*dot(d,camDir)*textureLod(dryDepth,uv,0.).r>1.003)discard;
 float pw=2.*t/(lens.x*res.x);
 vec3 col=ocean(p,d,t,wave,pw);
 #else
 float t=-eye.z/d.z;
 vec3 p=eye+t*d;
 float h=elev(p.xy);
 if(h>0.||t>60000.)discard;
 float pw=2.*t/(lens.x*res.x);
 #ifdef WINTER
 vec3 col=rapids(p,d,h,pw);
 #else
 #ifdef DUSK
 vec2 x=p.xy;
 float wind=.15+.82*fb(-.78,.74,f4(x/234.+time*.021));
 float gust=fb(-.52,.38,f4(x/141.+vec2(23.,17.))+.62*f4(turn(.58)*x/vec2(21.,63.)+time*.013));
 vec2 slope=(.007+.018*wind*gust)*chop(x,time*.39,pw)+.0027*warp(.056*x+vec2(.11,.092)*time);
 vec3 N=normalize(vec3(slope,1.));
 vec3 R=reflect(d,N);
 vec3 img=textureLod(reflection,reflectCoords(R),0.).rgb;
 float fresnel=.087+.882*pow(1.-sat(dot(-d,N)),3.48);
 vec3 col=mix(fog(vec3(.003,.023,.043),p),img,fresnel);
 #else
 vec3 col=lake(p,d,h,pw);
 #endif
 #endif
 #endif
 frag=vec4(col,1.);
 gl_FragDepth=1./(t*dot(d,camDir));
}
