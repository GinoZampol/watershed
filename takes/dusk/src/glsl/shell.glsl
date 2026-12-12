// An upper cloud deck beyond the main sunlit cumulus. All distances in metres.
// The curved-Earth term matters for a layer lit almost from below at 80+ km.
const float radiusEarth=6371000.;
const float shellHeight=4320.;
const float shellMax=.227;
float shellDistance(vec3 o,vec3 d,float height){
    // Solve height = z + (x^2 + y^2) / 2R with a cancellation-free positive root.
    float b=d.z+dot(o.xy,d.xy)/radiusEarth;
    float c=height-o.z-.5*dot(o.xy,o.xy)/radiusEarth;
    float disc=b*b+2.*c*dot(d.xy,d.xy)/radiusEarth;
    return 2.*c/(b+sqrt(max(.0000001,disc)));
}
float shellAltitude(vec3 p){
    return p.z+.5*dot(p.xy,p.xy)/radiusEarth;
}
