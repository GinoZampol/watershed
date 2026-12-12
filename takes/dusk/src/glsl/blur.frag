in vec2 uv;
out vec4 frag;
uniform sampler2D level;
uniform int first;
void main(){
 vec2 d=1./vec2(textureSize(level,0));
 vec3 c=texture(level,uv).rgb*.25;
 c+=(texture(level,uv-d).rgb+texture(level,uv+d).rgb+texture(level,uv-d*vec2(1.,-1.)).rgb+texture(level,uv+d*vec2(1.,-1.)).rgb)*.0625;
 c+=(texture(level,uv-d*vec2(0.,1.4)).rgb+texture(level,uv+d*vec2(0.,1.4)).rgb+texture(level,uv-d*vec2(1.4,0.)).rgb+texture(level,uv+d*vec2(1.4,0.)).rgb)*.125;
 if(first>0){
    c*=smoothstep(.15,.915,dot(c,vec3(.23,.66,.11)));
 }
 frag=vec4(c,1.);
}
