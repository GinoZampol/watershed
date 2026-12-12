uniform sampler2D clouds;
vec3 clearSky(vec3 d){
 float a=sat(d.z);
 float s=max(0.,dot(d,sun));
 vec3 horizon=mix(vec3(.542,.744,.975),vec3(2.40,1.79,1.19),pow(s,5.));
 vec3 blue=vec3(.034,.129,.332);
 vec3 c=mix(horizon,blue,1.-exp(-a*4.25));
 c+=vec3(1.,.79,.57)*(.1*pow(s,6.)+.49*pow(s,110.)+1.79*pow(s,834.));
 #ifdef DUSK
 vec3 dusk=mix(vec3(.697,.259,.285),vec3(2.97,.236,.037),pow(s,7.));
 vec3 day=mix(vec3(.047,.149,.346),vec3(.241,.455,.782),pow(s,3.8));
 c=mix(dusk,day,fb(.027,.214,a));
 c=mix(c,vec3(.017,.077,.222),fb(.132,.706,a));
 c+=vec3(1.,.216,.025)*(.107*pow(s,10.)+.382*pow(s,57.)+2.01*pow(s,611.));
 c+=vec3(1.,.447,.214)*(.292*pow(s,5.)*peak((a-.083)/.054));
 #endif
 return c;
}
vec3 skyRaw(vec3 d){
 float s=max(0.,dot(d,sun));
 vec3 c=clearSky(d);
 #ifdef DUSK
 float H=2530.;
 #else
 float H=4410.;
 #endif
 vec3 q=normalize(vec3(d.xy*(1.-eye.z/H)+(eye.xy-time*vec2(4.,2.))*d.z/H,d.z));
 vec2 p=.5+.5*q.xy*inversesqrt(1.+sat(q.z));
 #ifdef DUSK
 p=vec2(atan(q.x,q.y)/2.94+.5,asin(clamp(q.z,0.,1.))/1.46);
 #endif
 vec4 m=textureLod(clouds,p,0.);
 float cirrus=0.;
 if(d.z>.025){
   vec2 k=(d.xy/(d.z+.06))*vec2(.8,2.1);
   cirrus=fb(.13,1.43,fBm(k+warp(k*.4)*.31,7,.54))*fb(.035,.36,d.z);
 }
 #ifdef DUSK
 c=mix(c,vec3(.874,.808,.97),cirrus*.196);
 #else
 c=mix(c,vec3(1.,1.,1.1),cirrus*.29);
 #endif
 c=c*m.a+m.rgb;
 #ifdef DUSK
 c+=vec3(1.,.177,.036)*(.35*pow(s,142.)+2.83*pow(s,1824.)+8.65*pow(s,9270.));
 #else
 c+=vec3(1.,.642,.317)*(.028*pow(s,5.)+.25*pow(s,194.)+2.35*pow(s,2302.));
 #endif
 c+=vec3(42.,32.,19.)*fb(.999965,.999982,s)*mix(.15,1.,m.a);
 return c;
}
vec3 fog(vec3 col,vec3 p){
 float dist=length(p-eye);vec3 d=normalize(p-eye);
 float m=sat(dot(d,sun));
 float haze=.000058*max(0.,dist-280.)*exp(-max(0.,p.z+eye.z)*.00021)*(.22+1.6*fb(1100.,10900.,dist));
 #ifdef WINTER
 haze=dist*.00081;
 #endif
 #ifdef COVE
 haze=dist*.00054;
 #endif
 #ifdef DUSK
 haze=dist*.000118;
 #endif
 vec3 light=mix(vec3(.165,.331,.561),vec3(1.63,1.09,.638),pow(m,5.));
 light=mix(light,clearSky(d),.55*fb(6500.,52000.,dist));
 #ifdef DUSK
 haze=max(0.,dist-77.)*.0000914*exp(-max(0.,p.z+eye.z)*.00079);
 vec3 ambientHaze=mix(vec3(.047,.105,.173),vec3(.23,.103,.069),pow(m,6.));
 float solar=pow(m,21.)+.68*pow(m,96.);
 ambientHaze+=vec3(.578,.149,.025)*solar;
 vec3 cold=mix(vec3(.061,.098,.184),vec3(.175,.116,.147),pow(m,8.));
 light=mix(ambientHaze,cold,.651*fb(5000.,27000.,dist));
 light+=vec3(.54,.104,.018)*pow(m,77.)*fb(6700.,26000.,dist);
 haze*=.68+1.13*fb(1000.,16200.,dist);
 return mix(col,light,1.-exp(-haze*vec3(.88,1.,1.26)));
 #else
 return mix(col,light,1.-exp(-haze*vec3(.9,1.,1.16)));
 #endif
}
