uniform vec4 shadowBox,canopyBox;
uniform sampler2DShadow forestDepth;
uniform sampler2D canopy;
vec2 crownUV(vec3 p){
 return (p.xy-p.z*sun.xy/sun.z-shadowBox.xy)/shadowBox.z+.5;
}
float treeLight(vec3 p,float radius){
 vec2 u=crownUV(p);
 vec2 dq=abs(u-.5);
 float fade=fb(.5,.457,max(dq.x,dq.y));
 if(fade==0.)return 1.;
 float texel=shadowBox.z/float(textureSize(forestDepth,0).x);
 float bias=max(texel*.48,.009);
 float z=.41+(p.z+bias)/shadowBox.w;
 vec2 r=vec2(max(radius,texel*.76)/shadowBox.z,0.);
 float a=texture(forestDepth,vec3(u,z))*.25;
 a+=texture(forestDepth,vec3(u+r,z))*.1875;
 a+=texture(forestDepth,vec3(u-r,z))*.1875;
 a+=texture(forestDepth,vec3(u+r.yx,z))*.1875;
 a+=texture(forestDepth,vec3(u-r.yx,z))*.1875;
 return mix(1.,a,fade);
}
vec2 coverage(vec3 p,float width){
 vec2 u=(p.xy-canopyBox.xy)/canopyBox.z+.5;
 if(any(greaterThan(abs(u-.5),vec2(.5))))return vec2(0.);
 float m=max(0.,log2(width*float(textureSize(canopy,0).x)/canopyBox.z));
 return textureLod(canopy,u,m).rg;
}
