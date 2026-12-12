uniform sampler2D field,backfield,occTex,backOcc;
uniform vec4 dom,outer;
vec2 coord(vec2 p,vec4 grid){return (p-grid.xy)*(1./grid.w);}
float outness(vec2 p){vec2 z=abs(coord(p,dom)-.5);return fb(.435,.499,max(z.x,z.y));}
float elev(vec2 p){
 float b=outness(p);
 if(b>.9999)return textureLod(backfield,coord(p,outer),0.).r;
 float v=textureLod(field,coord(p,dom),0.).r;
 if(b<.001)return v;
 return mix(v,textureLod(backfield,coord(p,outer),0.).r,b);
}
float hd(sampler2D t,vec4 g,vec2 p,float lod){return textureLod(t,coord(p,g),lod).r;}
vec3 normField(sampler2D tex,vec4 g,vec2 p,float lod){
 float r=g.z*exp2(lod); vec2 u=vec2(r*.71,0.);
 vec2 d=vec2(hd(tex,g,p+u,lod)-hd(tex,g,p-u,lod),hd(tex,g,p+u.yx,lod)-hd(tex,g,p-u.yx,lod));
 return normalize(vec3(-d,r*1.42));
}
vec3 tn(vec2 p,float width){
 float b=outness(p);
 if(b>.9999)return normField(backfield,outer,p,max(0.,log2(width/outer.z)));
 vec3 v=normField(field,dom,p,max(0.,log2(width/dom.z)));
 if(b<.001)return v;
 return normalize(mix(v,normField(backfield,outer,p,max(0.,log2(width/outer.z))),b));
}
vec4 lightmap(vec2 p){
 float b=outness(p);
 if(b>.9999)return texture(backOcc,coord(p,outer));
 vec4 v=texture(occTex,coord(p,dom));
 if(b<.001)return v;
 return mix(v,texture(backOcc,coord(p,outer)),b);
}
