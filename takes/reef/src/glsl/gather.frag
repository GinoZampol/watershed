in vec2 uv;
out vec4 frag;
uniform sampler2D capture;
uniform float weight;
void main(){
 vec3 c=texelFetch(capture,ivec2(gl_FragCoord.xy),0).rgb;
 if(any(isnan(c))||any(isinf(c)))c=vec3(0.);
 frag=vec4(clamp(c,0.,65.)*weight,weight);
}
