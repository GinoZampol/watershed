#include "math.glsl"
#include "camera.glsl"
#include "field.glsl"
#include "sky.glsl"
#include "grow.glsl"
in vec2 uv;
uniform sampler2D terrainRange;
out vec4 frag;
void main(){
 float viewZ=texelFetch(terrainRange,ivec2(gl_FragCoord.xy),0).r;
 vec2 plane=(uv*2.-1.-subpix)/lens;
 vec3 pe=camDir+camRight*plane.x+camUp*plane.y;
 if(viewZ<.5){
    frag=vec4(skyRaw(normalize(pe)),1.);
    return;
 }
 vec3 p=eye+viewZ*pe;
 float d=distance(eye,p);
 float pw=max(.01,2.*d/(lens.x*res.x));
 vec3 N=tn(p.xy,pw*.49);
 vec3 mb=tn(p.xy,max(9.,pw*2.));
 vec4 light=lightmap(p.xy);
 float cv=clamp((.5-light.b)*2.,-.8,.8);
 float ao=clamp(light.g*1.24+cv*.49,.04,1.);
 vec3 albedo=vec3(.12,.14,.08);
 float occ=light.x*treeLight(p,max(pw*.37,.12));
 vec2 canopyAmt=coverage(p,12.);vec2 nearby=coverage(p,4.);
 ao*=1.-.83*max(.64*nearby.r+.36*canopyAmt.r,canopyAmt.g);
 vec3 tint=vec3(1.);
 #ifdef ALPS
 float f=f4(p.xy/59.);
 float f2=f4(p.xy/13.);
 float low=f4(p.xy/290.+110.);
 vec3 geologic=vec3(turn(.72)*p.xy+vec2(.31,-.42)*p.z,p.z);
 float r=fvol(geologic/vec3(7.7,5.6,16.),4,.61);
 float r2=fvol((geologic+vec3(61.,-81.,-42.))/vec3(1.46,2.4,6.1),3,.58);
 float v=vor(geologic.xz/vec2(12.45,43.)+warp(p.xy/8.)*.099+warp(p.xy/47.)*.324);
 float slab=sin(dot(p,vec3(.39,-.23,1.))*.81+f4(p.xy/14.)*.61);
 float lines=fb(.092,.014,v);
 float bump=r*.95+r2*.34+v*1.14+.206*slab-.31*lines;
 vec3 dp1=dFdx(p),dp2=dFdy(p),r1=cross(dp2,N),r2v=cross(N,dp1);
 float det=dot(dp1,r1);
 vec3 grad=sign(det)*(dFdx(bump)*r1+dFdy(bump)*r2v)/max(.0001,abs(det));
 float fleck=n(p.xy/.54);
 float weather=fb(4350.,9200.,length(p.xy));
 float glaciers=fb(.717,.825,.59*mb.z+.25*N.z+.16*tn(p.xy,47.).z+.094*f+.063*f2-.28*cv+.00055*(p.z-703.-weather*518.)+.261*mb.x+.022*fleck+.079*mb.y);
 glaciers=max(glaciers,fb(.74,.805,.47*tn(p.xy,47.).z+.25*N.z-.23*cv+.56*mb.x+.00054*(p.z-711.)+.05*f2));
 glaciers*=fb(561.,756.,p.z);
 float meadow=fb(.654,.812,N.z*.28+.72*mb.z+.075*f2-.066*cv-.15*fb(680.,1310.,p.z));
 vec3 grass=mix(vec3(.032,.067,.012),vec3(.222,.266,.05),sat(.51+f*.23+low*.34+f2*.14));
 grass*=1.+.2*fleck+.13*r;
 vec3 rock=mix(vec3(.105,.100,.106),vec3(.318,.28,.238),sat(.58+f*.17+r*.41+f2*.36+.16*fleck));
 rock*=max(.12,.878+.186*r+.13*fleck+.114*r2+.063*slab-.273*lines);
 vec3 snow=vec3(.815,.875,.94)*(1.+f2*.034+r*.045);
 albedo=mix(mix(rock,grass,meadow),snow,glaciers);
 float wood=fb(.16,.42,.55+low*.62+f*.17+f2*.12-.48*fb(220.,650.,p.z))*fb(.43,.75,N.z)*fb(6.,45.,p.z);
 albedo=mix(albedo,vec3(.036,.073,.018)*(.83+.19*f2+.21*fleck),max(wood*fb(2860.,4905.,length(p.xy)),sat(1.7*canopyAmt.r)));
 N=normalize(N-min(1.28,1.18/max(.1,length(grad)))*mix(.61,.072,max(glaciers,meadow))*grad);
 #endif
 vec3 ambient=vec3(.114,.205,.317)*(.62+.38*N.z)*pow(ao,1.7);
 vec3 direct=vec3(2.26,1.78,1.18)*occ*max(0.,dot(N,sun));
 #ifdef COVE
 float grain=n(p.xy/.084);
 float dust=f4(p.xy/.734);
 float ripple=sin(p.x*46.+p.y*4.+3.6*f4(p.xy/.541));
 float flecks=fb(.42,.82,grain+.174*dust);
 vec3 sand=vec3(.714,.542,.379)*max(.31,1.+.041*grain+.067*dust+.034*f4(p.xy/8.)+.024*ripple-.218*flecks);
 sand*=mix(vec3(.37,.378,.359),vec3(1.),fb(.08,1.36,p.z+.038*dust));
 vec3 earth=vec3(.071,.058,.018)*(.74+.29*dust+.2*grain);
 vec3 rock=vec3(.177,.159,.144)*max(.12,.78+.34*grain+.24*dust+.39*fvol(p/2.6,4,.65));
 rock*=mix(.26,1.,fb(.04,.838,p.z));
 float grove=fb(2.15,3.01,p.z+f4(p.xy/2.)*.38+nearby.r*.38);
 float cliff=max(fb(.88,.61,N.z-.13*dust),fb(3.25,5.48,p.z));
 albedo=mix(mix(sand,earth,grove),rock,cliff);
 vec2 seabed=p.xy+warp(p.xy/7.)*1.23;
 float reef=fb(.07,.53,.63*f4(seabed/21.)+.29*f4(seabed/8.)+.16*f4(p.xy/1.82)+.075*grain);
 reef*=fb(-1.32,-3.97,p.z);
 float rip=.89+.079*sin(46.*dot(p.xy,vec2(.883,.25))+1.68*f4(p.xy*1.06))+.087*dust;
 vec3 bottom=mix(vec3(.397,.333,.261)*rip,vec3(.027,.064,.043)*max(.31,1.+.42*dust+.27*grain),reef);
 albedo=mix(albedo,mix(bottom,rock*.544,cliff),fb(-.14,-1.69,p.z));
 ao*=.97-.26*canopyAmt.r;
 ambient=vec3(.246,.364,.497)*pow(ao,1.31)*(.65+.35*N.z);
 direct=vec3(1.82,1.63,1.37)*occ*max(0.,dot(N,sun));
 #endif
 #ifdef WINTER
 float bump=n(p.xy/.34);
 float tintSnow=f4(p.xy/1.76);
 float crystals=nv(p*35.1);
 float bed=fvol(p*vec3(1.71,1.83,2.29),4,.59);
 float flint=fvol(p*vec3(7.46,7.01,8.52),3,.58);
 float drift=f4(turn(.82)*p.xy*vec2(.52,3.98));
 float contact=coverage(p,.91).r;
 ao*=1.-.575*contact;
 float sleet=fb(.68,.1,mb.z)*fb(.59,.87,N.z);
 float u=fb(.497,.659,N.z*.86+.14*mb.z+.167*tintSnow+.152*bed+.104*flint-.063*cv+.049*bump);
 float shelf=fb(.21,.903,p.z)*fb(1.97,.78,p.z);
 u=max(u,.93*shelf*fb(-.1,.42,N.z+.13*bed+.17*flint));
 u*=fb(.09,.526,p.z+.216*tintSnow+.059*flint);
 vec3 snow=vec3(.85,.879,.906)*(.976+.018*bump+.014*tintSnow+.021*drift+.014*crystals);
 vec3 crag=vec3(.082,.091,.119)*max(.168,.909+.29*bump+.23*tintSnow+.37*bed+.32*flint);
 albedo=mix(crag,snow,max(u,.74*sleet));
 N=normalize(N+mix(.242,.032,u)*vec3(bed,bump,flint));
 float sparkle=fb(.74,.956,crystals)*pow(sat(dot(normalize(sun+normalize(eye-p)),N)),18.)*u;
 ambient=vec3(.167,.296,.507)*pow(ao,.908)*(.74+.26*N.z);
 direct=vec3(2.16,1.997,1.771)*(max(0.,dot(N,sun))+sparkle*1.126)*occ;
 #endif
 #ifdef DUSK
 float stand=fb(-.03,.86,f4(p.xy/193.)+.72*f4(p.xy/39.));
 albedo=mix(vec3(.016,.043,.019),vec3(.069,.096,.037),stand);
 albedo*=clamp(.97+.56*n(p.xy/5.)+.28*f4(p.xy/16.),.26,1.83);
 ambient=vec3(.172,.282,.431)*ao;
 direct=vec3(3.21,1.894,.74)*occ*max(0.,dot(N,sun));
 #endif
 vec3 col=albedo*(ambient+direct);
 frag=vec4(fog(col,p),1.);
}
