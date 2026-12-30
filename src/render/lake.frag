varying vec3 pos;
varying vec3 N;
uniform vec3 ship;
uniform vec3 rotorState;
uniform mat4 reflectionVP;
uniform sampler2D reflection;
uniform float planar;
uniform sampler2D sandTex;
// Sky-only mode follows the same sun, moon and wind as the sky dome.
// Approximate the broad cloud layer with two taps instead of a reflected scene.
vec3 skyReflection(vec3 d){
  float y=max(.001,d.y);
  float edge=exp(-4.5*y);
  vec3 zenith=mix(vec3(.152,.21,.38),vec3(.162,.356,.553),noon());
  vec3 day=mix(zenith,horizon(d),edge);
  day+=solar()*.27*pow(sat(dot(d,sunDisk)),18.);
  vec2 uv=d.xz/(y+.036)*2.2+vec2(2.03,41.7)-breeze.zw*.00185;
  float cloud=.68*noise2(uv)+.32*noise2(mat2(.83,.56,-.56,.83)*uv*2.16+31.7);
  float cover=smoothstep(.54,.8,cloud)*smoothstep(.01,.29,y);
  vec3 night=mix(vec3(.025,.043,.102),nightHorizon(d),edge);
  vec3 sky=mix(mix(day,vec3(.86,.87,.9),cover*.69),night,darkness);
  return mix(sky,weatherColor(),sat(skyState.x*.74+skyState.y*.27+skyState.z*.95));
}
// Sample the same diagonal as field.coarse. Bilinear interpolation across
// four heights can draw a sharp triangle of opaque water on a shallow bank.
float bankDepth(vec2 p){
  vec2 grid=p*.25+512.;
  vec2 uv=(floor(grid)+.5)/1025.;
  vec2 f=fract(grid);
  vec2 dx=vec2(1./1025.,0.);
  vec2 dz=dx.yx;
  float upper=step(1.,f.x+f.y);
  float corner=texture2D(field,uv+upper*(dx+dz)).r;
  float east=texture2D(field,uv+dx).r;
  float north=texture2D(field,uv+dz).r;
  float h=corner+dot(mix(f,1.-f.yx,upper),vec2(east,north)-corner);
  return max(0.,(128.-255.*h)/16.);
}
void main(){
  #ifdef AETHER
  float shoreHeight=land(pos).r;
  #endif
  vec3 ray=pos-eye;
  float dist=length(ray);
  vec3 d=normalize(ray);
  vec2 p=pos.xz;
  float t=clockTime;
  float depth=bankDepth(p);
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
  vec2 margin=min(screen,1.-screen);
  offset*=smoothstep(vec2(0.),vec2(.038,.085),margin);
  vec3 refl=planar>.5 ? texture2D(reflection,clamp(screen+offset,.002,.998)).rgb : skyReflection(reflect(d,n));
  vec3 deep=mix(vec3(.112,.464,.425),vec3(.034,.247,.308),smoothstep(.55,8.,depth));
  #ifdef SURVEY
  deep=mix(deep,mix(vec3(.015,.41,.35),vec3(.155,.17,.42),.5+.5*worldTint),.64);
  #endif
  // Shallow bed refraction uses the same sand projection as the beach.
  vec3 bed=texture2D(sandTex,p*.265+wave*.039*min(depth,1.)).rgb;
  float caustic=noise2(p*2.4+wave*.9+t*.29);
  vec3 shore=bed*vec3(.58,.69,.65)+vec3(.026,.079,.087);
  shore+=vec3(.08,.106,.087)*smoothstep(.66,.95,caustic)*sun.y;
  vec3 body=mix(shore,deep,smoothstep(.04,2.65,depth))*(.67+.46*sun.y);
  fresnel*=mix(.48,1.,smoothstep(.0,.73,depth));
  vec3 color=mix(atmosphere(body*exposureTint(),pos),refl*vec3(.82,.979,1.),fresnel);
  float spec=sat(dot(reflect(d,n),sun));
  color+=beam(pos,n)*vec3(.264,.421,.491)*(.72+.45*wave.x);
  color+=mix(solar(),vec3(.38,.62,.94),darkness)*(pow(spec,615.)*.83+.125*pow(spec,40.));
  color*=1.-.26*wash;
  color=mix(color,vec3(.79,.93,.92)*mix(vec3(1.),vec3(.27,.42,.56),darkness),sat(spray+wash*(.05+.32*abs(wave.y))));
  float swash=.108+.067*sin(t*1.36+noise2(p*.06)*5.)+.038*sin(t*.87+p.x*.31);
  float runup=depth+.078*wave.x+.045*(caustic-.5);
  float fringe=(1.-smoothstep(.012,.117,abs(runup-swash)))*smoothstep(.32,.81,caustic+.18*wave.y);
  color=mix(color,vec3(.71,.83,.78)*exposureTint(),fringe*(.28+.012*length(breeze.xy)));
  color=mix(color,weatherColor(),max(skyState.z,skyState.y*.64)*(1.-exp(-dist*.004)));
  #ifdef AETHER
  if(darkness>.001 && dist<260.){
    float wake=contactGlow(pos);
    float ripple=.5+.5*sin(depth*5.7+wave.x*2.+p.y*.67-clockTime*1.94);
    float foam=smoothstep(.48,.87,caustic*.83+wave.x*.16+ripple*.28);
    float marginLight=(1.-smoothstep(.31,5.7,depth))*(.055+.37*foam+.088*ripple);
    color+=vec3(.05,.88,1.12)*darkness*(marginLight+spray*.81+wake*(.16+.67*foam+.21*ripple))*(1.-smoothstep(107.,260.,dist));
  }
  #endif
  if(eye.y<0.)color=mix(vec3(.048,.214,.232),horizon(d),.25*sat(d.y));
  if(brushStart.z>0. && eye.y>=0.)color=overlay(color,pos.xz,-depth);
  // Blend over the actual bed, including submerged rocks. Keep the depth
  // write so glass, brush overlays and construction guides sort normally.
  float opacity=eye.y<0.?1.:smoothstep(.0,.66,depth);
  #ifdef AETHER
  if(!basin(pos.xz)||eye.y< -64.||shoreHeight>.54)discard;
  #endif
  gl_FragColor=vec4(color,max(opacity,sat(fringe*.53+spray)*smoothstep(.0,.08,depth)));
}
