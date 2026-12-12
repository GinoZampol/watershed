uniform sampler2D flowmap;
vec4 stream(vec2 p){
 return textureLod(flowmap,(p-vec2(-96.,-254.))/vec2(192.,432.),0.);
}
vec4 riverFoam(vec2 p,vec2 dir,float speed,float t,float foam){
 // Advect two overlapping turbulent fields on a rolling interval.
 vec2 q=p;
 float dt=(t-.5)*.51;
 for(int k=0;k<3;k++){
   vec2 vel=stream(q).xy;
   q-=vel*dt;
 }
 vec2 vort=warp(q*1.6+7.13)+.18*warp(q*6.3+52.);
 q+=vort*.174;
 vec2 fc=turn(.78)*q;
 float w=.76*f4(q*1.23)+.27*f4(fc*5.7);
 float g=abs(w+.39*foam-.15);
 float j=vor(fc*1.21+vort*.09);
 float veins=1.09*fb(.134,.007,g)+.739*fb(.109,.007,j)+.226*fb(.19,.012,abs(f4(q*4.)));
 float froth=fb(.43,.88,w*.42+foam*.79);
 float lace=sat(.013+veins+froth-.28*abs(w));
 vec2 slope=.54*warp(fc*2.7)+.42*n2(fc*11.37);
 return vec4(slope,lace,w);
}
vec3 rapids(vec3 p,vec3 d,float h,float pw){
 vec2 x=p.xy;
 vec4 f=stream(x);
 float speed=length(f.xy);
 vec2 dir=f.xy/max(.01,speed);
 float shallow=fb(-1.81,-.26,h);
 float shoal=fb(-.79,.65,f4(x/8.+5.)+.61*shallow);
 float bar=fb(.74,.97,cos(x.y*.137+1.7*n(x/15.)+.04*x.x));
 float foam=sat(.867*f.b+.17*shoal+.363*bar*fb(.33,1.34,speed));
 float t=time/1.53+f4(x*.041)*.17;
 vec4 a=riverFoam(x,dir,speed,fract(t),foam);
 vec4 b=riverFoam(x,dir,speed,fract(t+.5),foam);
 float u=.5-.5*cos(TAU*t);
 vec4 m=mix(b,a,u);
 vec2 norm=m.rg*(.035+.087*foam+.025*shallow);
 norm+=.027*n2(x*1.21+time*vec2(.34,2.));
 vec3 N=normalize(vec3(norm,1.));
 float shade=treeLight(p,max(.083,pw*.52))*lightmap(x).r;
 float brightness=.54+.62*shade;
 vec3 ice=vec3(.503,.727,.915)*(.84+.19*m.w);
 vec3 water=mix(vec3(.0011,.0076,.0133),vec3(.0097,.062,.078),.46*shallow+.31*foam+.13*m.w);
 water*=.657+.493*shade;
 water+=vec3(.0009,.0067,.0069)*fb(.006,.811,shoal-.16*m.w);
 float fresnel=.026+.92*pow(1.-sat(dot(-d,N)),4.);
 vec3 sky=clearSky(reflect(d,N));
 vec3 c=mix(water,sky*vec3(.29,.418,.567),fresnel);
 float light=dot(reflect(d,N),sun);
 c+=vec3(3.,2.82,2.5)*pow(sat(light),355.)*shade;
 float wake=fb(.09,.678,foam+.129*shallow-.073+.196*m.w);
 // Stretch fine air bubbles down the local channel and through its bends.
 vec2 flow=vec2(f.w*27.4,x.y*.364+time*.659);
 float foamV=n(flow+vec2(m.w*.34,0.))+.338*n(2.49*flow+7.13)+.129*f4(x*.91)+.137*m.w;
 float ribbons=fb(.226,.016,abs(foamV))*fb(.738,.96,speed)*fb(.037,.29,foam+.083*m.w);
 float net=fb(.099,.002,abs(m.w+.32*foam));
 float bubbles=sat(.975*wake*max(.017,m.b+.129*m.w)+.033*foam+(.192+.172*sat(.4+m.w))*ribbons+.32*net*fb(.081,.35,foam));
 bubbles*=mix(.48,1.,fb(-.06,.27,-h+.123*m.w));
 float eddy=fb(.53,.82,foam+.15*m.w)*.127;
 c=mix(c,ice*brightness,sat(bubbles+eddy));
 return fog(c*(.55+.45*fb(-.021,-.45,h)),p);
}
