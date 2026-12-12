// Drainage to the alpine tarn. Negative y is a second, steeper catchment.
float runoff(float y){
 float s=abs(y)-(y>0.?682.:615.);
 return (y>0.?-1.:1.)*(127.+(y>0.?.352:.301)*s+
          41.*sin(s*.0101+.07)+16.*sin(s*.0241-1.071)+7.3*sin(s*.0417+.916)
          +3.22*sin(s*.112+.172)+1.62*sin(s*.22-.64));
}
float riverHead(float y){
 float d=max(0.,abs(y)-(y>0.?682.:615.));
 float grade=mix(.021,.038,fb(230.,1200.,d));
 float steps=.151*sin(d*.071)+.063*sin(d*.139+.28);
 return .024+d*(grade+.0000081*d)+steps*fb(67.,130.,d);
}
float rillWidth(float y){
 return 5.34+1.23*sin(.0213*y-.32)+.613*sin(.0631*y+1.42)+.45*sin(.116*y);
}
float ravine(vec2 p,float h){
 float y=abs(p.y);
 if(y<550.||y>3120.)return h;
 float d=abs(p.x-runoff(p.y));
 float z=riverHead(p.y);
 float mask=fb(p.y>0.?663.:585.,p.y>0.?795.:704.,y)*fb(3100.,2600.,y)*fb(274.,137.,d);
 float slope=1.28+.148*d+.000933*d*d;
 slope+=min(1.,d*.016)*(7.24*f4(p/38.)+1.46*n(p/14.22));
 float floorz=z+.025*d-.73;
 float carved=smin(h,z+slope,14.);
 return mix(h,smax(carved,floorz,6.),mask);
}
float bedShape(vec2 p,float h){
 float y=abs(p.y);
 if(y<510.||y>2950.)return h;
 float x=p.x-runoff(p.y);
 if(abs(x)>43.)return h;
 float z=riverHead(p.y);
 float w=rillWidth(p.y);
 float delta=abs(x)-w-.914*f4(p/7.42)-.378*n(p/1.94);
 float margin=z+clamp(.454*delta,-1.59,2.44)+.166*f4(p/2.95);
 float rising=fb(p.y>0.?656.:611.,p.y>0.?787.:706.,y);
 float bank=mix(min(margin,h),margin,rising);
 float mask=fb(540.,605.,y)*fb(2945.,2620.,y)*fb(29.,9.,delta);
 return mix(h,bank,mask);
}
