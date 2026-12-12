#include "math.glsl"
#include "camera.glsl"
#include "sky.glsl"
in vec3 where,upward,feather;
out vec4 frag;
void main(){
 vec3 N=normalize(upward);
 vec3 V=normalize(eye-where);
 if(dot(N,V)<0.)N=-N;
 float side=max(0.,dot(N,sun));
 float rim=pow(1.-sat(dot(V,N)),3.)*pow(sat(dot(-V,sun)),5.);
 vec3 sky=vec3(.178,.26,.331)*(.49+.51*N.z);
 vec3 sunset=vec3(3.21,1.562,.443)*side;
 vec3 col=feather*(sky+sunset)+vec3(.31,.162,.062)*rim;
 frag=vec4(fog(col,where),1.);
}
