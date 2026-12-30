#ifdef AETHER
uniform sampler2D habitatTex;
uniform vec4 tracks[8];
vec4 habitat(vec2 p){
  return texture2D(habitatTex,p/4112.+.5);
}
vec3 radiance(vec4 b){
  return vec3(.09,.91,.84)*(1.-dot(b,vec4(1.)))+b.x*vec3(1.,.28,.051)+b.y*vec3(.37,.68,1.14)+b.z*vec3(.63,.23,1.07)+b.w*vec3(.042,1.03,.61);
}
// Vary the pigment while retaining the original leaf veins and speckles.
vec3 pigment(vec3 leaf,vec4 b,float id){
  float l=dot(leaf,vec3(.29,.53,.18));
  vec3 warm=mix(vec3(1.43,.46,.23),vec3(1.76,1.01,.31),id);
  vec3 amethyst=mix(vec3(.621,.42,1.13),vec3(1.57,.56,1.26),id);
  vec3 silver=mix(vec3(.96,1.41,1.32),vec3(1.32,1.23,1.59),id);
  vec3 leaf0=mix(leaf,vec3(.61,1.17,1.07)*l,.21);
  #ifdef SURVEY
  leaf0*=vec3(1.+.26*worldTint,1.-.14*worldTint,1.+.085*worldTint);
  #endif
  return leaf0*(1.-dot(b.xyz,vec3(.88)))+l*.88*(warm*b.x+silver*b.y+amethyst*b.z);
}
float contactGlow(vec3 p){
  float glow=0.;
  if(tracks[0].w>0. && distance(p,tracks[0].xyz)<(tracks[0].w>3.?100.:16.)){
    vec3 head=tracks[0].xyz;
    for(int i=0;i<8;i++){
      vec4 a=tracks[i];
      if(a.w<=0.)break;
      // Swept capsules avoid isolated discs when the VTOL accelerates.
      vec3 along=a.xyz-head;
      float u=clamp(dot(p.xz-head.xz,along.xz)/max(.01,dot(along.xz,along.xz)),0.,1.);
      vec3 delta=p-(head+along*u);
      head=a.xyz;
      float d=length(delta.xz)/max(.1,a.w);
      float vertical=1.-smoothstep(a.w*.69,a.w*1.92,abs(delta.y));
      float age=max(0.,float(i)-1.+u);
      glow=max(glow,vertical*(1.-smoothstep(.09,1.,d))*(1.-age*.128));
    }
  }
  return glow;
}
#endif
