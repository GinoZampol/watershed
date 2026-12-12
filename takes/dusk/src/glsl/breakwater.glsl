uniform sampler2D swell,tidepool;
float inletX(float p){
 float y=clamp(p,-136.,136.);
 return -14.8+.0029*y*y+.047*clamp(p,-180.,180.)+3.18*sin(p*.048+.4)-1.96*cos(p*.074);
}
float coastDistance(vec2 p){
 return (p.x-inletX(p.y))*.944;
}
vec2 pool(vec2 p){
 vec2 uv=clamp((p+vec2(86.,190.))/vec2(256.,384.),.0001,.9999);
 return textureLod(tidepool,uv,0.).rg;
}
float crestPhase(vec2 p,float tick,float x,out float drift){
 float q=mix(x,p.x+11.64,fb(4.,39.,x)*.41);
 drift=.067*p.y+2.01*n(p/29.+45.)+.61*f4(p/12.+101.)+.56*sin(tick*1.13-p.y*.215);
 return TAU*(q+tick*3.23+drift)*.056;
}
float whiteFront(vec2 x,float tick,float phase,float depth,float cloud,float longNoise,out float linked){
 vec2 fetch=(x+vec2(tick*1.761,-tick*.23))/vec2(13.13,10.7);
 linked=n(fetch+132.)+.447*n(fetch*1.96)+.287*sin(.5*phase-.056*x.y+1.79);
 return fb(-.653,.189,linked+.267*longNoise+.118*cloud+.103*(2.5-depth));
}
vec4 atSwell(vec2 p,float tick){
 float x=coastDistance(p);
 float drift;
 float phase=crestPhase(p,tick,x,drift);
 float gain=fb(-2.,6.,x)*fb(42.,18.,x);
 float crest=pow(.5+.5*cos(phase),11.);
 float pulse=.861+.189*sin(phase*.5-.056*p.y+1.79)+.27*n(p/17.);
 float ht=(.572*crest-.127+.162*cos(phase-.61))*gain*pulse;
 float swash=.267*sin(.355*(drift+3.23*tick)+1.26)+.151+.062*n(p/4.)+.032*sin(tick*1.436+p.y*.23);
 ht+=swash*(1.-fb(0.,6.,x));
 ht+=.169*sin(phase*.52-.143*p.y+1.)*fb(11.,43.,x);
 // The analytic shoaling component can be evaluated at any earlier time.
 // Keep it independent of the current deep-water spectrum for spray births.
 // Rise up the rock face and send a smaller, spreading wave back out.
 float promontory=fb(36.,61.,abs(p.y))*fb(-6.,3.,x);
 if(promontory>.001){
    float rock=max(0.,pool(p).x);
    float strike=promontory*fb(6.7,.0,rock);
    float impact=.28+.72*pow(.5+.5*cos(phase-.611),2.3);
    float backwash=sin(rock*2.983-tick*4.129+.49*f4(p/4.83));
    ht+=strike*(.184*backwash*impact+.588*fb(1.7,.0,rock)*impact);
 }
 return vec4(ht,phase,gain,x);
}
vec4 mainSwell(vec2 p){
 vec4 height=atSwell(p,time);
 height.x+=textureLod(swell,p/100.,0.).x*(.43+.58*fb(0.,14.,height.w));
 return height;
}
