// The last camera enters from almost straight down. Its lake reflection
// can see the entire hemisphere, including the sky behind the drone.
// Concentrate samples in the lower sky facing the main view.
const float frontArc=1.508;
const float edgeArc=.812;
const float curveArc=(3.14159265359-frontArc)/((1.-edgeArc)*(1.-edgeArc));
const float verticalArc=1.079;
const float curveVertical=1.57079632679-verticalArc;
vec3 surveyRay(vec2 grid){
    float angle=frontArc*grid.x+sign(grid.x)*curveArc*sq(max(0.,abs(grid.x)-edgeArc));
    float v=.5+.5*grid.y;
    float height=(verticalArc+curveVertical*v)*v;
    return vec3(sin(angle)*cos(height),cos(angle)*cos(height),sin(height));
}
float inverseArc(float x,float b,float a){
    return 2.*x/(sqrt(b*b+4.*a*x)+b);
}
vec2 surveyCoords(vec3 d){
    float azimuth=dot(d.xy,d.xy)>1.e-10?atan(d.x,d.y):0.;
    float diff=abs(azimuth)-frontArc*edgeArc;
    float x=diff>0.?edgeArc+inverseArc(diff,frontArc,curveArc):abs(azimuth)/frontArc;
    float a=asin(clamp(d.z,0.,1.));
    return vec2(.5+.5*sign(azimuth)*x,inverseArc(a,verticalArc,curveVertical));
}
