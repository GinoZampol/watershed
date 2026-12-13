// Watershed browser generator. All distances in metres. Three.js r180.
// The terrain stages below come from Leonxlnx/watershed, src/glsl, revision f1afc12.
// https://github.com/Leonxlnx/watershed
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
function terrainCore(){
const GLSL = {
"math.glsl":`const float PI=3.14159265359, TAU=6.28318530718;
float sat(float v){return clamp(v,0.,1.);}
vec2 sat(vec2 v){return clamp(v,0.,1.);}
vec3 sat(vec3 v){return clamp(v,0.,1.);}
float sq(float a){return a*a;}
float cube(float a){return a*a*a;}
float fb(float a,float b,float x){float u=sat((x-a)/(b-a));return u*u*(3.-2.*u);}
float ramp(float a,float b,float x){return sat((x-a)/(b-a));}
float peak(float x){return exp(-x*x);}
float gauss(vec2 x){return exp(-dot(x,x));}
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
const mat2 spin=mat2(.8,.6,-.6,.8);
float smin(float a,float b,float k){return min(a,b)-.25*k*sq(max(0.,1.-abs(a-b)/k));}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
uint mixhash(uint a){a^=a>>16u;a*=0x7feb352du;a^=a>>15u;a*=0x846ca68bu;a^=a>>16u;return a;}
float hash2(ivec2 p){return float(mixhash(uint(p.x)*1947497u+uint(p.y)*230431u))*(1./4294967296.);}
vec2 hash22(ivec2 p){uint r=mixhash(uint(p.x)*1947497u+uint(p.y)*230431u);return vec2(r&65535u,r>>16u)*(1./65536.);}
float luma(vec3 x){return dot(x,vec3(.2126,.7152,.0722));}
uniform sampler2D randomTex;
uniform sampler3D volumeTex;
float raw(vec2 p){return textureLod(randomTex,(p+.5)/1024.,0.).r;}
vec4 rand4(vec2 p){return textureLod(randomTex,(p+.5)/1024.,0.);}
float n(vec2 p){
 vec2 u=fract(p);return raw(floor(p)+u*u*(3.-2.*u))*2.-1.;
}
vec2 n2(vec2 p){vec2 u=fract(p);return rand4(floor(p)+u*u*(3.-2.*u)).rg*2.-1.;}
float nv(vec3 p){return textureLod(volumeTex,(p+.5)/128.,0.).r*2.-1.;}
vec3 nd(vec2 p){
 vec2 f=fract(p),u=f*f*(3.-2.*f),du=6.*f*(1.-f);
 ivec2 i=ivec2(floor(p));vec4 h=texelFetch(randomTex,i&1023,0);
 float a=h.x,b=texelFetch(randomTex,(i+ivec2(1,0))&1023,0).x,c=texelFetch(randomTex,(i+ivec2(0,1))&1023,0).x,d=texelFetch(randomTex,(i+ivec2(1))&1023,0).x;
 return vec3(2.*mix(mix(a,b,u.x),mix(c,d,u.x),u.y)-1.,2.*du*vec2((b-a)+(a-b-c+d)*u.y,(c-a)+(a-b-c+d)*u.x));
}
float fBm(vec2 p,int k,float decay){
 float a=1.,v=0.;for(int i=0;i<k;i++){v+=a*n(p);a*=decay;p=spin*p*2.045+vec2(34.56,17.4);}return v;
}
float f4(vec2 p){return fBm(p,4,.5);}
float f6(vec2 p){return fBm(p,6,.5);}
vec2 warp(vec2 p){vec2 u=n2(p);p=spin*p*2.06;u+=.48*n2(p);p=spin*p*2.06;return u+.235*n2(p);}
float fvol(vec3 p,int k,float fall){
 float v=0.,a=1.;for(int i=0;i<k;i++){v+=a*nv(p);p=p.yzx*2.05+vec3(19.2,52.3,25.8);a*=fall;}return v;
}
float vor(vec2 p){
 ivec2 i=ivec2(floor(p));vec2 f=fract(p);float d1=9.,d2=9.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 o=ivec2(x,y);vec2 r=vec2(o)+hash22(i+o)-f;float d=dot(r,r);d2=min(d2,max(d,d1));d1=min(d,d1);}
 return sqrt(d2)-sqrt(d1);
}
`,
"rills.glsl":`// Drainage to the alpine tarn. Negative y is a second, steeper catchment.
float runoff(float y){
 float s=abs(y)-(y>0.?682.:615.);
 return (y>0.?-1.:1.)*(127.+(y>0.?.352:.301)*s+
          41.*sin(s*.0101+.07)+16.*sin(s*.0241-1.071)+7.3*sin(s*.0417+.916)
          +3.22*sin(s*.112+.172)+1.62*sin(s*.22-.64));
}
float riverHead(float y){
 float d=max(0.,abs(y)-(y>0.?682.:615.));
 float grade=mix(.021,.038,fb(230.,1200.,d));
 float steps=.151*sin(d*.071)+.063*sin(d*.139+.28);
 return .024+d*(grade+.0000081*d)+steps*fb(67.,130.,d);
}
float rillWidth(float y){
 return 5.34+1.23*sin(.0213*y-.32)+.613*sin(.0631*y+1.42)+.45*sin(.116*y);
}
float ravine(vec2 p,float h){
 float y=abs(p.y);
 if(y<550.||y>3120.)return h;
 float d=abs(p.x-runoff(p.y));
 float z=riverHead(p.y);
 float mask=fb(p.y>0.?663.:585.,p.y>0.?795.:704.,y)*fb(3100.,2600.,y)*fb(274.,137.,d);
 float slope=1.28+.148*d+.000933*d*d;
 slope+=min(1.,d*.016)*(7.24*f4(p/38.)+1.46*n(p/14.22));
 float floorz=z+.025*d-.73;
 float carved=smin(h,z+slope,14.);
 return mix(h,smax(carved,floorz,6.),mask);
}
float bedShape(vec2 p,float h){
 float y=abs(p.y);
 if(y<510.||y>2950.)return h;
 float x=p.x-runoff(p.y);
 if(abs(x)>43.)return h;
 float z=riverHead(p.y);
 float w=rillWidth(p.y);
 float delta=abs(x)-w-.914*f4(p/7.42)-.378*n(p/1.94);
 float margin=z+clamp(.454*delta,-1.59,2.44)+.166*f4(p/2.95);
 float rising=fb(p.y>0.?656.:611.,p.y>0.?787.:706.,y);
 float bank=mix(min(margin,h),margin,rising);
 float mask=fb(540.,605.,y)*fb(2945.,2620.,y)*fb(29.,9.,delta);
 return mix(h,bank,mask);
}
`,
"terrain.glsl":`#ifdef ALPS
#include "rills.glsl"
// Glacial trough running south from the cirque. Units are metres.
float aridge(vec2 p,vec3 a,vec3 b,float slope) {
 vec2 d=b.xy-a.xy;
 float t=sat(dot(p-a.xy,d)/dot(d,d));
 float r=length(vec3((p-a.xy)-t*d,mix(126.,33.,fb(440.,1090.,mix(a.z,b.z,t)))));
 return mix(a.z,b.z,t)-slope*( .16*r+.84*1060.*(1.-exp(-r/1060.)));
}
float scree(vec2 p,int it){
 float m=0.,a=1.,w=1.;
 for(int i=0;i<it;++i){
  float t=1.-abs(n(p));
  m+=a*(t*t-.46)*w;w=clamp(.65*t+.63,.45,1.);
  a*=.5;p=turn(1.02)*p*2.087+vec2(531.,78.);
 }
 return m;
}
float massif(vec2 p){
 vec2 q=p+warp(p/1750.+37.)*341.+warp(p/370.-8.)*41.;
 vec3 k0=vec3( 890,-1900,265),k1=vec3(1080,-922,520),k2=vec3(1500,-335,790),k3=vec3(1250,540,1020);
 vec3 k4=vec3(1660,1160,1020),k5=vec3(1410,2140,1820),k6=vec3(1940,2520,1310),k7=vec3(3200,2060,1460);
 float h=aridge(q,k0,k1,1.10);
 h=smax(h,aridge(q,k1,k2,1.18),160.);
 h=smax(h,aridge(q,k2,k3,1.15),230.);
 h=smax(h,aridge(q,k3,k4,1.40),185.);
 h=smax(h,aridge(q,k4,k5,1.64),165.);
 h=smax(h,aridge(q,k5,k6,1.83),95.);
 h=smax(h,aridge(q,k6,k7,1.32),85.);
 h=smax(h,aridge(q,k5,vec3(565,2630,1020),1.8),90.);
 h=smax(h,aridge(q,vec3(565,2630,1020),vec3(-125,2470,575),1.58),51.);
 h=smax(h,aridge(q,vec3(1060,1950,1135),vec3(760,1020,501),1.63),88.);
 // Broken, receding south-western buttresses at the foot of the cirque.
 h=smax(h,aridge(q,vec3(1376,1942,1482),vec3(969,1578,949),1.52),102.);
 h=smax(h,aridge(q,vec3(969,1578,949),vec3(603,953,363),1.33),78.);
 h=smax(h,aridge(q,vec3(1156,622,948),vec3(574,483,342),1.19),115.);
 h=smax(h,aridge(q,vec3(1474,-77,771),vec3(1210,-703,456),1.34),86.);
 h=smax(h,aridge(q,vec3(1230,470,971),vec3(779,106,549),1.53),55.);
 h=smax(h,aridge(q,vec3(1210,190,782),vec3(801,-684,351),1.47),71.);
 h=smax(h,aridge(q,vec3(1780,1260,1041),vec3(2440,900,730),1.46),105.);
 h=smax(h,aridge(q,vec3(2350,2520,1164),vec3(2450,1770,792),1.64),118.);
 h=smax(h,aridge(q,k7,vec3(4040,910,940),1.22),125.);
 h=smax(h,aridge(q,vec3(-1105,-2570,540),vec3(-1420,-1110,325),.94),250.);
 h=smax(h,aridge(q,vec3(-1420,-1110,325),vec3(-1850,440,561),1.12),187.);
 h=smax(h,aridge(q,vec3(-1850,440,561),vec3(-2380,1930,385),.88),150.);
 h=smax(h,aridge(q,vec3(-4400,-4050,1440),vec3(-3020,-1070,920),1.1),240.);
 h=smax(h,aridge(q,vec3(-3020,-1070,920),vec3(-4480,3230,1070),1.05),240.);
 return h;
}
float basin(vec2 p){
 vec2 u=(p+vec2(117.*sin(p.y*.0026)-25.,10.))/vec2(373.,733.);
 float b=(length(u)-1.)*393.+79.*n(p/284.+21.)+30.*f6(p/115.-33.);
 if(b>570.||b< -366.)return b;
 // A breached moraine at the south and two uneven fans of scree. The
 // opposite bank has been scalloped by the ice stream.
 vec2 q=p+warp(p/125.+3.)*12.+warp(p/29.)*2.;
 float fan=68.-length((turn(.39)*(q-vec2(331.,-564.)))*vec2(.48,1.12));
 float spur=42.-length((turn(-.47)*(q-vec2(-358.,235.)))*vec2(.52,1.07));
 float bar=54.-length((turn(.07)*(q-vec2(-353.,27.)))*vec2(.61,1.));
 float bay=length((turn(-.25)*(q-vec2(196.,441.)))*vec2(.78,1.))-64.;
 float irregular=smax(smax(b,fan,38.),smax(spur,bar,49.),29.);
 irregular=smin(irregular,bay,37.);
 irregular-=52.*gauss((q-vec2(-106.,-528.))/vec2(71.,88.));
 irregular+=21.*gauss((q-vec2(242.,50.))/vec2(149.,88.));
 irregular+=19.*f4(q/68.-571.)+6.84*f4(q/34.1);
 return mix(b,irregular,fb(414.,118.,abs(b)));
}
float farPeaks(vec2 p){
 vec2 q=p+warp(p/3750.)*750.+warp(p/790.+10.)*132.;
 float macro=fBm(q/12800.+99.,4,.58);
 float h=615.+macro*411.+660.*scree(q/4420.+9.,8);
 h+=111.*scree(q/1460.+21.,6)*(.25+.7*fb(300.,950.,h));
 h+=360.*n(q/7100.+2.)+470.*fb(7000.,13000.,length(q))-255.;
 return h;
}
float elevation(vec2 p,int farfield){
 float farH=farPeaks(p);
 if(farfield>0)return farH;
 float b=basin(p);
 float h=massif(p);
 vec2 q=p+warp(p/600.+21.)*26.+warp(p/88.+82.)*5.;
 // Layered limestone, a second fracture orientation and a glacial shelf.
 float valley=107.+73.*f6(q/945.+10.)+28.*f6(q/385.);
 h=smax(h,valley,130.);
 float steep=fb(170.,900.,h);
 float r=131.*scree(q/834.+52.,5)+21.*scree(q/364.+.31,5)+4.*scree(q/120.,4);
 h+=r*(.145+.68*steep);
 q.x+=.14*h+24.*n(p/340.);
 float cuts=scree(q*vec2(.0028,.009)+139.,5);
 h+=steep*(19.*cuts+4.*scree(q*.023,4));
 h-=fb(250.,1410.,h)*84.;
 float layer=h+.32*p.x-.17*p.y+49.*n(q/348.)+8.*f4(q/105.);
 float bedding=layer+81.*f4(p/731.-.53);
 float varied=.454+.428*fb(-.04,.55,f4(p/557.+11.));
 h+=(.19+.71*steep)*varied*(19.*sin(layer*.024+1.6)+12.*sin(bedding*.035)+3.6*sin(layer*.077));
 float spur=n(vec2(.63*p.x-.92*p.y+.18*h,.54*p.x+.47*p.y+.71*h)/148.+4.);
 h+=steep*(21.3*spur-13.*abs(spur+.211*n(p/127.)));
 h+=steep*15.3*n((turn(.568)*q+vec2(.27*h,-.16*h))/137.);
 // Retreat of the lower wall under the harder strata. Wide scallops
 // cut across the hanging valley on either side of the arête.
 vec2 shelf=p+vec2(.175*h,-.366*h)+warp(p/448.+36.)*32.;
 float bowl=gauss((shelf-vec2(1192.,1090.))/vec2(338.,185.));
 bowl+=.72*gauss((shelf-vec2(813.,601.))/vec2(311.,96.));
 bowl+=.82*gauss((shelf-vec2(1307.,-164.))/vec2(213.,122.));
 bowl+=1.46*gauss((shelf-vec2(2149.,665.))/vec2(356.,216.));
 float cap=fb(379.,800.,h)*fb(1560.,1040.,h);
 h-=cap*145.*bowl;
 float lip=fb(-.27,.228,n(vec2(layer*.0135,shelf.y*.0035)+93.)+.392*n(p*.007));
 h+=cap*(lip-.49)*31.;
 h*=.34+.66*fb(68.,918.,b);
 h+=67.*f4(p/388.+82.)*fb(40.,740.,b);
 h+=4.*f4(p/83.)+.9*f4(p/19.);
 float shoreGrade=.192+.126*n(p/310.)+.035*n(p/115.);
 float bayFloor=shoreGrade*b+1.89*f4(p/42.)+1.17*f4(p/18.)+.31*f4(p/6.);
 h=mix(bayFloor,smax(h,12.+5.*f4(p/88.),22.),fb(-16.,184.,b));
 float ledge=23.*gauss((p-vec2(-403.,278.))/vec2(101.,65.))+16.*gauss((p-vec2(410.,-601.))/vec2(198.,97.));
 h+=ledge*fb(2.,59.,b)+fb(-1.,46.,b)*fb(116.,62.,b)*6.12*f4(p/43.+21.);
 h=ravine(p,h);
 h=mix(-67.+8.*n(p/111.),h,fb(-450.,-217.,b));
 h=mix(h,farH,fb(3790.,5700.,length(p)));
 return h;
}
#endif
#ifdef WINTER
float axis(float y){
 return 29.*sin(y*.026+.7)+12.*sin(y*.059-.8)+4.*cos(y*.095+1.);
}
float axisSlope(float y){
 return .754*cos(y*.026+.7)+.708*cos(y*.059-.8)-.38*sin(y*.095+1.);
}
float width(float y){return 9.8+1.26*sin(.11*y-1.)+1.23*sin(.186*y+1.)+.83*sin(.354*y);}
vec2 toRiver(vec2 p){
 float y=p.y, offset=p.x-axis(y);
 float b=axisSlope(y);
 float nearY=y+clamp(offset*b/(1.+b*b),-12.,12.);
 for(int i=0;i<3;i++){
    float slope=axisSlope(nearY);
    float k=((p.x-axis(nearY))*slope+y-nearY)/(1.+slope*slope);
    nearY=y+clamp(nearY-y+k*.62,-14.,14.);
 }
 float r=sign(offset)*length(p-vec2(axis(nearY),nearY));
 float a=fb(15.,26.,abs(offset));
 return vec2(mix(r,offset*.844,a),mix(nearY,y,a));
}
float elevation(vec2 p,int farfield){
 vec2 uv=toRiver(p);
 float q=abs(uv.x)-width(uv.y);
 float b=q+1.57*f4(p/6.4)+.586*f4(p/1.94)+.213*f4(p/.67)+.073*f4(p/.317);
 float gravel=.29*f4(p/1.03)+.113*f4(p/.4);
 float d=max(0.,mix(q,abs(p.x-axis(p.y))*.844-9.5,fb(8.,27.,q)));
 
 float road=fb(0.,17.,b);
 float rock=fb(19.,86.,d+30.*f4(p/85.+7.));
 vec2 f=p+warp(p/21.)*2.35;
 float banks=.72+(.089+.057*n(p/43.))*d+.00093*d*d+2.41*f4(p/22.)*road;
 float h=banks+.148*f4(p/6.)+.411*n(p/11.);
 float cliffs=gauss((p-vec2(65.,-37.))/vec2(34.,39.))+.79*gauss((p-vec2(-110.,-120.))/vec2(42.,61.));
 h+=32.4*cliffs+rock*(5.64+5.82*f4(f/23.)+1.26*f4(f/6.));
 // Cool ledges, compacted drifts on the lee side, exposed splinters of rock.
 float stratum=h+.58*p.x-.21*p.y+1.79*f4(p/6.74)+.41*f4(p/2.97);
 float bedrock=fb(.181,.92,cliffs+.73*rock);
 vec2 fracture=turn(-.63)*f+vec2(.55,-.41)*h+warp(p/3.83)*.3;
 float disjoint=vor(fracture/vec2(5.2,10.5));
 float seams=fb(.109,.015,disjoint);
 h+=bedrock*(.37*sin(stratum*.867)+1.824*n(fracture/vec2(3.43,6.69))+.716*f4(f/2.29)+.285*f4(p/.823)-.472*seams);
 h+=.51*rock*gravel;
 h=smax(.87+.16*f4(p/4.),h,.5);
 float bed=-1.31+.64*f4(p/11.)+.35*f4(p/2.)+gravel;
 bed+=.51*peak((p.y+92.+.22*p.x+1.17*f4(p/6.))/3.5);
 bed+=.46*peak((p.y-3.-.25*p.x+1.4*f4(p/5.))/4.5);
 float shelf=fb(.1,.6,f4(p/3.3)+.29*n(p/.57));
 h=mix(bed,h,fb(-1.12+.32*shelf,.36-.28*shelf,b));
 h+=(.046+.057*rock)*f4(p/1.53)+.016*n(p/.27);
 h+=.032*f4(turn(.87)*p/vec2(4.01,.5))+.093*n(p/1.41)*fb(5.,.37,abs(b));
 return min(h,238.);
}
#endif
#ifdef COVE
float inlet(float y){
 return -14.8+.0029*sq(clamp(y,-136.,136.))+.047*clamp(y,-180.,180.)+3.18*sin(y*.048+.4)-1.96*cos(y*.074);
}
float shore(vec2 p){
 return (p.x-inlet(p.y))*.944+.72*n(p/19.+11.)+.31*f4(p/7.42);
}
float cape(vec2 p){
 vec2 a=p+2.55*warp(.072*p);
 return max(max(1.03*gauss((turn(-.28)*(a-vec2(17.,77.)))/vec2(59.,17.)),
 .91*gauss((turn(.04)*(a-vec2(-.8,-86.)))/vec2(47.,14.))),
 max(.831*gauss((turn(.16)*(a-vec2(35.,132.)))/vec2(129.,35.)),
 .716*gauss((a-vec2(69.,-221.))/vec2(88.,39.))));
}
float bar(vec2 p){
 vec2 q=turn(.39)*p;
 return vor(q/vec2(4.8,8.9)+.146*warp(q/4.7));
}
float elevation(vec2 p,int farfield){
 float s=shore(p);
 float slope=-s*.129;
 float reef=fb(24.,63.,s+14.*f4(p/19.));
 float bed=-.118*max(0.,s)-.00254*sq(max(0.,s-36.))+.81*f4(p/30.);
 bed+=.63*f4(p/7.)+.39*f4(p/3.5);
 float h=mix(slope,bed,fb(2.,24.,s));
 h+=.071*f4(p/5.)+.014*f4(p/.673);
 h+=fb(-12.,-25.,s)*(.33*f4(p/4.)+.33*n(p/8.));
 float rise=fb(-16.,-51.,s+3.34*f4(p/41.));
 float jungle=5.1+3.41*f4(p/19.)+.64*f4(p/4.07)+1.4*vor(p/6.);
 h+=rise*(jungle+8.*fb(-38.,-90.,s)*f4(p/86.+31.));
 float c=cape(p);
 if(c>.02){
   vec2 q=p+warp(p/18.)*2.7;
   float t=c*(13.9+5.*f4(q/16.)+2.46*f4(q/7.4)+.94*f4(p/1.49));
   t+=fb(.14,.66,c)*(bar(p)*3.76+vor(p/2.5)*.81-1.14);
   h+=t*fb(.02,.292,c);
 }
 float outcrop=gauss((turn(.31)*(p-vec2(36.,-61.)))/vec2(11.,9.));
 h+=outcrop*(6.47+3.14*f4(p/5.3)+2.22*bar(p));
 h+=reef*(1.12*f4(p/9.3)+.51*f4(p/1.4)-.39);
 return clamp(h,-54.,168.);
}
#endif
#ifdef DUSK
float lakeLine(float y){
 return -251.+.196*y+153.*sin(.00181*y-.51)+271.*sin(.00104*y-.78)+103.*sin(.00437*y+1.57);
}
float elevation(vec2 p,int farfield){
 vec2 q=p+warp(p/838.+13.)*120.+53.*warp(p/289.+53.);
 float y=q.y;
 float line=lakeLine(y);
 float longValley=q.x-line;
 float w=270.+72.*sin(y*.00434+.4)+84.*n(q/664.+72.);
 float d=abs(longValley)-w;
 // A long lake cut through a chain of forested islands.
 float loop=fb(-339.,815.,y)*fb(2860.,1230.,y);
 float other=abs(longValley-946.*loop)-183.-103.*n(q/390.);
 d=smin(d,other,221.);
 d=smin(d,length((turn(.287)*(q-vec2(783.,1760.)))*vec2(.55,1.))-266.,67.);
 d=smax(d,243.-length((turn(-.281)*(q-vec2(346.,813.)))*vec2(.559,1.)),86.);
 d=smax(d,78.-length((turn(.52)*(q-vec2(-309.,1531.)))*vec2(.46,1.)),48.);
 d+=24.*f4(p/154.+77.)+11.*f4(p/53.+181.)+4.*f4(p/16.);
 // Fragments of the same low, glacially scoured sills that cross the basin.
 // Their long axes run along the grain of the exposed rock on the right.
 if(p.y>126.&&p.y<2385.&&abs(p.x)<1740.){
    vec2 g=p+5.27*warp(p/47.)+1.91*warp(p/14.);
    vec2 e=turn(-.489)*(g-vec2(-127.,346.));
    float ledge=26.-length(e*vec2(.362,1.173));
    ledge=max(ledge,12.-length((e-vec2(55.,20.))*vec2(.533,1.)));
    ledge=max(ledge,9.7-length((e+vec2(87.,7.))*vec2(.547,1.072)));
    e=turn(-.275)*(g-vec2(375.,1847.));
    float northern=58.-length(e*vec2(.381,1.));
    northern=smax(northern,36.-length((turn(.543)*(e+vec2(134.,-39.)))*vec2(.39,.968)),28.);
    northern=max(northern,16.-length((e-vec2(141.,-39.))*vec2(.287,1.)));
    e=turn(-.646)*(g-vec2(972.,1676.));
    float toe=28.-length(e*vec2(.416,.938));
    toe=max(toe,15.-length((e+vec2(63.,-21.))*vec2(.519,.97)));
    float scarp=max(ledge,max(northern,toe))+.946*f4(g/8.31)+3.087*f4(g/22.);
    d=smax(d,scarp,6.12);
 }
 float forest=fb(0.,1210.,d);
 vec2 p1=p+warp(p/1707.)*211.;
 float range=58.+f6(p1/870.+57.)*59.+34.*f4(p1/476.+13.);
 range+=156.*fb(2700.,12000.,length(p))+.102*min(2584.,abs(longValley)*.47);
 range+=forest*(98.*f6(p1/1560.+111.)+38.*f4(p1/298.));
 float bank=.687*d-31.*(1.-exp(-abs(d)*.008))*sign(d);
 float h=smin(bank,smax(range,13.+12.*n(p/425.),36.),77.);
 h+=fb(-15.,48.,d)*(8.*f4(p/95.+48.)+2.46*f4(p/24.)+.863*f4(p/8.));
 h+=134.*gauss((p-vec2(802.,-742.))/vec2(721.,412.))*fb(113.,574.,d);
 h+=174.*gauss((p-vec2(-1930.,-610.))/vec2(557.,797.))*fb(51.,718.,d);
 // Glacially polished granite cuts through the trees along a diagonal fault.
 if(abs(p.x-743.)<1177.&&abs(p.y-44.)<937.){
    vec2 g=turn(-.518)*(p-vec2(743.,44.)+27.*warp(p/127.));
    float tor=gauss(g/vec2(314.,148.))+.467*gauss((g-vec2(284.,-126.))/vec2(237.,81.));
    float quartz=vor(g/vec2(60.,27.)+.08*warp(p/47.));
    float slate=f4(g/vec2(167.,63.))+.307*f4(g/vec2(39.,18.));
    float extent=fb(11.,39.,h);
    h+=tor*(131.+26.*slate+17.*quartz+2.32*f4(p/6.1))*extent;
    // The lee end of each exposed slab is steep. Its planed upper surface
    // carries longer, shallow glacial grooves running across the ridge.
    vec2 k=turn(-.481)*(p-vec2(767.,81.));
    vec2 u=k+24.6*warp(p/113.)+4.71*warp(p/44.);
    float capA=length(u/vec2(251.,143.));
    float capB=length((u-vec2(185.,-91.))/vec2(164.,73.))+.132;
    float capC=length((u+vec2(228.,107.))/vec2(151.,53.))+.238;
    float rim=smin(smin(capA,capB,.276),capC,.273)+.049*f4(k/66.);
    float bench=fb(1.029,.433,rim)*extent;
    float streak=k.y+.079*k.x+4.87*f4(k/118.)+1.79*f4(k/31.);
    // Mismatched surfaces either side of two oblique faults. The northern
    // table tilts into the evening light. A lower ledge runs into the pines.
    float split=k.x-.427*k.y+12.41*f4(k/106.)+3.89*f4(p/38.);
    float terrane=fb(-146.,-85.,split);
    float tilt=fb(74.,127.,split);
    float plane=190.+33.7*terrane+14.2*tilt-.084*k.x+.054*k.y;
    plane+=7.42*f4(k/vec2(193.,97.)+43.)-13.2*fb(-53.,-133.,streak);
    plane-=18.8*fb(12.,-1.6,abs(split-39.-.371*streak));
    float fissure=fb(.063,.013,vor(u/vec2(74.1,46.6)+.131*warp(k/29.)));
    float joints=fb(.28,.034,abs(sin(streak*.144+.21*slate)));
    float polish=.95*sin(.148*streak)+.349*sin(.612*streak+.81*slate);
    float ribs=1.57*f4(k/vec2(58.,19.))+.392*f4(p/9.41);
    plane+=.77*polish+.818*ribs-fissure*(1.39+2.42*rim)-joints*.89;
    float gully=fb(-.011,.486,f4(k/vec2(182.,63.)+197.)+.384*slate);
    h=mix(h,plane,bench*(.927-.171*gully));
    float face=fb(.47,.85,rim)*fb(1.61,1.16,rim)*extent;
    float steps=fb(.316,.571,n(u/vec2(131.,44.))+.32*n(u/vec2(91.,47.)));
    float flake=abs(f4(vec2(split/42.,streak/101.)));
    h+=face*(1.58*polish+1.77*ribs-7.03*fissure-.75*joints+9.13*steps-10.1*flake);
    // Talus below the plucked faces, bisected by a meltwater notch.
    float rubble=fb(1.41,.844,rim)*fb(.66,.887,rim)*extent;
    h+=rubble*(7.11*abs(slate)+17.64*quartz-16.7*fb(.16,.024,flake));
 }
 h+=fb(11.,.4,abs(h))*(.513*f4(p/5.93)+.271*n(p*.403));
 // Gravel fans interrupt the waterline on the first flight past the cedars.
 if(p.x< -576.&&p.x> -1322.&&p.y> -1081.&&p.y<428.&&abs(h)<56.){
    float near=gauss((p-vec2(-886.,-448.))/vec2(234.,435.));
    float lobe=fb(-.32,.427,f4(p/28.)+.35*f4(p/11.6));
    float shelf=fb(33.,2.2,abs(h))*near;
    h+=shelf*(1.07*f4(p/8.76)+.48*f4(p/3.43)+lobe*(1.26+.94*n(p/6.71)));
 }
 float farRange=530.+310.*n(q/4990.+17.)+182.*f4(q/3270.)+184.*f4(q/9710.);
 farRange+=174.*fb(15500.,34000.,length(q))+72.*f4(q/1435.);
 h=mix(h,farRange,fb(13020.,18790.,length(p)));
 return max(-49.,h);
}
#endif
`,
"height.comp":`#include "math.glsl"
#include "terrain.glsl"
layout(local_size_x=8,local_size_y=8) in;
layout(r32f, binding=0) writeonly uniform image2D dest;
uniform vec4 domain;
uniform ivec2 shift;
uniform int farfield;
void main(){
 ivec2 id=ivec2(gl_GlobalInvocationID.xy)+shift;
 vec2 p=domain.xy+(vec2(id)+.5)*domain.z;
 float z=elevation(p,farfield);
 imageStore(dest,id,vec4(z));
}
`,
"uplift.comp":`#include "math.glsl"
layout(local_size_x=8,local_size_y=8) in;
layout(r32f, binding=0) writeonly uniform image2D dest;
uniform sampler2D form;
uniform float span;
uniform vec4 domain;
uniform ivec2 shift;
uniform int farfield;
float old(vec2 p){return textureLod(form,(p-domain.xy)/domain.w,0.).x;}
vec2 grad(vec2 p,float r){
 vec2 a=vec2(r,0.);
 return vec2(old(p+a)-old(p-a),old(p+a.yx)-old(p-a.yx))/(2.*r);
}
// Intersect a tilted bundle of rock spurs with the surface. The two sides
// of one slab need not weather at the same rate. On very steep slopes,
// the cut follows the older bedding instead of the fall line.
float slabs(vec2 p,float h,float k,float rough) {
 vec2 r=vec2(p.x-.354*p.y-.278*h,.671*p.x+.752*p.y+.157*h);
 r+=warp(p/520.+31.)*36.;
 r+=.034*k*warp(p/(k*.48));
 vec2 v=r/vec2(.714,1.37)/k+vec2(-41.28,7.218);
 ivec2 c=ivec2(floor(v));
 vec2 f=fract(v);
 float relief=-40.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    ivec2 o=ivec2(i,j);
    vec4 param=rand4(vec2(c+o)+vec2(79.,-211.));
    vec2 d=f-vec2(o)-.5-.827*(param.xy-.5);
    d=turn(-.21+.53*(param.w-.5))*d;
    float side=max(d.x*(.69+.66*param.w),-d.x*(1.12-.43*param.z));
    float face=max(d.y*.71,-d.y*.93);
    float ridge=max(side+.289*face,.67*face+.41*side);
    float height=-ridge+.391*(param.z-.5)+.113*d.y;
    relief=smax(relief,height,.037+.068*rough);
 }
 return relief+.284;
}
void main(){
 ivec2 id=ivec2(gl_GlobalInvocationID.xy)+shift;
 vec2 p=domain.xy+(vec2(id)+.5)*domain.z;
 float z=old(p);
 float strength=fb(45.,675.,z)*.9+.10*fb(10.,45.,z);
 vec2 slope=grad(p,.19*span);
 float tilt=length(slope);
 float exposure=fb(.24,1.25,tilt);
 float intact=fb(.38,1.3,tilt+strength*.26+f4(p/472.)*.42);
 float k=span;
 vec2 q=(p+.067*k*warp(p/(k*.73)))/k+vec2(27.5,31.7);
 ivec2 cell=ivec2(floor(q));
 float v=0.,w=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
   ivec2 c=cell+ivec2(i,j);
   vec2 rnd=hash22(c);
   vec2 r=vec2(c)+.5+.62*(rnd-.5);
   vec2 d=q-r;
   vec2 sl=grad((r-vec2(27.5,31.7))*k,.27*span);
   vec2 a=normalize(vec2(-sl.y,sl.x)+.22*(rand4(vec2(c)).ba-.5));
   a=turn(.77*(rnd.y-.5))*a;
   float t=dot(a,d)*(.811+.427*rnd.x)+rnd.y+.093*n(2.81*q);
   float f=cos(TAU*t);
   float valley=1.-abs(cos(PI*t));
   float weight=max(0.,exp(-3.65*dot(d,d))-.004);
   v+=weight*((.55+.16*rnd.x)*f+.71*(.36-valley));
   w+=weight;
 }
 float fissure=.852+.343*n((p+vec2(.467*z,-.29*z))/295.)+.169*n(p/83.);
 // Some walls follow folded beds while others follow the direction of fall.
 // At the toe of the cliff, deep scree nearly buries the old fluting.
 float flute=fb(-.26,.527,.21+n(vec2(p.x+.41*z,p.y-.33*z)/285.)+.361*n(p/177.));
 vec2 inclined=vec2(dot(p,vec2(.73,.39))-.14*z,dot(p,vec2(-.43,.57))+.66*z)/k;
 inclined+=.139*warp(q/1.53);
 float split=n(inclined*vec2(.83,1.31)-65.38);
 float scallop=n(q*1.14)+.46*n(inclined*1.38);
 float facies=.48*split-.82*abs(split)+.59*scallop+.27;
 float channels=mix(facies,v/(w+.002)-.04,.26+.398*flute);
 float erosion=k*(.037+.103*intact)*strength*channels*fissure;
 erosion*=.31+.69*fb(.43,1.27,tilt+.311*strength);
 if(farfield==0){
   float hard=fb(.36,.978,tilt+.18*intact);
   float lift=slabs(p,z,k,1.-hard);
   float jagged=fb(-.616,.371, .791*n(p/537.+19.)+.318*n(p/219.)+.213*n(p/88.));
   float size=fb(24.,166.,k);
   float strengthBlock=hard*strength*(.66+.48*jagged);
   erosion=erosion*.902+k*lift*strengthBlock*(.372+.284*size);
 }
 vec2 e=vec2(k*.173,0.);
 float av=.25*(old(p+e)+old(p-e)+old(p+e.yx)+old(p-e.yx));
 float result=z+erosion+(av-z)*mix(.44,.07,intact);
 float edge=fb(.498,.421,max(abs(p.x),abs(p.y))/domain.w);
 if(farfield!=0)edge=.81;
 imageStore(dest,id,vec4(mix(z,result,edge)));
}
`,
"wear.comp":`// Drainage on the upland height field. Each texel routes its discharge to
// downslope neighbours in proportion to the squared fall, then the
// receiving valley rebalances the bed load towards the angle of repose.
#include "math.glsl"
layout(local_size_x=16,local_size_y=16) in;
layout(rg32f,binding=0) writeonly uniform image2D dest;
uniform sampler2D form;
uniform vec4 domain;
uniform int phase;
uniform int steps;
vec2 geth(ivec2 p){return texelFetch(form,clamp(p,ivec2(0),textureSize(form,0)-1),0).rg;}
void main(){
 ivec2 id=ivec2(gl_GlobalInvocationID.xy);
 vec2 p=domain.xy+(vec2(id)+.5)*domain.z;
 vec2 a=geth(id);
 float z=a.x;
 float age=float(phase)/float(steps);
 float high=fb(45.,352.,z);
 if(z<-.64||max(abs(p.x),abs(p.y))>domain.w*.499){
    imageStore(dest,id,vec4(z,0.,0.,1.));return;
 }
 vec2 bed=turn(.39)*p+vec2(.34*z,-.29*z);
 float competent=fb(-.237,.532,n(bed/154.+11.)+.489*n(p/51.+33.)+.23*n(p/18.3+21.));
 float dyke=fb(-.36,.41,n(vec2(bed.x+bed.y*.26,z+.16*p.x-.21*p.y)/vec2(164.,43.)));
 float rock=.71*competent+.29*dyke;
 float limit=.54+.33*rock+fb(146.,741.,z)*(.42+1.12*rock);
 float dx=domain.z;
 float den=0.,water=1.,maxDown=0.,maxUp=0.,net=0.,flux=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    if(i==0&&j==0)continue;
    ivec2 o=ivec2(i,j);
    vec2 h=geth(id+o);
    float d=h.x-z;
    float m=(i*j!=0)?.7071068:1.;
    float s=d*m/dx;
    float area=s*s*m;
    if(s>0.){
        water+=area*h.y;
        maxUp=max(maxUp,s);
    }else{
        den+=area;
        maxDown=max(maxDown,-s);
    }
    net+=d*m;
    flux+=(max(s-limit,0.)+min(s+limit,0.))*dx*m;
 }
 water=min(water,137.);
 float carried=min(377.,.963*water/max(.08,den));
 // A short phase of scree collapse precedes erosion of the softer layers.
 float runoff=min(log(1.+max(0.,water-1.6)),4.);
 float apron=fb(.57,1.4,maxDown+.4*high);
 float hydraulic=runoff*runoff*mix(.00116,.0051,apron)*(.712+.47*rock);
 float scour=hydraulic*min(maxDown,2.1)*(.78+.46*(1.-rock));
 float talus=hydraulic*fb(.8,.21,maxDown)*min(maxUp,1.58)*.491;
 float slope=flux*mix(.121,.048,fb(.02,.39,age));
 float smoothing=net*(.00172+.0084*fb(.24,0.,age))*(1.16-.602*high);
 float abrasion=dx*(talus-scour)*fb(.019,.14,age)*fb(1.,.876,age);
 float mask=fb(3.,56.,z)*fb(.5,.46,max(abs(p.x),abs(p.y))/domain.w);
 float value=z+mask*(slope+smoothing+abrasion*(.54+.46*high));
 imageStore(dest,id,vec4(value,carried,0.,1.));
}
`,
"crag.comp":`#include "math.glsl"
#include "rills.glsl"
layout(local_size_x=8,local_size_y=8) in;
layout(rg32f, binding=0) writeonly uniform image2D dest;
uniform sampler2D form;
uniform vec4 domain;
uniform ivec2 shift;
float height(vec2 p){return textureLod(form,(p-domain.xy)/domain.w,0.).x;}
float fault(vec2 p,float h){
 vec2 a=p+vec2(.17*h,-.09*h);
 a+=3.8*warp(p/52.+h*.00067);
 vec2 slope=turn(.78)*a;
 float j=vor(slope/vec2(17.,29.)+.172*warp(slope/21.));
 float t=1.-abs(n(slope/21.+37.));
 float v=1.-abs(n((turn(1.3)*a)/vec2(11.,38.)-159.));
 float m=n(a/9.)+.52*n(slope/4.83)+.28*n(a/2.5);
 float bed=sin(.209*h+.146*p.x-.101*p.y+n(p/36.)*.69);
 float interruption=fb(-.19,.67,f4(vec2(slope.x*.011,slope.y*.014)+21.));
 float dip=.22*h+.21*p.y-.043*p.x+2.3*n(p/87.);
 float faultFace=fb(.17,.48,abs(n(vec2(dip*.56,p.x*.028))));
 float flake=abs(n((turn(.56)*a+vec2(.16*h,.77*h))/10.8)-.244*m);
 float cleavage=n((turn(-.98)*p+vec2(-.29*h,.38*h))/vec2(5.,11.));
 return 4.12*(j-.25)+2.91*(t-.5)+3.58*(v-.5)+2.92*m+1.09*bed+6.09*(faultFace-.51)*interruption+
   2.67*(.341-flake)+1.97*cleavage;
}
void main(){
 ivec2 id=ivec2(gl_GlobalInvocationID.xy)+shift;
 vec2 p=domain.xy+(vec2(id)+.5)*domain.z;
 float z=height(p);
 vec2 a=vec2(7.,0.);
 vec2 slope=vec2(height(p+a)-height(p-a),height(p+a.yx)-height(p-a.yx))/14.;
 float s=length(slope);
 float exposure=fb(.324,1.21,s+.155*f4(p/103.));
 float d=fault(p,z);
 float h=z+exposure*d*(.4+.72*fb(180.,841.,z));
 h+=.46*f4(p/8.)*fb(7.,68.,z);
 h+=max(0.,2.81*f4((p+vec2(113.,89.))/25.)-.52)*fb(26.,0.,abs(z));
 h=bedShape(p,h);
 imageStore(dest,id,vec4(h,0.,0.,1.));
}
`,
};
// WebGL 2 port of Watershed's Field.bake and Field.erode (src/world.py).
// Keep the original .comp and .glsl files as the source of the terrain maths.
var generateHeight = (() => {
  'use strict';
  let device, lastSeed, bytes;

  // NumPy SeedSequence for one uint32 seed, then PCG64 (XSL RR 128/64).
  // This reproduces default_rng(seed).integers(0, 256, (1024,1024,4), dtype='u1').
  function noiseBytes(seed) {
    if (seed === lastSeed && bytes) return bytes;
    let h = 0x43b0d7e5;
    function mixWord(value, multiplier) {
      const w = value ^ h;
      h = Math.imul(h, multiplier);
      const n = Math.imul(w, h);
      return (n ^ (n >>> 16)) >>> 0;
    }
    const add = value => mixWord(value, 0x931e8875);
    const pool = [add(seed), add(0), add(0), add(0)];
    for (let i = 0; i < 4; ++i) {
      for (let j = 0; j < 4; ++j) {
        if (i === j) continue;
        const n = Math.imul(0xca01f9dd, pool[j]) - Math.imul(0x4973f715, add(pool[i]));
        pool[j] = n ^ (n >>> 16);
      }
    }
    h = 0x8b51f9dd;
    let index = 0;
    const word = () => BigInt(mixWord(pool[index++ % 4], 0x58f38ded));
    const pair = () => word() | (word() << 32n);
    const initial = (pair() << 64n) | pair();
    const sequence = (pair() << 64n) | pair();
    const multiplier = 47026247687942121848144207491837523525n;
    const increment = BigInt.asUintN(128, (sequence << 1n) | 1n);
    let state = BigInt.asUintN(128, (initial + increment) * multiplier + increment);
    const words = new BigUint64Array(1024 * 1024 / 2);
    for (let k = 0; k < words.length; ++k) {
      state = BigInt.asUintN(128, state * multiplier + increment);
      const bits = BigInt.asUintN(64, (state >> 64n) ^ state);
      const rot = state >> 122n;
      words[k] = (bits >> rot) | (bits << (64n - rot));
    }
    lastSeed = seed; bytes = new Uint8Array(words.buffer); return bytes;
  }

  function expand(name) {
    if (typeof GLSL[name] !== 'string') throw new Error('Missing shader: ' + name);
    return GLSL[name].replace(/#include "([^"]+)"/g, (_, file) => expand(file));
  }

  // The fragment at (i + 1/2, j + 1/2) performs the old compute invocation
  // (i, j). A full-screen triangle replaces work groups and imageStore.
  function fragment(stage, scene, linear) {
    let body = expand(stage + '.comp')
      .replace(/^layout\(.*$/gm, '')
      .replace(/gl_GlobalInvocationID\.xy/g, 'gl_FragCoord.xy')
      .replace(/imageStore\(dest,id,(.*)\);/g, 'pixel = $1;');
    // height and uplift originally wrote R32F. Clear G for the first wear
    // iteration, where that channel becomes runoff from neighbouring cells.
    if (stage === 'height' || stage === 'uplift') {
      body = body.replace(/pixel = (.*);/g, 'pixel = vec4(($1).x, 0., 0., 1.);');
    }
    if (!linear && (stage === 'uplift' || stage === 'crag')) {
      // Float render targets and hardware float filtering are separate extensions.
      body = body.replace(/textureLod\(form,\(p-domain.xy\)\/domain.w,0\.\)\.x/g, 'linearForm(p)')
        .replace('uniform sampler2D form;', `uniform sampler2D form;
        float linearForm(vec2 p) {
          vec2 uv = (p-domain.xy)/domain.z - .5;
          ivec2 hi = textureSize(form,0)-1;
          ivec2 a = ivec2(floor(uv)), b = clamp(a+1,ivec2(0),hi);
          a = clamp(a,ivec2(0),hi);
          vec2 f = fract(uv);
          float u = mix(texelFetch(form,a,0).r,texelFetch(form,ivec2(b.x,a.y),0).r,f.x);
          float v = mix(texelFetch(form,ivec2(a.x,b.y),0).r,texelFetch(form,b,0).r,f.x);
          return mix(u,v,f.y);
        }`);
    }
    body = body.replace('uniform vec4 domain;', '');
    return `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;
#define ${scene.toUpperCase()}
uniform vec4 domain;
layout(location=0) out vec4 pixel;
${body}`;
  }

  const vertex = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(2.0*p - 1.0, 0., 1.);
}`;

  function createDevice() {
    const canvas = typeof OffscreenCanvas === 'function'
      ? new OffscreenCanvas(1, 1) : document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { antialias: false, depth: false });
    if (!gl) throw new Error('Terrain generation requires WebGL 2. Enable hardware acceleration and reload.');
    if (!gl.getExtension('EXT_color_buffer_float')) {
      throw new Error('This GPU cannot render floating-point terrain textures (EXT_color_buffer_float).');
    }
    gl.disable(gl.DITHER);
    return {gl, linear: !!gl.getExtension('OES_texture_float_linear'), programs: new Map()};
  }

  function programFor(stage, scene) {
    const {gl, linear, programs} = device;
    const key = scene + '/' + stage;
    if (programs.has(key)) return programs.get(key);
    const program = gl.createProgram();
    function attach(type, text) {
      const shader = gl.createShader(type);
      try {
        gl.shaderSource(shader, text);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          throw new Error(key + ' shader: ' + gl.getShaderInfoLog(shader));
        }
        gl.attachShader(program, shader);
      } finally {
        gl.deleteShader(shader);
      }
    }
    try {
      attach(gl.VERTEX_SHADER, vertex);
      attach(gl.FRAGMENT_SHADER, fragment(stage, scene, linear));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(key + ' link: ' + gl.getProgramInfoLog(program));
      }
      const uniforms = {};
      for (const name of ['domain', 'randomTex', 'form', 'span', 'phase', 'steps']) {
        uniforms[name] = gl.getUniformLocation(program, name);
      }
      const result = {program, uniforms};
      programs.set(key, result);
      return result;
    } catch (error) {
      gl.deleteProgram(program);
      throw error;
    }
  }

  return function generateHeight({scene = 'alps', seed = 413121, resolution: n = 513,
                                  extent = 6400, erosion = 11, ruggedness = 1} = {}) {
    if (!['alps', 'winter', 'cove', 'dusk'].includes(scene)) throw new Error('Unknown landscape: ' + scene);
    if (!Number.isInteger(n) || n < 2 || !Number.isFinite(extent) || extent <= 0 ||
        !Number.isFinite(ruggedness) || !Number.isInteger(erosion) || erosion < 0 || erosion > 24) {
      throw new Error('Invalid terrain dimensions or erosion settings.');
    }
    if (!device || device.gl.isContextLost()) device = createDevice();
    const {gl, linear} = device;
    if (n > gl.getParameter(gl.MAX_TEXTURE_SIZE)) throw new Error('Grid exceeds GPU texture size.');
    const textures = [];
    const fb = gl.createFramebuffer();
    // Extend the texture bounds by half a cell to sample both endpoints.
    const spacing = extent / (n - 1);
    const size = n * spacing;
    function texture(width, format, type, data, filter, wrap) {
      const texture = gl.createTexture();
      textures.push(texture);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.texImage2D(gl.TEXTURE_2D, 0, format, width, width, 0, gl.RGBA, type, data);
      return texture;
    }
    function check(stage) {
      const code = gl.getError();
      if (gl.isContextLost()) throw new Error('GPU context lost. Try again with a smaller grid.');
      if (code !== gl.NO_ERROR) throw new Error('Terrain ' + stage + ' failed (WebGL 0x' + code.toString(16) + ').');
    }

    try {
      gl.activeTexture(gl.TEXTURE0);
      texture(1024, gl.RGBA8, gl.UNSIGNED_BYTE, noiseBytes(seed), gl.LINEAR, gl.REPEAT);
      gl.activeTexture(gl.TEXTURE1);
      const target = () => texture(n, gl.RGBA32F, gl.FLOAT, null, linear ? gl.LINEAR : gl.NEAREST, gl.CLAMP_TO_EDGE);
      let output = target(), input = scene === 'alps' ? target() : null;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.viewport(0, 0, n, n);
      check('allocation');
      function draw(stage, span = 0, phase = 0) {
        const {program, uniforms: u} = programFor(stage, scene);
        gl.useProgram(program);
        gl.bindTexture(gl.TEXTURE_2D, input);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, output, 0);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
          throw new Error('The GPU could not allocate the terrain render target.');
        }
        gl.uniform4f(u.domain, -size / 2, -size / 2, spacing, size);
        gl.uniform1i(u.randomTex, 0);
        gl.uniform1i(u.form, 1);
        gl.uniform1f(u.span, span);
        gl.uniform1i(u.phase, phase);
        gl.uniform1i(u.steps, erosion);
        // shift and farfield remain zero: one complete near-field draw.
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        check(stage);
        [input, output] = [output, input];
      }
      draw('height');
      if (scene === 'alps') {
        for (const span of [334, 146, 68, 30, 14]) draw('uplift', span);
        for (let i = 0; i < erosion; ++i) draw('wear', 0, i);
        draw('crag');
      }
      // WebGL reads the southernmost row first, with x increasing eastward.
      const pixels = new Float32Array(n * n * 4);
      gl.readPixels(0, 0, n, n, gl.RGBA, gl.FLOAT, pixels);
      check('readback');
      const heights = new Float32Array(n * n);
      for (let i = 0; i < heights.length; ++i) {
        heights[i] = pixels[4 * i] * ruggedness;
        if (!Number.isFinite(heights[i])) throw new Error('Invalid elevation at sample ' + i);
      }
      return heights;
    } finally {
      gl.useProgram(null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fb);
      for (const texture of textures) gl.deleteTexture(texture);
      gl.activeTexture(gl.TEXTURE0);
    }
  };
})();

return generateHeight;
}

// ----- terrain -----
// CPU side of the light bake. Sweep the horizon in the direction opposite
// the sun. Reusing the previous scanline keeps this linear in the grid area.
function sunVisibility(e) {
  const {resolution:n,extent,heights:h,occlusion:o}=e, sun=e.uniforms.uSun.value
  const swap=Math.abs(sun.z)>Math.abs(sun.x)
  const major=swap?-sun.z:sun.x, minor=swap?sun.x:-sun.z
  const a=swap?n:1, b=swap?1:n, shift=minor/Math.abs(major)
  const dx=extent/(n-1), drop=dx*sun.y/Math.abs(major), k=Math.abs(shift)
  let prev=new Float32Array(n).fill(-1e6), next=new Float32Array(n)
  for(let i=0;i<n;++i){
    const base=a*(major>0?n-1-i:i)
    for(let j=0;j<n;++j) {
      const col=j+(shift>0?1:-1),p=base+b*j
      const horizon=prev[j]+((col<0||col===n?prev[j]:prev[col])-prev[j])*k-drop
      const f=Math.min(1,Math.max(0,.82+(h[p]-horizon)/(dx*1.25)))
      o[4*p]=Math.round(255*f*f*(3-2*f))
      next[j]=Math.max(h[p],horizon)
    }
    const tmp=prev;prev=next;next=tmp
  }
  e.uniforms.uOcclusion.value.needsUpdate=true
}

function ecology(e) {
  const {resolution:n,extent,heights:h,occlusion:o,scene,seed}=e
  const dx=extent/(n-1),alps=scene==='alps',small=extent<2000
  const level=e.uniforms.uWater.value
  const sat=v=>Math.min(1,Math.max(0,v))
  for(let j=0,p=0;j<n;j++){
    const y=j*dx
    for(let i=0;i<n;i++,p++){
      const z=h[p], x=i*dx
      const slopeX=(h[p+(i<n-1?1:0)]-h[p-(i?1:0)])/(2*dx)
      const slopeY=(h[p+(j<n-1?n:0)]-h[p-(j?n:0)])/(2*dx)
      const inclination=Math.sqrt(slopeX*slopeX+slopeY*slopeY)
      let ambient=0
      for(let r=1;r<80;r*=4){
        const l=Math.min(i,r),rt=Math.min(n-i-1,r),d=Math.min(j,r)*n,u=Math.min(n-j-1,r)*n
        const rise=h[p-l]+h[p+rt]+h[p-d]+h[p+u]-4*z
        ambient+=Math.min(.9,Math.max(0,rise/(4*r*dx)))
      }
      o[4*p+1]=Math.round(255*Math.exp(-ambient*.49-.08*inclination))
      const q=small?.14:.015
      const stand=.75+.21*Math.sin(q*x+Math.sin(y*q*1.45)+seed)+.16*Math.sin(.63*y*q+1.23*x*q)+.15*Math.sin(.41*y*q-.2*x*q)
      const timber=alps?sat((730-z+98*slopeY)/300):1
      const beach=scene==='cove'?sat((z-level-1.6)/2.5):sat((z-level-.35)/(small?1:5))
      const trees=sat(stand*1.2)*sat((1.12-inclination)*1.6)*timber*beach
      o[4*p+2]=Math.round(255*sat(trees*e.density))
      o[4*p+3]=255
    }
  }
  e.uniforms.uOcclusion.value.needsUpdate=true
}

// Typed buffers keep the two-million-triangle default mesh compact.
function geometry(e){
  const n=e.resolution, step=n===2049?2:1, side=1+(n-1)/step
  const pos=new Float32Array(side*side*3), normal=new Float32Array(pos.length)
  const idx=new Uint32Array(6*(side-1)**2)
  const dx=e.extent/(n-1), h=e.heights
  let k=0,t=0
  for(let j=0;j<n;j+=step){
    for(let i=0;i<n;i+=step){
      const p=i+j*n
      const a=(h[p-(i?1:0)]-h[p+(i<n-1?1:0)])/(2*dx)
      const b=(h[p+(j<n-1?n:0)]-h[p-(j?n:0)])/(2*dx)
      const s=1/Math.sqrt(a*a+1+b*b)
      const v=k/3
      normal[k]=a*s;pos[k++]=i*dx-e.extent/2
      normal[k]=s;pos[k++]=h[p]
      normal[k]=b*s;pos[k++]=e.extent/2-j*dx
      if(i<n-1&&j<n-1){
        idx[t++]=v;idx[t++]=v+1;idx[t++]=v+side
        idx[t++]=v+1;idx[t++]=v+1+side;idx[t++]=v+side
      }
    }
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3))
  geo.setAttribute('normal',new THREE.BufferAttribute(normal,3))
  geo.setIndex(new THREE.BufferAttribute(idx,1))
  geo.computeBoundingSphere()
  return geo
}
function bedTexture(e) {
  const data=new Uint16Array(e.heights.length)
  for(let i=0;i<data.length;++i)data[i]=THREE.DataUtils.toHalfFloat(e.heights[i])
  const t=new THREE.DataTexture(data,e.resolution,e.resolution,THREE.RedFormat,THREE.HalfFloatType)
  t.magFilter=t.minFilter=THREE.LinearFilter
  t.needsUpdate=true
  return t
}
function lightSettings(e){
  const u=e.uniforms
  const a=+el('sun').value*Math.PI/180, b=+el('bearing').value*Math.PI/180
  u.uSun.value.set(Math.sin(b)*Math.cos(a),Math.sin(a),-Math.cos(b)*Math.cos(a))
  const warmth=Math.min(1,Math.max(0,(a-.045)/.46))
  u.uSunColor.value.setRGB(2.42,1.04,.48).lerp(new THREE.Color(1.59,1.42,1.19),warmth)
  u.uSky.value.setRGB(.86,.43,.28).lerp(new THREE.Color(.405,.565,.78),warmth)
  u.uFog.value=(e.extent>2000?.000031:.00035)*(1.3-.42*warmth)
}
function makeSky(e) {
  const material=new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,uniforms:e.uniforms,
    vertexShader:`varying vec3 ray;
    void main(){ray=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
    fragmentShader:`varying vec3 ray;
    uniform vec3 uSun,uSky,uSunColor;
    uniform float uTime;
    float hashSky(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));a+=dot(a,a.yzx+19.19);return fract((a.x+a.y)*a.z);}
    float nSky(vec2 p){
      vec2 i=floor(p),u=fract(p);u*=u*(3.-2.*u);
      return mix(mix(hashSky(i),hashSky(i+vec2(1,0)),u.x),mix(hashSky(i+vec2(0,1)),hashSky(i+vec2(1)),u.x),u.y);
    }
    void main(){
      vec3 d=normalize(ray);float up=max(0.,d.y),toSun=max(0.,dot(uSun,d)), day=smoothstep(.04,.44,uSun.y);
      vec3 horizon=uSky*(.91+.45*toSun*toSun);
      vec3 c=mix(horizon,mix(vec3(.052,.06,.135),vec3(.037,.135,.32),day),1.-exp(-7.3*up));
      c+=uSunColor*(.11*pow(toSun,7.)+.39*pow(toSun,180.)+1.25*pow(toSun,1400.)+13.*smoothstep(.99992,.999969,toSun));
      if(up>.01){
        vec2 p=3.1*d.xz/(up+.07)+.006*uTime;
        float clouds=0.,amp=.54;
        for(int i=0;i<6;i++){clouds+=amp*nSky(p);amp*=.5;p=mat2(1.61,1.23,-1.23,1.61)*p+6.7;}
        float coverage=smoothstep(.46,.76,clouds)*smoothstep(.015,.21,up);
        c=mix(c,mix(vec3(.38,.23,.27),vec3(.85,.91,1.),day)+uSunColor*(.16+.86*pow(toSun,5.)),coverage*.81);
      }
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`})
  const sky=new THREE.Mesh(new THREE.SphereGeometry(1,32,16),material)
  sky.frustumCulled=false;sky.renderOrder=10
  return sky
}
function makeRelief(e){
  return new THREE.ShaderMaterial({
    uniforms:{...e.uniforms,lo:{value:e.min},hi:{value:e.max}},
    vertexShader:`varying vec3 slope; varying float h;
      void main(){slope=normal;h=position.y;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 slope;varying float h;uniform vec3 uSun;uniform float lo,hi,uWater;
      void main(){
        float z=clamp((h-uWater)/max(1.,hi-uWater),0.,1.);
        vec3 c=mix(vec3(.04,.19,.12),vec3(.73,.65,.36),smoothstep(.02,.44,z));
        c=mix(c,vec3(.44,.22,.11),smoothstep(.44,.69,z));
        c=mix(c,vec3(1.),smoothstep(.71,.95,z));
        if(h<uWater)c=mix(vec3(.008,.04,.09),vec3(.04,.36,.48),clamp((h-lo)/max(.01,uWater-lo),0.,1.));
        float w=h/max(.1,(hi-lo)/25.0);
        float contour=1.-smoothstep(.0,.08+fwidth(w),abs(fract(w+.5)-.5));
        c*=.47+.66*max(0.,dot(normalize(slope),uSun));
        gl_FragColor=vec4(c*(1.-.44*contour),1.);
        #include <colorspace_fragment>
      }`})
};

// ----- ring -----
// A coarser second bake continues the relief beyond the export square.
// Its first ring uses exactly the main mesh's edge vertices.
function surround(e,far){
 const N=e.resolution, step=N===2049?2:1, span=e.extent, n=(N-1)/step
 const sides=4*n,layers=38,p=new Float32Array((layers+1)*sides*3)
 const indices=new Uint32Array(6*layers*sides)
 let k=0,t=0
 for(let r=0;r<=layers;r++){
   const f=1+3*(r/layers)**1.68
   const blend=Math.min(1,(f-1)*11)
   for(let j=0;j<sides;j++){
     const face=Math.floor(j/n),u=j%n
     const a=[u,n,n-u,0][face],b=[0,u,n,n-u][face]
     const x=(a/n-.5)*f,y=(b/n-.5)*f
     const X=Math.max(0,Math.min(255.999,128+x*64)),Y=Math.max(0,Math.min(255.999,128+y*64))
     const q=(X|0)+(Y|0)*257,dx=X%1,dy=Y%1
     const z=(1-dy)*((1-dx)*far[q]+dx*far[q+1])+dy*((1-dx)*far[q+257]+dx*far[q+258])
     const border=e.heights[(a+b*N)*step]
     p[k++]=x*span;p[k++]=border*(1-blend)+z*blend;p[k++]=-y*span
     if(r){
       const i=(r-1)*sides+j,l=(r-1)*sides+(j+1)%sides
       indices[t++]=i;indices[t++]=i+sides;indices[t++]=l
       indices[t++]=l;indices[t++]=i+sides;indices[t++]=l+sides
     }
   }
 }
 const geo=new THREE.BufferGeometry()
 geo.setAttribute('position',new THREE.BufferAttribute(p,3))
 geo.setIndex(new THREE.BufferAttribute(indices,1))
 geo.computeVertexNormals()
 const mat=new THREE.ShaderMaterial({
  uniforms:e.uniforms,side:THREE.DoubleSide,
  vertexShader:`varying vec3 vNormal, vP; uniform float uWater;
    void main(){vP=position;vNormal=normal;vec3 p=position;p.y=max(p.y,uWater);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:`varying vec3 vNormal,vP;
    uniform vec3 uSky,uSun,uSunColor; uniform float uFog,uScale,uWater,uSnow;
    void main(){
      vec3 n=normalize(vNormal);float slope=abs(n.y);
      float d=distance(vP,cameraPosition);
      float edge=(max(abs(vP.x),abs(vP.z))/uScale-.5);
      float snow=smoothstep(uSnow-186.,uSnow+215.,vP.y)*smoothstep(.15,.83,slope);
      vec3 hue=mix(vec3(.045,.076,.026),vec3(.17,.14,.12),1.-smoothstep(.39,.89,slope));
      hue=mix(hue,vec3(.82,.88,.94),snow);
      vec3 c=hue*(uSky*.34+uSunColor*max(.0,dot(n,uSun))*.84);
      if(vP.y<uWater)c=mix(vec3(.009,.076,.109),uSky,.19);
      float fog=exp(-d*uFog*1.3-edge*1.8);
      gl_FragColor=vec4(mix(uSky,c,fog),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 })
 return new THREE.Mesh(geo,mat)
};

// ----- ground -----
// Surface material for the four landscapes. Metres, +Y up, north along -Z.
// One tile holds broad variation, fractured stone and two local derivatives.
// Generate it once on the CPU. Mips then replace sub-pixel grit with its mean.
function makeGround(THREE, env) {
  function makeTile() {
    const n = 512, count = n * n, mask = n - 1
    let state = 0x581e915d
    function random() {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      return state / 4294967296
    }
    const grid = Float32Array.from({ length: count }, () => random() - 0.5)
    const smooth = t => t * t * (3 - 2 * t)
    function noise(x, y, period, key) {
      const px = x * period, py = y * period
      const x0 = Math.floor(px), y0 = Math.floor(py)
      const u = smooth(px - x0), v = smooth(py - y0)
      const i = (x0 + period) % period, j = (y0 + period) % period
      const k = (i + 1) % period, l = (j + 1) % period
      const a = (key + j * 277) & 262143, b = (key + l * 277) & 262143
      return (grid[(a + i) & 262143] * (1 - u) + grid[(a + k) & 262143] * u) * (1 - v) +
             (grid[(b + i) & 262143] * (1 - u) + grid[(b + k) & 262143] * u) * v
    }

    // Faces, broken edges and fractures. A displaced cellular grid gives a
    // continuous seam at tile edges, including through the height gradients.
    const cells = 11, heights = new Float32Array(count)
    const atlas = new Uint8ClampedArray(count * 4)
    for (let y = 0, index = 0; y < n; y++) {
      for (let x = 0; x < n; x++, index++) {
        const u = x / n, v = y / n
        const large = noise(u, v, 5, 561), medium = noise(u, v, 12, 2085)
        const fine = noise(u, v, 29, 7771), grains = noise(u, v, 73, 27121)
        const flecks = noise(u, v, 167, 75131), grit = grid[index]
        const base = large * .76 + medium * .43 + fine * .24 + grains * .14 + flecks * .08 + grit * .045
        atlas[index * 4] = 255 * (.5 + base)
        const a = u * cells + .35 * medium + .16 * fine + .074 * grains + .024 * flecks
        const b = v * cells + .41 * large + .21 * noise(u, v, 21, 131177) + .043 * grains + .018 * flecks
        const ix = Math.floor(a), iy = Math.floor(b)
        let first = 8, second = 8, face = 0
        for (let j = iy - 1; j <= iy + 1; j++) {
          for (let i = ix - 1; i <= ix + 1; i++) {
            const id = 153711 + 3 * ((j + cells) % cells * cells + (i + cells) % cells)
            const dx = a - i - .5 - grid[id] * .95
            const dy = b - j - .5 - grid[id + 1] * .95
            const distance = dx * dx + dy * dy
            if (distance < first) {
              second = first
              first = distance
              face = grid[id + 2] + dx * .28 - dy * .48
            } else if (distance < second) second = distance
          }
        }
        const gap = Math.sqrt(second) - Math.sqrt(first)
        const broken = Math.max(0, 1 - gap * 7.5)
        const seam = broken * broken * Math.max(.18, .64 + large + .45 * medium)
        const h = .53 + face * .21 + .21 * medium - .49 * seam +
          .31 * (.2 - Math.abs(fine)) + .16 * grains + .08 * flecks + .032 * grit
        heights[index] = h
        atlas[index * 4 + 1] = 255 * (h + .16 * grains + .18 * flecks + .12 * grit)
      }
    }
    for (let y = 0, index = 0; y < n; y++) {
      for (let x = 0; x < n; x++, index++) {
        const gx = heights[y * n + ((x + 1) & mask)] - heights[y * n + ((x - 1) & mask)]
        const gy = heights[((y + 1) & mask) * n + x] - heights[((y - 1) & mask) * n + x]
        atlas[index * 4 + 2] = 127.5 + 685 * gx
        atlas[index * 4 + 3] = 127.5 + 685 * gy
      }
    }
    return new Uint8Array(atlas.buffer)
  }

  const bytes = makeGround.tile || (makeGround.tile = makeTile())
  const tile = new THREE.DataTexture(bytes, 512, 512, THREE.RGBAFormat, THREE.UnsignedByteType)
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping
  tile.magFilter = THREE.LinearFilter
  tile.minFilter = THREE.LinearMipmapLinearFilter
  tile.generateMipmaps = true
  tile.needsUpdate = true
  const sceneDefine = {alps: 'GROUND_ALPS', winter: 'GROUND_WINTER', cove: 'GROUND_COVE', dusk: 'GROUND_DUSK'}
  const material = new THREE.ShaderMaterial({
    name: 'Watershed ground',
    defines: { [sceneDefine[env.scene] || 'GROUND_ALPS']: 1 },
    uniforms: {
      ...env.uniforms,
      uGroundTile: { value: tile },
      uGroundOffset: { value: new THREE.Vector2(
        Math.sin((Number(env.seed) || 0) * 13.123) * 3.2,
        Math.cos((Number(env.seed) || 0) * 21.39) * 4.1
      ) }
    },
    vertexShader: `
      varying vec3 vGroundP, vGroundN;
      void main() {
        vec4 p = modelMatrix * vec4(position, 1.0);
        vGroundP = p.xyz;
        vGroundN = mat3(modelMatrix) * normal;
        gl_Position = projectionMatrix * viewMatrix * p;
      }
    `,
    fragmentShader: `
      varying vec3 vGroundP, vGroundN;
      uniform sampler2D uGroundTile, uOcclusion, uCanopy;
      uniform vec2 uGroundOffset;
      uniform vec3 uSun, uSunColor, uSky;
      uniform float uWater, uSnow, uScale, uFog, uTime;

      float unitRange(float x) { return clamp(x, 0.0, 1.0); }
      float stonePatch(vec2 uv) { return texture2D(uGroundTile, uv + uGroundOffset).r; }
      vec2 eastSlope(vec2 p) { return mat2(.8, .6, -.6, .8) * p; }

      // Project the same broken stone onto each face. Transform the two
      // derivatives back to world space so lighting follows each fragment.
      vec4 chips(vec3 p, vec3 weight) {
        vec3 a = texture2D(uGroundTile, p.zy + uGroundOffset).gba;
        vec3 b = texture2D(uGroundTile, p.xz + uGroundOffset + .41).gba;
        vec3 c = texture2D(uGroundTile, p.xy + uGroundOffset - .32).gba;
        vec3 slope = vec3(0.,a.z-.5,a.y-.5) * weight.x
                   + vec3(b.y-.5,0.,b.z-.5) * weight.y
                   + vec3(c.y-.5,c.z-.5,0.) * weight.z;
        return vec4(slope, dot(vec3(a.x,b.x,c.x), weight));
      }

      void main() {
        vec3 p = vGroundP, up = normalize(vGroundN);
        if (up.y < 0.) up = -up;
        vec3 V = normalize(cameraPosition - p), L = normalize(uSun);
        float dist = length(cameraPosition - p);
        float waterline = p.y - uWater;
        vec2 uv = vec2(p.x, -p.z) / uScale + .5;
        float border = 1. - smoothstep(.47, .5, max(abs(uv.x - .5), abs(uv.y - .5)));
        vec2 safeUV = clamp(uv, 0., 1.);
        vec3 light = mix(vec3(1.,.95,0.), texture2D(uOcclusion, safeUV).rgb, border);
        float trees = light.b;
        float canopy = 1. - .60 * texture2D(uCanopy, safeUV).r * border;
        float shelter = 1. - light.g;

        #if defined(GROUND_WINTER) || defined(GROUND_COVE)
          const float unit = .115;
        #else
          const float unit = 1.;
        #endif

        vec2 xy = p.xz + vec2(.14,-.27) * p.y;
        vec2 q = xy / unit;
        float valley = stonePatch(eastSlope(q) / 1490.);
        float slopeMask = stonePatch((q + 54. * valley) / 467. + .57);
        float local = stonePatch(eastSlope(q) / 98. + slopeMask * .08);
        float grass = stonePatch(p.xz / (20. * unit + 4.1) - .47);
        vec4 grain = texture2D(uGroundTile, eastSlope(p.xz) / (5. * unit + 1.4) + uGroundOffset);
        float variation = .42 * (valley - .5) + .33 * (slopeMask - .5) +
                          .17 * (local - .5) + .08 * (grass - .5);

        // Three scales of fractured relief over inclined, warped beds.
        vec3 w = up * up;
        w *= w;
        w /= max(.001, w.x + w.y + w.z);
        vec3 rockP = vec3(p.x - .16 * p.y, p.y + dot(p.xz, vec2(.23,-.145)), p.z + .08 * p.y);
        float warp = (slopeMask - .5) * 28. + (local - .5) * 6.;
        rockP.y += unit * warp;
        vec4 ribs = chips(rockP / (vec3(174.,335.,137.) * unit), w);
        vec4 flakes = chips((rockP + (ribs.a-.5)*unit) / (vec3(59.,35.,71.) * unit), w);
        vec4 grit = chips(rockP / (vec3(9.,6.,8.) * unit + 1.2), w);
        float seam = stonePatch(vec2(dot(rockP.xz, vec2(.47,.81)), rockP.y) / (vec2(361.,42.) * unit));
        float vein = stonePatch(vec2(rockP.x + .63 * rockP.z, rockP.y) / (vec2(63.,9.2) * unit));
        float fracture = .43 * (ribs.a-.54) + .32 * (flakes.a-.54) + .25 * (grit.a-.54);
        float fissure = 1. - smoothstep(.17,.48,min(ribs.a,flakes.a));
        float varnish = smoothstep(.27,.75, .53*valley + .28*slopeMask + .19*seam);
        vec3 stone = mix(vec3(.103,.111,.134), vec3(.258,.213,.166), varnish);
        stone *= clamp(1. + 2.25*fracture + .72*(seam-.5) + .42*(vein-.5)
                         + .40*(local-.5) - .29*fissure, .18, 1.98);
        vec3 rockSlope = .88*ribs.xyz + .63*flakes.xyz + .42*grit.xyz;
        float facing = up.y + .17*(local-.5) + .16*(slopeMask-.5) + .085*(grass-.5) + .18*fracture;
        float cliff = 1. - smoothstep(.56,.86,facing);
        float cover = 1. - cliff;
        float powder = 0.;
        float damp = 0.;
        vec3 base;
        float smallScale = 1. + .63*(grass-.5) + .46*(grain.r-.5) + .50*(grain.g-.53);

        #if defined(GROUND_WINTER) || defined(GROUND_ALPS)
          // Accumulation uses height, aspect, broad slope, pockets, shelter
          // from sunlight and the smaller breaks in the rock face.
          #ifdef GROUND_WINTER
            const float snowSpan = 18.;
            float catchment = smoothstep(.29,.69,facing + .07*shelter);
            float wetEdge = smoothstep(.05,1.05,waterline + .26*(grass-.5));
          #else
            const float snowSpan = 310.;
            float catchment = smoothstep(.26,.78,facing + .18*shelter);
            float wetEdge = smoothstep(.25,2.7,waterline + .66*(grass-.5));
          #endif
          float lee = -.20*up.z - .16*dot(L,up) + .24*shelter;
          float drift = (p.y - uSnow) / snowSpan + lee + .95*variation
                      + .19*(grass-.5) + .18*fissure + .49*(up.y-.67);
          powder = smoothstep(-.49,.38,drift) * catchment;
          powder = max(powder, smoothstep(.56,1.5,drift) * smoothstep(.16,.71,facing));
          powder *= wetEdge;
        #endif

        #ifdef GROUND_ALPS
          float shoulder = smoothstep(.33,.86,.54 + 1.31*variation + .11*(local-.5));
          vec3 meadow = mix(vec3(.049,.113,.022), vec3(.224,.264,.063), shoulder);
          float warmth = smoothstep(410.,900.,p.y + 280.*variation);
          meadow = mix(meadow, vec3(.229,.189,.084), .41*warmth);
          meadow *= smallScale;
          float apron = smoothstep(.50,.75,facing) * (1.-smoothstep(.76,.94,facing))
                      * smoothstep(.09,.62,shelter + local*.39);
          vec3 scree = mix(stone,vec3(.195,.17,.138)*smallScale,.58);
          float turf = cover * (1.-smoothstep(740.,1190.,p.y - 422.*variation));
          base = mix(stone,meadow,turf);
          base = mix(base,scree,apron * .86);
          float strand = 1.-smoothstep(.2,4.4,waterline+local*1.1 + (grain.r-.5)*1.3);
          damp = 1.-smoothstep(.18,1.36,waterline+.31*(grain.r-.5));
          vec3 strandRock = mix(vec3(.165,.139,.11),vec3(.278,.244,.191),grass) * smallScale;
          base = mix(base,strandRock,strand*(.52+.48*cover));
          cliff = max(1.-turf,apron);
        #elif defined(GROUND_WINTER)
          stone *= vec3(.68,.76,.88);
          base = stone*(.85+.22*grass);
          cliff = 1.;
          damp = 1.-smoothstep(-.24,.42,waterline+.11*(grain.r-.5));
        #elif defined(GROUND_COVE)
          // High-tide damp sand, interrupted wrack lines and a broken basalt
          // headland. Sand continues below sea level between dark reef beds.
          float highTide = .84 + .36*(local-.5) + .12*(grass-.5) + .052*(grain.r-.5);
          float fromTide = waterline - highTide;
          damp = 1.-smoothstep(-.26,.14,fromTide);
          float wrack = (1.-smoothstep(.018,.075,abs(fromTide))) * smoothstep(.15,.80,grass);
          vec3 sand = mix(vec3(.56,.378,.202),vec3(.835,.687,.447),.51+.65*variation);
          sand *= (1. + .14*(grass-.5) + .12*(grain.r-.5) + .16*(grain.g-.53) - .17*wrack);
          vec3 basalt = stone * vec3(.72,.67,.63) * (.79 + .38 * seam);
          float ledge = smoothstep(.63,.9,1.-up.y + .36*slopeMask + .23*local);
          cliff = max(ledge,1.-smoothstep(.65,.94,facing));
          float thicket = smoothstep(1.18,3.98,waterline + 3.1*variation + .94*trees);
          vec3 loam = mix(vec3(.097,.066,.032),vec3(.064,.135,.018),slopeMask) * smallScale;
          base = mix(mix(sand,loam,thicket),basalt,cliff);
          float reef = smoothstep(.32,.68,.54*slopeMask+.32*local+.14*grass);
          reef *= smoothstep(.65,3.7,-waterline);
          base = mix(base,vec3(.044,.067,.039)*smallScale,reef);
        #else
          vec3 heather = mix(vec3(.031,.076,.021), vec3(.154,.173,.044),
                             smoothstep(.27,.74,.5+variation*1.4));
          float ledge = 1.-smoothstep(.12,4.5,waterline + 3.8*variation);
          cliff = max(cliff,ledge);
          damp = 1.-smoothstep(.03,.81,waterline+.37*(grain.r-.5));
          base = mix(heather*smallScale,stone*vec3(.92,.9,.95),cliff);
        #endif

        vec3 needles = mix(vec3(.016,.040,.011),vec3(.078,.106,.022),slopeMask);
        base = mix(base,needles*smallScale,unitRange(trees*1.26)*(.94-.45*cliff));
        base *= 1.-.39*damp;
        vec3 snow = vec3(.819,.869,.942)*(1.+.069*(local-.5)+.058*(grass-.5)+.067*fracture);
        base = mix(base,snow,powder);
        vec3 detail = mix(vec3(grain.b-.5,.0,grain.a-.5)*.24,rockSlope,cliff);
        detail *= 1.-.94*powder;
        detail -= up * dot(detail,up);
        vec3 N = normalize(up-detail);
        float cavity = 1.-(.34*fissure*cliff+.20*max(.0,-fracture))*(1.-powder);
        float onHill = max(0.,dot(N,L));
        float skyView = (.60 + .40*N.y) * (.16+.84*pow(light.g,1.4));
        vec3 ambient = uSky * vec3(.34,.397,.47) + vec3(.025,.022,.021);
        ambient += vec3(.04,.029,.018)*(1.-max(0.,N.y));
        vec3 diffuse = ambient*skyView;
        vec2 cloudDrift = (p.xz - uSun.xz*p.y/max(.1,uSun.y) + uTime*vec2(4.,1.65))/uScale;
        float vapor = .60*stonePatch(cloudDrift*1.6)+.27*stonePatch(cloudDrift*4.92)+.13*stonePatch(cloudDrift*11.);
        float sun = light.r * (.94+.06*light.g)*(1.-.49*smoothstep(.50,.73,vapor));
        vec3 H = normalize(L+V);
        float gleam = pow(max(0.,dot(H,N)),36.) * (.128*powder+.054*cliff+.22*damp);
        vec3 col = base * (diffuse + uSunColor*sun*onHill) * cavity;
        col += uSunColor * gleam * sun * onHill;
        col *= canopy;

        // Aerial perspective is applied after shadowing to keep the far ridges
        // in the same air as the water and preserve the foreground silhouette.
        float transmission = exp(-max(0.,uFog)*dist*smoothstep(.0,.54*uScale,dist));
        col = mix(uSky,col,transmission);
        gl_FragColor = vec4(max(col,vec3(0.)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  material.addEventListener('dispose', () => tile.dispose())
  return material
}

// Also expose the factory when this script is loaded as an ES module.
globalThis.makeGround = makeGround;

// ----- water -----
/* A single surface for clear lakes, Atlantic breakers and the winter channel. */
function makeWater(THREE, env) {
  // Bake periodic wave gradients, swell energy and bubble walls into one small
  // texture. Hardware mipmaps filter short waves as the camera rises.
  function seaTile() {
    const n=256, tile=new Uint8ClampedArray(n*n*4);
    let s=5438229;
    const random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
    const taps=Array.from({length:20},(_,i)=>{
      const phi=random()*6.283, k=2+i*.76;
      const x=Math.round(Math.cos(phi)*k),y=Math.round(Math.sin(phi)*k);
      return [x,y,random()*6.283,1/Math.hypot(x,y)];
    });
    const noise=Float32Array.from({length:512},random);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      let a=0,b=0,w=0;
      for(let m=0;m<taps.length;m++){
        const [x,y,p,f]=taps[m];
        const h=Math.sin((i*x+j*y)*Math.PI*2/n+p);
        a+=h*x*f;b+=h*y*f;
        if(m<7)w+=h;
      }
      const u=i/16+.21*a,v=j/16+.21*b;
      const ix=Math.floor(u),iy=Math.floor(v);
      let nearest=10,next=10;
      for(let y=iy-1;y<=iy+1;y++)for(let x=ix-1;x<=ix+1;x++){
        const id=2*((x&15)+16*(y&15));
        const dx=x+noise[id]-u,dy=y+noise[id+1]-v;
        const r=dx*dx+dy*dy;
        next=Math.min(next,Math.max(nearest,r));nearest=Math.min(nearest,r);
      }
      const o=4*(i+n*j);
      tile[o]=127.5+22*a; tile[o+1]=127.5+22*b; tile[o+2]=127.5+w*32;
      tile[o+3]=255*Math.exp(-10*(Math.sqrt(next)-Math.sqrt(nearest)));
    }
    return new Uint8Array(tile.buffer);
  }
  const bytes=makeWater.bytes||(makeWater.bytes=seaTile());
  const tile=new THREE.DataTexture(bytes,256,256,THREE.RGBAFormat,THREE.UnsignedByteType);
  tile.wrapS=tile.wrapT=THREE.RepeatWrapping;
  tile.generateMipmaps=true;
  tile.magFilter=THREE.LinearFilter;
  tile.minFilter=THREE.LinearMipmapLinearFilter;
  tile.needsUpdate=true;
  const material=new THREE.ShaderMaterial({
    name:'Shallows and open water',
    transparent:true, depthWrite:false,
    uniforms:{...env.uniforms,uRipple:{value:tile},uGridSize:{value:env.resolution}},
    defines:{['WATER_'+env.scene.toUpperCase()]:1},
    vertexShader:`
      varying vec3 vSurface;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        vSurface=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 vSurface;
      uniform sampler2D uBed,uRipple,uCanopy,uOcclusion;
      uniform float uWater,uScale,uTime,uFog,uGridSize;
      uniform vec3 uSun,uSunColor,uSky;

      float bedAt(vec2 uv){
        return texture2D(uBed,(uv-.5)*(1.-1./uGridSize)+.5).r;
      }
      // Test a few elevations along the reflected ray. High banks interrupt
      // the sky reflection without drawing the whole scene a second time.
      float bankAt(vec2 uv,vec3 ray,float travel){
        vec2 p=uv+vec2(ray.x,-ray.z)*travel/uScale;
        float inside=1.-step(.5,max(abs(p.x-.5),abs(p.y-.5)));
        return inside*smoothstep(-.046,.048,(bedAt(p)-uWater)/travel-ray.y);
      }

      void main(){
        vec2 p=vSurface.xz;
        vec2 uv=vec2(p.x,-p.y)/uScale+.5;
        float depth=max(0.,uWater-bedAt(uv));
        float distanceM=distance(vSurface,cameraPosition);
        vec3 V=normalize(cameraPosition-vSurface), L=normalize(uSun);
        float t=uTime;
        mat2 turn=mat2(.8,.6,-.6,.8);
        vec2 q=p;
        #if defined(WATER_WINTER)
          float north=-p.y;
          // Channel centreline in terrain.glsl, to keep the current in the bends.
          float centre=29.*sin(.026*north+.7)+12.*sin(.059*north-.8)+4.*cos(.095*north+1.);
          q=vec2(p.x-centre,(p.y-2.1*t)*.46);
          const float reach=15., strength=.31;
        #elif defined(WATER_COVE)
          const float reach=41., strength=.23;
        #elif defined(WATER_DUSK)
          const float reach=128., strength=.115;
        #else
          const float reach=104., strength=.095;
        #endif

        vec4 swell=texture2D(uRipple,q/reach+vec2(.024,-.008)*t);
        vec4 chop=texture2D(uRipple,turn*q/(reach*.327)+vec2(.045,.018)*t+.019*swell.rg);
        vec4 ripple=texture2D(uRipple,q/(reach*.082)-vec2(.047,.058)*t+.021*chop.rg);
        float canopy=texture2D(uCanopy,uv).r;
        vec2 shade=texture2D(uOcclusion,uv).rg;
        float lit=shade.x*(1.-canopy*.74);
        float energy=.55*swell.b+.3*chop.b+.15*ripple.b;
        vec2 tilt=(swell.rg-.5)+.74*(chop.rg-.5)+.61*(ripple.rg-.5);
        vec3 N=normalize(vec3(tilt.x*strength,1.,tilt.y*strength));
        vec3 R=reflect(-V,N);
        R.y=max(.003,R.y);
        float F=.022+.978*pow(1.-clamp(dot(N,V),0.,1.),5.);
        float bank=0.;
        #if !defined(WATER_COVE)
          bank=max(bankAt(uv,R,uScale*.033),bankAt(uv,R,uScale*.094));
          bank=max(bank,bankAt(uv,R,uScale*.23));
        #endif
        vec3 sky=mix(uSky,uSky*vec3(.22,.44,.78),smoothstep(.0,.79,R.y));
        sky+=uSunColor*.215*pow(max(0.,dot(R,L)),12.);
        sky=mix(sky,vec3(.024,.051,.056)+uSky*.067,.83*bank);

        // Absorption over the incoming and refracted paths. The actual seabed,
        // rocks and branches remain visible through the blended near surface.
        #if defined(WATER_COVE)
          vec3 loss=vec3(.49,.135,.115);
          vec3 deep=vec3(.004,.084,.126);
        #elif defined(WATER_WINTER)
          vec3 loss=vec3(1.69,.99,.86);
          vec3 deep=vec3(.012,.068,.084);
        #elif defined(WATER_DUSK)
          vec3 loss=vec3(.278,.127,.093);
          vec3 deep=vec3(.016,.047,.069);
        #else
          vec3 loss=vec3(.29,.108,.086);
          vec3 deep=vec3(.007,.112,.118);
        #endif
        float path=depth*(1.+inversesqrt(.44+.56*V.y*V.y));
        vec3 transmission=exp(-loss*path);
        vec3 irradiance=uSky*vec3(.31,.38,.48)*shade.y+uSunColor*lit*max(.015,L.y);
        float lace=clamp(.48*chop.a+.78*ripple.a+.3*swell.a,0.,1.);
        float foam=0.;
        float caustic=1.;
        #if defined(WATER_COVE)
          float crest=fract(depth*.57+t*.152+.13*(swell.b-.5)+.065*(chop.b-.5));
          float surf=exp(-crest*5.2)*smoothstep(0.,.04,crest)*(1.-smoothstep(.5,3.8,depth));
          float swash=1.-smoothstep(.035,.26+.085*sin(t*1.35+p.y*.37),depth);
          foam=max(swash*.98,surf*(.86+.92*energy));
          foam*=.45+.7*lace+.58*ripple.b;
          caustic+=.84*lace*smoothstep(.15,.83,depth)*(1.-smoothstep(1.2,5.,depth))*lit;
        #elif defined(WATER_WINTER)
          float breaks=1.-smoothstep(.14,1.31,depth);
          float seam=smoothstep(.56,.82,energy+.17*ripple.b);
          foam=(breaks*.82+.32*seam)*(.19+lace+.86*seam);
          foam+=smoothstep(.65,.94,energy)*.6;
        #else
          foam=.16*(1.-smoothstep(.0,.67,depth))*(.36+lace);
        #endif
        foam=clamp(foam,0.,.98);
        float glancing=clamp(dot(R,L),0.,1.);
        float spark=pow(glancing,630.)*4.2+pow(glancing,71.)*.25;
        vec3 glint=uSunColor*spark*lit*(1.-bank)*smoothstep(.0,.065,L.y);
        vec3 bottomTint=vec3(.52,.49,.35)*caustic;
        vec3 water=irradiance*(deep*(1.-transmission)+bottomTint*(transmission-transmission.r));
        vec3 color=mix(water,sky,F)+glint;
        float opacity=1.-(1.-F)*transmission.r;
        color=mix(color,irradiance*vec3(.84,.9,.95),foam);
        opacity=mix(opacity,1.,foam);
        color/=max(.08,opacity);
        color=mix(uSky,color,exp(-distanceM*uFog));
        gl_FragColor=vec4(max(color,vec3(0.)),opacity*smoothstep(0.,.055,depth));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(env.extent,env.extent),material);
  mesh.rotation.x=-Math.PI*.5;
  mesh.position.y=env.uniforms.uWater.value;
  mesh.name='Water';
  material.addEventListener('dispose',()=>tile.dispose());
  return mesh;
}
globalThis.makeWater=makeWater;;

// ----- vegetation -----
/* Seeded vegetation and shore talus. Coordinates are east, up, south in metres. */
;(function () {
  'use strict';
  function rng(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let v = Math.imul(seed ^ (seed >>> 15), seed | 1);
      v ^= v + Math.imul(v ^ (v >>> 7), v | 61);
      return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
    };
  }
  const tau = Math.PI * 2;
  const sat = x => Math.max(0, Math.min(1, x));
  const ramp = (a, b, x) => { const t = sat((x-a)/(b-a)); return t*t*(3-2*t); };
  const polar = (a, r, h) => [Math.cos(a)*r, h, Math.sin(a)*r];
  const add = (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]];

  // Separate, asymmetric whorls on firs, lobed crowns on hardwoods and an
  // arched midrib on each palm frond. One shared mesh per growth habit.
  function specimen(T, kind, close, seed) {
    const random = rng(seed), p = [], tag = [], uv = [], crowns = [];
    function tri(a,b,c,material,light=1,A=[0,0],B=[1,0],C=[0,1]) {
      p.push(...a,...b,...c);
      uv.push(...A,...B,...C);
      const value = light*(.91+.18*random());
      for (let j=0;j<3;j++) tag.push(material,value);
    }
    function stem(a,b,r,s,n=4) {
      for(let j=0;j<n;j++){
        const w=tau*j/n, t=tau*(j+1)/n;
        const v=add(a,polar(w,r,0)), u=add(a,polar(t,r,0));
        const l=add(b,polar(w,s,0)), q=add(b,polar(t,s,0));
        tri(v,l,u,1); tri(l,q,u,1);
      }
    }
    if(kind==='spruce') {
      stem([0,-.18,0],[0,.85,0],.017,.003,close?5:3);
      let a=random()*tau;
      const n=close?47:13;
      for(let i=0;i<n;i++) {
        const f=i/n, y=.22+.78*f;
        const reach=(.047+.145*Math.pow(1-f,.72))*(.74+.42*random());
        const down=(.055+.06*random())*(1-.66*f);
        const w=reach*(close?.41:.78);
        const P=[0,y+.045,0], L=add(polar(a,reach*.59,y-down*.8),polar(a+1.57,w,0));
        const R=add(polar(a,reach*.53,y-down*.86),polar(a-1.57,w,0));
        const end=polar(a,reach,y-down), ridge=polar(a,reach*.55,y+.004);
        const lit=.6+.48*f;
        if(close) {
          tri(P,L,ridge,2,lit,[0,.5],[.55,0],[.55,.5]);
          tri(P,ridge,R,2,lit,[0,.5],[.55,.5],[.55,1]);
          tri(ridge,L,end,2,lit,[.55,.5],[.55,0],[1,.5]);
          tri(R,ridge,end,2,lit,[.55,1],[.55,.5],[1,.5]);
        } else {
          tri(P,L,end,2,lit);tri(P,end,R,2,lit);
        }
        a+=2.4+.22*random();
      }
    } else if (kind==='palm') {
      const curve = t => [.17*t*t,.86*t,.06*t];
      for(let j=0;j<5;j++) stem(curve(j/5),curve((j+1)/5),.011-j*.0007,.0103-j*.0007,5);
      const crown=curve(1);
      for(let j=0;j<16;j++) {
        const a=j*2.4, radius=.18+.17*random(), drop=.08+j*.019;
        function edge(t,d) {
          const h=.43*t-drop*t-.4*t*t;
          return add(add(crown,polar(a,radius*t,h)),polar(a+Math.PI*.5,.047*d*Math.pow(Math.sin(Math.PI*t),.6),0));
        }
        for(let s=0;s<5;s++) {
          const f=s/5,t=(s+1)/5;
          tri(edge(f,-1),edge(f,1),edge(t,1),4,1,[f,0],[f,1],[t,1]);
          tri(edge(f,-1),edge(t,1),edge(t,-1),4,1,[f,0],[t,1],[t,0]);
        }
      }
    } else {
      const rock=kind==='stone';
      if(!rock) stem([0,-.16,0],[0,.66,0],.032,.012,close?5:3);
      const lobes=rock?1:close?8:2;
      for(let l=0;l<lobes;l++){
        const a=2.4*l, h=rock?0:l===0?.78:.54+.22*random();
        const c=polar(a,(rock||!l)?0:.12+.17*random(),h);
        if(!rock) crowns.push({start:p.length, center:c});
        const r=rock?.53:!l?.25:close?.115+.095*random():.24;
        const n=rock?7:close?6:5, m=rock||close?2:1, mat=rock?0:3;
        let ring=[];
        const bottom=add(c,[0,rock?-.45:-r*1.25,0]), tip=add(c,[.16*r,rock?.52:.94*r,-.14*r]);
        for(let k=0;k<m;k++) {
          const next=[];
          for(let j=0;j<n;j++){
            const angle=tau*(j+.19*random())/n+.22*k;
            const y=rock?(k?.26:-.23)+.11*random():r*((m===1?0:k?.43:-.36)+.24*(random()-.5));
            next.push(add(c,polar(angle,r*(.83+.28*random())*(rock&&k?.8:1),y)));
          }
          for(let i=0;i<n;i++) {
            const j=(i+1)%n;
            if(k===0) tri(bottom,next[i],next[j],mat,rock?.8:.55);
            else { tri(ring[i],next[i],ring[j],mat,.9); tri(ring[j],next[i],next[j],mat,.92); }
            if(k===m-1) tri(next[i],tip,next[j],mat,1.08);
          }
          ring=next;
        }
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('habit',new T.Float32BufferAttribute(tag,2));
    g.computeVertexNormals();
    // The light on a cluster of leaves follows the crown, with a little of
    // each tuft's own orientation left in its normal.
    const normal=g.attributes.normal.array;
    for(let k=0;k<crowns.length;k++) {
      const {start,center:c}=crowns[k], end=crowns[k+1]?.start??p.length;
      for(let j=start;j<end;j+=3){
        const x=p[j]-c[0], y=p[j+1]-c[1], z=p[j+2]-c[2];
        const s=1.8/Math.hypot(x,y,z);
        normal[j]+=s*x;normal[j+1]+=s*y;normal[j+2]+=s*z;
      }
    }
    return g;
  }

  function woodlandMaterial(T,uniforms,winter,close) {
    return new T.ShaderMaterial({
      uniforms, side:T.DoubleSide,
      defines:{ WINTER:winter?1:0, DETAILED:close?1:0 },
      vertexShader:`
        uniform sampler2D uOcclusion;
        uniform float uScale,uTime;
        attribute vec2 habit;
        varying vec3 vWorld,vNormal,vTint;
        varying vec4 vCover;
        varying vec2 vUV;
        varying float vHeight;
        void main(){
          vec3 root=instanceMatrix[3].xyz;
          vec3 world=(instanceMatrix*vec4(position,1.)).xyz;
          mat3 M=mat3(instanceMatrix);
          vec3 norm=normalize(M*(normal/vec3(dot(M[0],M[0]),dot(M[1],M[1]),dot(M[2],M[2]))));
          if(habit.x>1.5){
            float sway=sin(dot(root.xz,vec2(.17,.13))+uTime*1.48+position.y);
            world.xz+=vec2(.005,.002)*sway*length(M[1])*position.y*position.y;
          }
          vec2 light=texture2D(uOcclusion,.5+vec2(root.x,-root.z)/uScale).rg;
          vWorld=world; vNormal=norm; vTint=instanceColor; vUV=uv;
          vCover=vec4(habit,light); vHeight=position.y;
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`,
      fragmentShader:`
        uniform vec3 uSun,uSunColor,uSky;
        uniform float uWater,uSnow,uFog;
        varying vec3 vWorld,vNormal,vTint;
        varying vec4 vCover;
        varying vec2 vUV;
        varying float vHeight;
        float speck(vec3 v){
          v=fract(v*vec3(.1031,.11369,.13787));
          v+=dot(v,v.yzx+19.19);
          return fract((v.x+v.y)*v.z);
        }
        void main(){
          float kind=vCover.x;
          vec3 N=gl_FrontFacing?vNormal:-vNormal;
          float d=distance(cameraPosition,vWorld);
          float detail=1.-smoothstep(45.,235.,d);
          float fleck=speck(floor(vWorld*9.));
          float leaf=step(1.5,kind);
          #if DETAILED
            if(kind>3.5){
              float slit=fract(vUV.x*32.-abs(vUV.y-.5)*1.3);
              if(abs(vUV.y-.5)>.12 && slit < detail*.29) discard;
            }else if(kind>1.5 && kind<2.5){
              float notch=fract(vUV.x*17.+abs(vUV.y-.5)*1.7);
              if(abs(vUV.y-.5)>.17 && notch<detail*.23) discard;
            }
          #endif
          vec3 hue=vTint;
          if(kind<.5){
            float wet=1.-smoothstep(.05,1.25,vWorld.y-uWater);
            hue*=mix(1.,.51,wet);
          }else if(kind<1.5){
            hue=vec3(.093,.054,.034)*(.78+vTint.g);
          }else{
            hue*=.53+.49*clamp(vHeight,0.,1.);
          }
          float snow=smoothstep(uSnow-14.,uSnow+30.,vWorld.y);
          #if WINTER
            snow=1.;
          #endif
          if(kind<.5 || (kind>1.5 && kind<2.5)){
            float coat=snow*smoothstep(.22,.91,N.y+.32*(fleck-.5)*detail);
            hue=mix(hue,vec3(.74,.82,.9),coat);
          }
          float wrapped=max(0.,(dot(N,uSun)+.19*leaf)/(1.+.19*leaf));
          float through=leaf*pow(max(0.,dot(normalize(vWorld-cameraPosition),uSun)),4.);
          vec3 sky=mix(vec3(.20,.29,.43),uSky*.54,.47)*(.63+.37*max(0.,N.y));
          vec3 light=sky*(.25+.75*vCover.w)+uSunColor*vCover.z*(wrapped*1.16+through*.23);
          vec3 rgb=hue*light*vCover.y*(1.+detail*(fleck-.5)*.37);
          float fog=1.-exp(-d*uFog);
          gl_FragColor=vec4(mix(rgb,uSky,fog),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
  }

  globalThis.makeVegetation=function makeVegetation(T,env){
    const {scene,seed,extent,resolution:n,heights,occlusion,uniforms}=env;
    const density=Math.min(2,Math.max(0,env.density??1));
    const winter=scene==='winter', cove=scene==='cove', dusk=scene==='dusk', close=winter||cove;
    const group=new T.Group(), half=extent/2, step=extent/(n-1);
    const material=woodlandMaterial(T,uniforms,winter,close);
    group.name='Woodland and talus';
    const water=uniforms.uWater.value;
    const buckets={spruce:[],crown:[],palm:[],stone:[]};
    const random=rng(seed|0), table=Float32Array.from({length:16384},()=>random());
    function patch(x,z) {
      const i=Math.floor(x), j=Math.floor(z);
      const u=ramp(0,1,x-i),v=ramp(0,1,z-j);
      const a=(i&127)+((j&127)<<7), b=((i+1)&127)+((j&127)<<7);
      return (1-v)*(table[a]*(1-u)+table[b]*u)+v*(table[(a+128)&16383]*(1-u)+table[(b+128)&16383]*u);
    }
    const hit={}, stride=n===2049?2:1;
    function surface(x,z) {
      const X=(x+half)/(step*stride),Y=(half-z)/(step*stride),i=Math.floor(X),j=Math.floor(Y);
      if(i<1||j<1||i*stride>=n-1-stride||j*stride>=n-1-stride)return false;
      const k=(i+n*j)*stride,u=X-i,v=Y-j;
      const a=heights[k], b=heights[k+stride], c=heights[k+n*stride], d=heights[k+(n+1)*stride];
      // Match the exact diagonal and decimation used by geometry() in terrain.js.
      hit.y=u+v<=1 ? a+(b-a)*u+(c-a)*v : d+(b-d)*(1-v)+(c-d)*(1-u);
      hit.dx=((b-a)*(1-v)+(d-c)*v)/(step*stride);
      hit.dz=((a-c)*(1-u)+(b-d)*u)/(step*stride);
      hit.slope=Math.hypot(hit.dx,hit.dz);
      const index=4*(k+stride*((u>.5?1:0)+(v>.5?n:0)));
      hit.forest=occlusion[index+2]/255;
      return true;
    }
    function place(kind,x,z,h,breadth,depth,yaw,r,g,b){
      buckets[kind].push({x,z,y:hit.y,h,breadth,depth,yaw,r,g,b,dx:hit.dx,dz:hit.dz});
    }
    // A shuffled lattice keeps the forest edge irregular without bare seams.
    const spacing=cove?3.7:winter?4.1:dusk?16.8:15.7;
    const cells=Math.min(510,Math.floor(extent/spacing)), pitch=extent/cells;
    let trees=0;
    for(let i=0;i<cells*cells && density>0;i++){
      const x=(((i*.7548776662466927)%1)-.5)*extent+(random()-.5)*pitch*.9;
      const z=(((i*.5698402909980532)%1)-.5)*extent+(random()-.5)*pitch*.9;
      const dice=random(), roll=random(), size=random(), width=random(), tone=random(), turn=random();
      if(!surface(x,z)||hit.y<=water+.28||hit.forest<.005)continue;
      const scale=close?41:240;
      const cover=patch(x/scale,z/scale)*.52+patch(x/scale*2.8+7,z/scale*2.8)*.32+patch(x/scale*7,z/scale*7-1)*.16;
      const grove=.11+.89*ramp(.28,.65,cover);
      const chance=hit.forest*grove*(1-ramp(.75,1.6,hit.slope))*ramp(.25,close?1.9:4,hit.y-water);
      if(dice>chance*density*1.15)continue;
      const palm=cove&&roll<(.035+.52*(1-ramp(1.6,9,hit.y-water)));
      const fir=winter||(!cove&&roll<(dusk?.24:.74));
      const kind=palm?'palm':fir?'spruce':'crown';
      const average=close?(winter?17:12):dusk?28:23;
      const h=average*(.44+.81*Math.sqrt(size))*(.72+.35*grove)*(.72+.28*hit.forest);
      const w=h*(.89+.38*width)*(close?1:fir?1.42:1.13);
      const hue=patch(x/scale*1.8+41,z/scale*1.8);
      const tint=(.7+.58*tone)*(.86+.24*hue);
      const r=fir?.024+.022*hue:.03+.063*hue;
      const g=fir?.061+.032*hue:.101+.051*hue;
      const b=fir?.039-.015*hue:.021-.006*hue;
      place(kind,x,z,h,w,w,tau*turn,r*tint,g*tint,b*tint);
      if(++trees >= (close?7200:47000))break;
    }

    // Rib-shaped outcrops and groups of smaller fragments running downhill.
    const debris=rng((seed|0)^0x4abc9482);
    const attempts=close?11500:25500;
    for(let i=0;i<attempts&&buckets.stone.length<(close?9500:14500);i++){
      const x=(debris()-.5)*extent,z=(debris()-.5)*extent;
      if(!surface(x,z))continue;
      const altitude=hit.y-water;
      if(altitude<(cove?-3:-1))continue;
      const shore=1-ramp(.1,close?3.6:16,Math.abs(altitude));
      const shelf=ramp(.22,.8,hit.slope)*(1-ramp(1.3,2.1,hit.slope));
      const unit=close?13:83;
      const vein=ramp(.35,.76,patch(x/unit,z/unit));
      const probability=.004+(.05+.72*vein)*shore+.19*vein*shelf;
      if(debris()>probability)continue;
      const radius=(close?.32:1.1)+(close?2.45:8)*debris()**2*(.49+.76*vein);
      const heading=Math.atan2(-hit.dz,-hit.dx)+.72*(debris()-.5);
      const count=3+Math.floor(6*debris());
      for(let j=0;j<count;j++){
        const a=heading+(debris()-.5)*2.65;
        const d=j===0?0:radius*(.37+1.83*debris());
        const X=x+d*Math.cos(a), Z=z+d*Math.sin(a);
        if(!surface(X,Z)||hit.slope>2)continue;
        const size=j===0?radius:radius*(.12+.55*debris()**2);
        if(hit.y+size<water-1.8)continue;
        const shade=(.53+.73*debris())*(cove?.105:.185);
        const tint=debris()*.19;
        place('stone',X,Z,size*(.51+.65*debris()),size*1.3,size*(.64+.4*debris()),-a+.7*debris(),shade*(1+tint),shade,shade*(1.13-tint));
      }
    }
    const dummy=new T.Object3D(),color=new T.Color();
    for(const [kind,items] of Object.entries(buckets)){
      if(!items.length)continue;
      const geometry=specimen(T,kind,close,(seed|0)+kind.length*2049);
      const mesh=new T.InstancedMesh(geometry,material,items.length);
      mesh.name=kind;
      for(let k=0;k<items.length;k++){
        const s=items[k];
        dummy.position.set(s.x,s.y,s.z);
        dummy.rotation.set(0,s.yaw,0);
        dummy.scale.set(s.breadth,s.h,s.depth);
        dummy.updateMatrix();
        mesh.setMatrixAt(k,dummy.matrix);
        mesh.setColorAt(k,color.setRGB(s.r,s.g,s.b));
      }
      mesh.computeBoundingSphere();
      group.add(mesh);
    }

    // One-channel canopy mask. A fixed root contact remains in shade, while
    // progressively narrower dabs project the crown along the local slope.
    const dim=1024, map=new Uint8Array(dim*dim), pixels=dim/extent;
    const canopy=new T.DataTexture(map,dim,dim,T.RedFormat,T.UnsignedByteType);
    canopy.magFilter=T.LinearFilter;
    canopy.minFilter=T.LinearMipmapLinearFilter;
    canopy.generateMipmaps=true;
    function dab(x,y,r,weight){
      const R=Math.max(.88,r), inv=1/(R*R);
      const x0=Math.max(0,Math.ceil(x-R)), x1=Math.min(dim-1,Math.floor(x+R));
      const y0=Math.max(0,Math.ceil(y-R)), y1=Math.min(dim-1,Math.floor(y+R));
      for(let j=y0;j<=y1;j++){
        const a=1-(j-y)*(j-y)*inv;
        for(let i=x0;i<=x1;i++){
          const q=a-(i-x)*(i-x)*inv;
          if(q<=0)continue;
          const k=i+j*dim;
          map[k]=Math.min(255,map[k]+(255-map[k])*weight*q);
        }
      }
    }
    function updateShadows(){
      map.fill(0);
      const sun=uniforms.uSun.value;
      for(const [kind,items] of Object.entries(buckets)){
        const stone=kind==='stone', fir=kind==='spruce';
        for(const s of items){
          const x=(s.x+half)*pixels-.5,y=(half-s.z)*pixels-.5;
          const r=s.breadth*pixels*(stone?.59:fir?.21:.35);
          dab(x,y,r*1.18,stone?.82:.68);
          if(sun.y<=0) continue;
          const k=s.h*pixels/Math.max(.29,sun.y-s.dx*sun.x-s.dz*sun.z);
          if(stone) dab(x-sun.x*k*.29,y+sun.z*k*.29,r,.62);
          else {
            const steps=close?7:3;
            for(let i=0;i<steps;i++){
              const t=(i+.5)/steps;
              const a=k*(fir?.12+.86*t:.43+.42*t);
              dab(x-sun.x*a,y+sun.z*a,r*(fir?1.18-.88*t:.95),.71);
            }
          }
        }
      }
      canopy.needsUpdate=true;
    }
    group.userData.canopy=canopy;
    group.userData.updateShadows=updateShadows;
    updateShadows();
    return group;
  };
})();;

// ----- export -----
// All raster downloads start at the northwest corner. Source row 0 is south.
async function exportTerrain(format, env) {
  const {scene, seed, resolution: n, extent, erosion, ruggedness, heights, min, max, settings} = env;
  if (!Number.isInteger(n) || n < 2 || heights?.length !== n * n ||
      !Number.isFinite(min) || !Number.isFinite(max) || max < min || !(extent > 0)) {
    throw new Error('Generate a terrain before exporting.');
  }
  const last = n - 1, half = extent / 2, side = Math.min(513, n);
  const metresPerCode = (max - min) / 65535;
  const name = 'watershed-' + scene + '-' + seed + '-' + n;
  const text = new TextEncoder();

  function settingsFile() {
    const metadata = {
      scene, seed, resolution: n, extent, erosion, ruggedness, settings,
      units: 'metres',
      bounds: {west: -half, east: half, south: -half, north: half, min, max},
      grid: {
        columns: n, rows: n, spacing: extent / last, inclusiveEndpoints: true,
        firstSample: 'northwest', columnDirection: 'east', rowDirection: 'south'
      },
      png: {
        encoding: '16-bit unsigned grayscale', offset: min, metresPerCode,
        elevation: 'offset + pixel * metresPerCode'
      },
      raw: {encoding: 'IEEE 754 float32', byteOrder: 'little-endian', headerBytes: 0, order: 'row-major'},
      obj: {
        verticesPerSide: side, spacing: extent / (side - 1), triangles: 2 * (side - 1) ** 2,
        axes: {x: 'east', y: 'up', z: 'south'}, sampling: side === n ? 'original' : 'bilinear'
      }
    };
    return new Blob([JSON.stringify(metadata, null, 2) + '\n'], {type: 'application/json'});
  }

  function rawFile() {
    const data = new DataView(new ArrayBuffer(n * n * 4));
    let offset = 0;
    for (let row = last; row >= 0; --row) {
      for (let i = row * n; i < (row + 1) * n; ++i) {
        data.setFloat32(offset, heights[i], true);
        offset += 4;
      }
    }
    return new Blob([data], {type: 'application/octet-stream'});
  }

  async function pngFile() {
    if (typeof CompressionStream === 'undefined') {
      throw new Error('PNG compression is unavailable in this browser. Use the raw height grid instead.');
    }
    // Encode the 16-bit samples directly. Canvas would quantize them to 8 bits.
    const data = new Uint8Array((1 + 2 * n) * n);
    let offset = 0;
    for (let row = last; row >= 0; --row) {
      data[offset++] = 1; // PNG Sub filter operates on the two bytes independently.
      let prev = 0;
      for (let i = row * n; i < (row + 1) * n; ++i) {
        const sample = metresPerCode ? Math.round((heights[i] - min) / metresPerCode) : 0;
        const code = Math.min(65535, Math.max(0, sample));
        data[offset++] = (code >>> 8) - (prev >>> 8);
        data[offset++] = code - prev;
        prev = code;
      }
    }
    const stream = new Blob([data]).stream().pipeThrough(new CompressionStream('deflate'));
    const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
    const crcTable = new Uint32Array(256);
    for (let i = 0; i < 256; ++i) {
      let c = i;
      for (let j = 0; j < 8; ++j) c = (c >>> 1) ^ ((c & 1) ? 0xedb88320 : 0);
      crcTable[i] = c;
    }
    function chunk(tag, payload = new Uint8Array()) {
      const buf = new Uint8Array(payload.length + 12);
      const view = new DataView(buf.buffer);
      view.setUint32(0, payload.length);
      buf.set(text.encode(tag), 4);
      buf.set(payload, 8);
      let crc = 0xffffffff;
      for (let i = 4; i < buf.length - 4; ++i) crc = (crc >>> 8) ^ crcTable[(crc ^ buf[i]) & 255];
      view.setUint32(buf.length - 4, crc ^ 0xffffffff);
      return buf;
    }
    const header = new Uint8Array(13);
    const view = new DataView(header.buffer);
    view.setUint32(0, n);
    view.setUint32(4, n);
    header[8] = 16; // bit depth, grayscale color type 0
    const scale = 'Description\0North up. Elevation in metres = ' + min + ' + pixel * ' + metresPerCode;
    return new Blob([
      Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
      chunk('IHDR', header), chunk('tEXt', text.encode(scale)), chunk('IDAT', compressed), chunk('IEND')
    ], {type: 'image/png'});
  }

  function meshFile() {
    const end = side - 1;
    const lines = ['# Watershed ' + scene + ' | metres | X east, Y elevation, Z south\n'];
    // Resample onto a regular grid, retaining both edges even for non-integer ratios.
    const grid = Array.from({length: side}, (_, i) => {
      const p = i * last / end;
      const lo = Math.floor(p);
      return {lo, hi: Math.min(last, lo + 1), t: p - lo, pos: (extent * (i / end) - half).toFixed(6)};
    });
    function sample(row, col) {
      const a = heights[row * n + col.lo], b = heights[row * n + col.hi];
      return a + (b - a) * col.t;
    }
    for (let row = 0; row < side; ++row) {
      const {lo, hi, t} = grid[end - row];
      const z = grid[row].pos;
      let vertices = '';
      for (const col of grid) {
        const a = sample(lo, col), b = sample(hi, col);
        vertices += 'v ' + col.pos + ' ' + (a + (b - a) * t).toFixed(6) + ' ' + z + '\n';
      }
      lines.push(vertices);
    }
    for (let row = 0; row < end; ++row) {
      let faces = '';
      for (let col = 0; col < end; ++col) {
        const nw = row * side + col + 1, sw = nw + side;
        faces += 'f ' + nw + ' ' + sw + ' ' + (nw + 1) + '\n';
        faces += 'f ' + (nw + 1) + ' ' + sw + ' ' + (sw + 1) + '\n';
      }
      lines.push(faces);
    }
    return new Blob(lines, {type: 'model/obj'});
  }

  let blob;
  switch (format) {
    case 'png': blob = await pngFile(); break;
    case 'raw': blob = rawFile(); break;
    case 'obj': blob = meshFile(); break;
    case 'json': blob = settingsFile(); break;
    default: throw new Error('Unsupported terrain export format.');
  }
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  try {
    link.href = url;
    link.download = name + '.' + format;
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    // Allow browser downloads to acquire the URL before releasing its backing data.
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  return blob;
};

// ----- app -----
const el=id=>document.getElementById(id)
const presets={
 alps:{extent:9216,water:[-70,150,1],snow:1060,sun:28,bearing:289,eye:[-590,2010,3040],aim:[340,365,-875]},
 winter:{extent:480,water:[-1.6,6,.1],snow:-32,sun:32,bearing:59,eye:[-110,157,126],aim:[10,4,0]},
 cove:{extent:480,water:[-6,9,.1],snow:3000,sun:47,bearing:51,eye:[95,83,133],aim:[-5,0,-9]},
 dusk:{extent:9216,water:[-36,65,1],snow:3000,sun:7,bearing:20,eye:[-560,620,1840],aim:[40,130,-1200]}
}
const inputs=[
  ['ruggedness','Relief',.3,2,.05,1,'×'],['erosion','Erosion passes',0,24,1,11,''],
  ['water','Water level',-70,150,1,0,' m'],['snow','Snow line',0,2100,10,1060,' m'],
  ['density','Forest density',0,2,.05,1,'%'],['sun','Sun elevation',3,82,1,28,'°'],['bearing','Sun direction',0,359,1,289,'°']
]
const defaults=Object.fromEntries(inputs.map(a=>[a[0],a[5]]))
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(54,1,.6,50000)
const renderer=new THREE.WebGLRenderer({canvas:el('view'),antialias:true,powerPreference:'high-performance'})
renderer.toneMapping=THREE.ACESFilmicToneMapping
renderer.toneMappingExposure=1.02
renderer.setClearColor(0x26373d)
let shaderFailure=''
renderer.debug.onShaderError=(gl,p,vs,fs)=>{
 shaderFailure=gl.getProgramInfoLog(p)+' '+gl.getShaderInfoLog(vs)+' '+gl.getShaderInfoLog(fs)
 console.error(shaderFailure)
 notify(shaderFailure,'bad')
}
const controls=new OrbitControls(camera,renderer.domElement)
controls.enableDamping=true;controls.dampingFactor=.13
controls.maxPolarAngle=Math.PI*.499;controls.minPolarAngle=.001;controls.screenSpacePanning=false
controls.autoRotateSpeed=.5;controls.zoomToCursor=true
const small=matchMedia('(max-width:760px)')
let env=null, mode='land', task=0, notice, dirty=true, settling, worker, pending, lastTime=0
function notify(message,type=''){
 clearTimeout(notice)
 const s=el('status');s.className='glass '+type;s.textContent=message;s.hidden=!message
 el('hint').hidden=true
 if(message&&!type)notice=setTimeout(()=>{s.hidden=true;el('hint').hidden=false},3200)
}
function resize(){
 const w=innerWidth,h=innerHeight
 renderer.setPixelRatio(Math.min(1.7,devicePixelRatio,Math.sqrt(2950000/(w*h))))
 renderer.setSize(w,h,false)
 camera.aspect=w/h
 const pad=small.matches||el('panel').classList.contains('folded')?0:Math.min(w*.24,288)
 camera.setViewOffset(w,h,-pad/2,0,w,h)
 camera.updateProjectionMatrix();dirty=true
}
function fold(folded){
 el('panel').classList.toggle('folded',folded);el('fold').setAttribute('aria-expanded',!folded);resize()
}
addEventListener('resize',resize)
el('fold').onclick=()=>fold(!el('panel').classList.contains('folded'))
fold(small.matches)
function label(id){
 const r=el(id), v=+r.value,suffix=r.dataset.suffix
 const value=id==='density'?Math.round(v*100):id==='ruggedness'?v.toFixed(2):v
 el(id+'Out').textContent=value+suffix
 r.style.setProperty('--pct',(v-r.min)/(r.max-r.min)*100+'%')
}
for(const [id,title,min,max,step,v,suffix] of inputs){
 const div=document.createElement('div')
 div.className='param'
 div.innerHTML=`<div class="row"><label for="${id}">${title}</label><output id="${id}Out" for="${id}"></output></div><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${v}">`
 el(['ruggedness','erosion'].includes(id)?'shape':'weather').appendChild(div)
 const r=el(id);r.dataset.suffix=suffix
 r.oninput=()=>{
   label(id)
   if(!env||env.scene!==el('scene').value)return
   if(id==='water'){env.uniforms.uWater.value=+r.value;env.water.position.y=+r.value}
   if(id==='snow')env.uniforms.uSnow.value=+r.value
   if(id==='sun'||id==='bearing')lightSettings(env)
   dirty=true
 }
 r.onchange=()=>{
   if(id==='ruggedness'||id==='erosion'){generate();return}
   if(!env||env.scene!==el('scene').value)return
   env.settings={...readSettings(),seed:env.seed}
   if(id==='sun'||id==='bearing'){
     lightSettings(env);sunVisibility(env);env.forest.userData.updateShadows()
   }else if(id==='water'||id==='density'){
     env.density=+el('density').value
     ecology(env);forest(env)
   }
   dirty=true
 }
}
function preset(name,params=new URLSearchParams()){
 const config=presets[name]
 el('scene').value=name
 el('seed').value=params.has('seed')&&Number.isInteger(+params.get('seed'))?+params.get('seed')>>>0:413121
 const res=params.get('resolution')
 if(res&&['513','1025','1537','2049'].includes(res))el('res').value=res
 const water=el('water')
 ;[water.min,water.max,water.step]=config.water
 el('erosion').parentElement.hidden=name!=='alps'
 el('snow').parentElement.hidden=name!=='alps'&&name!=='winter'
 const snow=el('snow')
 snow.min=name==='winter'?-50:0;snow.max=name==='winter'?125:2100;snow.step=name==='winter'?1:10
 for(const [id] of inputs){
   el(id).value=params.has(id)&&Number.isFinite(+params.get(id))?+params.get(id):config[id]!==undefined&&id!=='water'?config[id]:defaults[id];label(id)
 }
}
function readSettings(){
 const s={scene:el('scene').value,seed:+el('seed').value>>>0,resolution:+el('res').value}
 for(const [id] of inputs)s[id]=+el(id).value
 if(s.scene!=='alps')s.erosion=0
 if(s.scene==='dusk'||s.scene==='cove')s.snow=3000
 return s
}
const keys=new Set()
function home(top=false){
 if(!env)return
 const config=presets[env.scene]
 const dist=env.extent
 if(top){
   const ratio=(small.matches||el('panel').classList.contains('folded'))?1:.73
   camera.position.set(0,Math.max(1.05,1.05/(camera.aspect*ratio))*dist+env.max,.001)
   controls.target.set(0,0,0)
 } else {
   const yScale=.42+.58*Math.max(1,env.ruggedness)
   camera.position.fromArray(config.eye);camera.position.y*=yScale
   controls.target.fromArray(config.aim);controls.target.y*=yScale
   if(small.matches){camera.position.lerp(controls.target,-.23);camera.position.y*=1.24}
 }
 controls.autoRotate=false;el('rotate').setAttribute('aria-pressed','false')
 controls.update();dirty=true
}
el('home').onclick=()=>home();el('top').onclick=()=>home(true)
el('help').onclick=()=>el('guide').showModal();el('close').onclick=()=>el('guide').close()
el('rotate').onclick=()=>{controls.autoRotate=!controls.autoRotate;el('rotate').setAttribute('aria-pressed',String(controls.autoRotate))}
addEventListener('pointerdown',e=>{if(!el('export').contains(e.target))el('export').open=false})
el('view').addEventListener('pointerdown',()=>el('view').focus({preventScroll:true}))
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||el('guide').open||/INPUT|SELECT/.test(e.target.tagName))return
 const k=e.key.toLowerCase();keys.add(k)
 if(!e.repeat&&['h','t','r'].includes(k))({h:el('fold'),t:el('top'),r:el('home')})[k].click()
})
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
addEventListener('blur',()=>keys.clear())
el('view').ondblclick=e=>{
 if(!env)return
 const ray=new THREE.Raycaster()
 ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
 const hit=ray.intersectObject(env.mesh,false)[0]
 if(!hit)return
 controls.target.copy(hit.point);camera.position.lerp(hit.point,.49);controls.update()
}
function fly(dt){
 const key=k=>keys.has(k)?1:0
 const v=camera.getWorldDirection(new THREE.Vector3())
 const side=v.clone().cross(camera.up).normalize()
 const step=v.multiplyScalar(key('w')-key('s')).addScaledVector(side,key('d')-key('a'))
 step.y+=key('e')-key('q')
 step.multiplyScalar(dt*(key('shift')?3.5:1)*Math.max(env.extent*.008,controls.getDistance()*.23))
 camera.position.add(step);controls.target.add(step)
}
function render(t){
 requestAnimationFrame(render)
 if(!env||document.hidden)return
 const dt=Math.min(.05,(t-lastTime)/1000)
 if(keys.size)fly(dt)
 const changed=controls.update(dt)
 if(!changed&&!dirty&&!keys.size&&(mode!=='land'||t-lastTime<48))return
 const p=camera.position
 // Lock the eye above the generated heightfield as the user flies.
 const n=env.resolution,x=(p.x/env.extent+.5)*(n-1),y=(.5-p.z/env.extent)*(n-1)
 if(x>=0&&y>=0&&x<n-1&&y<n-1){
   const h=env.heights, i=Math.floor(x)+Math.floor(y)*n,u=x%1,v=y%1
   const bottom=(h[i]*(1-u)+h[i+1]*u)*(1-v)+(h[i+n]*(1-u)+h[i+n+1]*u)*v
   const level=Math.max(bottom,mode==='land'?env.uniforms.uWater.value:-Infinity)+Math.max(1.7,env.extent/3500)
   if(p.y<level){p.y=level;camera.lookAt(controls.target)}
 }
 env.uniforms.uTime.value=t*.001
 renderer.render(scene,camera);dirty=false;lastTime=t
}
requestAnimationFrame(render)
function disposeTree(group){
 if(!group)return
 const materials=new Set()
 group.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)materials.add(o.material);if(o.isInstancedMesh)o.dispose()})
 for(const m of materials)m.dispose()
 group.userData.canopy?.dispose()
 group.removeFromParent()
}
function forest(e){
 disposeTree(e.forest)
 e.forest=globalThis.makeVegetation(THREE,e)
 e.uniforms.uCanopy.value=e.forest.userData.canopy
 e.forest.visible=mode==='land'
 e.group.add(e.forest)
}
function switchMode(next){
 mode=next
 for(const id of ['land','height','wire'])el(id).setAttribute('aria-pressed',String(mode===id))
 if(!env)return
 env.forest.visible=env.water.visible=mode==='land'
 env.mesh.material=mode==='land'?env.ground:mode==='height'?env.relief:env.wire
 env.ring.visible=env.sky.visible=mode==='land'
 renderer.setClearColor(mode==='land'?0x394751:0x111d20)
 dirty=true
}
for(const id of ['land','height','wire'])el(id).onclick=()=>switchMode(id)
function prepare(params,heights,far){
 const {scene:name,resolution:n,extent}=params
 let min=Infinity,max=-Infinity
 for(const h of heights){if(h<min)min=h;if(h>max)max=h}
 if(!(max>min))throw new Error('Empty terrain. Try another grid size.')
 const occlusion=new Uint8Array(n*n*4)
 const occ=new THREE.DataTexture(occlusion,n,n,THREE.RGBAFormat)
 occ.minFilter=occ.magFilter=THREE.LinearFilter
 const e={...params,heights,min,max,occlusion,group:new THREE.Group(),settings:readSettings()}
 const uniforms=e.uniforms={
   uSun:{value:new THREE.Vector3()},uSunColor:{value:new THREE.Color()},uSky:{value:new THREE.Color()},
   uTime:{value:0},uWater:{value:e.settings.water},uSnow:{value:e.settings.snow},uScale:{value:extent},
   uFog:{value:0},uOcclusion:{value:occ},uBed:{value:bedTexture(e)},uCanopy:{value:null}
 }
 lightSettings(e);ecology(e);sunVisibility(e)
 forest(e)
 e.ground=makeGround(THREE,e)
 e.mesh=new THREE.Mesh(geometry(e),e.ground)
 e.relief=makeRelief(e)
 e.wire=new THREE.MeshBasicMaterial({color:0x82c9a1,wireframe:true})
 e.water=makeWater(THREE,e)
 e.water.position.y=uniforms.uWater.value
 e.sky=makeSky(e)
 e.ring=surround(e,far)
 e.group.add(e.mesh,e.water,e.sky,e.ring)
 return e
}
function release(e){
 if(!e)return
 e.uniforms.uOcclusion.value.dispose();e.uniforms.uBed.value.dispose()
 disposeTree(e.forest);disposeTree(e.group)
 for(const m of [e.ground,e.relief,e.wire])if(m!==e.mesh.material)m.dispose()
}
const tick=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
function landscapeCore(){
 const run=terrainCore()
 return p=>{
   const heights=run(p)
   const far=run({...p,extent:p.extent*4,resolution:257,erosion:0})
   return {heights,far}
 }
}
function performBake(params){
 // Keep the seed expansion, compute passes and readback off the input thread.
 if(!window.Worker||!window.OffscreenCanvas)return Promise.resolve(landscapeCore()(params))
 if(!worker){
   const program=terrainCore.toString()+';const run=('+landscapeCore.toString()+')();onmessage=e=>{try{const a=run(e.data);postMessage(a,[a.heights.buffer,a.far.buffer])}catch(err){postMessage({error:err.message})}}'
   const url=URL.createObjectURL(new Blob([program],{type:'text/javascript'}))
   worker=new Worker(url);URL.revokeObjectURL(url)
 }
 return new Promise((resolve,reject)=>{
   worker.onmessage=({data})=>data.error?reject(new Error(data.error)):resolve(data)
   worker.onerror=e=>reject(new Error(e.message||'Terrain worker unavailable'))
   worker.postMessage(params)
 }).catch(err=>{
   if(!/WebGL 2|worker unavailable|Offscreen/i.test(err.message))throw err
   return landscapeCore()(params)
 })
}
function disable(on){
 el('generate').disabled=on;el('shuffle').disabled=on
 for(const c of document.querySelectorAll('#controls input,#controls select,#reset,#menu button'))c.disabled=on
}
async function generate(reset=false){
 if(pending)return
 if(!el('seed').checkValidity()||el('seed').value===''){el('seed').reportValidity();return}
 const p=readSettings();p.extent=presets[p.scene].extent
 const old=env
 pending=true;disable(true)
 try{
   notify('Generating '+el('scene').selectedOptions[0].text+'…','busy')
   await tick()
   const {heights,far}=await performBake(p)
   notify('Building terrain, shadows and forest…','busy');await tick()
   const next=prepare(p,heights,far)
   if(old)release(old)
   env=next;scene.add(env.group);switchMode(mode)
   const big=p.extent>2000
   camera.near=big?.65:.08;camera.far=p.extent*8;camera.updateProjectionMatrix()
   controls.minDistance=big?6:1.6;controls.maxDistance=p.extent*4
   if(!old||old.scene!==env.scene||reset)home()
   el('area').textContent=(big?p.extent/1000+' km':p.extent+' m')+' square'
   el('spacing').textContent=+(p.extent/(p.resolution-1)).toFixed(3)+' m / cell'
   el('range').textContent=Math.round(env.min)+' to '+Math.round(env.max)+' m'
   el('stats').hidden=false
   dirty=true;await tick()
   if(!shaderFailure){notify('');el('hint').hidden=false}
 }catch(e){notify(e.message,'bad');console.error(e)}
 finally{pending=false;disable(false)}
}
el('scene').onchange=()=>{
 const seed=el('seed').value;preset(el('scene').value);el('seed').value=seed||413121;generate(true)
}
el('seed').required=true
el('seed').onkeydown=e=>{if(e.key==='Enter'){el('seed').blur();generate()}}
el('shuffle').onclick=()=>{el('seed').value=crypto.getRandomValues(new Uint32Array(1))[0];generate()}
el('generate').onclick=()=>generate()
el('res').onchange=()=>generate()
el('reset').onclick=()=>{el('res').value=small.matches?'513':'1025';preset(el('scene').value);switchMode('land');generate(true)}
for(const id of ['png','raw','obj','json','share'])el(id).onclick=async()=>{
 el('export').open=false
 if(!env||pending)return
 try{
   if(id==='share'){
     const url=new URL(location.href)
     url.hash=new URLSearchParams({...env.settings,seed:env.seed}).toString()
     await navigator.clipboard.writeText(url.href);notify('Scene link copied');return
   }
   notify('Preparing '+id.toUpperCase()+'…','busy')
   await tick();await exportTerrain(id,env);notify(id.toUpperCase()+' ready')
 }catch(e){notify(e.message,'bad')}
}
const params=new URLSearchParams(location.hash.slice(1))
if(small.matches)el('res').value='513'
preset(Object.hasOwn(presets,params.get('scene'))?params.get('scene'):'alps',params)
await generate(true);
