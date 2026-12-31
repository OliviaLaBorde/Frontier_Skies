uniform sampler2D lumenTex;
uniform float lumenProbes;
uniform float lumenSpill;
// Last 128 rows contain 48 horizontal slices of the nearby cave, 32 per row.
vec2 glowSlice(float y){
  return 64.*vec2(mod(y,32.),floor(y/32.));
}
vec3 spill(vec3 p){
  vec3 v=clamp(p-caveOrigin.xyz,vec3(0.),vec3(63.,47.,63.));
  vec2 size=vec2(textureSize(lumenTex,0));
  vec2 bias=v.xz+.5+vec2(0.,size.y-128.);
  vec4 tint=mix(textureLod(lumenTex,(bias+glowSlice(floor(v.y)))/size,0.),
    textureLod(lumenTex,(bias+glowSlice(ceil(v.y)))/size,0.),fract(v.y));
  return tint.rgb;
}
uniform vec4 lumenFace;
uniform float styleShift;
uniform vec4 mixA;
uniform vec4 mixB;
uniform vec3 mixStyle;

vec2 sliceUV(float y){
  return 8.*vec2(mod(y,4.),floor(y*.25));
}
// Two texels identify an exact brick and its slice tile. Empty keys terminate
// probing. The two bilinear samples share their faces with neighbouring bricks.
vec4 luminousPaint(vec3 p,out vec3 extra,out vec3 traits){
  extra=vec3(0.);
  traits=vec3(1.);
  ivec3 cell=ivec3(floor(p/3.5))+ivec3(1024);
  int key=(cell.x*7381 ^ cell.y*19391 ^ cell.z*8347)&32767;
  for(int i=0;i<int(lumenProbes);i++){
    int k=(key+i)&32767;
    ivec2 at=ivec2((k&1023)*2,k>>10);
    ivec4 b=ivec4(texelFetch(lumenTex,at+ivec2(1,0),0)*255.+.5);
    if(b.w==0)break;
    if(b.x*256+b.y!=cell.z)continue;
    ivec4 a=ivec4(texelFetch(lumenTex,at,0)*255.+.5);
    if(a.x*256+a.y!=cell.x || a.z*256+a.w!=cell.y)continue;
    vec3 f=fract(p/3.5)*7.;
    vec2 xy=vec2(float(b.z&63)*32.,float(b.w+1)*16.)+f.xz+.5;
    vec2 size=vec2(textureSize(lumenTex,0));
    if(b.z>=128){
      vec2 styleOrigin=xy+vec2(0.,styleShift);
      vec4 styleSample=mix(textureLod(lumenTex,(styleOrigin+sliceUV(floor(f.y)))/size,0.),
        textureLod(lumenTex,(styleOrigin+sliceUV(floor(f.y)+1.))/size,0.),fract(f.y));
      traits=clamp(styleSample.rgb*2.55/max(.0001,styleSample.a),0.,2.);
    }
    if(b.z>=64){
      vec2 other=vec2(xy.x,size.y-128.-float(b.w)*16.+f.z+.5);
      extra=mix(textureLod(lumenTex,(other+sliceUV(floor(f.y)))/size,0.).rgb,
        textureLod(lumenTex,(other+sliceUV(floor(f.y)+1.))/size,0.).rgb,fract(f.y));
    }
    return mix(textureLod(lumenTex,(xy+sliceUV(floor(f.y)))/size,0.),
      textureLod(lumenTex,(xy+sliceUV(floor(f.y)+1.))/size,0.),fract(f.y));
  }
  return vec4(0.);
}

float lumenStamp(vec3 p){
  vec3 q=p-vec3(brushStart.x,brushLevels.x,brushStart.y);
  vec3 line=vec3(brushEnd.x-brushStart.x,brushLevels.y-brushLevels.x,brushEnd.y-brushStart.y);
  q-=line*sat(dot(q,line)/max(.0001,dot(line,line)));
  float radial=mix(length(q),max(max(abs(q.x),abs(q.y)),abs(q.z)),brushEnd.w);
  return max(radial/brushStart.z,abs(dot(q,lumenFace.xyz))/min(.85,.5+.08*brushStart.z));
}

// Interpolate the seeded noise with a smooth slope across lattice edges.
vec4 pigmentNoise(vec2 p){
  vec2 t=fract(p);
  return textureLod(grain,(floor(p)+t*t*(3.-2.*t)+.5)/256.,0.);
}

