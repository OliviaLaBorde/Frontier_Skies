varying vec3 pos;
varying vec3 N;
varying float excavation;
varying float openCut;
#ifdef SURVEY
uniform vec4 portalMouths[2];
#endif

uniform sampler2D reliefTex;
uniform sampler2D paintIndex;
uniform sampler2D paintTex;
uniform vec4 paintLayout;
uniform float paintActive;
uniform vec3 ship;
uniform vec3 rotorState;
uniform sampler2D grassTex;
uniform sampler2D dirtTex;
uniform sampler2D sandTex;
uniform sampler2D cliffTex;
uniform sampler2D alpineTex;
vec3 cliff(vec3 p,vec3 w){
  return texture2D(cliffTex,p.zy).rgb*w.x+texture2D(cliffTex,p.xz).rgb*w.y+texture2D(cliffTex,p.xy).rgb*w.z;
}
void main(){
  
  vec4 mask=land(pos);
  vec2 uv=pos.xz;
  float h=pos.y;
  vec4 surface=texture2D(reliefTex,uv/4100.+.5);
  float inside=1.-smoothstep(2015.,2048.,max(abs(pos.x),abs(pos.z)));
  mask.gba*=inside;
  vec2 xz=surface.rg*2.-1.;
  vec3 detailed=vec3(xz.x,sqrt(max(.0,1.-dot(xz,xz))),xz.y);
  vec3 n=normalize(mix(N,detailed,.88*inside*surface.a*(1.-smoothstep(.0,.09,excavation))));
  #ifdef AETHER
  float reef=smoothstep(.994,1.,mask.g);
  mask.g*=1.-reef;
  float inverted=(1.-smoothstep(-.33,.04,N.y))*(1.-smoothstep(.02,.29,excavation));
  float exposed=max(inverted,1.-smoothstep(-94.,17.,h+14.*noise2(uv*.017)));
  n=normalize(mix(n,N,exposed));
  #endif
  if(brushStart.z>0. && brushStart.w<10. && mirrorPass<.5){
    float influence=1.-smoothstep(1.35,1.8,length(uv-brushStart.xy)/brushStart.z);
    n=normalize(mix(n,N,influence));
  }
  float dist=length(pos-eye);
  vec3 w=pow(abs(n),vec3(5.));
  w/=dot(w,vec3(1.));
  float broad=noise2(uv*.011)+.47*noise2(uv*.038)+.31*noise2(uv*.088);
  float fine=noise2(uv*1.2)*.36+noise2(uv*.29)*.64;
  float detail=(broad-.89)*.36+(fine-.5)*.29;
  // Fine grain colours the stone. Differentiating it as height makes
  // individual texels flash in glancing light as the camera moves.
  vec3 outcrop=cliff(pos*vec3(.042,.064,.042),w);
  vec3 rock=outcrop*(.55+cliff(pos*.25,w)*1.2);
  vec3 plates=cliff(pos*vec3(.006,.009,.006)+.3,w);
  rock*=.56+plates*1.13;
  rock=mix(rock,vec3(dot(rock,vec3(.32,.52,.16))),.57)*vec3(.785,.833,.905);
  vec3 gravel=texture2D(alpineTex,uv*.031).rgb;
  // Offset and rotate a second projection to break up tiling across clearings.
  vec2 drift=vec2(noise2(uv*.068),noise2(uv*.084+13.7));
  vec3 grass=texture2D(grassTex,uv*.32+.53*drift).rgb;
  vec2 swath=mat2(.8,-.6,.6,.8)*uv;
  grass=mix(grass,texture2D(grassTex,swath*.19+drift.yx*.75).rgb,.26+.37*drift.y);
  grass=mix(grass,gravel,.32*smoothstep(8.,112.,dist));
  grass*=mix(vec3(.86,.92,.64),vec3(1.33,1.18,.79),smoothstep(.44,1.26,broad));
  grass*=.64+gravel.g*.73;
  #ifdef AETHER
  // Islands carry short, waxy carpet growth between the tall grasses.
  float carpet=dot(grass,vec3(.28,.62,.10));
  float tuft=smoothstep(.38,.68,broad*.34+fine*.43);
  grass=carpet*mix(vec3(.49,.94,.86),vec3(1.19,1.12,.77),tuft);
  grass*=mix(vec3(1.),vec3(.61,.73,.89),mask.b);
  #endif
  #ifdef AETHER
  vec4 biome=habitat(uv+10.*(drift-.5));
  float turfValue=dot(grass,vec3(.31,.53,.16));
  vec3 basaltMix=mix(vec3(.44,.28,.31),vec3(1.29,.67,.276),smoothstep(.31,.68,drift.x*.62+fine*.38));
  grass=mix(grass,turfValue*basaltMix,biome.x);
  grass=mix(grass,vec3(1.17,1.23,1.25)*(.18+.68*gravel.r),biome.y);
  grass=mix(grass,vec3(.82,.52,.93)*turfValue,biome.z);
  grass=mix(grass,vec3(.31,.91,.68)*turfValue,biome.w);
  #endif
  vec3 soil=texture2D(dirtTex,uv*.35).rgb*vec3(1.02,.995,.92);
  vec3 sand=texture2D(sandTex,uv*.265).rgb*vec3(1.11,1.06,.95);
  #ifdef AETHER
  soil*=mix(vec3(1.),vec3(.56,.445,.54),biome.x);
  soil=mix(soil,vec3(1.,1.14,1.2)*gravel.g,biome.y);
  soil*=mix(vec3(1.),vec3(.68,.57,.94),biome.z);
  soil*=1.-biome.w*.55;
  #endif
  float steep=1.-n.y+detail*.38;
  float upland=smoothstep(130.,355.,h+detail*295.);
  float cliffMask=smoothstep(.077,.314,steep+upland*.16);
  // Keep the outcrop continuous with the actual cliff, even across mesh
  // LODs. Tilt and fault the beds in world space. Filter narrow seams
  // as soon as the footprint covers more than a few centimetres.
  float face=smoothstep(.097,.31,steep+upland*.057);
  float fold=noise2(vec2(dot(uv,vec2(.016,-.012)),h*.027)+drift*.23);
  float layer=dot(pos,vec3(.046,.231,-.085))+broad*1.77+plates.g*.87+fold*3.87+outcrop.g*.24;
  float fault=abs(fract(layer)-.5);
  float fracture=smoothstep(.41,.78,fold*.56+plates.g*.48+fine*.15);
  float seamFade=fracture*(1.-smoothstep(.035,.27,fwidth(layer)));
  float fissure=(1.-smoothstep(.008,.087,fault))*seamFade;
  float shelf=smoothstep(.14,.31,fault)*(1.-smoothstep(.33,.50,fault))*seamFade;
  vec3 stone=rock*mix(vec3(.82,.88,.97),vec3(1.14,1.08,.99),
    smoothstep(.28,.79,fold*.32+plates.g*.62+.19*noise2(vec2(layer*.59,3.8*plates.g))));
  stone*=1.-.24*fissure+.08*shelf;
  float layerBump=outcrop.g*.038+plates.g*.095-.02*fracture*(1.-smoothstep(.008,.11,fault));
  #ifdef AETHER
  float opal,joint;
  vec3 bedrock=strata(pos,rock,opal,joint);
  layerBump+=joint;
  float travertine=smoothstep(.57,.83,fine*.52+drift.y*.29+plates.r*.52);
  vec3 crust=mix(bedrock,vec3(1.21,1.17,1.08)*(.24+.65*gravel.r),travertine*.78);
  stone=mix(bedrock,crust,reef*smoothstep(.64,.96,n.y));
  face=max(face,reef);
  #endif
  vec3 terrainDx=dFdx(pos),terrainDy=dFdy(pos);
  vec3 txRock=cross(terrainDy,n),tyRock=cross(n,terrainDx);
  float area=dot(terrainDx,txRock);
  vec3 reliefGradient=txRock*dFdx(layerBump)+tyRock*dFdy(layerBump);
  // Softly limit normal deflection at steep seams and grazing angles.
  vec3 tilt=sign(area)*reliefGradient/max(.000004,abs(area));
  vec3 ledgeNormal=normalize(n-tilt*inversesqrt(1.+9.*dot(tilt,tilt)));
  // Concave pockets at the base of exposed rock collect loose gravel.
  float scree=(1.-smoothstep(.61,.79,surface.b+detail*.23))*smoothstep(56.,179.,h)
    *(1.-smoothstep(.14,.29,steep))*inside;
  float dirt=smoothstep(.135,.3,detail+.16*mask.g+.22*mask.b+.23*upland);
  vec3 base=mix(grass,soil,dirt);
  // Gravel lenses, a dark saturated strand and a broken drying line.
  float strand=h+.18*(fine-.5)+.09*(sand.r-.4);
  float swash=.078+.029*sin(clockTime*1.36+drift.x*5.)+.019*sin(clockTime*.87+uv.x*.31);
  float wetBank=1.-smoothstep(swash,.61+detail*.52,strand);
  float shingle=smoothstep(.45,.83,.59*drift.x+.28*drift.y+.31*fine+steep*.6);
  vec3 beachBase=mix(sand,mix(gravel,rock,.55),shingle*.85);
  beachBase*=mix(vec3(1.09,1.02,.93),vec3(.49,.57,.63),wetBank);
  base=mix(base,beachBase,1.-smoothstep(1.15,3.7,h+detail*8.));
  base=mix(base,mix(gravel*.81,rock,.45),scree*.87);
  base=mix(base,mix(rock,stone,face),max(cliffMask,face));
  float snowline=h+detail*149.+(plates.g-.39)*260.-n.x*42.+n.z*24.;
  float snow=smoothstep(284.,405.,snowline)*smoothstep( .305,.791,n.y+(plates.g-.41)*1.25+detail);
  snow*=smoothstep(.19,.58,n.y+detail*.41+plates.g*.19);
  base=mix(base,vec3(.972,.977,.998)*(.875+.145*fine),snow);
  // Keep the five finishes in the same light, fog, wetness and shadow pass.
  if(paintActive>.5 || (brushStart.w>=3. && brushStart.w<8.)){
    vec2 page=(uv+2048.)/16.;
    vec3 entry=texture2D(paintIndex,(floor(page)+.5)/256.).rgb;
    vec2 slot=floor(entry.rg*255.+.5);
    vec2 at=(slot*vec2(2.,1.)*paintLayout.w+fract(page)*paintLayout.z+.5)*paintLayout.xy;
    float valid=entry.b*step(max(abs(uv.x),abs(uv.y)),2047.99);
    vec4 ink=texture2D(paintTex,at)*valid;
    float stone=texture2D(paintTex,at+vec2(paintLayout.x*paintLayout.w,0.)).r*valid;
    float coverage=dot(ink,vec4(1.))+stone;
    vec3 turf=grass*vec3(.86,1.14,.82);
    vec3 path=soil*vec3(.92,.78,.66);
    vec3 beach=sand*vec3(1.14,1.07,.92);
    vec3 grit=mix(texture2D(sandTex,uv*.115).rgb,cliff(pos*.49,w),.32);
    grit=vec3(dot(grit,vec3(.3,.54,.16)))*vec3(.87,.92,.99)*(.69+.54*gravel.g);
    vec3 slate=rock*vec3(.69,.76,.85);
    #ifdef AETHER
    float velvet=.066+.96*carpet;
    turf=velvet*mix(vec3(.24,.84,.77),vec3(.66,1.21,.89),smoothstep(.26,.78,fine));
    path=dot(soil,vec3(.3,.54,.16))*vec3(1.52,.59,.42)+vec3(.13,.024,.011)*fine;
    beach=vec3(.87,.975,1.02)*(.035+.48*sand.g)+vec3(.062,.022,.054)*fine;
    grit*=mix(vec3(.49,.33,.94),vec3(.92,.58,.85),drift.y)*(.64+.96*rock.g);
    slate=bedrock*vec3(.73,.69,.87);
    #endif
    vec3 pigment=turf*ink.r+path*ink.g+beach*ink.b+grit*ink.a+slate*stone;
    base=mix(base,pigment/max(.001,coverage),sat(coverage+(fine-.5)*coverage*(1.-coverage)*.85));
    snow*=1.-sat(coverage);
    if(brushStart.w>=3. && brushStart.w<8. && mirrorPass<.5){
      vec2 line=brushEnd.xy-brushStart.xy;
      vec2 q=abs(uv-brushStart.xy-line*sat(dot(uv-brushStart.xy,line)/max(dot(line,line),.001)));
      float d=mix(length(q),max(q.x,q.y),brushEnd.w)/brushStart.z;
      vec3 preview=brushStart.w<3.5?turf:brushStart.w<4.5?path:brushStart.w<5.5?beach:brushStart.w<6.5?grit:slate;
      if(mixB.w>.5)preview=turf*mixA.r+path*mixA.g+beach*mixA.b+grit*mixA.a+slate*mixB.r;
      base=mix(base,preview,min(.42,lumenFace.w)*(1.-smoothstep(brushEnd.z,1.,d)));
    }
  }
  float depth=smoothstep(.0,.32,excavation);
  n=normalize(mix(n,ledgeNormal,face*(1.-snow)*(1.-depth)*.79));
  float seam=sin(1.8*h+pos.x*.23+pos.z*.12+6.*plates.r+2.1*rock.r+1.8*noise2(vec2(uv.x+uv.y,h)*.64));
  vec3 granite=rock*mix(vec3(.71,.79,.92),vec3(1.07,.964,.82),smoothstep(-.95,.6,seam));
  #ifdef AETHER
  granite=bedrock;
  #endif
  vec4 sky=daylight(pos,n,depth*(1.-openCut));
  #ifdef SURVEY
  // Diffuse sky bounce from the two arch openings and cave entrance
  // beyond the range of the local voxel light field.
  vec3 passage=pos-portalMouths[0].xyz;
  vec3 mouth=pos-portalMouths[1].xyz;
  float portal=(1.-smoothstep(9.,18.,abs(passage.x)))*(1.-smoothstep(6.,16.,abs(passage.y-5.)))*(1.-smoothstep(21.,34.,abs(passage.z)));
  float recess=(1.-smoothstep(6.,14.,abs(mouth.x)))*(1.-smoothstep(6.,13.,abs(mouth.y-1.)))*(1.-smoothstep(4.,22.,abs(mouth.z+31.)));
  sky.r=max(sky.r,max(portal*(.24+.43*smoothstep(0.,19.,abs(passage.z))),.57*recess));
  #endif
  float enclosed=depth*(1.-sky.g);
  float seep=0.;
  if(caveOrigin.w>.5){
    // Fracture seams follow warped mineral bands, independent of weather.
    vec3 chips=cliff(pos*.79,w);
    float mica=dot(chips,vec3(.3,.54,.16));
    float grainBand=h*.61+pos.x*.082-pos.z*.16+plates.r*1.9+rock.g*.92;
    float veins=1.-smoothstep(.018,.096,abs(sin(grainBand*2.7+mica*.84)));
    float iron=smoothstep(.07,.64,sin(grainBand+1.4)) * smoothstep(.18,.53,plates.b);
    #ifndef AETHER
    granite*=mix(vec3(.73,.88,1.02),vec3(1.13,.76,.52),iron);
    granite*=clamp(.31+mica*1.58,.52,1.57);
    granite+=vec3(.23,.205,.165)*veins*smoothstep(.24,.53,mica);
    #else
    granite*=clamp(.55+mica*.96,.7,1.46);
    #endif
    float damp=noise2(uv*.31+vec2(h*.027,-h*.041))*.47+plates.g*.7+mica*.17;
    seep=smoothstep(.58,.79,damp)*enclosed;
    granite*=1.-.27*seep;
    // Derivative-based relief without a second normal map.
    vec3 dx=dFdx(pos),dy=dFdy(pos);
    vec3 tx=cross(dy,n),ty=cross(n,dx);
    float det=dot(dx,tx);
    float bump=(mica+.43*rock.r)*.037;
    vec3 grad=tx*dFdx(bump)+ty*dFdy(bump);
    n=normalize(n-depth*sign(det)*grad/max(.000004,abs(det)));
  }
  base=mix(base,granite,depth);
  float ao=mix(1.,(.22+surface.b)* (1.-.235*mask.b-.09*mask.g),inside);
  float light=sat(dot(n,sun)*.95+.10)*cloudShade(pos)*(1.-shadow(pos,mask)*.83);
  vec3 ambient=mix(vec3(.291,.366,.484),vec3(.49,.57,.668),n.y)*(.8+.2*noon());
  float access=mix(1.,sky.r,depth);
  float direct=mix(1.,sky.a,depth);
  vec3 bounce=mix(vec3(.022,.039,.058),ambient,access);
  vec3 daylightColor=base*ao*(bounce+light*solar()*direct);
  vec3 localLight=beam(pos,n)*(1.+enclosed*mix(.14,.86,smoothstep(2.,14.,dist)))+siteLight(pos,n)*(1.+enclosed*.34);
  vec3 viewDir=normalize(eye-pos);
  float torchSpec=pow(sat(dot(viewDir,n)),18.);
  localLight+=vec3(.28,.36,.39)*torchSpec*seep*localLight;
  // A little warm reflected light returns from the near wall in a tight bore.
  if(lampReach>0. && lampReach<100.)localLight+=vec3(.167,.154,.132)*enclosed*(1.-smoothstep(.65,7.,dist));
  vec3 color=daylightColor*exposureTint()+base*localLight*mix(ao,1.,depth);
  color+=vec3(.007,.012,.019)*enclosed;
  color=mix(color,color/(1.+.43*color),enclosed);
  // Diffuse occlusion under the cabin, nacelles and landing skids.
  vec2 delta=pos.xz-ship.xz;
  vec2 local=abs(vec2(dot(delta,vec2(rotorState.y,-rotorState.x)),dot(delta,rotorState.xy)));
  float occl=.48*(1.-smoothstep(.0,1.,length(local/vec2(2.1,4.6))));
  occl+=.31*(1.-smoothstep(.25,1.97,length(local-vec2(3.18,2.02))));
  occl+=.45*(1.-smoothstep(.01,.38,length(vec2(local.x-1.02,max(.0,local.y-1.81)))));
  color*=1.-occl*(1.-smoothstep(1.51,4.,ship.y-h));
  color*=.96+.19*detail;
  #ifdef AETHER
  if(darkness>.005 && dist<148. && h>-.5 && excavation<.02){
    float damp=smoothstep(.47,.77,drift.y*.52+fine*.51+biome.w*.092);
    float pulses=.7+.29*sin(clockTime*.71+broad*23.+uv.x*.092);
    float spores=smoothstep(.36,.64,textureLod(grain,uv*5./256.,0.).r*fine+.1*drift.x);
    float moss=(.084+.57*spores)*pulses*damp*(1.-smoothstep(.19,.48,steep));
    float trail=contactGlow(pos);
    float bank=(1.-smoothstep(.02,2.41,h))*(.12+.35*spores)*biome.w;
    color+=radiance(biome)*darkness*(1.-snow)*(moss+bank+trail*(.35+.56*spores))*(1.-smoothstep(55.,139.,dist));
  }
  #endif
  float wet=skyState.w*(1.-snow)*(1.-enclosed);
  color*=1.-wet*.28;
  color+=weatherColor()*wet*.17*pow(1.-sat(dot(normalize(eye-pos),n)),4.)*(1.-cliffMask);
  // Follow the real terrain triangles with a moving, broken capillary line.
  float shoreFade=(1.-smoothstep(48.,171.,dist))*(1.-smoothstep(.18,.29,abs(h)))*(1.-enclosed);
  #ifdef AETHER
  if(!basin(uv))shoreFade=0.;
  #endif
  float lace=noise2(uv*10.+.57*clockTime+fine);
  float edge=h-swash+.057*(fine-.5)+.022*(lace-.5);
  float crest=(1.-smoothstep(.002,.031+fwidth(h),abs(edge)))*smoothstep(.13,.79,lace+.24*drift.y);
  float film=(1.-smoothstep(.0,.038,edge))*smoothstep(-.27,-.02,h);
  color=mix(color,vec3(.36,.49,.53)*exposureTint(),shoreFade*film*.36);
  color=mix(color,vec3(.84,.88,.82)*exposureTint(),shoreFade*crest*.71);
  color*=.84+.16*smoothstep(-.15,1.,h);
  #ifdef AETHER
  // Copper-rich strata continue onto the keel. The same seam catches
  // skylight on the face and a faint mineral emission on sheltered rock.
  color+=vec3(.042,.41,.37)*opal*max(face*(1.-snow),depth)*(.17+(.48+.21*sin(clockTime*.84+uv.x*.07+h*.077))*darkness);
  // Dark columnar stone and fine luminous fractures on the lower mantle.
  {
    vec2 faultUV=vec2(uv.x*.52+uv.y*.41+h*.23,h*.79-uv.x*.31+uv.y*.17);
    float fissure=noise2(faultUV*.017)+.55*noise2(faultUV*.039)+.18*noise2(faultUV*.103);
    float beds=sin(h*.064+uv.x*.029+uv.y*.012+plates.r*4.+fissure*6.);
    float veins=abs(beds+.37+.37*(rock.r-.5));
    float mineral=smoothstep(.94,1.31,fissure*.89+plates.r*.48+fine*.13);
    float edge=1.-smoothstep(.0,.052+min(.14,fwidth(veins)),veins);
    float sheen=.26+.51*max(0.,-N.y)+.54*max(0.,dot(N,sun));
    vec3 wall=bedrock*(.83+plates.r*.58);
    vec3 fill=vec3(.58,.79,1.)*sheen*mix(1.,.126,darkness);
    color=mix(color,wall*(fill+localLight)+vec3(.061,.52,.5)*opal+vec3(.077,.93,.93)*min(1.,mineral*mineral*(edge+.105/(.11+veins)))*(.43+.57*darkness),exposed*(1.-smoothstep(.02,2.4,excavation)));
  }
  if(basin(eye.xz) && eye.y> -64. && land(eye).r<.51)
  #endif
  if(eye.y<0. && mirrorPass<.5)color=mix(vec3(.065,.24,.255),color,exp(-dist*.062));
  // Local emission survives both day and night deep inside an excavation.
  if(lumenSpill>.5 && gridWeight(pos)>0.){
    vec3 bounced=spill(pos+normalize(N)*.84);
    color+=bounced*gridWeight(pos)*(.038+.42*granite)*(.34+.66*max(darkness,1.-access));
  }
  float footprint=max(length(terrainDx),length(terrainDy));
  bool previewGlow=brushStart.w>=10. && brushStart.z>0. && mirrorPass<.5;
  if((lumenProbes>0. && dist<210.) || previewGlow){
    vec3 extra=vec3(0.);
    vec4 glow=vec4(0.);
    vec3 traits=vec3(1.);
    if(lumenProbes>0.)glow=luminousPaint(pos+normalize(N)*.25,extra,traits);
    float rimLight=0.;
    if(previewGlow){
      float d=lumenStamp(pos);
      float width=clamp(footprint/brushStart.z,.009,.12);
      rimLight=1.-smoothstep(width,2.*width,abs(d-1.));
      vec4 previewInk=vec4(0.);
      if(brushStart.w<14.)previewInk[int(brushStart.w-10.)]=1.;
      vec3 previewExtra=vec3(0.);
      if(brushStart.w>=14. && brushStart.w<17.)previewExtra[int(brushStart.w-14.)]=1.;
      float strength=(1.-smoothstep(brushEnd.z,1.,d))*lumenFace.w;
      if(brushStart.w<17.){
        if(mixB.w>.5){previewInk=mixA;previewExtra=mixB.rgb;}
        float coverage=dot(glow,vec4(1.))+dot(extra,vec3(1.));
        traits=mix(traits,mixStyle,strength/max(.0001,strength+coverage*(1.-strength)));
      }
      glow=mix(glow,previewInk,strength);
      extra=mix(extra,previewExtra,strength);
    }
    if(dot(glow,vec4(1.))+dot(extra,vec3(1.))>.001){
      float shade=max(darkness,1.-access);
      vec3 emission=colony(glow,extra,pos,rock,plates,footprint,shade,traits.y);
      // Blend fixed world scales. Scaling world coordinates by a varying
      // value would stretch the entire pattern at a brush boundary.
      float amount=abs(traits.x-1.);
      if(amount>.001){
        float rate=traits.x<1.?2.:.5;
        emission=mix(emission,colony(glow,extra,pos*rate,rock,plates,footprint*rate,shade,traits.y),amount);
      }
      emission*=traits.z;
      color+=emission*(1.-smoothstep(120.,210.,dist));
    }
    color=mix(color,brushStart.w>=17.?vec3(1.,.55,.21):vec3(.61,1.,.91),rimLight*.88);
  }
  color=atmosphere(color,pos);
  if(brushStart.z>0. && mirrorPass<.5)color=overlay(color,uv,h);
  if(mirrorPass>.5 && pos.y<0.)discard;
  gl_FragColor=vec4(color,1.);
}
