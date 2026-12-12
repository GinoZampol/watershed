#include "math.glsl"
#include "camera.glsl"
#include "rills.glsl"
out vec3 where;
out float ribbon;
void main(){
 float sense=gl_InstanceID==0?1.:-1.;
 float y=sense*(554.+.88*float(gl_VertexID/2));
 ribbon=float(gl_VertexID%2)*2.-1.;
 where=vec3(runoff(y)+ribbon*14.,y,riverHead(y));
 gl_Position=project(where);
}
