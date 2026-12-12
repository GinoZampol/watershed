#include "math.glsl"
#include "camera.glsl"
#include "field.glsl"
#include "sky.glsl"
#include "grow.glsl"
#ifdef WINTER
#include "rapids.glsl"
#endif
uniform sampler2D reflection;
#if defined(ALPS) || defined(DUSK)
uniform sampler2D sceneDry,dryDepth;
vec3 refractedLight(vec3 p,vec3 T,inout float depth,vec2 startUv){
 // Intersect the refracted sightline with the same submerged terrain and
 // boulder geometry as the primary ray. The depth buffer uses reverse Z.
 float path=depth/max(.42,-T.z);
 vec2 hit=startUv;
 for(int k=0;k<3;k++){
    vec4 projected=project(p+path*T);
    vec2 sampleUv=projected.xy/max(.01,projected.w)*.5+.5;
    if(any(greaterThan(abs(sampleUv-.5),vec2(.4999))))break;
    float eyeDepth=1./max(1.e-6,textureLod(dryDepth,sampleUv,0.).x);
    vec2 screen=(sampleUv*2.-1.-subpix)/lens;
    float bed=eye.z+eyeDepth*(camDir.z+camRight.z*screen.x+camUp.z*screen.y);
    if(bed>.042||bed< -91.)break;
    hit=sampleUv;
    path=mix(path,max(.013,-bed)/max(.37,-T.z),.804);
 }
 depth=min(81.,path);
 return textureLod(sceneDry,hit,0.).rgb;
}
#endif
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
 #ifdef DUSK
 return sat(.5+.447*(r+subpix));
 #else
 return sat(.5+.5*(r+subpix));
 #endif
}
vec3 lake(vec3 p,vec3 d,float h,float pw){
 vec2 x=p.xy;
 float depth=max(0.,-h);
 float wind=.15+.82*fb(-.78,.74,f4(x/234.+time*.021));
 float gust=fb(-.71,.533,f4(x/vec2(57.,133.)+time*.033)+.37*f4(x/25.-time*.061));
 vec2 slope=(.0036+.0062*gust)*chop(x,time*.48,pw)*wind+.0018*warp(.056*x+vec2(.11,.092)*time);
 vec3 N=normalize(vec3(slope,1.));
 vec3 R=reflect(d,N);
 vec3 img=textureLod(reflection,reflectCoords(R),0.).rgb;
 float fresnel=.043+.89*pow(1.-sat(dot(-d,N)),4.27);
 float clarity=f4(x/61.);
 float seep=fb(.11,.724,.49*clarity+.31*f4(x/23.)+.44*f4(x/8.));
 float pebble=nv(p*2.15);
 vec3 shallow=mix(vec3(.194,.264,.141),vec3(.061,.154,.118),seep)*max(.31,.916+.19*f4(x/8.)+.123*clarity+.19*n(x)+.182*pebble);
 vec3 deep=vec3(.0011,.041,.046)*(.926+.15*clarity+.19*seep);
 vec3 attenuation=exp(-vec3(.246,.108,.146)*depth/max(.691,-d.z));
 vec3 inWater=mix(deep,shallow,attenuation);
 inWater+=vec3(.001,.036,.041)*exp(-depth*.047)*(.941+.191*pebble+.21*clarity);
 float shadow=min(treeLight(p,max(pw*.4,.11)),lightmap(x).r);
 #ifdef ALPS
 shadow*=veilAt(p);
 #endif
 inWater*=mix(.32,1.,shadow);
 #ifdef ALPS
 if(depth<33.){
    float distanceInWater=depth;
    vec3 T=refract(d,N,.7519);
    vec3 bed=refractedLight(p,T,distanceInWater,uv);
    float near=fb(32.,5.,depth);
    vec3 trans=exp(-vec3(.347,.142,.169)*distanceInWater);
    vec3 lagoon=mix(vec3(.0009,.121,.111),deep,fb(1.,28.,depth));
    vec2 caustic=p.xy+T.xy*distanceInWater-sun.xy*depth*.536;
    vec2 current=chop(caustic*.62,time*.36,pw);
    float dart=fb(.014,.296,length(current));
    float lightnet=(.862+.38*dart)*mix(.63,1.,shadow);
    vec3 humus=bed*trans*lightnet+lagoon*(1.-trans)*mix(.37,1.,shadow);
    float opacity=near*mix(.908,.609,fb(3.,21.,depth));
    inWater=mix(inWater,humus,opacity);
 }
 #endif
 vec3 col=mix(fog(inWater,p),img,fresnel*.944);
 col+=vec3(3.2,2.43,1.72)*shadow*pow(sat(dot(R,sun)),2241.);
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
 #ifdef WINTER
 if(h>0.||t>60000.)discard;
 #else
 if(h>.84||t>60000.)discard;
 #endif
 float pw=2.*t/(lens.x*res.x);
 #ifdef WINTER
 vec3 col=rapids(p,d,h,pw);
 #else
 #ifdef DUSK
 vec2 x=p.xy;
 float wind=.15+.82*fb(-.78,.74,f4(x/234.+time*.021));
 float gust=fb(-.52,.38,f4(x/141.+vec2(23.,17.))+.62*f4(turn(.58)*x/vec2(21.,63.)+time*.013));
 float runway=fb(.281,.93,wind*.64+gust*.61);
 float offshore=fb(.16,12.58,-h);
 float basin=fb(220.,1330.,t);
 float glade=fb(-.15,.62,f4(turn(.926)*x/vec2(131.,325.)+31.7)+.183*wind);
 float wash=(.0047+.0123*runway+.0061*glade)*(.68+.32*offshore);
 vec2 slope=wash*chop(x,time*.39,pw)+.0021*warp(.056*x+vec2(.11,.092)*time);
 vec2 breeze=.0037*turn(.44)*n2(turn(-.44)*x/vec2(.51,.196)-vec2(.067,.81)*time);
 slope+=breeze*runway*(.64+.36*offshore);
 slope*=1.-.41*basin;
 vec3 N=normalize(vec3(slope,1.));
 vec3 R=reflect(d,N);
 vec3 img=textureLod(reflection,reflectCoords(R),0.).rgb;
 float fresnel=.087+.882*pow(1.-sat(dot(-d,N)),3.48);
 // Sky irradiance in the wind streaks softens the pink reflected horizon.
 vec3 haze=vec3(.349,.476,.594)*(.68+.32*runway);
 img=mix(img,haze,(.014+.079*basin)*fb(.056,.618,luma(img)));
 vec3 lakeBed=vec3(.004,.033,.052);
 float glisten=sat(dot(R,sun));
 float shoal=fb(-8.1,-.28,h);
 if(shoal>.001){
    float shadow=treeLight(p,max(pw*.529,.055))*lightmap(p.xy).r;
    float grit=n(x*4.74)+.73*f4(x*.83);
    vec3 littoral=vec3(.021,.055,.048)*(.85+.29*grit)*(.641+shadow*.931);
    if(abs(eye.z)<350.){
        vec3 T=refract(d,N,.752);
        float depth=max(.019,-h);
        vec3 bed=refractedLight(p,T,depth,uv);
        vec3 tr=exp(-depth*vec3(.941,.447,.527));
        vec3 blue=vec3(.003,.051,.056)*(.617+.673*shadow);
        littoral=mix(blue,bed,tr);
    }
    lakeBed=mix(lakeBed,littoral,shoal);
 }
 vec3 col=mix(fog(lakeBed,p),img,fresnel);
 col+=vec3(1.,.61,.184)*pow(glisten,4671.)*fb(.27,3.8,h*-1.)*fb(.24,.91,luma(img))*.89;
 #else
 vec3 col=lake(p,d,h,pw);
 #endif
 #endif
 #endif
 frag=vec4(col,1.);
 gl_FragDepth=1./(t*dot(d,camDir));
}
