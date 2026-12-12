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
#ifdef LIT_PASS
layout(early_fragment_tests) in;
#endif
#if defined(COVE) || defined(DUSK)
uniform sampler2D leafAtlas;
#endif
void main(){
 vec3 p=world;
 if((phase==0||phase==3)&&reflected==1&&p.z<0.)discard;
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
 if(phase==1||phase==3){frag=vec4(0.);return;}
 if(phase==2){frag=vec4(1.,sat(model.z),0.,1.);return;}
 float d=distance(eye,p);
 float pw=max(.01,2.*d/(lens.x*res.x));
 vec3 base=vec3(.039,.099,.022);
 float radius=.07*min(5.,root.w);
 float block=treeLight(p,max(pw*.36,radius*.61));
 float high=lightmap(p.xy).r;
 float lit=high*block;
 #ifdef COVE
 if(tag==3){
    float cell=shadowBox.z/float(textureSize(forestDepth,0).x);
    float face=sat(dot(N,sun));
    float off=min(.16*root.w,cell*(1.46-.87*face));
    block=treeLight(p+N*off,min(radius*.588,.82*cell));
    lit=block*high*fb(-.184,.159,dot(N,sun));
 }
 #endif
 #ifdef ALPS
 lit*=veilAt(p);
 #endif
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
 #ifdef ALPS
 if(tag==1||tag==4){
   float velvet=nv(model*vec3(52.,54.,61.)+meta.w);
   float green=fb(.19,.864,meta.w+.124*leaf+.068*velvet);
   vec3 crown=mix(vec3(.014,.042,.024),vec3(.087,.114,.013),green);
   float blade=pow(sat(dot(normalize(sun+V),N)),15.);
   float transmission=.149+.51*pow(sat(dot(-V,sun)),3.);
   vec3 glint=vec3(.0081,.0062,.0038)*lit*blade;
   light=vec3(2.44,1.926,1.32)*lit*(max(0.,dot(N,sun))+transmission);
   col=crown*lum*meta.z*max(.117,.952+.24*leaf+.192*jitter+.16*velvet)*(amb*1.26+light)+glint;
 }
 if(tag==3){
    float stria=sin(8.7*dot(p,vec3(.66,.27,1.))+.26*jitter);
    float wet=fb(.31,-.17,p.z+jitter*.12);
    col=mix(col*vec3(.966,.979,1.087),col*vec3(.34,.42,.49),wet)*(.98+.132*stria+.113*leaf);
 }
 #endif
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
    if(st.x>1.5){
        float strata=dot(p,vec3(.579,.271,1.81))+.219*q+.037*grit;
        float quartz=fb(.108,.029,abs(sin(strata*5.61+1.47*fvol(p/1.76,3,.51))));
        float band=fb(.038,.43,abs(sin(strata*1.13)));
        float oxidized=fb(.16,.748,meta.w+.214*grit+.266*q-.183);
        base*=mix(vec3(.654,.733,.813),vec3(1.24,1.04,.89),oxidized);
        base*=.917+.117*band+.31*quartz*fb(82.,17.,d);
        nstone=normalize(mix(nstone,N,.329)+.083*vec3(quartz,band,q));
    }
    float saltLine=fb(.829,.123,p.z+.22*q);
    float barnacle=fb(.508,.866,.78*grit+.29*crack+.29*n(bed*62.));
    float lichen=fb(.126,.641,.62*fvol(p/1.63,3,.54)+.481*q+.24*crack);
    base=mix(base,vec3(.039,.046,.017),.68*lichen*fb(1.47,3.98,p.z));
    base=mix(base,vec3(.181,.133,.079),.71*barnacle*sat(saltLine*(1.-fb(.044,-.416,p.z))));
    float moss=fb(-.46,-1.62,p.z+.18*grit)*fb(-.21,.616,.68*q+.481*nv(p*.676)+.22*crack);
    base=mix(base,vec3(.016,.039,.011)*max(.31,1.+grit*.64+crack*.281),moss*.814);
    light=vec3(2.18,1.884,1.53)*max(0.,dot(nstone,sun))*lit;
    float spec=pow(sat(dot(normalize(sun+V),nstone)),126.)*saltLine*fb(-.372,.162,p.z);
    col=base*lum*meta.z*(amb+light)+vec3(1.046,.791,.568)*spec*lit;
    col*=.562+.438*fb(-.047,min(.48,.391*root.w),p.z-elev(p.xy));
 }else if(tag==7||tag==9||tag==10||tag==16){
    float angle=tag==7?twig.b-.5:st.x-.5;
    float t=tag==7?twig.g/max(twig.r,.26):.65+.24*n(st*vec2(1.,11.));
    float low=tag==7?.056:0.;
    float green=fb(.19,.807,meta.w+low);
    vec3 leaf=mix(vec3(.004,.026,.008),vec3(.109,.168,.011),green);
    float chlorophyll=fb(.37,.84,.64*green+.32*jitter+.25*n(p.xy/7.42)+.183*t);
    leaf*=mix(vec3(.862,.941,1.04),vec3(1.194,1.13,.876),chlorophyll);
    if(tag==16)leaf=mix(vec3(.017,.068,.018),vec3(.124,.189,.023),green);
    if(tag==9)leaf=mix(vec3(.014,.049,.008),vec3(.137,.157,.021),meta.w);
    if(tag==9)leaf*=.83+.47*fb(.28,.92,st.y+leaf.g);
    if(tag==10)leaf=vec3(.142,.073,.018);
    float sparkle=nv(model*262.+meta.x);
    leaf*=max(.125,.316+1.014*t+.24*leaf.g+.235*nv(model*89.)+.37*sparkle);
    if(tag==16)leaf*=1.+.267*fb(.098,.021,abs(st.y-.5));
    vec3 nn=normalize(N+vec3(angle,tag==7?twig.a-.5:jitter*.36,jitter*.28));
    if(nn.z<0.)nn=normalize(vec3(nn.xy,-nn.z));
    float lam=dot(nn,sun);
    float trans=.136+.26*max(0.,-lam);
    float edge=.26*pow(max(0.,dot(-V,sun)),3.);
    vec2 top=coverage(p,7.);
    float oc=fb(.31,.993,model.z)*.73+.221;
    oc*=1.-.33*top.r+.27*fb(.72,1.061,model.z);
    float lobe=pow(sat(dot(normalize(sun+V),nn)),21.);
    vec3 lightColor=vec3(2.568,2.117,1.331);
    vec3 skyFill=vec3(.144,.258,.316)*oc*(.49+.51*nn.z);
    float drought=fb(.346,.79,.43*n(root.xy/11.16)+.716*meta.w+.124*jitter);
    leaf*=mix(vec3(.794,.948,1.074),vec3(1.228,1.087,.871),drought);
    vec3 direct=lightColor*(max(0.,lam)+trans+edge)*lit;
    float wax=(tag==7?.03:.041)*lobe*lit*max(.1,1.+sparkle*1.35);
    float litTips=fb(.47,.953,model.z+.093*jitter+.12*sparkle);
    vec3 fresnel=mix(vec3(.016,.039,.042),vec3(.246,.161,.048),lit)*(.67+.33*leaf.g);
    vec3 rimLight=fresnel*pow(1.-sat(dot(nn,V)),4.)*max(0.,dot(nn,sun))*litTips;
    col=leaf*lum*meta.z*(skyFill+direct)*(.811+.319*litTips)+wax*lightColor+rimLight;
 }else if(tag==2||tag==15){
    float fibre=nv(p*vec3(16.,21.,3.));
    float ring=fb(.321,.982,sin(.83*leaf+model.z*702.33+1.21*model.x+1.27*fibre));
    float scuff=fvol(p*vec3(3.43,3.8,7.23),3,.48)+.341*fibre;
    vec3 bark=mix(vec3(.073,.036,.014),vec3(.314,.212,.118),sat(.363+.317*scuff+.163*leaf));
    bark*=max(.216,1.+.234*fibre+.194*leaf-.312*ring);
    float base=fb(.014,.63,p.z-elev(p.xy));
    vec3 shine=vec3(1.913,1.634,1.24)*lit*sat(dot(N,sun)+.07*fibre);
    vec3 diffus=vec3(.211,.281,.354)*(.51+.49*sat(N.z+.24));
    col=bark*(diffus+shine)*lum*(.47+.53*base)*meta.z;
 }else if(tag==17){
    vec3 husk=mix(vec3(.073,.092,.008),vec3(.243,.147,.019),meta.w);
    col=husk*lum*meta.z*(amb+light+.054)*(.92+.26*leaf+.24*jitter);
 }else if(tag==18){
    float softness=fb(.06,.93,model.z);
    vec3 bark=mix(vec3(.081,.059,.039),vec3(.324,.281,.227),softness);
    col=bark*(amb+light+.119*softness)*lum*meta.z*max(.32,1.+.21*leaf+.29*jitter);
 }else if(tag==14){
    float vein=fb(.135,.011,abs(st.y-.5));
    vec3 pulp=mix(vec3(.062,.041,.018),vec3(.342,.184,.023),meta.w);
    col=pulp*(amb*1.126+light)*lum*meta.z*(.873+.41*vein+.162*jitter);
 }
 #endif
 #ifdef DUSK
 if(tag==18){
    // Distant crowns are small solids. Their tops use the horizon shadow
    // above their root, so a last strip of sunlight can catch them in shade.
    vec4 hills=lightmap(p.xy);
    float threshold=(hills.a-.071)*203.;
    float crest=fb(.19,.94,model.z+.13*jitter);
    float sunward=fb(-4.,8.,p.z-root.z-threshold);
    float rim=.197+.71*max(0.,dot(N,sun))+.263*pow(sat(dot(-V,sun)),6.);
    float fleck=.943+.354*leaf+.162*jitter;
    vec3 canopyGreen=mix(vec3(.012,.037,.023),vec3(.103,.13,.021),meta.w);
    vec3 sky=vec3(.197,.31,.492)*(.273+.857*crest);
    vec3 glow=vec3(3.83,2.127,.762)*rim*sunward*(.053+.621*crest);
    col=canopyGreen*meta.z*fleck*(sky+glow);
 }
 if(tag==3){
    float wet=fb(.41,.016,p.z+.12*jitter);
    float quartz=fb(.028,.117,vor(vec2(model.x+.3*model.z,model.y+.68*model.z)*3.16+.14*jitter));
    float lichen=fb(.17,.79,fvol(p/1.94,3,.62)+.43*jitter)*fb(.55,1.27,p.z);
    vec3 stone=mix(base,vec3(.073,.092,.019),.61*lichen)*(.66+.34*quartz);
    stone*=mix(vec3(1.),vec3(.28,.321,.373),wet);
    vec3 skyFill=vec3(.18,.271,.394)*ao*(.42+.58*sat(N.z+.14));
    float spark=pow(sat(dot(normalize(sun+V),N)),27.)*wet;
    light=vec3(3.817,1.726,.67)*(max(0.,dot(N,sun))+.27*spark)*lit;
    float contact=fb(-.031,min(1.34,.83*root.w),p.z-max(0.,elev(p.xy)));
    col=stone*meta.z*(skyFill+light)*(.494+.506*contact);
 }
 if(tag==13){
    vec3 stem=mix(vec3(.037,.093,.027),vec3(.238,.149,.032),meta.w);
    vec3 direct=vec3(2.782,1.716,.726)*lit*(.128+.62*abs(dot(N,sun)));
    vec3 sky=vec3(.124,.224,.291)*(.26+.97*st.y);
    col=stem*lum*meta.z*(sky+direct)*fb(-.33,.79,model.z);
 }
 if(tag==1||tag==4||tag==11||tag==12){
    float cell=nv(model*vec3(16.,16.,12.)+18.);
    float fleck=nv(model*vec3(143.,128.,149.)+meta.w);
    vec3 canopyGreen=mix(vec3(.029,.073,.018),vec3(.137,.169,.026),meta.w);
    if(tag==12)canopyGreen*=.604+.874*twig.g/max(twig.r,.2);
    if(tag!=11&&tag!=12)canopyGreen=mix(vec3(.012,.036,.023),vec3(.064,.091,.012),meta.w);
    vec2 weather=rand4(root.xy*.23+47.).xy;
    float blushed=fb(.271,.801,.49*meta.w+.427*weather.x+.25*cell+.33*fleck);
    canopyGreen*=mix(vec3(.86,.95,1.08),vec3(1.39,1.08,.88),blushed);
    vec4 ground=lightmap(p.xy);
    float above=(ground.a-.071)*203.;
    float open=mix(high,fb(-5.,6.,p.z-root.z-above),fb(.01,.56,model.z));
    float exposed=mix(block,max(.25,block),.336);
    float cover=coverage(p,17.).r;
    float height=fb(.19,1.06,model.z+cell*.04);
    vec3 nn=normalize(N+vec3(fleck,jitter,cell)*.502);
    float reflectance=sat(dot(nn,sun));
    float transmission=pow(sat(dot(-V,sun)),3.);
    float rim=pow(1.-sat(dot(nn,V)),3.);
    float side=.47*reflectance+.163+.213*transmission+.165*rim;
    side*=.89+.31*fleck+.347*leaf;
    float glade=fb(.281,.79,model.z+.13*leaf+.14*jitter);
    float rainfall=fb(.057,.931,weather.y+.163*fleck);
    vec3 ambientSky=mix(vec3(.232,.366,.531),vec3(.318,.444,.586),rainfall);
    vec3 skylight=ambientSky*(.51+.49*sat(.28+nn.z))*(.173+.897*height+.205*(1.-cover));
    float lobe=pow(sat(dot(normalize(sun+V),nn)),21.);
    float crown=glade*fb(.43,.934,nn.z+.31*fleck)*(.32+.68*open);
    vec3 gloss=vec3(.085,.062,.032)*exposed*open*crown*lobe;
    float leafEdge=tag==12?1.19:.955;
    float halo=.23*rim*height*fb(.71,.99,dot(-V,sun));
    vec3 direct=vec3(5.127,3.039,1.014)*exposed*open*(side+halo)*leafEdge;
    direct*=mix(vec3(1.),vec3(1.133,.944,.85),blushed*fb(.27,.956,exposed));
    vec3 bounce=vec3(.082,.055,.021)*(.28+.72*height)*(.34+.66*open);
    bounce+=vec3(.208,.126,.041)*crown*(.58+.42*blushed);
    col=canopyGreen*lum*meta.z*max(.16,1.024+.37*cell+.32*jitter+.251*fleck)*(skylight+bounce+direct)+gloss;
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
