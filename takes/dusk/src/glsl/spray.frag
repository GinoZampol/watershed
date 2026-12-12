in vec4 dye;
out vec4 frag;
void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float profile=max(0.,1.-dot(p,p));
    if(profile<.001)discard;
    frag=vec4(dye.rgb,dye.a*profile*profile);
}
