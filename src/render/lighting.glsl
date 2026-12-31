#ifdef SURVEY
uniform vec4 lakeZones[4];
uniform float worldTint;
#endif
#ifdef AETHER
bool basin(vec2 coord){
  #ifdef SURVEY
  for(int i=0;i<4;i++){
    vec2 v=coord-lakeZones[i].xy;
    if(dot(v,v)<lakeZones[i].z)return true;
  }
  return false;
  #else
  return length(coord)<940. || length(coord-vec2(1120.,-693.))<260.;
  #endif
}
#endif
uniform vec4 beacon;
uniform vec3 sweep;
uniform vec4 skyState; // Overcast, precipitation, ground fog, surface wetness
uniform vec4 breeze; // velocity and accumulated displacement in the XZ plane
uniform vec3 sunDisk;
uniform float twilight;
uniform float maskFade;
uniform sampler2D priorField;
uniform vec4 workLights[32];
uniform vec4 workColors[32];
uniform vec4 workAxes[32];
uniform vec4 workSpans[32];
uniform sampler2D lampDepth;
uniform vec4 workBounds[16];
uniform vec4 hazeSlots[2];
uniform float litSite;
uniform vec3 eye;
uniform vec3 sun;
uniform float darkness;
uniform vec3 moon;
uniform vec3 lampOrigin;
uniform vec3 lampAxis;
uniform float lampReach;
uniform float downlight;
uniform float clockTime;
uniform float mirrorPass;
uniform sampler2D grain;
uniform sampler2D field;
uniform sampler2D shadowMap;
uniform mat4 lightVP;
uniform vec3 lightCenter;
uniform float shadowRadius;
uniform float shadowOffset;
float sat(float x){return clamp(x,0.,1.);}
uniform vec4 caveOrigin;
uniform vec4 caveEye;
#ifdef CAVERN
uniform highp sampler3D caveMap;
// R indirect daylight, G open to rain, B rock, A direct sun through openings.
vec4 rockSample(vec3 p){
  return textureLod(caveMap,((p-caveOrigin.xyz).xzy+.5)/vec3(64.,64.,48.),0.);
}
float gridWeight(vec3 p){
  vec3 d=abs(p-caveOrigin.xyz-vec3(32.,24.,32.));
  return caveOrigin.w*(1.-smoothstep(16.,22.,max(d.y,max(d.x,d.z)-8.)));
}
vec4 daylight(vec3 p,vec3 n,float deep){
  vec4 exterior=vec4(1.,1.,0.,1.);
  float w=gridWeight(p);
  if(w<.001)return exterior*(1.-deep);
  vec4 probe=rockSample(p+n*.64);
  float inside=sat(1.-probe.b);
  vec4 result=vec4(probe.rg,0.,probe.a)/max(.5,inside);
  return mix(exterior*(1.-deep),clamp(result,0.,1.),w);
}
float fixtureVisibility(vec3 p,vec3 ray,float d){
  float weight=gridWeight(p);
  if(weight<=0.||d<1.5)return 1.;
  float wall=0.;
  for(int i=1;i<=5;i++){
    wall=max(wall,rockSample(p+ray*(float(i)/6.)).b);
  }
  return 1.-weight*smoothstep(.50,.92,wall);
}
#endif
float noise2(vec2 p){return texture2D(grain,p/256.).r;}
vec4 land(vec3 p){vec2 coord=p.xz/4100.+.5;vec4 current=texture2D(field,coord);if(maskFade<1.)current.a=mix(texture2D(priorField,coord).a,current.a,maskFade);return current;}
float noon(){return smoothstep(.025,.55,sunDisk.y);}
vec3 solar(){return mix(vec3(1.32,.70,.38),vec3(1.08,1.015,.89),noon())*(1.-skyState.x*.88);}
vec3 horizon(vec3 d){
  float a=sat(dot(d,sun));
  vec3 haze=mix(vec3(.94,.64,.48),vec3(.735,.825,.86),noon())+vec3(.21,.152,.09)*pow(a,6.);
  #ifdef SURVEY
  haze*=mix(vec3(.79,1.04,1.12),vec3(1.19,.89,.965),.5+.5*worldTint);
  #endif
  return haze;
}
// Keep emissive flight instruments independent of lunar exposure.
vec3 exposureTint(){
  return mix(vec3(1.,1.,1.)-vec3(.085,.035,-.022)*skyState.x,vec3(.137,.185,.268)*(1.-.25*skyState.x),darkness);
}
vec3 beam(vec3 p,vec3 n){
  vec3 offset=p-lampOrigin;
  float d=length(offset);
  if(d>=lampReach)return vec3(0.);
  vec3 dir=offset/max(.001,d);
  float a=dot(lampAxis,dir);
  float facing=.4+.6*sat(dot(n,-dir));
  float u=d/lampReach;
  float shape=.35*smoothstep(.77,.98,a)+.65*smoothstep(.928,.997,a);
  float center=shape*(1.-smoothstep(.38,1.,u))/(1.+u*u*2.75);
  float power=lampReach>100.?mix(1.36,2.24,smoothstep(.12,.48,u)):1.27;
  float flood=downlight*smoothstep(.57,.98,-dir.y)*(1.-smoothstep(9.,100.,d));
  return vec3(1.,.943,.842)*facing*(center*power+flood*1.22);
}
// Six 48 px faces per lamp. The first hit is stored in millimetres
// along the dominant axis. Compare first, then filter the four taps.
float lampTap(vec2 tile,vec2 coord,vec3 distances){
  vec2 uv=(tile+clamp(coord,vec2(.5),vec2(47.5)))/vec2(288.,1536.);
  vec4 plane=textureLod(lampDepth,uv,0.);
  float depth=dot(plane.rg,vec2(65.28,.255));
  float d=plane.b<.25?distances.x:(plane.b<.75?distances.y:distances.z);
  if(plane.a<.999)d=dot(distances.xz,plane.ba*(255./127.)-1.);
  return step(abs(d)-.045,depth);
}
float lampVisibility(int i,vec3 delta){
  vec3 v=abs(delta);
  float dist=max(.001,max(v.x,max(v.y,v.z)));
  vec3 d=v.x>=max(v.y,v.z)?delta:(v.y>=v.z?delta.yzx:delta.zxy);
  float face=v.x>=max(v.y,v.z)?0.:(v.y>=v.z?2.:4.);
  vec2 tile=48.*vec2(face+float(d.x<0.),float(i));
  vec2 uv=23.5+24.*d.yz/dist;
  vec2 a=floor(uv)+.5;
  vec2 w=fract(uv);
  vec3 z=delta;
  return mix(mix(lampTap(tile,a,z),lampTap(tile,a+vec2(1.,0.),z),w.x),
    mix(lampTap(tile,a+vec2(0.,1.),z),lampTap(tile,a+vec2(1.),z),w.x),w.y);
}
vec3 lampEnergy(int i){
  vec4 c=workColors[i];
  float pulse=c.w<0.?.08+1.42*pow(.5+.5*cos(clockTime*3.7),6.):1.;
  return c.rgb*abs(c.w)*pulse;
}
vec3 fixtureLight(int i,vec3 p,vec3 n,vec3 reflected,float gloss,bool clearPage){
  vec4 source=workLights[i];
  vec3 ray=source.xyz-p;
  float q=dot(ray,ray);
  float r2=source.w*source.w;
  if(source.w<.1||q>r2)return vec3(0.);
  // Approximate a linear diffuser by the nearest point on its luminous
  // segment. Keep the single visibility test at the physical centre.
  vec4 span=workSpans[i];
  vec3 closest=ray;
  closest.xz-=span.xy*clamp(dot(ray.xz,span.xy),-span.z,span.z);
  float sq=dot(closest,closest);
  vec3 dir=closest*inversesqrt(max(sq,.001));
  vec4 axis=workAxes[i];
  float shoulder=axis.w==-1.?1.32:.32;
  float spread=mix(span.w,1.,smoothstep(axis.w,min(1.,axis.w+shoulder),-dot(dir,axis.xyz)));
  if(spread<=.001)return vec3(0.);
  float visibility=1.;
  if(!clearPage){
    visibility=lampVisibility(i,n*.047-ray);
    if(visibility<=0.)return vec3(0.);
  }
  #ifdef CAVERN
  visibility*=fixtureVisibility(p,ray,q);
  #endif
  float t=sq/r2;
  float shine=gloss*pow(sat(dot(reflected,dir)),24.);
  float strength=spread*visibility*(.24+.76*sat(dot(n,dir))+shine)*(1.-smoothstep(.08,1.,t))/(1.+14.*t);
  return lampEnergy(i)*strength;
}
vec3 fixtureHaze(int i,vec3 dir,float depth){
  vec4 source=workLights[i];
  if(source.w<.1)return vec3(0.);
  vec3 toward=source.xyz-eye;
  float t=dot(toward,dir);
  if(t<0.||t>min(64.,depth+.2))return vec3(0.);
  vec3 offset=toward-dir*t;
  float q=dot(offset,offset);
  if(q>12.)return vec3(0.);
  float extent=smoothstep(0.,1.2,t)*smoothstep(-.2,.45,depth-t);
  float fall=1.-smoothstep(22.,64.,t);
  float lens=.21*exp(-12.*q)+.09*exp(-2.*q);
  float haze=.052*exp(-.48*q)*smoothstep(-.1,1.,offset.y);
  float volume=darkness*(skyState.z*.76+skyState.y*.36);
  #ifdef CAVERN
  if(caveOrigin.w>.5&&caveEye.x>.06)volume=mix(volume,1.-rockSample(source.xyz-.5*offset).b,caveEye.x);
  #endif
  return lampEnergy(i)*.38*fall*extent*(lens+haze)*volume;
}
// Closest approach between the view ray and the two rotating shafts.
// Clamp to the visible segment so opaque geometry masks the haze.
vec3 shaft(vec3 dir,float depth){
  if(beacon.w<.001)return vec3(0.);
  vec3 origin=eye-beacon.xyz;
  float facing=dot(dir,sweep);
  float nearLamp=-dot(dir,origin);
  float t=clamp((dot(origin,sweep)*facing+nearLamp)/max(.0001,1.-facing*facing),0.,depth);
  vec3 hit=origin+dir*t;
  float along=dot(hit,sweep);
  float span=abs(along);
  float off=length(hit-sweep*along)/(1.2+.076*span);
  float radius=length(origin+dir*clamp(nearLamp,0.,depth));
  float glow=.42*exp(-.19*radius)+.18*exp(-.068*radius);
  float column=(1.-smoothstep(.06,1.,off))*(1.-smoothstep(2.,310.,span));
  column*=.31+skyState.z*.42+skyState.y*.25+.33*pow(abs(facing),6.);
  float distanceFade=exp(-max(.0,t)*(.00086+skyState.z*.003+skyState.y*.001));
  return vec3(.63,.92,1.)*beacon.w*(column+glow)*distanceFade;
}
vec3 siteLight(vec3 p,vec3 n,float gloss){
  vec3 pool=vec3(0.);
  if(beacon.w>.001){
    vec3 ray=p-beacon.xyz;
    float lengthwise=dot(ray,sweep);
    float dist=abs(lengthwise);
    float offset=length(ray-sweep*lengthwise);
    float lit=1.-smoothstep(.4,1.2,offset/(1.5+.076*dist));
    pool=vec3(.74,1.08,1.25)*beacon.w*lit*(1.-smoothstep(42.,310.,dist))*(.32+.68*sat(dot(-ray,n)/max(.1,dist)));
  }
  if(litSite<.5)return pool;
  // The moving cave probe volume must not switch on fixture output.
  // Only occlusion and outdoor illumination depend on its coverage.
  float power=.88+.12*darkness;
  #ifdef CAVERN
  if(beacon.w>.001&&gridWeight(p)>0.){
    pool*=mix(1.,rockSample(p+n*.42).g,gridWeight(p));
  }
  #endif
  vec3 localPool=vec3(0.);
  vec3 reflected=reflect(normalize(p-eye),n);
  for(int groupId=0;groupId<8;groupId++){
    int start=groupId*4;
    if(float(start)>=litSite)break;
    if(any(lessThan(p,workBounds[2*groupId].xyz))||any(greaterThan(p,workBounds[2*groupId+1].xyz)))continue;
    int emptyPages=int(workBounds[2*groupId].w);
    for(int j=0;j<4;j++)localPool+=fixtureLight(start+j,p,n,reflected,gloss,(emptyPages & (1 << j))!=0)*power;
  }
  // Gentle shoulder keeps the grain in bright surfaces under overlapping beams.
  float peak=max(localPool.r,max(localPool.g,localPool.b));
  return pool+localPool/(1.+.39*max(0.,peak-.48));
}
vec3 siteLight(vec3 p,vec3 n){return siteLight(p,n,0.);}
vec3 nightHorizon(vec3 dir){
  return vec3(.113,.171,.265)+vec3(.057,.085,.109)*pow(sat(dot(dir,moon)),5.);
}
vec3 weatherColor(){
  return mix(mix(vec3(.52,.6,.661),vec3(.785,.815,.825),skyState.z),vec3(.074,.112,.18),darkness);
}
vec3 atmosphere(vec3 col,vec3 p){
  vec3 ray=p-eye;
  float d=length(ray);
  vec3 dir=ray/max(.01,d);
  float low=exp(-max(0.,eye.y+p.y)*.00056);
  float optical=d*(.000115+low*.000324);
  vec3 mist=mix(vec3(.35,.502,.642),horizon(dir),sat(optical*.52+.36*pow(sat(dot(dir,sun)),5.)));
  mist=mix(mist,vec3(.69,.469,.41),.55*(1.-noon()));
  mist=mix(mist,nightHorizon(dir),darkness);
  float valley=exp(-max(0.,min(eye.y,p.y)-38.)*.006);
  float fog=d*(.00016*skyState.x+.00043*skyState.y+.00255*skyState.z*valley);
  float scud=1.-smoothstep(85.,390.,.5*(eye.y+p.y));
  fog+=d*skyState.z*scud*.001;
  mist=mix(mist,weatherColor(),sat(skyState.x*.62+skyState.z+.25*skyState.y));
  optical+=fog;
  optical+=smoothstep(2470.,5600.,d)*.87;
  // A small amount of light scatters back towards the pilot in the haze.
  if(lampReach>100. && darkness>0. && mirrorPass<.5 && downlight>0.){
    vec3 sampleRay=eye+dir*min(.8*d,68.)-lampOrigin;
    float cone=smoothstep(.935,1.,dot(normalize(sampleRay),lampAxis));
    col+=vec3(.104,.097,.085)*darkness*cone*smoothstep(8.,74.,d);
  }
  float underground=0.;
  #ifdef CAVERN
  if(caveOrigin.w>.5 && mirrorPass<.5){
    // Suppress valley fog for the sheltered part of the view ray only.
    underground=gridWeight(p)*(1.-rockSample(p-dir*.37).g);
    float tunnel=max(caveEye.x*(1.-smoothstep(14.,61.,d)),underground);
    optical=mix(optical,d*.0028,tunnel);
    mist=mix(mist,vec3(.076,.105,.134)*(.18+.82*caveEye.y),tunnel);

    if(caveEye.x>.06 && darkness<.99){
      // Integrate a short column of sunlit dust between the eye and rock.
      // The volume already encodes obstruction towards the current sun.
      float span=min(14.,d);
      float lit=0.;
      for(int i=0;i<9;i++){
        vec4 a=rockSample(eye+dir*(span*(float(i)+.5)/9.));
        lit+=a.a;
      }
      col+=solar()*lit*(span/9.)*.013*caveEye.x*(1.-darkness);
    }
    if(lampReach>0. && lampReach<100.){
      float scatter=smoothstep(.928,.999,dot(dir,lampAxis))*(1.-exp(-.058*d));
      col+=vec3(.047,.044,.039)*tunnel*scatter;
    }
  }
  #endif
  // No scattering pass in clear air. The lens and surface illumination
  // remain active independently of haze.
  bool scatterLights=darkness*(skyState.y+skyState.z)>.001;
  #ifdef CAVERN
  scatterLights=scatterLights||(caveOrigin.w>.5&&caveEye.x>.06);
  #endif
  if(litSite>.5&&mirrorPass<.5&&scatterLights){
    for(int j=0;j<8;j++){
      int i=int(hazeSlots[j/4][j%4]);
      if(i<0)break;
      col+=fixtureHaze(i,dir,d);
    }
  }
  return mix(mist,col,exp(-optical))+shaft(dir,d)*(1.-underground);
}
float shadowTap(vec2 uv,float depth) {
  vec2 rg=texture2D(shadowMap,uv).rg;
  return smoothstep(.00026,.00083,depth-dot(rg,vec2(1.,1./255.)));
}
float shadow(vec3 p,vec4 info){
  vec2 coord=(lightVP*vec4(p,1.)).xy*.5+.5;
  float nearWeight=1.-smoothstep(shadowRadius*(50./76.),shadowRadius,length(p-eye));
  
  float d=.5-dot(p-lightCenter,sun)/512.;
  vec2 e=vec2(shadowOffset,0.);
  float occluded=(shadowTap(coord+e.xy,d)+shadowTap(coord-e.xy,d)+shadowTap(coord+e.yx,d)+shadowTap(coord-e.yx,d))*.25;
  return (1.-.72*skyState.x)*mix(info.a,max(occluded,info.a*smoothstep(.2,.9,info.a)*.46),nearWeight);
}
float cloudShade(vec3 p) {
  vec2 uv=(p.xz-sun.xz*p.y/max(.2,sun.y))*.0019-breeze.zw*.0012;
  return .78+.22*smoothstep(.23,.62,noise2(uv+13.2)*.7+.3*noise2(uv*3.5));
}
