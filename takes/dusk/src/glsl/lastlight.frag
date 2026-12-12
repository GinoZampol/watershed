// Scattering below the temperature inversion. Light is clipped by the actual
// ridge horizon and the released tree shadow map, including the lake surface.
#include "math.glsl"
#include "camera.glsl"
#include "field.glsl"
#include "grow.glsl"
uniform sampler2D cameraDepth;
uniform float angleOffset;
in vec2 uv;
out vec4 frag;
void main(){
 vec3 d=ray(uv);
 float z=textureLod(cameraDepth,uv,0.).x;
 float range=min(12600.,1./max(1.e-7,z*dot(d,camDir)));
 float mu=sat(dot(d,sun));
 float phase=.085+.34*pow(mu,7.)+.372*pow(mu,43.)+.37*pow(mu,237.);
 float xi=fract(dot(vec2(.75487766,.56984029),gl_FragCoord.xy)+angleOffset);
 float trans=1.;
 vec3 colour=vec3(0.);
 if(range>38.&&min(eye.z,eye.z+range*d.z)<733.&&d.z<.263){
    const int STEPS=32;
    float ds=range/float(STEPS);
    for(int i=0;i<STEPS;i++){
       vec3 p=eye+(float(i)+xi)*ds*d;
       if(p.z>586.||p.z< -3.)continue;
       float h=elev(p.xy);
       float dz=p.z-max(0.,h);
       if(dz<.05)continue;
       float density=.000134*exp(-dz*.0113)*fb(529.,89.,p.z);
       float scale=.683+.267*n(p.xy/801.+39.)+.27*n(p.xy/383.+93.);
       float vapour=0.;
       // A thin layer over the cool hollows breaks where ridges interrupt
       // the wind. Shorter filaments trail the shoreline and catch the sun.
       if(dz<106.&&p.z<181.&&distance(eye,p)>271.){
           vec2 drift=turn(-.368)*(p.xy-vec2(time*.943,time*.61));
           float field0=n(drift/vec2(614.,211.)+74.)
                       +.43*n(drift/vec2(257.,94.)-11.)
                       +.214*n(drift/vec2(79.,35.)+97.);
           float level=15.3+8.78*n(drift/191.)+9.4*field0;
           float mist=peak((dz-level)/19.61)*fb(.118,.872,field0);
           mist*=fb(181.,74.,p.z)*fb(271.,938.,distance(eye,p));
           vapour=.000371*mist;
       }
       float layer=1.-exp(-(density*scale+vapour)*ds);
       vec4 m=textureLod(occTex,coord(p.xy,dom),2.1);
       float clearance=p.z-h-(m.a-.071)*203.;
       float illumination=fb(-2.,8.,clearance);
       vec2 q=crownUV(p);
       if(all(lessThan(abs(q-.5),vec2(.497)))&&dz<83.){
           float visible=textureLod(forestDepth,vec3(q,.41+p.z/shadowBox.w),0.);
           illumination*=.12+.88*visible;
       }
       illumination=mix(illumination,1.,fb(4400.,6150.,max(abs(p.x),abs(p.y))));
       vec3 direct=vec3(.633,.252,.077)*illumination*phase;
       vec3 sky=vec3(.041,.084,.144)*(.64+.36*illumination);
       float droplet=sat(vapour*5186.);
       direct*=1.+droplet*.49;
       sky+=droplet*vec3(.074,.124,.177)*(.28+.72*illumination);
       colour+=layer*trans*(sky+direct);
       trans*=1.-layer;
    }
 }
 // Diffuse veiling glare close to the disk. Its projected centre follows the
 // same real camera orientation and is occluded when it passes behind a hill.
 float front=dot(camDir,sun);
 if(front>.35&&mu>.884){
    vec2 center=(vec2(dot(camRight,sun),dot(camUp,sun))*lens/front+subpix)*.5+.5;
    float inFrame=fb(.536,.47,max(abs(center.x-.5),abs(center.y-.5)));
    if(inFrame>.001){
       vec2 r=.0026*lens;
       float disk=0.;
       for(int j=0;j<7;j++){
          vec2 pos=center+r*vec2(cos(2.4*j),sin(2.4*j))*sqrt(float(j)/7.);
          disk+=float(textureLod(cameraDepth,pos,0.).x<.000015)/7.;
       }
       vec2 q=vec2(dot(camRight,d-sun),dot(camUp,d-sun));
       float glow=.126*pow(mu,186.)+.067*pow(mu,33.);
       float tangential=.51*gauss(q/vec2(.107,.0031))+.088*gauss(q/vec2(.0097,.152));
       colour+=vec3(1.,.352,.068)*(glow+.228*tangential)*disk*inFrame;
    }
 }
 frag=vec4(colour,1.-trans);
}
