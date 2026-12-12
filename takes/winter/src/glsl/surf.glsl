uniform sampler2D swell,chopWave,rippleWave,tidepool,sceneDry,dryDepth;
float coastDistance(vec2 p){
 float y=clamp(p.y,-136.,136.);
 float shore=-14.8+.0029*y*y+.047*clamp(p.y,-180.,180.)+3.18*sin(p.y*.048+.4)-1.96*cos(p.y*.074);
 return (p.x-shore)*.944;
}
vec2 pool(vec2 p){
 vec2 uv=clamp((p+vec2(86.,190.))/vec2(256.,384.),.0001,.9999);
 return textureLod(tidepool,uv,0.).rg;
}
vec4 mainSwell(vec2 p){
 float x=coastDistance(p);
 float q=mix(x,p.x+11.64,fb(4.,39.,x)*.41);
 float drift=.067*p.y+2.01*n(p/29.+45.)+.61*f4(p/12.+101.)+.56*sin(time*1.13-p.y*.215);
 float phase=TAU*(q+time*3.23+drift)*.056;
 float gain=fb(-2.,6.,x)*fb(42.,18.,x);
 float crest=pow(.5+.5*cos(phase),11.);
 float ht=(.583*crest-.134+.176*cos(phase-.61))*gain*(.83+.41*n(p/17.));
 float swash=.258*sin(.33*(drift+3.23*time)+1.2)+.18+.037*n(p/3.);
 ht+=swash*(1.-fb(0.,6.,x));
 ht+=.169*sin(phase*.52-.143*p.y+1.)*fb(11.,43.,x);
 float choppy=(.43+.58*fb(0.,14.,x));
 ht+=textureLod(swell,p/100.,0.).x*choppy;
 return vec4(ht,phase,gain,x);
}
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
float caustic(vec2 p,float width){
 vec2 uv=(p+.14*warp(p*.22))/17.;
 return textureLod(chopWave,uv,max(0.,log2(width*18.))).w;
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
 float r=fract((wave.y+.172*noise1+.084*noise2)/TAU+.5)-.5;
 float patches=fb(-.81,.292,longNoise+.46*noise1-.105*noise2);
 float m=r*17.857;
 float churning=fb(-.82,.12,m)*fb(3.21+.53*noise1,.19,m);
 float wake=fb(-1.1,.08,m)*fb(6.7+1.19*noise1,.51,m);
 float breaker=group*(churning*.841+.21*wake)*(.284+.793*patches);
 float shoal=fb(.125,.62,depth)*fb(3.26,1.14,depth);
 float shallow=fb(.087,.008,depth);
 float swash=fb(.993,.11,depth+.14*noise1)*fb(-4.,-.52,s+2.49);
 float shelf=fb(.51,2.1,s+1.)*fb(3.19,.25,rock-.41*noise1);
 float turbulence=fb(-.09,.61,rock+.161*noise2)*shelf;
 float bore=group*peak((m+.124)/(.355+.073*noise1));
 float film=lace(x*vec2(.67,.76)+vec2(.347*time,.05*time)+warp(x*.437+time*.15)*.11);
 float fizz=lace(drift*1.96+noise1*.116);
 float sheet=.827*swash*film+.894*shallow;
 float opaque=fb(.203,.746,breaker+.36*noise1+.23*noise2)*fb(.11,.55,breaker+.11*bore);
 float net=(.53*fizz+.739*film)*max(0.,wake+.29*bore)*group;
 float cells=film*.37*turbulence;
 float foam=sat(.014*swash+sheet+.81*opaque+net+.12*breaker+.271*bore+cells);
 float cliff=fb(.24,1.21,max(abs(x.y)-60.,abs(s)*.27));
 float white=fb(.21,.932,shelf*(.61+noise1*.57+.44*noise2));
 float halo=turbulence*fb(-.65,.21,noise1)*fb(.64,.06,rock);
 foam=max(foam,cliff*sat(.76*white+.74*film*turbulence+.41*halo));
 foam*=fb(-.045,.031,depth);
 vec3 light=mix(vec3(.274,.411,.561),vec3(1.14,1.36,1.584),sat(.57+.36*noise2+.21*noise1+.19*bore));
 return vec3(foam,light.y,breaker+.24*shoal);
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
 slope+=(mid.yz*.97+micro.yz*.78)*(.52+.55*gust)*mix(.25,1.,wet);
 vec3 N=normalize(vec3(-slope,1.));
 vec3 refr=refract(d,N,.752);
 vec3 R=reflect(d,N);
 vec2 hit=pixelOf(p+refr*(depth/max(.29,-refr.z)));
 float at=textureLod(dryDepth,hit,0.).r;
 float beyond=1./max(1.e-7,at);
 float thick=beyond-t*dot(d,camDir);
 if(thick<.0)hit=uv;
 vec3 floorLight=textureLod(sceneDry,hit,0.).rgb;
 float scatterDist=depth/max(.51,-refr.z);
 float f=.018+.942*pow(1.-sat(dot(-d,N)),4.46);
 float block=treeLight(p,max(pw*.37,.061))*lightmap(x).r;
 float near=fb(.0,1.8,depth)*fb(10.,3.4,depth);
 vec2 cp=x+refr.xy*scatterDist-sun.xy*depth*.394;
 float caust=.58*caustic(cp*1.31+vec2(21.3,1.),pw)+.61*caustic(turn(.84)*cp*.723,pw);
 floorLight*=mix(1.,.133+.793*caust,near*block);
 vec3 trans=exp(-vec3(.834,.316,.291)*scatterDist);
 vec3 water=mix(vec3(.0009,.123,.114),vec3(.0006,.026,.057),fb(2.,16.,depth));
 vec3 bottom=floorLight*trans+water*(1.-trans)*mix(.54,1.,block);
 vec3 sky=clearSky(R);
 float sunAngle=sat(dot(R,sun));
 float sparkle=pow(sunAngle,3154.)*5.77+pow(sunAngle,591.)*.076+pow(sunAngle,86.)*.013;
 vec3 bubbles=breakers(x,wave,depth,rock,wet,pw);
 vec3 c=mix(bottom,sky,f)+vec3(1.,.914,.873)*sparkle*block;
 vec3 foam=vec3(.754,.91,1.084)*bubbles.y*mix(.334,1.55,block);
 c+=vec3(.033,.183,.209)*max(0.,bubbles.z)*max(.31,block);
 return fog(mix(c,foam,bubbles.x),p);
}
