const float PI=3.14159265359, TAU=6.28318530718;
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
