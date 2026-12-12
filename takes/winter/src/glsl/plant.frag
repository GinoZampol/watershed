#include "math.glsl"
#include "camera.glsl"
#include "field.glsl"
#include "sky.glsl"
#include "grow.glsl"
in vec3 world,nml,model;
in vec2 st;
in float lum;
flat in vec4 meta,root;
flat in int tag;
out vec4 frag;
uniform int phase;
#if defined(COVE) || defined(DUSK)
uniform sampler2D leafAtlas;
#endif
void main(){
 vec3 p=world;
 if(phase==0&&reflected==1&&p.z<0.)discard;
 vec3 N=normalize(nml);
 float jitter=nv(model*vec3(36.,36.,41.)+meta.x);
 float leaf=n(model.xy*77.+model.z*15.3);
 #if defined(COVE) || defined(DUSK)
 vec4 twig=vec4(0.);
 if(tag==7||tag==12){
    float cell=floor(st.x);
    vec2 l=vec2(fract(st.x),st.y);
    vec2 tc=(vec2(mod(cell,2.),floor(cell*.5))+clamp(l,.001,.999))*.5;
    twig=textureGrad(leafAtlas,tc,dFdx(st)*.41,dFdy(st)*.41);
    if(twig.x<.437+.076*jitter+.093*leaf)discard;
 }
 #endif
 #ifdef DUSK
 if(tag==11){
   float tufts=nv(model*vec3(19.,19.,21.));
   float edge=length(st);
   if(.514*tufts+.38*jitter+.24*leaf-.55*edge<-.89)discard;
 }
 #endif
 if(tag==1){
   float side=length(model.xy)/max(.038,pow(max(.001,1.-model.z),.66));
   if(side>.108&&jitter+.5*leaf<-.54)discard;
 }
 if(tag==4){
   float edge=abs(st.y-.5)*2.;
   if(edge>.17&&.3+jitter+.35*leaf<edge*.69-.38)discard;
 }
 if(tag==5||tag==6){
   float edge=abs(st.y-.5)*2.;
   float twist=sin(st.x*37.+st.y*7.1+jitter*1.87);
   float green=nv(model*vec3(191.,191.,214.));
   if(edge>.11&&edge-.23*twist+.44*green+.25*jitter>(tag==6?.779:.824))discard;
   if(tag==6&&st.x>.6&&green*.73+jitter*.33+leaf*.26<-.28)discard;
 }
 if(phase==1){frag=vec4(0.);return;}
 if(phase==2){frag=vec4(1.,sat(model.z),0.,1.);return;}
 float d=distance(eye,p);
 float pw=max(.01,2.*d/(lens.x*res.x));
 vec3 base=vec3(.039,.099,.022);
 float radius=.07*min(5.,root.w);
 float block=treeLight(p,max(pw*.36,radius*.61));
 float high=lightmap(p.xy).r;
 float lit=high*block;
 vec3 V=normalize(eye-p);
 float ao=.26+.74*sat(.1+model.z);
 float sss=0.;
 if(tag==1||tag==4){
   base=mix(vec3(.012,.036,.023),vec3(.057,.092,.008),meta.w);
   base*=.98+.27*jitter+.2*leaf;
   N=normalize(N+vec3(jitter,leaf,leaf*.47)*.33);
   sss=.118+.39*pow(sat(dot(-V,sun)),4.);
   ao*=.53+.47*coverage(p,5.).g;
 }else if(tag==2){
   base=vec3(.129,.066,.032);
 }else if(tag==3){
   float f=fvol(model*4.58+30.,4,.58);
   float cr=fvol(model*17.64,4,.65);
   N=normalize(mix(N,normalize(cross(dFdx(p),dFdy(p)))*((gl_FrontFacing==(reflected==0))?1.:-1.),.34)+vec3(f,cr,jitter)*.092);
   base=mix(vec3(.09,.084,.085),vec3(.35,.295,.242),sat(.51+f*.24+cr*.28+.15*leaf));
   ao=fb(-.69,.55,model.z)*.74+.26;
 }
 vec3 amb=vec3(.141,.232,.365)*ao*(.55+.45*N.z)*(.53+.47*lightmap(p.xy).g);
 vec3 light=vec3(2.26,1.8,1.19)*lit*(max(0.,dot(N,sun))+sss);
 vec3 col=base*lum*meta.z*(amb+light);
 #ifdef COVE
 if(tag==3){
    float q=fvol(p*vec3(2.38,1.96,1.11),4,.58);
    vec2 bed=turn(.39)*p.xy+vec2(.31,-.27)*p.z;
    float split=vor(bed*.933+.17*warp(bed*2.3));
    float crack=nv(vec3(bed*8.15,p.z*.83));
    float grit=fvol(p*13.4,3,.59);
    base*=mix(vec3(.29,.335,.384),vec3(.753,.743,.718),fb(.017,.61,p.z+.078*q));
    base*=max(.09,.632+.37*fb(.003,.084,split+.061*q)+.17*crack+.25*grit+.18*q);
    vec3 nstone=normalize(N+.258*vec3(q,crack,grit));
    light=vec3(2.18,1.884,1.53)*max(0.,dot(nstone,sun))*lit;
    col=base*lum*meta.z*(amb+light);
 }else if(tag==7||tag==9||tag==10){
    float angle=tag==7?twig.b-.5:st.x-.5;
    float t=tag==7?twig.g/max(twig.r,.26):.65+.24*n(st*vec2(1.,11.));
    float low=tag==7?.056:0.;
    float green=fb(.19,.807,meta.w+low);
    vec3 leaf=mix(vec3(.009,.042,.013),vec3(.087,.137,.018),green);
    if(tag==9)leaf=mix(vec3(.026,.078,.016),vec3(.134,.149,.023),meta.w);
    if(tag==10)leaf=vec3(.181,.09,.021);
    float sparkle=nv(model*262.+meta.x);
    leaf*=max(.142,.37+.963*t+.28*leaf.g+.18*nv(model*89.)+.32*sparkle);
    vec3 nn=normalize(N+vec3(angle,tag==7?twig.a-.5:jitter*.36,jitter*.28));
    if(nn.z<0.)nn=normalize(vec3(nn.xy,-nn.z));
    float lam=dot(nn,sun);
    float trans=.174+.22*max(0.,-lam);
    float edge=.26*pow(max(0.,dot(-V,sun)),3.);
    vec2 top=coverage(p,7.);
    float oc=fb(.31,.993,model.z)*.73+.221;
    oc*=1.-.33*top.r+.27*fb(.72,1.061,model.z);
    float lobe=pow(sat(dot(normalize(sun+V),nn)),21.);
    vec3 lightColor=vec3(2.02,1.76,1.32);
    vec3 skyFill=vec3(.174,.29,.357)*oc*(.54+.46*nn.z);
    vec3 direct=lightColor*(max(0.,lam)+trans+edge)*lit;
    float wax=(tag==7?.03:.041)*lobe*lit*max(.1,1.+sparkle*1.35);
    col=leaf*lum*meta.z*(skyFill+direct)+wax*lightColor;
 }else if(tag==2){
    col*=.84+.16*sin(model.z*384.);
 }
 #endif
 #ifdef DUSK
 if(tag==1||tag==4||tag==11||tag==12){
    float cell=nv(model*vec3(16.,16.,12.)+18.);
    float fleck=nv(model*vec3(143.,128.,149.)+meta.w);
    vec3 canopyGreen=mix(vec3(.026,.078,.016),vec3(.132,.172,.028),meta.w);
    if(tag==12)canopyGreen*=.604+.874*twig.g/max(twig.r,.2);
    if(tag!=11&&tag!=12)canopyGreen=mix(vec3(.009,.036,.023),vec3(.052,.09,.014),meta.w);
    vec4 ground=lightmap(p.xy);
    float above=(ground.a-.18)*73.;
    float open=mix(high,fb(-5.,6.,p.z-root.z-above),fb(.01,.56,model.z));
    float exposed=mix(block,max(.23,block),.322);
    float cover=coverage(p,17.).r;
    float height=fb(.19,1.06,model.z+cell*.04);
    vec3 nn=normalize(N+vec3(fleck,jitter,cell)*.502);
    float reflectance=sat(dot(nn,sun));
    float transmission=pow(sat(dot(-V,sun)),3.);
    float rim=pow(1.-sat(dot(nn,V)),3.);
    float side=.47*reflectance+.163+.213*transmission+.165*rim;
    side*=.89+.31*fleck+.347*leaf;
    vec3 skylight=vec3(.154,.297,.531)*(.48+.52*sat(.28+nn.z))*(.14+.79*height+.21*(1.-cover));
    float leafEdge=tag==12?1.19:.955;
    vec3 direct=vec3(4.06,2.341,.889)*exposed*open*side*leafEdge;
    vec3 bounce=vec3(.057,.039,.013)*(.28+.72*height)*open;
    col=canopyGreen*lum*meta.z*max(.16,1.07+.33*cell+.24*jitter+.173*fleck)*(skylight+bounce+direct);
 }
 #endif
 #ifdef WINTER
 if(tag==5||tag==6||tag==3){
    float fleck=nv(model*vec3(191.,191.,214.));
    float highfreq=nv(model*436.)*.92;
    float frost=fb(.295,.683,N.z+.69*(meta.w-.62)+.48*jitter+.37*leaf+.34*fleck+.31*highfreq-.097*st.x);
    if(tag==6)frost=fb(.35,.91,N.z+.63*(meta.w-.57)+.53*jitter+.49*leaf+.49*fleck+.18*highfreq-.223*st.x);
    vec3 needle=vec3(.014,.028,.034);
    vec3 white=vec3(.806,.861,.916);
    vec3 sunSky=vec3(.159,.285,.495);
    vec3 sunGlow=vec3(2.84,2.422,1.874);
    float gap=(lightmap(p.xy).a-.18)*73.;
    if(tag==5||tag==6)lit=block*mix(high,fb(-1.175,1.02,p.z-root.z-gap),fb(.01,.23,model.z));
    if(tag==3){
       float crust=.51*N.z+.596*model.z+.167*jitter+.068*leaf+.053*fleck+.176*(meta.w-.42);
       frost=fb(.192,.352,crust)*fb(.031,.248,p.z);
       float strata=fvol(p*vec3(3.21,4.117,7.53),4,.537);
       needle=vec3(.044,.053,.065)*max(.31,1.+.31*jitter+.32*fleck+.34*strata);
       N=normalize(mix(N,vec3(0.,0.,1.),.26*frost));
       white*=.986+.036*strata;
       ao=fb(-.69,.55,model.z)*.74+.26;
       ao*=mix(.45,1.,fb(-.04,min(.38,.41*root.w),p.z-max(0.,elev(p.xy))));
    }else{
       vec2 density=coverage(p,12.);
       ao=.117+.747*pow(sat(model.z),1.37)+.173*(1.-density.r);
       ao*=mix(.53,1.16,frost)*lum;
       if(tag==6)ao*=.76;
    }
    N=normalize(N+vec3(fleck,jitter,highfreq)*mix(.26,.093,frost));
    vec3 ambient=sunSky*ao*(.71+.29*N.z);
    vec3 direct=sunGlow*lit*(.096+max(0.,dot(N,sun)));
    float glitter=pow(sat(dot(normalize(sun+V),N)),61.)*fb(.47,.81,highfreq);
    col=meta.z*mix(needle,white,frost)*(ambient+direct)+glitter*frost*sunGlow*lit*.717;
 }
 #endif
 frag=vec4(fog(col,p),1.);
}
