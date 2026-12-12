uniform sampler2D chopWave,rippleWave,sceneDry,dryDepth,focusPlane;
#include "breakwater.glsl"
vec3 locateWave(vec3 d,out float t,out vec4 wave){
 t=-eye.z/d.z;
 vec3 p=eye+t*d;
 for(int i=0;i<5;i++){
    wave=mainSwell(p.xy);
    t+=.81*(wave.x-p.z)/d.z;
    p=eye+t*d;
 }
 wave=mainSwell(p.xy);
 return p;
}
vec2 pixelOf(vec3 p){
 vec4 u=project(p);return clamp(u.xy/max(.01,u.w)*.5+.5,.001,.999);
}
float caustic(vec2 p,float width,float depth){
 // Reproject to the origin of the downwelling ray. The four RGB+A channels
 // contain concentrations of flux at increasing depths through the water.
 vec3 incoming=refract(-sun,vec3(0.,0.,1.),.75188);
 vec2 focus=p-incoming.xy*(depth/-incoming.z);
 float lod=max(0.,log2(width*float(textureSize(focusPlane,0).x)/17.));
 vec2 local=focus+.052*warp(focus*.36);
 vec4 a=textureLod(focusPlane,local/17.,lod);
 vec4 b=textureLod(focusPlane,(turn(.58)*local+vec2(4.,8.))/23.417,max(0.,lod-.46));
 vec4 m=.73*a+.27*b;
 float f=mix(m.r,m.g,fb(.68,1.52,depth));
 f=mix(f,m.b,fb(1.52,3.15,depth));
 return mix(f,m.a,fb(3.15,6.6,depth));
}
vec3 bottomColour(vec3 p,vec3 T,inout float distanceInWater,float t){
 // Refine the ray hit against the rasterized rocks and rippled sand.
 vec2 hit=uv;
 float cosView=dot(ray(uv),camDir);
 for(int j=0;j<3;j++){
    vec2 sampleUv=pixelOf(p+T*distanceInWater);
    vec2 q=(sampleUv*2.-1.-subpix)/lens;
    float z=1./max(1.e-7,textureLod(dryDepth,sampleUv,0.).x);
    float h=eye.z+z*(camDir.z+camRight.z*q.x+camUp.z*q.y);
    if(z<t*cosView-.014||h>p.z+.013||h< -62.)break;
    hit=sampleUv;
    float target=max(0.,p.z-h)/max(.29,-T.z);
    distanceInWater=mix(distanceInWater,target,.796);
 }
 return textureLod(sceneDry,hit,0.).rgb;
}
float lace(vec2 q){
 vec2 w=q+warp(q*.921)*.129+.03*n2(q*5.45);
 float a=vor(w*2.7),v=vor(w*6.37+3.);
 float wave=1.-abs(n(w*4.8));
 return sat(fb(.081,.005,a)*1.12+fb(.062,.011,v)*.52+fb(.86,.982,wave)*.23-.031);
}
vec3 breakers(vec2 x,vec4 wave,float depth,float rock,float wet,float pw){
 float s=wave.w;
 float group=fb(-4.,2.,s)*fb(31.,14.,s);
 vec2 drift=x+vec2(time*1.86,.24*time);
 float noise1=f4(drift*.47)+.4*f4(drift*2.3)+.19*nv(vec3(x*4.27,time));
 float noise2=f4(drift*2.6+7.13)+.52*f4(drift*5.77);
 float longNoise=f4(x/12.+time*.13);
 float linked;
 float breaking=whiteFront(x,time,wave.y,depth,noise1,longNoise,linked);
 float r=fract((wave.y+.192*noise1+.106*noise2+.174*n(x*.813))/TAU+.5)-.5;
 float patches=fb(-.739,.322,longNoise+.416*noise1-.147*noise2+.264*linked);
 float m=r*17.857;
 float churning=fb(-.654-.576*breaking,.086,m)*fb(2.21+1.59*breaking+.81*noise1,.19,m);
 float wake=fb(-.754-.483*breaking,.085,m)*fb(5.96+1.57*noise1,.51,m);
 float breaker=group*(churning*.919+.209*wake)*(.224+.838*patches)*(.176+.86*breaking);
 float shoal=fb(.125,.62,depth)*fb(3.26,1.14,depth);
 float shallow=fb(.087,.008,depth);
 float swash=fb(.932,.106,depth+.14*noise1)*fb(-4.,-.52,s+2.49);
 float foamEdge=fb(.37,.067,depth+.097*noise2)*fb(.213,-.021,s);
 float secondary=peak((m-4.1-.723*longNoise-.331*noise1)/(.449+.348*patches));
 float shelf=fb(.51,2.1,s+1.)*fb(3.19,.25,rock-.41*noise1);
 float turbulence=fb(-.09,.61,rock+.161*noise2)*shelf;
 float bore=group*peak((m+.124)/(.245+.197*breaking+.068*noise1))*(.341+.659*breaking);
 vec2 push=vec2(1.64,.211)*sin(.62*time+.16*x.y+longNoise*.19)*fb(2.51,.23,depth);
 float film=lace(x*vec2(.52,.67)+vec2(.347*time,.05*time)+push*.224+warp(x*.437+time*.15)*.17);
 float fizz=lace(drift*1.96+noise1*.116);
 // An aerated surface film stretches along the swash, then breaks into
 // isolated islands as it drains. Its leading edge follows the wet contour.
 float damp=fb(1.37,.079,depth);
 float slack=fb(.69,.14,depth)*fb(.348,-.1,s)*fb(5.3,1.38,abs(s));
 vec2 grainQ=vec2(1.29,.741)*(x+vec2(.81*time,.069*time)+push*.416);
 float wetSkin=fb(-.26,.526,.743*noise1+.148*noise2+.284*n(grainQ*2.7));
 float wrinkles=fb(.173,.061,abs(depth-.051+.046*noise1+.018*noise2));
 float sheet=.739*swash*film+.779*shallow+.262*foamEdge*film;
 sheet+=.195*wrinkles*damp+.278*slack*(wetSkin-.257);
 float opaque=fb(.203,.746,breaker+.36*noise1+.23*noise2)*fb(.11,.55,breaker+.11*bore);
 float net=(.562*fizz+.738*film)*max(0.,wake+.283*bore)*group*(.236+.916*breaking);
 net+=secondary*group*sat(.106+.64*film+.291*noise1)*fb(-.45,.42,longNoise-.32*linked);
 net+=group*fb(.081,.661,depth)*fb(1.38,.326,depth)*.43*film;
 float cells=film*.37*turbulence;
 float holes=fb(.041,.61,noise1*.461+.33*longNoise+.43*f4(drift*.81+.417))*.59;
 float flake=fb(.57,1.04,noise2+.431*noise1)*fb(.147,.74,breaker)*fb(.117,.284,film);
 float foam=sat(.014*swash+sheet+(.966-.638*holes)*opaque+net+.248*breaker+.327*bore+cells-.313*flake);
 float splash=fb(.231,.959,.47*noise2+.41*noise1+.173*film);
 foam+=.439*splash*fb(.345,1.03,bore+churning*.662)*group;
 float cliff=fb(.24,1.21,max(abs(x.y)-60.,abs(s)*.27));
 float white=fb(.21,.932,shelf*(.61+noise1*.57+.44*noise2));
 float halo=turbulence*fb(-.65,.21,noise1)*fb(.64,.06,rock);
 float reflected=sin(rock*3.47-time*2.821+.769*longNoise);
 float impact=fb(.19,.822,.47+.41*cos(wave.y-.87)+.28*noise1);
 float flecks=fb(.37,.84,.42*noise1+.73*noise2)*fb(4.16,.19,rock)*fb(-.18,.16,rock);
 foam=max(foam,cliff*sat(.74*white+.91*film*turbulence+.58*halo+.77*flecks*impact+
        turbulence*fb(.11,.61,film+.268*noise1-.417*noise2)*.34+
        .39*fb(.78,.97,reflected)*film*fb(5.78,.32,rock)));
 float shell=fb(.074,.86,.28*noise1+.392*noise2+.233*f4(x*.53+rock*.321))*fb(2.64,.071,rock);
 foam=sat(foam*(1.-cliff*shell*.632)+.54*turbulence*fb(.51,.91,impact)*fb(.71,.908,fizz));
 foam*=fb(-.045,.031,depth);
 float aerated=nv(vec3(drift*12.16+noise1*.15,2.1*time));
 // In the lee of each crest the wake loses light over its first metre.
 // The moving lace is thinner and more translucent than the white roller.
 float roller=fb(-1.54,-.22,m)*fb(.118,-.119,m)*group*breaking;
 float blue=fb(.21,.842,.358*longNoise-.437*noise1+.529*noise2+.37*film);
 float cavities=fb(.207,.937,blue+.256*aerated+.314*roller+.137*fizz);
 float g=clamp(.502+.473*noise2+.314*noise1+.19*bore+.217*aerated-.23*cavities-.187*roller,.0,1.);
 float light=mix(.218,1.583,g);
 return vec3(foam,light,breaker+.24*shoal);
}
vec3 ocean(vec3 p,vec3 d,float t,vec4 wave,float pw){
 vec2 x=p.xy;
 float s=wave.w;
 vec2 poolData=pool(x);
 float rock=poolData.x;
 float depth=max(.0,p.z-poolData.y);
 float wet=fb(-1.4,2.,s);
 vec2 ds=vec2(.091,0.);
 vec2 slope=vec2(mainSwell(x+ds).x-mainSwell(x-ds).x,mainSwell(x+ds.yx).x-mainSwell(x-ds.yx).x)/(ds.x*2.);
 vec4 mid=textureLod(chopWave,x/17.,max(0.,log2(19.*pw)));
 vec4 micro=textureLod(rippleWave,x/3.65,max(0.,log2(74.*pw)));
 float gust=fb(-.77,.56,n(x/24.+time*.043)+.21*f4(x/12.));
 vec2 grain=textureLod(rippleWave,(turn(-.63)*x+2.2)/2.757,max(0.,log2(105.*pw))).yz;
 slope+=(mid.yz*1.14+micro.yz*.838+turn(.63)*grain*.457)*(.577+.593*gust)*mix(.29,1.,wet);
 vec3 N=normalize(vec3(-slope,1.));
 vec3 refr=refract(d,N,.752);
 vec3 R=reflect(d,N);
 float scatterDist=depth/max(.51,-refr.z);
 vec3 floorLight=bottomColour(p,refr,scatterDist,t);
 float f=.014+.942*pow(1.-sat(dot(-d,N)),4.57);
 float block=treeLight(p,max(pw*.37,.061))*lightmap(x).r;
 float near=fb(.0,1.8,depth)*fb(10.,3.4,depth);
 vec2 cp=x+refr.xy*scatterDist;
 float caust=caustic(cp,pw,scatterDist*(-refr.z));
 floorLight*=mix(1.,.127+.914*caust,near*block);
 vec3 trans=exp(-vec3(.823,.283,.274)*scatterDist);
 vec3 water=mix(vec3(.0003,.151,.117),vec3(.0004,.022,.049),fb(2.,17.9,depth));
 vec3 bottom=floorLight*trans+water*(1.-trans)*mix(.54,1.,block);
 vec3 sky=clearSky(R);
 // Short cross-wind wavelets break up the reflection of the sun. Fade
 // frequencies beyond the camera footprint into a softer forward lobe.
 vec2 capillary=n2(turn(.416)*x*14.77+vec2(4.09,-2.16)*time);
 vec2 counter=n2(turn(-.813)*x*26.73+vec2(7.43,2.414)*time);
 vec2 slope2=slope+(.0315*capillary+.0187*counter)*fb(.157,.012,pw)*fb(.56,5.63,s);
 float sunAngle=sat(dot(reflect(d,normalize(vec3(-slope2,1.))),sun));
 float sparkle=pow(sunAngle,6770.)*6.28+pow(sunAngle,913.)*.214+pow(sunAngle,126.)*.037;
 sparkle+=pow(sat(dot(R,sun)),264.)*.049;
 vec3 bubbles=breakers(x,wave,depth,rock,wet,pw);
 vec3 c=mix(bottom,sky,f)+vec3(1.,.927,.841)*sparkle*block;
 float sunlight=fb(.47,1.,dot(sun,N));
 vec3 foam=mix(vec3(.506,.807,1.156),vec3(.752,.947,1.128),fb(.21,.971,bubbles.y));
 foam*=bubbles.y*mix(.466,1.544,block)*(.688+.417*sunlight);
 c+=vec3(.033,.183,.209)*max(0.,bubbles.z)*max(.31,block);
 return fog(mix(c,foam,bubbles.x),p);
}
