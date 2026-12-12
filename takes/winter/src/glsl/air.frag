#include "math.glsl"
#include "camera.glsl"
uniform sampler2D depthImage;
uniform sampler3D fogmap;
uniform vec3 fogOrigin,fogScale;
uniform float shiftt;
in vec2 uv;
out vec4 frag;
void main(){
 float z=texture(depthImage,uv).r;
 vec3 d=ray(uv);
 float t=min(27300.,1./max(1.e-8,z*dot(d,camDir)));
 vec3 org=eye-fogOrigin-vec3(time*4.,time*1.65,0.);
 vec3 a=-org/d,b=(fogScale-org)/d;
 vec3 mi=min(a,b);vec3 mx=max(a,b);
 float t0=max(max(max(mi.x,mi.y),mi.z),250.);
 float t1=min(min(min(mx.x,mx.y),mx.z),t);
 vec3 col=vec3(0.);
 float trans=1.;
 if(t1>t0){
    float dt=max(42.,(t1-t0)/97.);
    float start=t0+dt*fract(dot(vec2(0.75487766,.56984029),gl_FragCoord.xy)+shiftt);
    float s=pow(sat(dot(d,sun)),6.);
    for(float r=start;r<t1;r+=dt){
        vec3 p=org+r*d;
        vec2 v=textureLod(fogmap,p/fogScale,0.).rg;
        if(v.x<.002)continue;
        float fine=fvol(p/96.,5,.62);
        float dens=fb(.041,.61,v.x+.25*fine+.113*nv(p*.029));
        float opacity=1.-exp(-.0058*dt*dens);
        vec3 light=mix(vec3(.32,.425,.606),vec3(2.55,2.09,1.63),sat(v.y*v.y-.19*fine));
        light*=1.+s*.84;
        light=mix(light,vec3(.439,.658,.862),.67*fb(3700.,20900.,r));
        col+=light*trans*opacity;
        trans*=1.-opacity;
        if(trans<.005)break;
    }
 }
 frag=vec4(col,1.-trans);
}
