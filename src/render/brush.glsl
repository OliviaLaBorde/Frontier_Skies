uniform vec4 brushStart;
uniform vec4 brushEnd;
uniform vec4 brushLevels;
uniform vec3 cutAxis;
uniform vec3 cutRight;
vec3 overlay(vec3 color,vec2 uv,float h){
  if(brushStart.w>=10.)return color;
  vec2 line=brushEnd.xy-brushStart.xy;
  float t=sat(dot(uv-brushStart.xy,line)/max(.001,dot(line,line)));
  vec2 q=abs(uv-brushStart.xy-line*t);
  float d=mix(length(q),max(q.x,q.y),brushEnd.w);
  if(abs(brushLevels.w)>.5)d=max(length(vec3(q,h-brushLevels.x)),brushStart.z+brushLevels.y-h);
  float r=brushStart.z;
  float mode=abs(brushLevels.w);
  vec3 toRock=vec3(uv.x-brushStart.x,h-brushLevels.x,uv.y-brushStart.y);
  float axial=dot(toRock,cutAxis);
  vec2 plane=vec2(dot(toRock,cutRight),dot(toRock,cross(cutAxis,cutRight)));
  if(mode>=2.){
    d=length(toRock);
    if(mode>=3.&&mode<=5.){
      d=mode==4.?max(abs(plane.x),r+abs(plane.y)-brushEnd.x):length(plane);
      d=max(d,r+abs(axial)-brushEnd.y);
    }
  }
  float aa=clamp(fwidth(d),.017,.33);
  float a=1.-smoothstep(r-aa,r+aa,d);
  float edge=1.-smoothstep(.82*aa,2.25*aa,abs(d-r));
  float core=1.-smoothstep(.15*aa,1.25*aa,abs(d-r*brushEnd.z));
  float stripe=step(.45,fract((uv.x+uv.y)*1.2));
  vec3 tint=vec3(.23,.99,.85);
  float level=mix(brushLevels.x,brushLevels.y,t);
  if(brushStart.w<0.)tint=vec3(1.,.24,.15);
  else if(brushStart.w>=8.)tint=vec3(1.,.64,.2);
  else if(brushStart.w==2. && h>level+.04)tint=vec3(1.,.67,.2);
  if(abs(brushLevels.w)>.5){
    if(brushLevels.w<0. && brushStart.w>0.)tint=vec3(1.,.65,.16);
    if(mode>=2.){
      if(brushStart.w>0.){
        if(mode==6.)tint=vec3(.64,.76,1.);
        if(mode==3.)tint=mix(vec3(.23,.99,.85),vec3(1.,.63,.21),smoothstep(-.025,.025,axial));
      }
      vec2 ticks=abs(fract(plane+.5)-.5);
      float lattice=1.-smoothstep(.004,.018+aa,min(ticks.x,ticks.y));
      float falloff=mode==2.||mode==6.?1.-smoothstep(.3,1.,d/r):1.;
      return mix(color,tint,sat(a*(.08+.18*falloff+.23*lattice)+edge*.96+.33*core*stripe));
    }
    vec3 p=abs(fract(vec3(uv-brushStart.xy,h-brushLevels.x)*2.+.5)-.5);
    float fine=1.-smoothstep(.01,.055+aa,max(min(p.x,p.y),min(p.z,max(p.x,p.y))));
    float bands=.1+.12*(1.-d/r)+.24*fine+.1*step(.87,fract(4.*d/r));
    return mix(color,tint,sat(a*bands+.96*edge+.52*core*stripe));
  }
  if(brushStart.w>=3.)return mix(color,tint,sat(.92*edge+.53*core*stripe+(brushStart.w>=8.?.12:.025)*a));
  float grid=min(abs(fract(uv.x*.25+.5)-.5),abs(fract(uv.y*.25+.5)-.5));
  float center=(1.-smoothstep(.03,.08+aa,d))*brushLevels.z;
  float fill=a*(.19+.05*(1.-smoothstep(brushEnd.z,1.,d/r))+.18*(1.-smoothstep(.001,.008+aa*.25,grid)));
  return mix(color,tint,sat(fill+.94*edge+.52*core*stripe+.65*center));
}
