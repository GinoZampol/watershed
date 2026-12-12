#include "math.glsl"
#include "camera.glsl"
uniform sampler2D depthImage;
uniform sampler3D fogmap,weatherCells;
#include "field.glsl"
#include "sky.glsl"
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
    float xi=fract(dot(vec2(.75487766,.56984029),gl_FragCoord.xy)+shiftt);
    vec3 cellScale=vec3(textureSize(weatherCells,0))/fogScale;
    vec3 invDir=1./(d*cellScale);
    vec3 side=step(vec3(0.),d);
    float mu=sat(dot(d,sun));
    float path=.68*pow(mu,6.)+.37*pow(mu,19.);
    float r=t0+.02;
    // Traverse an occupancy hierarchy. All nonempty bricks integrate the
    // same physical extinction, even when the camera crosses a brick boundary.
    for(int k=0;k<258;k++){
        if(r>=t1||trans<.003)break;
        vec3 start=org+r*d;
        vec3 cell=start*cellScale;
        float majorant=texelFetch(weatherCells,ivec3(floor(cell)),0).r;
        if(majorant<.002){
            vec3 delta=(side-fract(cell))*invDir;
            float empty=min(delta.x,min(delta.y,delta.z));
            r+=max(.25,empty+.081);
            continue;
        }
        float dt=min(t1-r,mix(11.25,44.,fb(1120.,14900.,r)));
        vec3 p=start+xi*dt*d;
        vec2 v=textureLod(fogmap,p/fogScale,0.).rg;
        r+=dt;
        if(v.x<.002)continue;
        float fine=fvol(p/97.,5,.633);
        float detail=nv(p*.029)+.453*nv(p*.106);
        float threshold=v.x+.508*fine+.36*detail;
        float dens=fb(.321,.734,threshold)*fb(.011,.211,v.x);
        float opacity=1.-exp(-.0107*dt*dens);
        float direct=sat(v.y*v.y*v.y-.263*fine-.153*detail);
        vec3 light=mix(vec3(.122,.169,.241),vec3(2.372,1.881,1.53),direct);
        light*=1.+path;
        light+=vec3(.113,.097,.083)*fb(.59,.045,v.x);
        light=mix(light,vec3(.439,.658,.862),.73*fb(3700.,20900.,r));
        col+=light*trans*opacity;
        trans*=1.-opacity;
    }
 }
 // Morning aerosol in the low valleys. Integrate along the line of sight,
 // using the terrain horizon and the optical depth of the moving cloud field.
 vec3 air=vec3(0.);
 float loss=1.;
 float mu=sat(dot(d,sun));
 float endAt=min(9800.,t);
 if(endAt>350.&&min(eye.z,eye.z+endAt*d.z)<1450.){
    float xi=fract(dot(vec2(.75487766,.56984029),gl_FragCoord.xy)+shiftt);
    float phase=.085+.394*pow(mu,2.7)+.62*pow(mu,11.);
    const int steps=18;
    float ds=endAt/float(steps);
    for(int k=0;k<steps;k++){
       vec3 p=eye+(float(k)+xi)*ds*d;
       if(p.z>1450.||p.z<0.)continue;
       vec2 g=coord(p.xy,dom);
       float boundary=fb(.499,.445,max(abs(g.x-.5),abs(g.y-.5)));
       if(boundary<.002)continue;
       float h=textureLod(field,g,3.54).r;
       float delta=p.z-max(0.,h);
       if(delta<0.)continue;
       float clear=(textureLod(occTex,g,3.54).a-.031)*655.;
       float density=.000064*fb(1450.,443.,p.z)*exp(-delta*.00247);
       density*=.605+.253*n(p.xy/877.+41.)+.142*n(p.xy/316.-13.);
       float exposure=veilAt(p)*fb(-27.,51.,delta-clear);
       vec3 scatter=vec3(1.09,.779,.491)*phase*exposure+vec3(.039,.084,.144);
       float amount=sat(ds*density*boundary);
       air+=scatter*loss*amount;
       loss*=1.-amount;
    }
 }
 col=air*(.374+.626*trans)+col*(.66+.34*loss);
 trans*=loss;
 frag=vec4(col,1.-trans);
}
