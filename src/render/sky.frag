varying vec3 dir;
float clouds(vec2 uv){
  mat2 rot=mat2(.83,.56,-.56,.83);
  float v=0.,a=.53;
  for(int i=0;i<7;i++){
    v+=a*noise2(uv);
    uv=rot*uv*2.16+31.7;
    a*=.51;
  }
  return v;
}
// Stable directional coordinates avoid a horizon seam when turning.
float stars(vec3 d,float count){
  vec3 cell=d*count;
  vec3 h=fract(floor(cell)*vec3(.1031,.11369,.13787));
  h+=dot(h,h.yzx+19.19);
  float mag=fract((h.x+h.y)*h.z);
  float size=length(fract(cell)-.5);
  return smoothstep(.933,1.,mag)*(1.-smoothstep(.02,.225,size));
}
void main(){
  vec3 d=normalize(dir);
  float y=max(.001,d.y);
  float c=sat(dot(d,sunDisk));
  float hot=1.-noon();
  vec3 zenith=mix(vec3(.162,.356,.553),vec3(.152,.21,.38),hot);
  vec3 sky=mix(zenith,horizon(d),exp(-3.65*pow(y,.87)));
  sky+=solar()*(.27*pow(c,18.)+.29*pow(c,165.)+.37*pow(c,950.));
  float cover=0.;
  {
    vec2 uv=d.xz/(y+.036)*2.2+vec2(2.03,41.7)-breeze.zw*.00185;
    float v=clouds(uv);
    float a=clouds(uv+sun.xz*.136);
    float density=smoothstep(.503-.36*skyState.x,.675-.255*skyState.x,v)*smoothstep(.005,.32-.205*skyState.x,y);
    float low=clouds(uv*.79+vec2(41.1,77.)-breeze.zw*.0014);
    density=max(density,skyState.x*smoothstep(.16,.65,low));
    cover=density;
    vec3 shade=mix(vec3(.59,.652,.71),vec3(.994,.984,.951),sat(.59+(v-a)*3.5+(v-.59)*.91));
    shade*=mix(vec3(1.),vec3(1.12,.748,.583),hot);
    shade=mix(shade,vec3(.28,.335,.39)+vec3(.48,.48,.47)*sat(.58+(v-a)*2.6-(low-.47)*1.85),skyState.x);
    sky=mix(sky,weatherColor(),skyState.x*.82);
    sky=mix(sky,shade+.15*pow(c,5.),density*.94);
    sky+=vec3(.062,.059,.049)*smoothstep(.58,.82,clouds(uv*vec2(.81,2.6)+4.))*smoothstep(.01,.19,y);
  }
  sky+=vec3(.99,.91,.69)*smoothstep(.99992,.999965,c)*(1.-cover)*(1.-skyState.x);
  sky+=vec3(.27,.074,.037)*twilight*exp(-4.*y)*pow(c,5.)*(1.-skyState.x);
  if(darkness>0.){
    float mc=sat(dot(d,moon));
    float mr=length(d-moon);
    vec3 night=mix(vec3(.025,.043,.102),nightHorizon(d),exp(-3.6*y));
    float band=exp(-8.*abs(dot(d,vec3(.83,-.51,.21))));
    float haze=clouds(d.xz*12.+d.y*17.+31.);
    night+=vec3(.053,.065,.132)*band*haze;
    night+=(stars(d,109.)*.97+stars(d,177.)*.47)*smoothstep(.028,.31,y)*vec3(.91,.94,1.);
    night+=vec3(.16,.26,.41)*(pow(mc,35.)*.39+pow(mc,290.)*.57+pow(mc,2200.)*.83);
    float disk=1.-smoothstep(.023,.025,mr);
    float maria=clouds(d.xy*174.+39.);
    night=mix(night,vec3(.84,.921,1.)*(.68+.56*maria),disk);
    night=mix(night,vec3(.08,.115,.194)+vec3(.13,.215,.33)*pow(mc,11.),cover*.84);
    sky=mix(sky,night,darkness);
  }
  sky=mix(sky,weatherColor(),sat(skyState.z*.97+skyState.y*.59+skyState.x*.23)*exp(-y*(1.15-skyState.z*.86)));
  gl_FragColor=vec4(sky+shaft(d,2500.),1.);
}