// Sparse colonies of lights. Position, survival, radius and brightness
// stay fixed to stone, even as the player moves or the light pulses.
float sparks(vec3 cells,float cover,float detail,float density){
  vec3 id=floor(cells);
  vec4 seed=textureLod(grain,(id.xz+id.y*vec2(59.,17.)+.5)/256.,0.);
  vec3 offset=fract(cells)-(.15+.7*seed.rgb);
  float size=fract(dot(seed.rgb,vec3(37.2,15.4,21.1)));
  float power=fract(dot(seed.rgb,vec3(13.1,57.4,47.9)));
  float d2=dot(offset,offset)*mix(1.6,.73,size);
  float gate=density<=0.?0.:smoothstep(seed.w-.05,seed.w+.05,cover*density);
  float light=(exp(-d2*49.)*3.1+.31*exp(-d2*17.))*(.32+1.33*power*power);
  return mix(.042*cover,light*gate,detail);
}

// A warped primary strand with narrower rootlets and pearl-like spore sacs.
vec3 sporeLace(vec2 uv,vec3 p,vec2 warp,float detail,float footprint,float density){
  vec2 q=uv*1.34+warp*.94;
  vec4 trunk=pigmentNoise(q);
  vec4 tip=pigmentNoise(q*2.85+trunk.gb*1.45);
  vec4 hair=pigmentNoise(q*6.4+tip.bg);
  float stem=abs(trunk.r+.22*tip.r+.05*hair.a-.63);
  float twig=abs(tip.g+.18*hair.b-.58);
  float root=abs(hair.g-.49);
  float aa=min(.05,footprint*1.1);
  float mainLine=1.-smoothstep(.004,.024+aa,stem);
  float split=(1.-smoothstep(.001,.036+aa,twig))*(1.-smoothstep(.04,.21,stem));
  float fringe=(1.-smoothstep(.002,.065,root))*(1.-smoothstep(.01,.105,twig));
  float halo=exp(-stem*15.);
  float knots=sparks(p*4.2+vec3(14.8,3.1,44.4),.75,detail,density)*(.08+halo*1.9);
  vec3 body=vec3(.29,.91,.038)*(.058+.36*halo+.33*split+.32*fringe*detail*halo);
  return body+vec3(.76,1.,.26)*(mainLine+.69*split)*detail+vec3(1.,.94,.52)*knots;
}

// Angular boundaries between differently lit shards, with smaller hairline chips.
// Intersect the surface with a 3D cell field so steep walls and overhangs
// reveal sections of the same crystals. Skip sites too far to affect a seam.
vec3 riftGlass(vec3 world,vec2 uv,vec2 warp,float detail,float footprint){
  vec4 flaws=pigmentNoise(uv*2.13+warp);
  vec3 p=vec3(dot(world,vec3(.8,.36,-.48)),dot(world,vec3(0.,.8,.6)),
    dot(world,vec3(.6,-.48,.64)))*1.35+vec3(warp,.5)*.29+flaws.rgb*.044;
  vec3 cell=floor(p),f=fract(p);
  float first=8.,second=8.,third=8.,facet=0.;
  for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec3 o=vec3(float(i),float(j),float(k));
    vec3 bound=max(abs(o+.5-f)-.31,vec3(0.));
    if(dot(bound,bound)>1.44)continue;
    vec3 id=cell+o;
    vec4 seed=textureLod(grain,(id.xz+id.y*vec2(37.,71.)+.5)/256.,0.);
    vec3 d=o+.19+.62*seed.xyz-f;
    float d2=dot(d,d);
    if(d2<first){third=second;second=first;first=d2;facet=seed.w;}
    else if(d2<second){third=second;second=d2;}
    else third=min(third,d2);
  }
  float gap=sqrt(second)-sqrt(first);
  float width=.023+min(.08,1.72*footprint);
  float seam=(1.-smoothstep(.002,width,gap))*.023/width;
  float rim=exp(-gap*19.);
  float crack=1.-smoothstep(0.,width*.85,sqrt(third)-sqrt(second));
  float trace=crack*exp(-gap*5.)*smoothstep(.25,.85,flaws.b);
  float heat=.055+.945*smoothstep(.22,.78,flaws.a*.68+warp.g*.32);
  return vec3(.027,.23,.86)*(.13+.53*facet*facet+.68*rim*heat)+
    vec3(.08,.69,1.)*(.5*rim*heat+trace*detail)+vec3(.69,.96,1.)*(2.16*seam*heat*detail);
}

