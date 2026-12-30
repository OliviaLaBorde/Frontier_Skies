varying vec3 pos;
varying vec3 N;
varying vec2 atlasUV;
varying vec3 plantData;
varying float picked;
uniform sampler2D atlas;
uniform sampler2D bark;
uniform sampler2D cliffTex;
void main(){
  vec3 n=normalize(N);
  float seed=plantData.x;
  float up=plantData.y;
  float dist=plantData.z;
  vec3 base; bool cut=false;
  float ao=1.;
  float lit=sat(dot(sun,n));
  #ifdef STONE
    vec3 w=pow(abs(n),vec3(4.));
    w/=dot(w,vec3(1.));
    vec3 uvw=pos*.57;
    base=texture2D(cliffTex,uvw.xy).rgb*w.z+texture2D(cliffTex,uvw.zy).rgb*w.x+texture2D(cliffTex,uvw.xz).rgb*w.y;
    vec3 lichen=texture2D(cliffTex,uvw.xy*.29+uvw.z*.12).rgb;
    base=mix(base,vec3(dot(base,vec3(.3,.59,.11))),.42)*(.56+lichen*1.19);
    base*=vec3(.84,.91,.97)*(.73+seed*.48);
    float alpine=smoothstep(178.,330.,pos.y+lichen.g*27.);
    base=mix(base,vec3(.78,.84,.94)*dot(base,vec3(.3,.56,.14)),.72*alpine);
    float frost=smoothstep(311.,417.,pos.y+82.*(lichen.g-.42))*smoothstep(.48,.91,n.y);
    base=mix(base,vec3(.89,.92,.97),frost);
    lit=sat(lit+(lichen.g-.36)*.38);
    ao=.53+.47*smoothstep(-.16,.48,up);
  #else
    vec4 sampleColor=texture2D(atlas,atlasUV);
    #ifdef TREE
      vec3 trunk=texture2D(bark,vec2(atlasUV.x,-atlasUV.y)).rgb*.79;
      if(atlasUV.y<0.){
        base=trunk;
      }else{
        if(sampleColor.a<.36)cut=true;
        base=sampleColor.rgb/max(.54,sampleColor.a);
        lit=.23+.77*sat(dot(sun,n));
      }
      ao=.6+.42*up;
    #else
      if(sampleColor.a<mix(.41,.155,smoothstep(24.,826.,dist)))cut=true;
      base=sampleColor.rgb/max(.54,sampleColor.a);
      #ifdef STAND
        lit=.37+.24*dot(n,sun)+.34*sun.y;
        ao=.46+.46*up;
      #else
        lit=.34+.41*sun.y+.25*abs(dot(n,sun));
        ao=.45+.63*sat(up);
      #endif
    #endif
    #if defined(STAND) || defined(TREE)
      base*=mix(vec3(.69,.8,.84),vec3(1.06,1.,.76),seed);
      // Four crown families, from cool firs to lighter high-canopy pines.
      if(seed>=.25 && seed<.5)base*=vec3(1.18,1.07,.83);
      if(seed>=.5 && seed<.75)base*=vec3(.78,.96,1.17);
      if(seed>=.75)base*=vec3(1.21,1.16,.9);
      float exposed=smoothstep(154.,288.,pos.y+28.*(seed-.5));
      base=mix(base,vec3(.97,1.04,1.06)*dot(base,vec3(.26,.62,.12)),exposed*.53);
    #else
      base*=mix(vec3(.9,.97,.86),vec3(1.13,1.05,.92),seed);
    #endif
  #endif
  vec4 info=land(pos);
  float occlusion=shadow(pos,info);
  #ifdef STAND
    occlusion*=.39;
  #endif
  vec3 ambient=vec3(.54,.614,.718)*(.78+.22*noon());
  vec3 color=base*ao*(ambient+solar()*lit*(1.-occlusion*.81)*cloudShade(pos));
  // The mirrored camera is underwater. Submerged boulders otherwise
  // occlude the sky and appear as detached dark islands on the lake.
  if(cut || (mirrorPass>.5 && pos.y<0.)) discard;
  color=color*exposureTint()+base*(beam(pos,n)+siteLight(pos,n))*ao*1.2;
  if(picked>.5 && mirrorPass<.5)color+=vec3(.94,.43,.06)*(.23+.45*pow(1.-abs(dot(n,normalize(eye-pos))),3.));
  gl_FragColor=vec4(atmosphere(color,pos),1.);
}
