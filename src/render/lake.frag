varying vec3 pos;
varying vec3 N;
uniform vec3 ship;
uniform vec3 rotorState;
uniform mat4 reflectionVP;
uniform sampler2D reflection;
void main(){
  vec3 ray=pos-eye;
  float dist=length(ray);
  vec3 d=normalize(ray);
  vec2 p=pos.xz;
  float t=clockTime;
  float depth=max(0.,(.5-land(pos).r)*64.);
  vec2 wave=texture2D(grain,(p*vec2(.8,2.9)+t*vec2(.42,1.2))/256.).rg-.5;
  wave+=.71*(texture2D(grain,(p*vec2(4.,9.)-t*vec2(1.4,2.4))/256.).gb-.5);
  wave+=.43*(texture2D(grain,(p*vec2(11.,21.)+t*2.)/256.).br-.5);
  vec2 away=p-ship.xz;
  float radius=length(away);
  float wash=rotorState.z*(1.-smoothstep(2.,16.,ship.y))*(1.-smoothstep(2.,17.,radius));
  // Four expanding pressure rings break up into a wake as they overlap.
  float spray=0.;
  if(wash>.001){
    vec2 right=vec2(rotorState.y,-rotorState.x);
    vec2 local=vec2(dot(away,right),dot(away,rotorState.xy));
    vec2 fan=abs(local)-vec2(3.18,2.02);
    float r=length(fan);
    vec2 radial=sign(local)*fan/max(.05,r);
    float spread=1.+ship.y*.11;
    float pulse=r/spread+dot(wave,vec2(.26,.39));
    float shell=smoothstep(.41,.94,pulse)*(1.-smoothstep(.97,1.73,pulse));
    float crest=sin(11.*pulse-12.*t);
    vec2 flow=right*radial.x+rotorState.xy*radial.y;
    spray=wash*(shell*(.37+.49*abs(wave.y))+.17*sat(crest)*(1.-smoothstep(1.,4.,pulse)));
    wave+=wash*(wave*2.3+flow*crest*(1.-smoothstep(.7,3.8,pulse))+away/max(1.,radius)*sin(radius*3.9-t*13.)*.66);
  }
  vec2 drop=texture2D(grain,fract(p*.067+vec2(t*.43,-t*.61))).rg-.5;
  wave=wave*(1.+.057*length(breeze.xy))+drop*skyState.y*.85;
  vec3 n=normalize(vec3(wave.x*.145,1.,wave.y*.12));
  float fresnel=.21+.77*pow(1.-sat(dot(-d,n)),3.1);
  vec4 clip=reflectionVP*vec4(pos,1.);
  vec2 screen=clip.xy/clip.w*.5+.5;
  vec2 offset=wave*vec2(.013,.039)*(.38+smoothstep(0.,65.,dist));
  vec3 refl=texture2D(reflection,clamp(screen+offset,.002,.998)).rgb;
  vec3 deep=mix(vec3(.112,.464,.425),vec3(.034,.247,.308),smoothstep(.55,14.,depth));
  vec3 shore=texture2D(grain,p/42.).rrr*.105+vec3(.352,.46,.358);
  vec3 body=mix(shore,deep,smoothstep(0.,2.8,depth))*(.58+.48*sun.y);
  vec3 color=mix(atmosphere(body*exposureTint(),pos),refl*vec3(.82,.979,1.),fresnel);
  float spec=sat(dot(reflect(d,n),sun));
  color+=beam(pos,n)*vec3(.264,.421,.491)*(.72+.45*wave.x);
  color+=mix(solar(),vec3(.38,.62,.94),darkness)*(pow(spec,615.)*.83+.125*pow(spec,40.));
  color*=1.-.26*wash;
  color=mix(color,vec3(.79,.93,.92)*mix(vec3(1.),vec3(.27,.42,.56),darkness),sat(spray+wash*(.05+.32*abs(wave.y))));
  color+=.17*exposureTint()*(1.-smoothstep(.0,.42,depth+wave.x*.25));
  color=mix(color,weatherColor(),max(skyState.z,skyState.y*.64)*(1.-exp(-dist*.004)));
  if(eye.y<0.)color=mix(vec3(.048,.214,.232),horizon(d),.25*sat(d.y));
  if(brushStart.z>0. && eye.y>=0.)color=overlay(color,pos.xz,-depth);
  gl_FragColor=vec4(color,1.);
}
