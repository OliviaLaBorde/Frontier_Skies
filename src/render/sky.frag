varying vec3 dir;
float cloudNoise(vec2 uv){return textureLod(grain,uv/256.,0.).r;}
float clouds(vec2 uv){
  mat2 rot=mat2(.83,.56,-.56,.83);
  float v=0.,a=.53;
  for(int i=0;i<7;i++){
    v+=a*cloudNoise(uv);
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
#ifdef AETHER
// Perspective-projected bands on the parent planet. The far half of
// the inclined ring is hidden by the disk and the near half crosses it.
vec3 parentWorld(vec3 sky,vec3 d,float cover){
  vec3 axis=normalize(vec3(.31,.255,-1.));
  vec3 right=normalize(cross(vec3(0.,1.,0.),axis));
  float forward=dot(d,axis);
  if(forward<.77)return sky;
  vec2 q=vec2(dot(d,right),dot(d,cross(axis,right)))/(forward*.182);
  q=mat2(.929,.37,-.37,.929)*q;
  float r=length(q);
  vec3 dusk=mix(vec3(.99,.694,.47),vec3(.47,.37,.48),darkness);
  vec3 planet=sky+vec3(.26,.58,.89)*.28*exp(-13.*abs(r-1.));
  if(r<1.01){
    float z=sqrt(max(0.,1.-r*r));
    vec2 band=vec2(q.x,q.y*13.+.66*z+.36*cloudNoise(q*6.));
    float swirl=clouds(band*1.6);
    vec3 ochre=mix(vec3(.61,.27,.23),vec3(1.07,.87,.64),swirl);
    ochre=mix(ochre,vec3(.4,.64,.76),smoothstep(.62,.82,swirl));
    float glow=sat(dot(vec3(q,z),normalize(vec3(.73,.44,.4))));
    vec3 disk=ochre*(.15+.87*glow)*mix(1.,.63,darkness)+vec3(.17,.36,.54)*(1.-z)*.73;
    planet=mix(planet,disk,1.-smoothstep(.997,1.007,r));
  }
  float ring=length(q*vec2(1.,4.6));
  float dust=smoothstep(1.26,1.46,ring)*(1.-smoothstep(2.19,2.28,ring));
  dust*=.45+.4*cloudNoise(vec2(ring*119.,12.))+.15*sin(ring*83.);
  dust*=.3+.7*smoothstep(.009,.03,abs(ring-1.91));
  if(q.y<0.||r>1.)planet=mix(planet,dusk,dust);
  return mix(sky,planet,(1.-.89*cover)*smoothstep(.005,.21,d.y)*mix(.63,.95,darkness));
}
vec3 cloudSea(vec3 d){
  // Two wind-advected decks with relief from displaced density samples.
  vec2 p=(eye.xz+d.xz*((eye.y+1050.)/max(.009,-d.y))-breeze.zw*.56)*.00285;
  p*=.62;
  float billow=clouds(p);
  float bank=clouds(p+sun.xz*.135);
  float tower=clouds(p*1.84+billow*.39+vec2(15.,28.));
  float form=smoothstep(.28,.73,billow*.83+tower*.31);
  float lighting=sat(.28+.62*form+(billow-bank)*2.61+.57*(tower-.48));
  vec3 low=vec3(.251,.339,.506);
  vec3 high=mix(vec3(1.,.806,.72),vec3(.994,.98,1.),noon());
  vec3 sea=mix(low,high,lighting*.91);
  sea=mix(sea,vec3(.5,.616,.734),.38*(1.-smoothstep(.08,.49,-d.y)));
  sea=mix(sea,vec3(.042,.067,.16)+vec3(.197,.268,.423)*lighting*lighting,darkness);
  return mix(sea,weatherColor(),.47*skyState.z+.28*skyState.y);
}
#endif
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
    float density=smoothstep(.503-.36*skyState.x,.675-.255*skyState.x,v);
    float low=clouds(uv*.79+vec2(41.1,77.)-breeze.zw*.0014);
    // Fade both sky layers before the projection clamps at the horizon.
    // Otherwise the overcast texture repeats down into the cloud sea.
    density=max(density,skyState.x*smoothstep(.16,.65,low))*smoothstep(.005,.32-.205*skyState.x,y);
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
  #ifdef AETHER
  sky=parentWorld(sky,d,cover);
  #endif
  sky=mix(sky,weatherColor(),sat(skyState.z*.97+skyState.y*.59+skyState.x*.23)*exp(-y*(1.15-skyState.z*.86)));
  #ifdef AETHER
  if(d.y<0.)sky=mix(sky,cloudSea(d),smoothstep(0.,.19,-d.y));
  #endif
  #ifdef SURVEY
  sky*=vec3(1.+.23*worldTint,1.-.07*worldTint,1.-.055*worldTint);
  #endif
  gl_FragColor=vec4(sky+shaft(d,2500.),1.);
}