vec3 veilNebula(vec2 uv,vec3 p,float detail,float density){
  vec2 q=vec2(uv.x-.56*uv.y,uv.y+.39*uv.x)*vec2(.48,.86);
  vec4 swirl=pigmentNoise(q+vec2(7.3,4.9)+dot(p,vec3(-.39,-.53,.88))*.52);
  q+=.94*swirl.rg;
  vec4 fog=pigmentNoise(q*1.78);
  vec4 curl=pigmentNoise(q*4.2+fog.ba*1.62);
  vec4 dust=pigmentNoise(q*10.3+curl.rg*1.42);
  float gas=.53*fog.r+.25*curl.a+.15*dust.g+.07*swirl.g;
  float edge=abs(gas-.55);
  float plume=exp(-edge*9.);
  float wisp=exp(-edge*44.)*detail;
  vec3 cloud=mix(vec3(.065,.13,1.),vec3(1.,.065,.48),smoothstep(.24,.78,swirl.b*.74+curl.g*.26));
  float stars=sparks(p*5.7+vec3(38.1,35.3,55.4),.13+.38*plume,detail,density);
  return cloud*(.07+.79*plume+.23*gas)+vec3(.87,.49,1.)*(.53*wisp+.34*plume*plume)
    +vec3(1.,.87,.64)*stars*1.48;
}

// Pigment follows world-space stone relief even on vertical faces.
vec3 colony(vec4 ink,vec3 extra,vec3 p,vec3 rock,vec3 plates,float footprint,float shade,float density){
  vec2 uv=vec2(dot(p,vec3(.83,.29,.54)),dot(p,vec3(-.43,.91,.36)));
  float growth=textureLod(grain,(uv*1.63+plates.rg*1.4)/256.,0.).r;
  float fuzz=textureLod(grain,(uv*6.2+rock.rg*1.8)/256.,max(0.,log2(max(.001,footprint*6.2)))).r;
  float live=smoothstep(.17,.71,growth*.52+fuzz*.26+rock.g*.51);
  float pulse=.89+.11*sin(clockTime*.88+growth*2.9+dot(p,vec3(.7,.53,.2)));
  float detail=1.-smoothstep(.012,.083,footprint);
  vec3 color=vec3(0.);
  if(ink.r+ink.g>0.){
    vec2 patchiness=pigmentNoise(uv*.84+plates.rg*.51).gb;
    if(ink.r>0.){
      float lush=smoothstep(.24,.76,patchiness.x*.69+growth*.31);
      float dew=sparks(p*6.3+plates.rgb*1.2,.14+.64*lush,detail,density);
      color+=ink.r*(vec3(.028,.94,.74)*(.055+.57*live*live+.5*dew)+vec3(.32,.67,1.)*dew*live);
    }
    if(ink.g>0.){
      float sky=smoothstep(.21,.77,patchiness.y*.76+fuzz*.24);
      float star=sparks(p*5.85+plates.bgr*.94+vec3(7.3,11.7,21.1),.13+.58*sky,detail,density);
      color+=ink.g*(vec3(.49,.15,1.)*(.084+.41*live+star)+vec3(.63,.84,1.)*star*star);
    }
  }
  if(ink.b>0.){
    float vein=abs(sin(uv.y*5.4+uv.x*1.85+growth*6.4+rock.r*4.));
    float thread=mix(.15,1.-smoothstep(.016,.21,vein),detail);
    color+=ink.b*(vec3(1.,.29,.038)*(.115+.35*live+.54*exp(-vein*3.))+vec3(1.,.79,.22)*thread);
  }
  if(ink.a>0.){
    float net=abs(growth+.34*fuzz-.61);
    float coral=1.-smoothstep(.008,.064+min(.06,footprint),net);
    color+=ink.a*(vec3(1.,.066,.3)*(.13+.45*live+coral*.63)+vec3(1.,.36,.29)*coral*live);
  }
  if(extra.r+extra.g>0.){
    vec2 warp=pigmentNoise(vec2(dot(p,vec3(-.39,-.53,.88)),uv.y)*.84+uv*.25).rg;
    if(extra.r>0.)color+=extra.r*sporeLace(uv,p,warp,detail,footprint,density);
    if(extra.g>0.)color+=extra.g*riftGlass(p,uv,warp,detail,footprint);
  }
  if(extra.b>0.)color+=extra.b*veilNebula(uv,p,detail,density);
  return color*(.48+.52*live)*pulse*mix(.44,1.12,shade);
}
