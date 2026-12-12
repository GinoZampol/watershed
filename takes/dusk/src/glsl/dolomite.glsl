// Dolomite, metamorphic bands and talus. All detail is fixed in world space.
// Values of the material volume represent slopes in three independent directions
// and occlusion from neighbouring shards.
#include "fold.glsl"
uniform sampler3D crystals;
const mat3 tilt1=mat3(.8,.6,0., -.6,.8,0., 0.,0.,1.);
const mat3 tilt2=mat3(1.,0.,0., 0.,.96,.28, 0.,-.28,.96);
const mat3 tilt3=mat3(.96,0.,-.28, 0.,1.,0., .28,0.,.96);
const mat3 cleavage=tilt2*tilt1*tilt3;
vec4 quarry(vec3 p,mat3 axis,vec3 size,float px){
 vec3 uvw=(axis*p)/size;
 float base=min(min(size.x,size.y),size.z);
 float lod=max(0.,log2(px*182./base));
 vec4 a=textureLod(crystals,uvw,lod);
 vec3 g=transpose(axis)*((a.xyz-.5)*(1./.212)*base/size);
 return vec4(g,(a.w-.5));
}
struct Veins{
 vec3 slope;
 vec3 colour;
 float caverns;
 float fissure;
 float fleck;
 float grit;
 float lithology;
};
Veins geology(vec3 p,float px,float curvature,vec3 normal,float detail){
 // Repeated jointing at several scales, rotated around the principal fault.
 vec3 q=cleavage*p;
 float warped=fvol(q/vec3(73.,87.,91.),4,.485);
 float speck=nv(q*1.897);
 vec3 c=p+vec3(3.41,-3.53,2.81)*warped;
 c+=vec3(.633,.447,-.585)*fvol(q/13.5,3,.604);
 vec4 old=quarry(c,cleavage,vec3(273.,189.,147.),px);
 vec4 bed=quarry(c+vec3(7.,35.,92.),tilt1*tilt1*tilt3,vec3(54.,123.,67.),px);
 vec4 fine=quarry(p-vec3(8.,7.,6.),tilt2*tilt3,vec3(15.,29.,18.),px);
 float flint=fvol(q/vec3(9.3,6.83,20.78),4,.58);
 float grit=fvol(q/vec3(1.37,2.1,4.2),3,.57);
 float z=dot(p,vec3(.39,-.23,1.))+.57*flint+3.45*warped;
 float t=dot(p,vec3(.11,.87,.28));
 float patina=f4(vec2(t*.004,z*.012))+.52*warped+.13*flint+.09*grit;
 float rust=fb(-.184,.896,patina);
 float bedmark=f4(vec2(t*.011,z*.174)-vec2(71.,16.));
 float line=fb(.143,.013,abs(bedmark+.073*grit))*fb(-.125,.61,warped);
 float overhang=fb(.132,-.347,old.w+.56*bed.w+.169*fine.w-.15*curvature);
 float coloration=fb(-.62,.814,.52*warped+.174*patina+.232*flint+.054*detail);
 vec3 slate=mix(vec3(.043,.047,.061),vec3(.227,.238,.281),coloration);
 vec3 carbonate=mix(vec3(.071,.061,.059),vec3(.321,.286,.247),.29+.59*coloration);
 vec3 rock=mix(slate,carbonate,.11+.71*rust);
 float cavity=.813+.187*fb(-.231,.327,old.w+.38*bed.w+.2*fine.w);
 float roughness=max(.137,1.071+.298*flint+.212*grit+.131*speck+
                      .174*bedmark+.139*old.w+.24*bed.w+.34*fine.w-.177*line-.109*overhang);
 float shale=fb(-.32,.56,patina+.267*grit-.261*flint);
 rock*=mix(vec3(.79,.836,.886),vec3(1.121,1.086,1.052),shale);
 rock*=roughness*cavity;
 // Wells and weathered seams cut through the rock in several directions.
 vec3 slope=old.xyz*.52+bed.xyz*.79+fine.xyz*.677;
 float distanceFilter=1.-fb(1.3,4.9,px);
 slope+=vec3(flint,grit,speck)*vec3(.269,.291,.229)*distanceFilter;
 slope-=normal*dot(slope,normal);
 float amp=.93+.21*rust+.27*fb(.43,.88,overhang);
 slope*=amp*inversesqrt(1.+.68*dot(slope,slope));
 return Veins(slope,rock,cavity,overhang,speck,flint*.52+grit*.48,warped);
}
