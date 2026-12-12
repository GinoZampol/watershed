uniform sampler2D clouds;
#ifdef DUSK
#include "sky_lens.glsl"
#endif
#ifdef ALPS
uniform sampler2D cloudLight;
uniform vec3 fogOrigin,fogScale;
float veilAt(vec3 p){
 vec2 q=p.xy-sun.xy*(p.z/sun.z)-vec2(time*4.,time*1.65);
 vec2 uv=(q-fogOrigin.xy)/fogScale.xy;
 vec4 v=textureLod(cloudLight,uv,1.14);
 float light=mix(v.r,v.g,fb(435.,735.,p.z));
 light=mix(light,v.b,fb(735.,976.,p.z));
 light=mix(light,v.a,fb(976.,1279.,p.z));
 float radius=max(abs(uv.x-.5),abs(uv.y-.5));
 return mix(1.,light,.876*fb(.5,.459,radius));
}
#endif
vec3 clearSky(vec3 d){
 float a=sat(d.z);
 float s=max(0.,dot(d,sun));
 vec3 horizon=mix(vec3(.542,.744,.975),vec3(2.40,1.79,1.19),pow(s,5.));
 vec3 blue=vec3(.034,.129,.332);
 vec3 c=mix(horizon,blue,1.-exp(-a*4.25));
 c+=vec3(1.,.79,.57)*(.1*pow(s,6.)+.49*pow(s,110.)+1.79*pow(s,834.));
 #ifdef ALPS
 c=mix(horizon,vec3(.029,.119,.296),1.-exp(-a*6.37));
 c+=vec3(1.,.704,.409)*(.061*pow(s,8.)+.31*pow(s,54.)+1.96*pow(s,1291.));
 #endif
 #ifdef DUSK
 vec3 dusk=mix(vec3(.404,.223,.289),vec3(3.016,.246,.024),pow(s,6.17));
 vec3 day=mix(vec3(.036,.163,.448),vec3(.234,.483,.899),pow(s,4.7));
 c=mix(dusk,day,fb(.003,.166,a));
 c=mix(c,vec3(.019,.087,.234),fb(.216,.73,a));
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
 p=surveyCoords(q);
 #elif defined(ALPS)
 p=vec2(atan(q.x,q.y)/2.94+.5,asin(clamp(q.z,0.,1.))/1.46);
 #endif
 vec4 m=textureLod(clouds,p,0.);
 float cirrus=0.;
 if(d.z>.025){
   vec2 k=(d.xy/(d.z+.06))*vec2(.8,2.1);
   cirrus=fb(.13,1.43,fBm(k+warp(k*.4)*.31,7,.54))*fb(.035,.36,d.z);
 }
 #ifdef DUSK
 c=mix(c,vec3(.914,.852,.97),cirrus*.216);
 if(d.z>.072){
    vec2 k=(d.xy/(d.z+.018))*vec2(.847,2.489);
    vec2 w=k+warp(k*.84)*.181;
    float tails=fb(.24,1.3,fBm(w*1.94,6,.533))*fb(.068,.268,d.z);
    c=mix(c,mix(vec3(.683,.721,.826),vec3(1.71,1.08,.72),pow(s,8.)),.12*tails);
 }
 #else
 c=mix(c,vec3(1.,1.,1.1),cirrus*.29);
 #endif
 c=c*m.a+m.rgb;
 #ifdef DUSK
 // Fragments of distant stratocumulus between the orange horizon
 // and the higher bank of purple-grey cumulus.
 if(d.z>.005&&d.z<.179){
    vec2 band=vec2(atan(q.x,q.y),q.z)*vec2(11.,144.);
    band.y+=.359*n(band*.317)+.542*sin(band.x*.831);
    float smear=fBm(band+vec2(23.,135.),6,.528)+.71*n(band*vec2(.781,.39)+39.);
    float lint=fb(.373,.887,smear)*fb(.012,.046,d.z)*fb(.176,.081,d.z);
    float rim=fb(.27,.649,smear)*fb(.764,.694,smear);
    vec3 far=mix(vec3(.127,.122,.178),vec3(1.017,.226,.069),pow(s,7.88));
    far+=vec3(1.7,.446,.042)*rim*pow(s,16.);
    c=mix(c,far,lint*.619*m.a);
 }
 if(d.z>.001&&d.z<.137){
    // Thin remnants below the cloud bank have a different advection speed.
    // They pick up gold light nearest the setting sun, violet away from it.
    float heading=atan(q.x,q.y);
    vec2 g=vec2(16.3*heading+time*.0033,379.*q.z);
    g.y+=.772*n(g*.139)+.77*sin(.66*g.x)+.39*n(g*.53);
    float knots=f4(g*vec2(.32,.23)+.41)+.31*f4(g)+.15*n(g*2.7);
    float veil=fb(.093,.697,knots)*fb(.003,.019,d.z)*fb(.127,.058,d.z);
    float fringe=fb(-.04,.214,knots)*fb(.43,.174,knots);
    vec3 stratus=mix(vec3(.17,.117,.209),vec3(.804,.116,.017),pow(s,7.));
    stratus+=vec3(1.562,.339,.038)*fringe*pow(s,28.);
    c=mix(c,stratus,.341*veil*m.a);
 }
 c+=vec3(1.,.202,.034)*(.41*pow(s,142.)+3.263*pow(s,1824.)+8.961*pow(s,9270.));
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
 #ifdef ALPS
 float inversion=fb(1050.,-50.,p.z)*fb(1950.,380.,eye.z);
 haze+=(.028+.056*inversion)*fb(930.,7240.,dist);
 haze+=.059*fb(2690.,8820.,dist)*fb(1260.,180.,p.z)*(.53+.33*n(p.xy/736.));
 light*=mix(vec3(.797,.886,.988),vec3(.951,.949,.913),pow(m,4.));
 light+=vec3(.28,.164,.094)*fb(3970.,15000.,dist)*pow(m,3.);
 #endif
 #ifdef DUSK
 haze=max(0.,dist-77.)*.0000914*exp(-max(0.,p.z+eye.z)*.00079);
 vec3 ambientHaze=mix(vec3(.067,.141,.217),vec3(.217,.109,.066),pow(m,6.));
 float solar=pow(m,21.)+.68*pow(m,96.);
 ambientHaze+=vec3(.513,.136,.021)*solar;
 vec3 cold=mix(vec3(.061,.098,.184),vec3(.175,.116,.147),pow(m,8.));
 light=mix(ambientHaze,cold,.651*fb(5000.,27000.,dist));
 light+=vec3(.536,.106,.019)*pow(m,77.)*fb(6700.,26000.,dist);
 float humid=fb(9180.,31400.,dist)*fb(1387.,320.,p.z);
 light+=mix(vec3(.033,.039,.043),vec3(.093,.058,.032),pow(m,13.))*humid;
 haze*=.68+1.13*fb(1000.,16200.,dist);
 return mix(col,light,1.-exp(-haze*vec3(.88,1.,1.26)));
 #else
 return mix(col,light,1.-exp(-haze*vec3(.9,1.,1.16)));
 #endif
}
