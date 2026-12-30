varying vec3 pos;
varying vec3 N;
varying vec2 atlasUV;
varying vec3 plantData;
varying float picked;
#ifdef AETHER
flat varying vec3 organism;
#endif
#if defined(AETHER) && defined(STAND)
varying vec4 overhead;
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
  vec3 emission=vec3(0.);
  float opacity=1.;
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
    #ifdef AETHER
    float mineral,crack;
    vec3 stone=strata(pos,base,mineral,crack);
    float faceUV=fract(atlasUV.x);
    float distEdge=min(faceUV,1.-faceUV);
    float footprint=min(.28,fwidth(atlasUV.x));
    float bevel=1.-smoothstep(.006,.027+footprint,distEdge);
    float spire=atlasUV.y;
    base=mix(base,stone,.73);
    if(atlasUV.x>3.5){
      vec3 view=normalize(eye-pos);
      float facet=pow(1.-sat(abs(dot(view,n))),2.);
      float reflection=sat(dot(reflect(-view,n),sun));
      float inc=.57*lichen.r+.43*lichen.g;
      float cut=smoothstep(.69,.95,spire+.22*(inc-.46));
      float axis=smoothstep(.03,.85,spire);
      float inclusion=sin(spire*41.+7.*inc);
      float glass=sat(.51*axis+.24*cut+.24*inc+.19*facet+.075*inclusion);
      float core=1.-smoothstep(.06,.44,abs(faceUV-.44-.24*inc));
      vec3 dark=vec3(.037,.135,.22), middle=vec3(.05,.74,.72);
      if(seed>.74){
        dark=vec3(.19,.071,.14);middle=vec3(1.12,.42,.095);
      }else if(seed<.24){
        dark=vec3(.075,.032,.24);middle=vec3(.365,.298,.97);
      }
      base=mix(dark,middle,smoothstep(.08,.77,glass));
      base=mix(base,vec3(.95,1.18,1.18),smoothstep(.69,1.06,glass)*.91);
      base*=.57+.56*inc+.27*facet+.18*core;
      base+=vec3(.06,.081,.105)*smoothstep(.75,.94,inc+.07*inclusion);
      base*=mix(.72,1.,smoothstep(.09,.53,spire));
      base+=vec3(.34,.55,.62)*bevel*(1.-smoothstep(.044,.18,footprint))*axis;
      base+=(.56*pow(reflection,12.)+1.6*pow(reflection,77.))*solar();
      lit=.17+.68*abs(dot(n,sun))+.15*cut;
      ao=.61+.54*axis;
    }else if(atlasUV.x>1.5){
      float weathering=smoothstep(.39,.95,n.y+.17*lichen.g);
      base=mix(base*vec3(.53,.69,.87),base*vec3(.99,1.,1.06),weathering);
      base+=vec3(.19,.21,.23)*bevel*(1.-smoothstep(.04,.19,footprint))*(.31+.63*lichen.g);
      ao=.42+.64*sat(spire);
    }
    #endif
  #else
    #ifdef AETHER
    vec4 eco=habitat(organism.xy);
    vec3 glow=radiance(eco);
    float pulse=.81+.19*sin(clockTime*1.52+seed*51.-up*5.);
    #endif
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
        if(organism.z==4.)base*=vec3(.36,.4,.46);
        emission=glow*darkness*pulse*smoothstep(.958,1.,fiber)*(.12+.44*seed)*smoothstep(.16,.39,barkValue);
      }else if(atlasUV.y>1.){
        float v=atlasUV.y-2.;
        float rib=pow(abs(cos(25.13274*atlasUV.x+v)),8.);
        float tip=sin(3.14159*v);
        float cells=textureLod(grain,atlasUV*vec2(81.,44.)/256.,0.).r;
        float skin=sat((tip-.18)*1.1+.23*(cells-.5)+.22*trunk.g-.48*rib);
        base=mix(vec3(.22,.055,.10),mix(vec3(1.09,.41,.089),vec3(1.25,.83,.28),seed),skin);
        base*=.87+.23*cells;
        lit=.48+.46*lit;
        emission=mix(vec3(1.,.36,.054),glow,.24)*skin*pulse*1.68*darkness;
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
      #if defined(HERBS) && defined(AETHER)
      if(organism.z>4.5){
        float tag=floor(atlasUV.x);
        float u=fract(atlasUV.x), v=atlasUV.y;
        float vein=pow(abs(cos(15.708*u+v*.48)),10.);
        vec3 phosphor=organism.z==5.?mix(vec3(.064,.84,.94),vec3(.74,.23,1.),seed):mix(glow,vec3(1.,.61,.29),.16);
        float power=0.;
        base=vec3(.09,.19,.21);
        if(tag==14.){
          float fringe=smoothstep(.38,.49,abs(u-.5));
          float angle=1.-sat(abs(dot(normalize(eye-pos),n)));
          float flutes=pow(.5+.5*cos(38.*u+v*2.),6.);
          float edge=sat(.27*flutes+fringe+.54*angle*angle+.25*vein);
          vec3 prism=mix(vec3(.08,.72,.78),vec3(.85,.63,1.),sat(v+.26*angle-.21*seed));
          base=mix(prism,vec3(1.12,1.28,1.34),edge);
          opacity=.37+.58*edge;
          power=(.14+.58*edge)*v;
          phosphor=prism;
        }else if(tag==2.){
          // Concentric growth rings and a luminous lip on each shelf.
          float ring=cos(v*22.+.67*sin(13.*u));
          base=mix(vec3(.15,.096,.24),phosphor,.38+.14*ring+.17*v);
          power=.23+.08*ring+.74*smoothstep(.73,.99,v);
        }else if(tag==4.){
          base*=.74+.28*vein;
          power=.048+.15*vein;
        }else if(tag==6.){
          base=mix(vec3(.98,.41,.22),phosphor,.22+.72*v);
          power=.36+.33*vein+.7*smoothstep(.74,1.,v);
        }else if(tag==8.){
          float radius=length(vec2(u,v)-.5)*2.;
          cut=radius>.59;
          power=(1.-smoothstep(.14,.94,radius))*(.64+.75*pulse)*(1.-smoothstep(28.,52.,dist));
          phosphor=pos.y< -30.?vec3(.56,.74,1.):glow;
          base=vec3(0.);
        }else if(tag==10.){
          base=pigment(vec3(.12,.38,.29),eco,seed)*(.6+.36*v+.24*vein);
          power=.14*v+.22*v*vein;
        }else{
          base=vec3(1.,.8,.38);
          phosphor=mix(phosphor,vec3(1.,.89,.46),.68);
          power=1.66;
        }
        emission=phosphor*power*pulse*darkness;
        lit=.31+.59*abs(dot(sun,n));
      }else
      #endif
      {
      if(sampleColor.a<mix(.41,.155,smoothstep(24.,826.,dist)))cut=true;
      base=sampleColor.rgb/max(.54,sampleColor.a);
      #ifdef STAND
        lit=.37+.24*dot(n,sun)+.34*sun.y;
        ao=.46+.46*up;
      #else
        lit=.34+.41*sun.y+.25*abs(dot(n,sun));
        ao=.45+.63*sat(up);
      #endif
      }
    #endif
    #ifdef AETHER
      #ifdef TREE
      if(atlasUV.y>=0. && atlasUV.y<=1.){
        base=pigment(base,eco,seed);
        float rim=smoothstep(.69,.97,fract(atlasUV.x*4.));
        emission=glow*darkness*pulse*(.024+rim*.34)*(.28+.78*seed);
      }
      #elif defined(STAND)
        base=pigment(base,eco,seed);
        emission=glow*darkness*(.019+.071*seed)*sat(up+.12);
        // Keep the warm lanterns visible on distant baked silhouettes.
        if(organism.z==3.){
          // Only the amber pods have R > G > B in the baked image. Retain
          // fractional coverage as they shrink below a pixel in the mipmaps.
          vec2 amber=sampleColor.rg-sampleColor.gb;
          float pods=sat(2.95*min(amber.x,amber.y))*darkness*(1.-smoothstep(185.,493.,dist));
          if(pods>.075)cut=false;
          // Match the projected area of the real hanging pods at the
          // handoff, then compensate gradually for subpixel coverage.
          emission+=vec3(1.,.53,.12)*pods*mix(.55,1.,overhead.w);
        }
      #else
      if(organism.z<4.5){
        base=pigment(base,eco,seed);
        float contact=darkness>.001?contactGlow(pos):0.;
        float frost=eco.y*pow(1.-sat(abs(dot(normalize(eye-pos),n))),2.);
        base+=vec3(.48,.72,.93)*frost;
        float meadow=max(0.,1.-dot(eco,vec4(1.)));
        base=mix(base,vec3(.74,.91,.90),sat(up)*meadow*(.08+.29*seed));
        float dots=smoothstep(.71,.96,seed)*smoothstep(.48,.98,up);
        emission=glow*darkness*(pulse*dots*(.41+.31*eco.w)+contact*(.21+.88*sat(up)));
      }
      #endif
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
  #if defined(AETHER) && defined(STONE)
  if(atlasUV.x>3.5)color+=base*(.096+(.46+.28*sin(clockTime*1.6+seed*43.-atlasUV.y*4.))*darkness)*smoothstep(.16,.88,atlasUV.y);
  #endif
  if(picked>.5 && mirrorPass<.5)color+=vec3(.94,.43,.06)*(.23+.45*pow(1.-abs(dot(n,normalize(eye-pos))),3.));
  gl_FragColor=vec4(atmosphere(color+emission,pos),opacity);
}
