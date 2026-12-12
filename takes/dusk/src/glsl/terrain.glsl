#ifdef ALPS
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
