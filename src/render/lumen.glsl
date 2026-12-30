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
  return tint.r*vec3(.09,.81,.76)+tint.g*vec3(.58,.29,1.)+tint.b*vec3(1.,.39,.08)+tint.a*vec3(1.,.13,.37);
}
uniform vec4 lumenFace;

vec2 sliceUV(float y){
  return 8.*vec2(mod(y,4.),floor(y*.25));
}
// Two texels identify an exact brick and its slice tile. Empty keys terminate
// probing. The two bilinear samples share their faces with neighbouring bricks.
vec4 luminousPaint(vec3 p){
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
    vec2 xy=vec2(float(b.z)*32.,float(b.w+1)*16.)+f.xz+.5;
    vec2 size=vec2(textureSize(lumenTex,0));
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

// Pigment follows world-space stone relief even on vertical faces. Keep
// larger pools visible after the smallest luminous grains become subpixel.
vec3 colony(vec4 ink,vec3 p,vec3 rock,vec3 plates,float footprint,float shade){
  vec2 uv=vec2(dot(p,vec3(.83,.29,.54)),dot(p,vec3(-.43,.91,.36)));
  float growth=textureLod(grain,(uv*1.63+plates.rg*1.4)/256.,0.).r;
  float fuzz=textureLod(grain,(uv*6.2+rock.rg*1.8)/256.,max(0.,log2(max(.001,footprint*6.2)))).r;
  float live=smoothstep(.17,.71,growth*.52+fuzz*.26+rock.g*.51);
  float pulse=.89+.11*sin(clockTime*.88+growth*2.9+dot(p,vec3(.7,.53,.2)));
  float nearGrain=1.-smoothstep(.012,.083,footprint);
  vec3 cells=p*6.3+plates.rgb*1.2;
  vec3 id=floor(cells);
  vec4 seed=textureLod(grain,(id.xz+id.y*vec2(59.,17.)+.5)/256.,0.);
  vec3 offset=fract(cells)-(.24+.52*seed.rgb);
  float d2=dot(offset,offset);
  float speck=mix(.051,(exp(-d2*49.)*3.1+.31*exp(-d2*17.))*(.43+seed.w),nearGrain);
  float vein=abs(sin(uv.y*5.4+uv.x*1.85+growth*6.4+rock.r*4.));
  float thread=mix(.15,1.-smoothstep(.016,.21,vein),nearGrain);
  float net=abs(growth+.34*fuzz-.61);
  float coral=1.-smoothstep(.008,.064+min(.06,footprint),net);
  vec3 tide=vec3(.028,.94,.74)*(.055+.57*live*live+.5*speck)+vec3(.32,.67,1.)*speck*live;
  vec3 bloom=vec3(.49,.15,1.)*(.084+.41*live+speck)+vec3(.63,.84,1.)*speck*speck;
  vec3 amber=vec3(1.,.29,.038)*(.115+.35*live+.54*exp(-vein*3.))+vec3(1.,.79,.22)*thread;
  vec3 rose=vec3(1.,.066,.3)*(.13+.45*live+coral*.63)+vec3(1.,.36,.29)*coral*live;
  return (ink.r*tide+ink.g*bloom+ink.b*amber+ink.a*rose)*(.48+.52*live)*pulse*mix(.44,1.12,shade);
}
