#include "math.glsl"
#include "camera.glsl"
#include "sky.glsl"
#include "field.glsl"
#include "grow.glsl"
#include "rills.glsl"
in vec3 where;
in float ribbon;
out vec4 frag;
void main(){
 vec3 p=where;
 float y=abs(p.y);
 float x=(p.x-runoff(p.y));
 float surf=riverHead(p.y);
 float depth=surf-elev(p.xy);
 if(depth<-.12||abs(x)>rillWidth(p.y)+2.05||y<610.||y>2760.)discard;
 float alive=fb(p.y>0.?687.:623.,p.y>0.?779.:674.,y)*fb(2760.,2520.,y);
 if(alive==0.)discard;
 vec2 eddy=vec2(x,y+time*2.51);
 float pw=2.*distance(eye,p)/(lens.x*res.x);
 float m=f4(eddy*vec2(.258,.133))+.41*f4(eddy*.68);
 float turbulence=fb(-.6,.85,f4(p.xy/22.)+.5*n(p.xy/9.)+.52*sat(.89-depth));
 float b=nv(vec3(eddy*.78,time*.31));
 float white=fb(.28,.92,turbulence+.35*m+.19*b);
 float shadow=lightmap(p.xy).r*treeLight(p,max(pw*.57,.37))*veilAt(p);
 float fleck=.47*fb(.221,.01,abs(m-.18))+.57*white;
 vec3 N=normalize(vec3(.091*m,.056*b-.027*sign(p.y),1.));
 vec3 R=reflect(normalize(p-eye),N);
 vec3 col=mix(vec3(.026,.115,.104),clearSky(R),.115+.09*turbulence);
 col=mix(col,vec3(.746,.828,.868),sat(.106+.264*turbulence+.625*fleck));
 col*=mix(vec3(.27,.44,.61),vec3(1.,.889,.74)*1.375,shadow);
 col=mix(vec3(.014,.093,.122),col,alive)*mix(.53,1.,fb(.04,.77,depth));
 float mouth=mix(1.,fb(.025,.839,alive),fb(.143,-.63,surf-depth));
 frag=vec4(fog(col,p),mouth);
}
