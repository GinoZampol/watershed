#include "math.glsl"
#include "camera.glsl"
in vec3 vertex,normal;
in vec4 formation,cycle;
in float part,value;
out vec3 where,upward;
out vec3 feather;
uniform vec3 flightBase;

void main(){
 float t=time-30.5166666667;
 // The flock glides down the lake, banking through the setting sun.
 // Choose the arc so the span remains visible as we cross their wake.
 const float startCourse=.351;
 const float rate=-.036;
 float course=startCourse+rate*t;
 vec2 lane=vec2(sin(course),cos(course));
 vec2 side=vec2(lane.y,-lane.x);
 vec2 center=flightBase.xy+vec2(cos(startCourse)-cos(course),sin(course)-sin(startCourse))*(15.9/rate);
 float a=cycle.x+TAU*t*cycle.y;
 float phi=t*.842+cycle.z;
 float glide=.15+.85*fb(-.82,.319,cos(phi-.44));
 float phase=a+.135*sin(a);
 vec3 v=vertex;
 vec3 n=normal;
 if(part>.5&&part<1.5){
    float flip=sign(v.x);
    float span=abs(v.x);
    // Shoulder, elbow and wrist rotate at progressively later phases.
    float fold=fb(-.71,.97,cos(phase));
    float inner=.127+(.624*sin(phase)+.061)*glide;
    float mid=.052+glide*(.736*sin(phase-.317)-.224*fold+.063);
    float tip=.014+glide*(.911*sin(phase-.603)-.316*fold+.018);
    vec3 lengths=vec3(clamp(span-.061,0.,.24),clamp(span-.301,0.,.231),max(0.,span-.532));
    vec3 angles=vec3(inner,mid,tip);
    float theta=mix(mix(inner,mid,fb(.219,.36,span)),tip,fb(.476,.626,span));
    float twist=glide*.267*fb(.173,.732,span)*cos(phase-.354);
    v.yz=turn(twist)*v.yz;
    v.x=(.061+dot(cos(angles),lengths)-sin(theta)*v.z)*flip;
    v.z=dot(sin(angles),lengths)+v.z*cos(theta);
    v.y-=.107*fold*glide*fb(.32,.93,span);
    n.yz=turn(twist)*n.yz;
    n.xz=turn(flip*theta)*n.xz;
 }
 float pitch=-.034+.048*cos(phase-.21)*glide;
 v.yz=turn(pitch)*v.yz;
 n.yz=turn(pitch)*n.yz;
 float bank=.058-.074*sin(phi);
 v.xz=turn(bank)*v.xz;
 n.xz=turn(bank)*n.xz;
 v*=formation.w;
 vec3 p=vec3(center,flightBase.z);
 p.xy+=side*(formation.x+.431*sin(phi))+lane*(-formation.y+.508*sin(phi*.72));
 p.z+=formation.z+.459*sin(phi*1.194)-1.244*t-.058*glide*sin(phase-.416);
 p+=vec3(side*v.x+lane*v.y,v.z);
 upward=vec3(side*n.x+lane*n.y,n.z);
 where=p;
 feather=vec3(.243,.217,.188)*(value*cycle.w);
 if(part>1.5)feather=vec3(.5,.113,.041);
 gl_Position=project(p);
}
