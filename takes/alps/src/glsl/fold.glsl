// A volume-preserving shear moves the exposed rock laterally. The transverse
// coordinate and elevation are invariant, so the inverse and the transformed
// normal can both be recovered exactly at the shaded point.
const vec2 acrossRock=vec2(.6,.8);
const vec2 shearRock=vec2(-.8,.6);
vec3 dipNoise(vec2 st,vec2 U,vec2 V,vec2 phase){
 vec2 q=vec2(dot(st,U),dot(st,V))+phase;
 #ifdef FOLD_POSITION_ONLY
 return vec3(n(q),0.,0.);
 #else
 vec3 f=nd(q);
 return vec3(f.x,f.y*U+f.z*V);
 #endif
}
vec3 foldAt(vec3 p){
 if(p.z<=336.)return vec3(0.);
 vec2 t=vec2(dot(p.xy,acrossRock),p.z);
 vec3 rough=dipNoise(t,vec2(.007213,.00146),vec2(.00324,.00967),vec2(36.,-19.));
 vec3 joint=dipNoise(t,vec2(.0162,-.00677),vec2(.0041,.0116),vec2(-55.,156.));
 vec3 resistant=dipNoise(t,vec2(.0094,-.01403),vec2(.01836,.0451),vec2(115.,33.));
 vec3 vein=dipNoise(t,vec2(.0621,-.02715),vec2(.01929,.03876),vec2(-11.,8.));
 // The incisions are strongest in the brittle beds and turn with the uplift.
 vec3 scarp=vec3(abs(joint.x)-.4,sign(joint.x)*joint.yz);
 vec3 strata=dipNoise(t,vec2(.01126,-.0031),vec2(.0029,.0038),vec2(163.,114.));
 vec3 cut=vec3(abs(strata.x)-.372,sign(strata.x)*strata.yz);
 vec3 result=rough*11.3+scarp*13.8+resistant*2.88+vein*1.81+cut*21.7;
 float fade=ramp(336.,799.,p.z);
 float boundary=result.x*(6.*fade*(1.-fade)/463.);
 result*=fade*fade*(3.-2.*fade);
 result.z+=boundary;
 return result;
}
vec3 foldPosition(vec3 p){
 p.xy+=shearRock*foldAt(p).x;
 return p;
}
vec3 foldNormal(vec3 N,vec3 folded){
 vec3 grad=vec3(acrossRock*folded.y,folded.z);
 return normalize(N-dot(N.xy,shearRock)*grad);
}
