#include "math.glsl"
#include "camera.glsl"
#include "field.glsl"
#include "sky.glsl"
#include "grow.glsl"
#ifdef ALPS
#include "dolomite.glsl"
#endif
in vec2 uv;
uniform sampler2D terrainRange;
out vec4 frag;
void main(){
 float viewZ=texelFetch(terrainRange,ivec2(gl_FragCoord.xy),0).r;
 vec2 plane=(uv*2.-1.-subpix)/lens;
 vec3 pe=camDir+camRight*plane.x+camUp*plane.y;
 if(viewZ<.5){
    frag=vec4(skyRaw(normalize(pe)),1.);
    return;
 }
 vec3 p=eye+viewZ*pe;
 float d=distance(eye,p);
 float pw=max(.01,2.*d/(lens.x*res.x));
 vec2 ground=p.xy;
 #ifdef ALPS
 vec3 folded=foldAt(p);
 ground-=shearRock*folded.x;
 #endif
 vec3 N=tn(ground,pw*.49);
 vec3 mb=tn(ground,max(9.,pw*2.));
 vec4 light=lightmap(ground);
 float cv=clamp((.5-light.b)*2.,-.8,.8);
 float ao=clamp(light.g*1.24+cv*.49,.04,1.);
 vec3 albedo=vec3(.12,.14,.08);
 float occ=light.x*treeLight(p,max(pw*.37,.12));
 vec2 canopyAmt=coverage(p,12.);vec2 nearby=coverage(p,4.);
 ao*=1.-.83*max(.64*nearby.r+.36*canopyAmt.r,canopyAmt.g);
 vec3 tint=vec3(1.);
 #ifdef ALPS
 vec3 broadN=tn(ground,48.);
 vec3 refN=N;
 N=foldNormal(N,folded);
 vec3 q=cleavage*p;
 float f=mix(f4(p.xy/59.),fvol(q/67.,4,.58),fb(.96,.44,N.z));
 float f2=fvol((q+vec3(417.,43.,52.))/vec3(12.6,14.8,22.4),4,.55);
 float low=f4(p.xy/290.+110.);
 Veins rock=geology(p,pw,cv,N,f);
 float r=rock.lithology;
 float fleck=rock.fleck;
 float r2=rock.grit;
 float teeth=rock.fissure;
 float weather=fb(4350.,9200.,length(p.xy));
 float regional=fb(536.,799.,p.z-92.*f+32.*fleck-178.*weather);
 float snowline=.000559*(p.z-719.-weather*514.);
 float bowl=-cv+.133*teeth;
 float leeward=.281*mb.x+.12*mb.y-.077*dot(N,sun);
 float debris=.081*f+.093*f2+.039*fleck+.055*r2+.04*r;
 float bank=.59*mb.z+.203*refN.z+.207*broadN.z+.235*bowl+snowline+leeward+debris;
 float glaciers=fb(.719,.79,bank);
 glaciers=max(glaciers,fb(.72,.829,.459*broadN.z+.25*refN.z+.227*bowl+.51*mb.x+snowline+.071*f2));
 // Exposed shelves lose snow first. Keep ice down in the north-facing gullies.
 float drifts=fb(.341,.779,.43*mb.z+.36*mb.x+.234*refN.z+.264*bowl+debris);
 float nook=fb(.651,.871,mix(mb.z,refN.z,.31)+.184*f+.057*f2-.153*cv);
 glaciers=max(glaciers,drifts*fb(589.,1003.,p.z)*fb(.31,.59,N.z));
 glaciers=max(glaciers,fb(.144,.594,.91*mb.x+.127*f+.24*teeth+.195*mb.y-.33*cv)*fb(.38,.7,N.z)*fb(514.,1039.,p.z));
 glaciers*=regional*fb(.173,.427,refN.z+.172*bowl+.042*r2);
 glaciers*=fb(.011,.379,.8*N.z+.21*mb.z+.092*r-.127*teeth+.091*r2);
 // Ice pools in the northeast cirque where the slope catches very little
 // direct afternoon light. The downwind lip stays clear on the hanging ridges.
 float east=fb(74.,237.,p.x-1358.-.083*(p.y-1950.)+61.*r);
 float cirque=east*fb(213.,1470.,p.y+136.*r)*fb(3356.,2671.,p.x);
 float shade=fb(.33,-.23,dot(mb,sun)+.081*f);
 float chute=fb(.50,.586,.39*broadN.z+.31*mb.z+.26*refN.z+.284*bowl-.216*cv+.9*debris+.209*shade);
 float flank=fb(.098,.191,.28*chute+.047*f+.033*r2+.04*f2+.04*fleck);
 float ice=fb(.052,.79,cirque+.29*shade)*flank*fb(411.,638.,p.z+62.*f);
 ice*=fb(.174,.432,refN.z+.084*teeth+.128*bowl);
 glaciers=max(glaciers,ice);
 glaciers=max(glaciers,fb(.521,.604,bank-.046+r*.053)*regional*fb(.273,.535,refN.z)*fb(.075,.24,bowl+.146*p.z/1900.));
 float meadow=fb(.614,.789,refN.z*.28+.72*mb.z+.083*f2+.044*r2-.093*cv-.184*fb(622.,1270.,p.z));
 vec3 grass=mix(vec3(.021,.055,.011),vec3(.193,.253,.051),sat(.51+f*.23+low*.34+f2*.14));
 float belt=fb(-.203,.557,fvol(p/vec3(24.,55.,27.),4,.594)+.25*low+.39*f);
 vec3 lichens=mix(vec3(.074,.131,.017),vec3(.316,.273,.047),belt);
 grass=mix(grass,lichens,.22+.17*fb(351.,910.,p.z));
 float clump=f4(p.xy/vec2(4.79,7.63)+vec2(95.,-42.));
 float mat=fb(-.237,.461,.347*f+.339*low+.317*clump+.177*fleck);
 vec3 sedum=mix(vec3(.029,.059,.009),vec3(.236,.247,.057),mat);
 grass=mix(grass,sedum,.234);
 grass*=max(.34,1.+.236*fleck+.124*r+.156*r2+.209*clump+.078*n(p.xy*4.477));
 float friable=fb(.52,.92,N.z+.21*r+.08*f)*fb(.33,.85,mb.z)*fb(589.,259.,p.z);
 grass=mix(grass,vec3(.274,.268,.067)*(1.+.147*f2),sat(.162*friable+.32*fb(.43,.701,low+.24*f)));
 float shelf=fb(.661,.897,mb.z+.092*f2+.078*low+.071*r)*fb(985.,614.,p.z);
 meadow=sat(max(meadow,shelf)*fb(.375,.632,refN.z+.068*f-.063*teeth));
 float moraine=fb(0.,-.22,cv)*fb(98.,470.,p.z)*fb(.67,.769,N.z);
 rock.colour=mix(rock.colour,rock.colour*vec3(1.13,1.171,1.228),.61*moraine);
 vec3 snow=vec3(.81,.858,.928)*(.989+f2*.031+r*.052+r2*.026);
 albedo=mix(mix(rock.colour,grass,meadow),snow,glaciers);
 float wood=fb(.16,.42,.55+low*.62+f*.17+f2*.12-.48*fb(220.,650.,p.z))*fb(.43,.75,N.z)*fb(6.,45.,p.z);
 albedo=mix(albedo,vec3(.036,.073,.018)*(.83+.19*f2+.21*fleck),max(wood*fb(2860.,4905.,length(p.xy)),sat(1.7*canopyAmt.r)));
 if(p.z<5.){
    float band=fb(-.6,.41,f2+.594*r+.36*r2);
    float strand=fb(-.03,1.72,p.z+.58*f2+.31*fleck+.31*r2);
    float wet=fb(1.13,.221,p.z+.077*fleck+.16*r2);
    float edges=fb(.16,.032,vor(p.xy*1.044+.061*warp(p.xy/1.94)));
    vec3 till=mix(vec3(.247,.192,.117),vec3(.113,.121,.094),band);
    till*=max(.15,1.+.179*fleck+.237*r2+.137*n(p.xy*3.1)-.519*edges);
    float flood=fb(.11,.671,.44*f2+.25*clump+.41*r2+.38*f);
    vec3 streamBed=mix(vec3(.226,.193,.111),vec3(.037,.058,.022),flood);
    streamBed*=max(.23,.93+.228*fleck+.164*r2+.121*clump+.226*n(p.xy*1.07)-.138*edges);
    vec3 pebbles=mix(mix(rock.colour,till,.82),streamBed,fb(.13,-2.16,p.z))*mix(1.,.651,wet);
    albedo=mix(pebbles,albedo,strand);
    meadow*=strand;
 }
 float frostGrass=max(glaciers,meadow);
 float strength=mix(.987,.042,frostGrass)*fb(-.08,4.23,p.z);
 vec3 weathered=vec3(fleck+r2*.286,.67*clump-.61*fleck,.32*clump);
 float fieldCover=max(meadow,fb(1.46,-.17,p.z));
 N=normalize(N-strength*rock.slope+.176*weathered*fieldCover);
 ao*=mix(max(.59,.882+.169*cv+.101*rock.caverns),1.006,frostGrass);
 occ*=(.982+.11*nook)*veilAt(p);
 occ*=mix(.53+.47*rock.caverns,1.,max(frostGrass,fieldCover));
 #endif
 vec3 ambient=vec3(.114,.205,.317)*(.62+.38*N.z)*pow(ao,1.7);
 vec3 direct=vec3(2.26,1.78,1.18)*occ*max(0.,dot(N,sun));
 #ifdef ALPS
 ambient*=vec3(1.104,1.17,1.189);
 ambient+=vec3(.041,.032,.022)*max(.12,ao)*sat(-N.z+.89);
 ambient=mix(ambient,ambient*vec3(1.18,1.12,1.034)+vec3(.049,.074,.113)*(.46+.54*ao),glaciers);
 direct*=vec3(1.228,1.127,.953);
 float frost=glaciers*sat(.79+.16*fleck+.157*r2);
 float glint=pow(sat(dot(normalize(sun+normalize(eye-p)),N)),23.);
 direct+=occ*glint*(frost*1.14+.237*meadow+.19*rock.caverns);
 #endif
 #ifdef COVE
 float grain=n(p.xy/.084);
 float dust=f4(p.xy/.734);
 float salt=n(p.xy*48.5);
 float shell=fb(.54,.87,n(p.xy*29.)+.28*dust+.27*salt);
 float ripple=sin(p.x*46.+p.y*4.+3.6*f4(p.xy/.541));
 float flecks=fb(.42,.82,grain+.174*dust);
 vec3 sand=vec3(.779,.552,.364)*max(.28,1.+.056*grain+.062*dust+.063*f4(p.xy/8.)+.018*ripple-.184*flecks+.081*salt-.138*shell);
 float highTide=.829+.104*f4(p.xy/5.87)+.021*dust+.027*grain;
 float wash=p.z-highTide;
 float damp=fb(.087,-.376,wash);
 float rim=.058*peak(wash/.026)+.077*peak((wash+.338-.015*grain)/.043);
 sand*=mix(vec3(1.),vec3(.597,.563,.553),damp)*(1.-rim);
 float scattered=fb(.273,.82,.39*grain+.56*salt+.42*dust+.326*f4(p.xy/2.87));
 sand*=1.-.39*scattered*fb(.994,2.284,p.z+.157*dust);
 sand*=mix(vec3(.627,.752,.789),vec3(1.),fb(.07,.53,p.z+.048*dust));
 vec3 earth=vec3(.071,.058,.018)*(.74+.29*dust+.2*grain);
 vec2 joint=turn(.39)*p.xy+vec2(.58,-.16)*p.z+.214*warp(p.xy/2.73);
 float basalt=fvol(p/vec3(.83,.719,2.42),4,.61);
 float crack=vor(joint/vec2(1.23,1.73)+.059*warp(p.xy*1.31));
 float ledge=nv(vec3(joint*2.15,p.z*.871));
 float rust=fb(-.21,.861,.63*basalt+.441*ledge+.283*dust);
 vec3 rock=mix(vec3(.096,.089,.092),vec3(.267,.207,.148),rust);
 rock*=max(.14,.841+.241*grain+.21*dust+.191*ledge+.271*fvol(p/2.6,4,.65));
 rock*=mix(.234,1.,fb(.044,.845,p.z))*(.557+.443*fb(.023,.126,crack+.073*grain));
 float grove=fb(2.15,3.01,p.z+f4(p.xy/2.)*.38+nearby.r*.38);
 float cliff=max(fb(.88,.61,N.z-.13*dust),fb(3.25,5.48,p.z));
 float headland=fb(53.,72.,abs(p.y))*fb(-6.,2.,p.x)*fb(.59,1.74,p.z+.39*dust);
 cliff=max(cliff,headland);
 N=normalize(N+vec3(basalt+.66*grain,ledge-.69*dust,grain)*mix(.027,.285,cliff));
 albedo=mix(mix(sand,earth,grove),rock,cliff);
 vec2 seabed=p.xy+warp(p.xy/7.)*1.23;
 float reef=fb(.07,.53,.63*f4(seabed/21.)+.29*f4(seabed/8.)+.16*f4(p.xy/1.82)+.075*grain);
 reef*=fb(-1.32,-3.97,p.z);
 float rip=.89+.079*sin(46.*dot(p.xy,vec2(.883,.25))+1.68*f4(p.xy*1.06))+.087*dust;
 vec3 bottom=mix(vec3(.397,.333,.261)*rip,vec3(.027,.064,.043)*max(.31,1.+.42*dust+.27*grain),reef);
 albedo=mix(albedo,mix(bottom,rock*.544,cliff),fb(-.14,-1.69,p.z));
 ao*=.97-.26*canopyAmt.r;
 ambient=vec3(.246,.364,.497)*pow(ao,1.31)*(.65+.35*N.z);
 direct=vec3(1.892,1.672,1.391)*occ*max(0.,dot(N,sun));
 float reflection=pow(sat(dot(normalize(sun+normalize(eye-p)),N)),78.);
 direct+=occ*reflection*(.661*damp+.17*cliff);
 #endif
 #ifdef WINTER
 float bump=n(p.xy/.34);
 float tintSnow=f4(p.xy/1.76);
 float crystals=nv(p*35.1);
 float bed=fvol(p*vec3(1.71,1.83,2.29),4,.59);
 float flint=fvol(p*vec3(7.46,7.01,8.52),3,.58);
 float drift=f4(turn(.82)*p.xy*vec2(.52,3.98));
 float contact=coverage(p,.91).r;
 ao*=1.-.575*contact;
 float sleet=fb(.68,.1,mb.z)*fb(.59,.87,N.z);
 float u=fb(.497,.659,N.z*.86+.14*mb.z+.167*tintSnow+.152*bed+.104*flint-.063*cv+.049*bump);
 float shelf=fb(.21,.903,p.z)*fb(1.97,.78,p.z);
 u=max(u,.93*shelf*fb(-.1,.42,N.z+.13*bed+.17*flint));
 u*=fb(.09,.526,p.z+.216*tintSnow+.059*flint);
 vec3 snow=vec3(.85,.879,.906)*(.976+.018*bump+.014*tintSnow+.021*drift+.014*crystals);
 vec3 crag=vec3(.082,.091,.119)*max(.168,.909+.29*bump+.23*tintSnow+.37*bed+.32*flint);
 albedo=mix(crag,snow,max(u,.74*sleet));
 N=normalize(N+mix(.242,.032,u)*vec3(bed,bump,flint));
 float sparkle=fb(.74,.956,crystals)*pow(sat(dot(normalize(sun+normalize(eye-p)),N)),18.)*u;
 ambient=vec3(.167,.296,.507)*pow(ao,.908)*(.74+.26*N.z);
 direct=vec3(2.16,1.997,1.771)*(max(0.,dot(N,sun))+sparkle*1.126)*occ;
 #endif
 #ifdef DUSK
 float stand=fb(-.03,.86,f4(p.xy/193.)+.72*f4(p.xy/39.));
 albedo=mix(vec3(.016,.043,.019),vec3(.069,.096,.037),stand);
 albedo*=clamp(.97+.56*n(p.xy/5.)+.28*f4(p.xy/16.),.26,1.83);
 // Rounded bands of granite and quartz below the warm birch canopy.
 vec2 granite=turn(-.518)*(p.xy-vec2(743.,44.)+27.*warp(p.xy/127.));
 float tor=gauss(granite/vec2(340.,153.))+.463*gauss((granite-vec2(278.,-138.))/vec2(217.,82.));
 float wet=fb(.54,.066,p.z+.153*n(p.xy*1.83));
 float band=fb(4.44,.52,p.z+1.482*f4(p.xy/4.83));
 float exposed=max(fb(.37,.99,tor)*fb(116.,179.,p.z),fb(.821,.52,N.z));
 if(exposed+band>.002){
    vec3 q=vec3(turn(.781)*p.xy+vec2(.317,-.139)*p.z,p.z);
    float f=fvol(q/vec3(12.32,7.23,7.41),5,.612);
    float grain=nv(q*6.13);
    float mid=fvol(q/vec3(1.47,.847,1.6),4,.537);
    float seams=vor(q.xy/vec2(17.,8.93)+.32*warp(p.xy/17.6)+.041*mid);
    float lichen=fb(-.391,.248,.476*f+.417*mid+.347*grain-.27);
    float quartz=fb(.057,.012,seams);
    vec3 stone=mix(vec3(.086,.082,.093),vec3(.317,.286,.247),sat(.51+.54*f+.21*mid));
    stone=mix(stone,vec3(.201,.164,.073),.44*lichen);
    stone*=max(.15,.927+.32*grain+.27*mid+.21*f-.455*quartz);
    stone*=1.-.618*wet;
    float hard=max(band,fb(.032,.796,exposed+.152*mid-.099*grain));
    albedo=mix(albedo,stone,hard);
    N=normalize(N+vec3(f+.83*mid,mid+.39*grain,grain*.54)*.27*hard);
    ao*=mix(1.,.89-.287*quartz,hard);
 }
 ambient=vec3(.177,.281,.387)*pow(max(.01,ao),1.121)*(.72+.28*N.z);
 direct=vec3(3.594,1.951,.723)*occ*max(0.,dot(N,sun));
 #endif
 vec3 col=albedo*(ambient+direct);
 frag=vec4(fog(col,p),1.);
}
