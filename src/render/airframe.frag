varying vec3 pos;
varying vec3 N;
varying vec3 localPos;
varying vec4 coating;
varying vec2 atlasUV;
uniform sampler2D panel;
uniform float drive;
void main(){
  vec3 v=normalize(eye-pos);
  vec3 n=normalize(N);
  if(dot(v,n)<0.)n=-n;
  vec3 r=reflect(-v,n);
  vec3 h=normalize(v+sun);
  float edge=pow(1.-sat(dot(n,v)),4.);
  float finish=coating.a;
  vec3 body=coating.rgb;
  vec3 tex=texture2D(panel,atlasUV).rgb;
  float fine=noise2((localPos.xy+localPos.z*.3)*314.);
  float micro=noise2(localPos.zy*vec2(17.,440.));
  float exposure=1.-.72*shadow(pos+n*.19,land(pos));
  vec3 fill=mix(vec3(.237,.263,.267),vec3(.602,.696,.781),n.y*.5+.5);
  float shine=sat(dot(n,h));
  vec3 ambient=mix(vec3(.186,.246,.215),horizon(r),smoothstep(-.12,.18,r.y));
  ambient=mix(ambient,vec3(.147,.337,.502),sat(r.y));
  float cloud=noise2(r.xz/(.16+abs(r.y))*3.+21.6);
  ambient+=vec3(.205)*smoothstep(.52,.84,cloud)*sat(r.y*5.);
  vec3 paint=body*(fill+solar()*sat(dot(n,sun))*.635*exposure);
  paint*=.96+.055*fine+.034*micro;
  paint+=solar()*exposure*(pow(shine,86.)*.33+pow(shine,12.)*.046);
  paint=mix(paint,ambient,edge*.46+.034);
  if(finish>.15)paint=mix(paint,ambient*(body+.24),.42)+solar()*.36*pow(shine,48.);
  if(finish>.44)paint=body*.53+ambient*(.38+.59*edge)+pow(shine,202.)*solar();
  if(finish<.63)paint=mix(paint,paint*.76+ambient*(.16+.39*edge),skyState.w*sat(n.y+.16));
  if(finish>.72)paint=body*(.91+.12*sin(clockTime*4.));
  if(finish>.63&&finish<.7){
    if(drive<.32)discard;
    float f=length(localPos.xz);
    float rim=smoothstep(.818,.85,f)*(1.-smoothstep(.90,.932,f));
    float streak=.5+.5*sin(f*131.+.15*sin(atan(localPos.z,localPos.x)*13.));
    paint=vec3(.138,.172,.201)*(.88+.18*streak)+ambient*.12+vec3(.42,.185,.019)*rim;
  }
  if(finish>.73&&finish<.76)paint*=.54+2.5*pow(sat(cos(clockTime*5.2)),15.);
  if(finish>.82&&finish<.84)paint*=.15+1.2*drive;
  if(finish>.85)paint=tex*(finish>.96?vec3(1.):fill+solar()*sat(dot(n,sun))*.7);
  if(finish<.72||(finish>.85&&finish<.96)){
    paint=paint*exposureTint()+body*siteLight(pos,n);
    if(lampReach<100.)paint+=clamp(body,.085,.74)*beam(pos,n)*.78;
  }else if(finish>.96)paint*=1.-.26*darkness;
  if(mirrorPass>.5 && pos.y<0.)discard;
  gl_FragColor=vec4(atmosphere(paint,pos),1.);
}
