uniform vec3 eye,camRight,camUp,camDir,sun;
uniform vec2 lens,subpix,res;
uniform float time;
uniform int reflected;
vec4 project(vec3 p){
 vec3 d=p-eye;
 float z=dot(d,camDir);
 return vec4(vec2(dot(d,camRight),dot(d,camUp))*lens+subpix*z,2.-z,z);
}
vec3 ray(vec2 uv){vec2 a=(uv*2.-1.-subpix)/lens;return normalize(camDir+camRight*a.x+camUp*a.y);}
