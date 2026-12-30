varying vec3 pos;
varying vec3 N;
varying vec2 atlasUV;
varying vec3 plantData;
varying float picked;
#if defined(AETHER) && defined(STAND)
varying vec3 overhead;
#endif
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
    #if defined(AETHER) && defined(STAND)
      sampleColor=mix(sampleColor,texture2D(atlas,overhead.xy),overhead.z);
    #endif
    #ifdef TREE
      vec3 trunk=texture2D(bark,vec2(atlasUV.x,-atlasUV.y)).rgb*.79;
      if(atlasUV.y<0.){
        #ifdef AETHER
        float barkValue=dot(trunk,vec3(.37,.51,.12));
        float fiber=sin(62.83*atlasUV.x+4.8*trunk.r+2.1*sin(atlasUV.y*1.8));
        base=mix(vec3(.53,.38,.49),vec3(1.12,1.,.92),smoothstep(.17,.41,barkValue+.043*fiber))*barkValue;
        base+=vec3(.15,.23,.23)*smoothstep(.94,1.,fiber)*trunk.g;
      }else if(atlasUV.y>1.){
        float v=atlasUV.y-2.;
        float rib=pow(abs(cos(25.13274*atlasUV.x+v)),8.);
        float tip=sin(3.14159*v);
        float cells=textureLod(grain,atlasUV*vec2(81.,44.)/256.,0.).r;
        float skin=sat((tip-.18)*1.1+.23*(cells-.5)+.22*trunk.g-.48*rib);
        base=mix(vec3(.22,.055,.10),mix(vec3(1.09,.41,.089),vec3(1.25,.83,.28),seed),skin);
        base*=.87+.23*cells;
        lit=.48+.46*lit;
        #else
        base=trunk;
        #endif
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
    #ifdef AETHER
      // A silver grazing edge, warm transmitted light and cooler shadows
      // keep the mineral colours readable against the cloud layer.
      vec3 variation=mix(vec3(.73,.89,.98),vec3(1.16,1.03,.8),seed);
      float tone=.71+.28*fract(13.14*seed);
      #ifdef STAND
        tone*=.87;
      #endif
      base*=variation*tone;
      #ifndef STAND
        #ifdef TREE
        if(atlasUV.y>0. && atlasUV.y<1.)
        #endif
        {
          vec3 view=normalize(eye-pos);
          float edge=1.-abs(dot(view,n));
          float through=pow(max(0.,dot(-view,sun)),3.);
          base*=vec3(1.)+vec3(.15,.22,.22)*edge*edge+vec3(.4,.31,.13)*through;
        }
      #endif
    #elif defined(STAND) || defined(TREE)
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
