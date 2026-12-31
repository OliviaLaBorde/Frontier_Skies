varying vec3 pos;
varying vec3 N;
varying vec3 localPos;
varying vec4 coating;
varying vec2 atlasUV;
uniform sampler2D labels;
uniform sampler2D lensMap;
uniform sampler2D cliffTex;
#ifdef WORKSHOP
uniform sampler2D workshopMap;
#endif
uniform vec3 guide;
uniform vec3 ship;
uniform vec3 rotorState;
// Filter stripes by their screen footprint. Once a feature is smaller than
// a pixel, its coverage tends to zero instead of blinking on and off.
float stripe(float d,float halfWidth,float pixel){
  return sat((halfWidth-abs(d))/pixel+.5)*min(1.,2.*halfWidth/pixel);
}
float rectangle(vec2 p,vec2 extent,float pixel){
  return stripe(p.x,extent.x,pixel)*stripe(p.y,extent.y,pixel);
}
vec3 deckPaint(vec2 p,float kind,vec3 accent,vec3 label,float pixel){
  bool bay=kind>1.045&&kind<1.055;
  bool strip=kind>1.055;
  bool pad=kind>1.035;
  bool roof=kind>1.025&&!pad;
  bool slats=kind>1.015&&kind<1.025;
  float radius=bay?7.:pad?6.:2.;
  float tile=(radius-.11)/(pad?3.:2.);
  vec2 q=abs(p);
  float edge=radius-max(q.x,q.y);
  vec2 cell=abs(fract(p/tile)-.5)*tile;
  float seam=tile*.5-max(cell.x,cell.y);
  float line=stripe(seam,.0075,pixel);
  vec3 steel=vec3(.271,.329,.384);
  float variant=mix(step(1.5,mod(dot(floor(p/tile),vec2(1.))+4.,3.)),.333,smoothstep(.22,.85,pixel));
  vec3 body=mix(vec3(.518,.533,.529),vec3(.463,.49,.486),variant);
  if(roof){
    body=mix(vec3(.176,.271,.341),vec3(.29,.36,.404),stripe(seam,.024,pixel));
    float bus=stripe(min(cell.y,abs(cell.y-.212)),.0065,pixel)*stripe(cell.x,.426,pixel);
    body=mix(body,vec3(.45,.54,.59),bus);
  }else if(slats){
    float vent=stripe(mod(cell.y+.0555,.111)-.0555,.012,pixel);
    vent*=rectangle(cell,vec2(.393,.37),pixel)*(1.-smoothstep(.05,.125,pixel));
    body=mix(vec3(.325,.365,.369),vec3(.09,.13,.17),vent);
  }else if(pad)body=vec3(.349,.4,.42);
  body=mix(body,steel,line);
  body=mix(body,vec3(.58,.64,.67),stripe(edge-.061,.055,pixel));
  vec2 bolt=q-(radius-.199);
  body=mix(body,vec3(.161,.208,.239),rectangle(bolt,vec2(.0795),pixel));
  body=mix(body,vec3(.58,.64,.67),rectangle(bolt,vec2(.037),pixel));
  if(bay||strip){
    float bar=stripe(q.x-4.84,.09,pixel);
    float dash=stripe(mod(p.y+.6,1.2)-.6,.36,pixel);
    body=mix(body,accent,bar);
    body=mix(body,vec3(.94,.93,.86),stripe(q.x-4.57,.047,pixel)*dash);
    float angle=stripe(mod(p.y+q.x*.67+1.,2.)-1.,.136,pixel);
    if(strip){
      body=mix(body,vec3(1.,.77,.25),angle*stripe(q.x-2.4,1.12,pixel));
      body=mix(body,vec3(.92),dash*stripe(q.x,.068,pixel)*step(-2.,p.y));
    }else{
      float r=length(q);
      float h=max(rectangle(q-vec2(.76,0.),vec2(.176,1.56),pixel),rectangle(q,vec2(.76,.161),pixel));
      body=mix(body,vec3(.88),max(h,stripe(r-3.81,.082,pixel)));
      body=mix(body,accent,stripe(r-4.06,.048,pixel));
    }
  }else if(pad){
    float r=length(p);
    float dash=fract(atan(p.y,p.x+.00001)*5.092958);
    float mask=stripe(r-4.94,.07,pixel)*stripe(dash-.333,.333,pixel*.033);
    body=mix(body,accent,mask);
    float h=max(rectangle(vec2(q.x-.761,q.y),vec2(.193,1.73),pixel),
                rectangle(q,vec2(.595,.18),pixel));
    body=mix(body,vec3(.847,.859,.831),max(h,stripe(r-4.62,.1,pixel)));
    body=mix(body,vec3(.96,.706,.353),rectangle(q-vec2(0.,3.38),vec2(.095,.55),pixel));
    body=mix(body,label,rectangle(q-vec2(0.,2.64),vec2(.77,.19),pixel)*(1.-smoothstep(.027,.12,pixel)));
  }
  return pad?body:body*accent;
}
void main(){
  vec3 n=normalize(N);
  vec3 v=normalize(eye-pos);
  if(dot(v,n)<0.)n=-n;
  float facing=sat(dot(v,n));
  float rim=pow(1.-facing,4.);
  #ifdef PREVIEW
    vec3 grid=abs(fract(pos+.5)-.5)/max(fwidth(pos),vec3(.0001));
    grid+=step(vec3(.97),abs(n))*500.;
    float line=1.-smoothstep(.22,1.52,min(min(grid.x,grid.y),grid.z));
    float band=.5+.5*cos(pos.y*24.-clockTime*2.7);
    float light=.38+.44*abs(dot(n,sun))+.09*band+.32*line;
    gl_FragColor=vec4(guide*light+vec3(.08)*line,.23+rim*.28+line*.23+band*.046);
    return;
  #endif
  bool clipped=mirrorPass>.5&&pos.y<0.;
  vec4 sky=daylight(pos,n,0.);
  float shelter=1.-sky.g;
  float exposure=.028+.972*sky.r;
  vec3 r=reflect(-v,n);
  float emitter=0.;
  float metalness=coating.a;
  vec3 base=coating.rgb;
  vec3 reflected=mix(vec3(.115,.18,.21),horizon(r),smoothstep(-.09,.11,r.y));
  reflected=mix(reflected,vec3(.168,.325,.52),sat(r.y));
  float clouds=noise2(r.xz/(.17+abs(r.y))*4.5+9.);
  reflected+=smoothstep(.5,.82,clouds)*.21;
  float shine=sat(dot(normalize(sun+v),n));
  #ifdef GLASS
    // Contact decals carry opacity only. Branch after the derivative-based
    // cloud sample so the glass shader remains valid on WebGPU.
    if(metalness<0.){
      if(clipped)discard;
      vec2 q=max(abs(atlasUV)-base.xy,vec2(0.))/(1.-base.xy);
      float mask=1.-smoothstep(0.,1.,length(q));
      gl_FragColor=vec4(.012,.016,.022,-metalness*mask*(1.-smoothstep(8.,16.,length(eye-pos))));
      return;
    }
    float smoke=step(.65,metalness);
    vec3 tint=base*.21+reflected*(.48+rim*.43-.21*smoke);
    tint=tint*exposureTint()+solar()*pow(shine,154.)*.78;
    tint=tint*exposure+base*siteLight(pos,n,1.45)*(.18+shelter*.3);
    gl_FragColor=vec4(atmosphere(tint,pos),.22+.42*rim+.32*smoke);
    if(clipped)discard;
    return;
  #endif
  float detail=noise2(pos.xz*142.+vec2(1.,.6)*pos.y*157.);
  float weather=noise2((pos.xz+pos.y*.88)*1.57);
  vec2 uv=abs(n.y)>.5?pos.xz:vec2(abs(n.x)>.5?pos.z:pos.x,pos.y);
  // Keep derivatives and texture reads outside material-dependent control flow.
  float pixel=max(.0001,length(fwidth(atlasUV))*.7071);
  vec2 signUV=vec2(.5+atlasUV.x/1.54,.437+(2.64-abs(atlasUV.y))*.321);
  vec3 mark=texture2D(labels,(metalness>1.035?signUV:atlasUV)*vec2(.5,.8)).rgb;
  float timber= noise2(uv*vec2(237.,3.1));
  float footprint=max(.0001,length(fwidth(uv))*.7071);
  if(metalness>2.){
    // Architectural skins use world metres, so joints align across modules.
  }else if(metalness>1.){
    base=deckPaint(atlasUV,metalness,base,mark,pixel);
    if(metalness>1.045){
      emitter=rectangle(vec2(abs(atlasUV.x)-5.09,mod(atlasUV.y+.875,1.75)-.875),vec2(.055,.405),pixel);
    }
    metalness=metalness>1.025&&metalness<1.035?.32:.16;
  }else if(metalness>.95){
    base=mark;
  }else if(metalness>.54&&metalness<.6){
    float thread=1.-smoothstep(.001,.009,footprint);
    base*=.91+.13*weather+.13*detail+.055*thread*(sin(uv.x*847.)+cos(uv.y*767.));
  }else if(metalness>.45&&metalness<.54){
    base*=.66+.67*timber;
  }else if(metalness>.1&&metalness<.22){
    vec2 d=abs(fract(uv*23.)-.5);
    base*=1.-.18*(1.-smoothstep(.065,.14,length(d)))*(1.-smoothstep(2.,8.,length(eye-pos)));
  }
  if(metalness>=0.)base*=.907+.087*weather+.108*detail;
  float flake=noise2(uv*vec2(.71,3.55)+5.3);
  vec3 crag=texture2D(cliffTex,uv*.098).rgb;
  vec3 strata=texture2D(cliffTex,uv*vec2(.036,.052)).rgb;
  float rough=.6;
  float spec=.36;
  vec2 grainUV=uv.yx;
  float fibre=noise2(grainUV*vec2(3.,128.));
  float woodWarp=noise2(grainUV*vec2(.91,11.));
  float ring=noise2(vec2(grainUV.x*1.65,grainUV.y*37.+woodWarp*1.7));
  float mortar=noise2(uv*vec2(4.8,14.));
  if(metalness>2.){
    float id=metalness-2.;
    float nearFade=1.-smoothstep(.014,.086,footprint);
    if(id<1.5){
      base*=.84+.31*fibre;
      rough=.25;spec=.94;
    }else if(id<2.5){
      rough=.35;spec=.76;
      base*=.97+detail*.07;
    }else if(id<3.5){
      float rib=cos(uv.x*39.2699);
      base*=1.+(.14*rib-.19*smoothstep(.68,.97,rib))*(1.-smoothstep(.035,.156,footprint));
      rough=.36;spec=.73;
    }else if(id<5.5){
      bool fair=id>4.5;
      vec2 form=abs(fract(uv/vec2(2.,1.5)+.5)-.5)*vec2(2.,1.5);
      float line=stripe(min(1.-form.x,.75-form.y),.004,footprint);
      float tie=stripe(length(form-vec2(.78,.53)),.024,footprint);
      float pores=smoothstep(.74,.96,detail)*nearFade;
      base*=.85+.24*weather+.09*detail-.16*line-.44*tie-.44*pores;
      if(!fair)base*=.69+.63*crag.g+.14*mortar;
      spec=.19;rough=.84;
    }else if(id<7.5){
      // Staggered boards, variable heartwood, long fibres and wavy growth rings.
      float width=id<6.5?.167:.227;
      float row=floor(grainUV.y/width);
      float phase=fract(row*.61803);
      float joint=min(abs(fract(grainUV.y/width+.5)-.5)*width,
                      abs(fract(grainUV.x/3.73+phase)-.5)*3.73);
      float band=1.-smoothstep(.038,.19,footprint);
      float streak=(ring-.5)*.36+(fibre-.5)*.29+(woodWarp-.5)*.2;
      base*=1.+streak+band*((phase-.5)*.24-.59*stripe(joint,.0038,footprint)+.11*stripe(joint-.008,.003,footprint));
      base.b*=.9+.2*woodWarp;
      spec=id<6.5?.24:.41;rough=id<6.5?.65:.44;
    }else if(id<8.5){
      float offset=floor(uv.y/.3)*.371;
      vec2 unit=vec2(.72,.3);
      vec2 course=uv+vec2(offset,0.)+vec2(mortar,weather)*.019;
      vec2 gap=abs(fract(course/unit+.5)-.5)*unit;
      float line=stripe(min(gap.x,gap.y),.009,footprint);
      float fleck=fract(dot(floor(course/unit),vec2(.617,.417)));
      base*=.41+crag*.94+strata*.41+.17*(fleck-.5)*(1.-smoothstep(.05,.23,footprint));
      base=mix(base,vec3(.17,.16,.145),line*.81);
      rough=.95;spec=.13;
    }else if(id<9.5){
      vec2 gap=abs(fract(uv/vec2(1.,1.5)+.5)-.5)*vec2(1.,1.5);
      base*=1.-.53*stripe(min(gap.x,gap.y),.007,footprint)-.48*stripe(length(gap-.047),.012,footprint);
      rough=.37;spec=.55;
    }else if(id<10.5){
      vec2 cell=abs(fract(uv/vec2(.048,.137))-.5)*vec2(.048,.137);
      float slot=rectangle(cell,vec2(.017,.059),footprint);
      base*=mix(1.-slot*.83,.5,smoothstep(.013,.053,footprint));
      rough=.51;spec=.74;
    }else if(id<11.5){
      float lug=length(fract(uv/.045)-.5)*.045;
      base*=.9+.28*stripe(lug,.014,footprint)*nearFade;
      rough=.96;spec=.08;
    }else{
      vec2 cell=abs(fract(uv/.5+.5)-.5)*.5;
      float joint=min(cell.x,cell.y);
      base*=1.-.55*stripe(joint,.0045,footprint)+.12*stripe(joint-.009,.003,footprint);
      rough=.21;spec=.68;
    }
  }
  if(metalness>.665&&metalness<.76){
    float moss=smoothstep(.50,.84,weather*.55+flake*.45+n.y*.22);
    base=mix(base,vec3(.31,.36,.199),moss*.72);
    base*=.57+.3*detail+.46*flake;
    if(metalness>.73){
      vec3 stone=mix(strata,crag,.68);
      stone=mix(stone,vec3(dot(stone,vec3(.32,.52,.16))),.52)*vec3(.81,.89,.98);
      float snow=smoothstep(370.,590.,pos.y)*smoothstep(.18,.71,n.y+.23*flake+.22*stone.r);
      base=mix(stone*(.47+coating.rgb)*(.48+strata*1.27),vec3(.94,.96,1.),snow);
    }
  }
  // Long-exposed Veyra enamel. Reuse the existing grain samples so the
  // solid pass needs no extra textures, derivatives or material switches.
  if(metalness>.77&&metalness<.78){
    float chip=smoothstep(.618,.70,.32*weather+.27*flake+.22*mortar+.19*detail);
    float streak=smoothstep(.32,.78,.34*weather+.44*timber+.22*woodWarp);
    base=mix(base,vec3(.43,.22,.11)*(.63+.65*flake),chip*.93);
    base*=.64+.39*detail+.27*flake-.28*streak;
    base=mix(base,vec3(.18,.255,.16),.61*smoothstep(.62,.86,.46*weather+.54*flake+.11*n.y));
  }
  float sheen=metalness>.27&&metalness<.4?.94:.36;
  #ifdef WORKSHOP
  // -1 timber, -2 punched sheet, -3 drawer, -4 casting, -5 brushed
  // hardware, -6 powder coat, -7 grip, -8 jaw. Keep gradients uniform across
  // neighbouring fragments. Only workshop solids fetch the extra map.
  bool workshop=metalness<-.5;
  vec2 du=dFdx(atlasUV),dv=dFdy(atlasUV);
  vec3 dp=dFdx(pos),dq=dFdy(pos);
  float polish=0.;
  if(workshop){
    bool wood=metalness>-1.5;
    bool machined=abs(metalness+5.)<.5||metalness<-7.5;
    bool casting=abs(metalness+4.)<.5;
    bool rubber=abs(metalness+7.)<.5;
    vec2 coord=atlasUV,scale=vec2(1024.);
    if(metalness< -3.5&&metalness>-7.5){
      vec2 origin=casting?vec2(648.,520.):machined?vec2(648.,904.):vec2(352.,872.);
      vec2 span=casting?vec2(368.):machined?vec2(368.,112.):vec2(280.,144.);
      scale=machined?vec2(714.,1230.):vec2(casting?1380.:864.);
      coord=(origin+span*fract(atlasUV*scale/span))/1024.;
    }
    vec2 dx=du*scale,dy=dv*scale;
    float size2=max(dot(dx,dx),dot(dy,dy));
    // Eight texels of gutter. Fade to the average before coarser mips
    // could pull colours or normals from an adjacent swatch.
    float fade=1.-smoothstep(64.,400.,size2);
    float level=clamp(.5*log2(max(1.,size2))-(wood?.38:0.),0.,3.);
    vec4 surface=mix(vec4(.5,.7,.5,.6),textureLod(workshopMap,coord,level),fade);
    float value=surface.g;
    if(wood)base*=value*(1.+vec3(-.23,.08,.56)*(value-.7));
    else if(machined)base*=value*vec3(.67,.76,.87);
    else base*=value*(metalness>-2.5?.92:1.26);
    // Reconstruct the tangent frame from screen derivatives. This works
    // after a cell bake or instance rotation, including mirrored UV islands.
    vec3 across=cross(dq,n),along=cross(n,dp);
    vec3 tangent=across*du.x+along*dv.x,bitangent=across*du.y+along*dv.y;
    float inv=inversesqrt(max(max(dot(tangent,tangent),dot(bitangent,bitangent)),1.e-20));
    vec2 slope=(surface.rb-.5)*(wood?.84:machined?.77:casting?.96:1.33);
    n=normalize(n+inv*(slope.x*tangent+slope.y*bitangent));
    facing=sat(dot(v,n));
    rim=pow(1.-facing,4.);
    shine=sat(dot(normalize(sun+v),n));
    rough=rubber?.9:surface.a;
    polish=(1.-rough)*(machined?.88:wood?.26:casting?.42:.34);
    sheen=(rubber?.05:.15)+polish*1.19;
  }
  #endif
  float shadowing=shadow(pos+n*.14,land(pos));
  float visibility=(1.-shadowing*.78)*sky.a;
  vec3 ambient=mix(vec3(.225,.268,.298),vec3(.54,.593,.65),n.y*.5+.5);
  vec3 paint=base*(ambient+solar()*visibility*sat(dot(n,sun))*.71);
  if(metalness>2.)sheen=spec;
  if(metalness>.54&&metalness<.6)sheen=.055;
  paint+=sheen*visibility*solar()*(.135*pow(shine,14.)+.43*pow(shine,metalness>2.||metalness<0.?mix(186.,12.,rough):94.));
  paint=mix(paint,reflected,sheen*(.064+.46*rim));
  paint=mix(paint,paint*.65+reflected*rim*.41,skyState.w*sat(n.y)*.8*sky.g);
  // Self-lit faces, labels and mineral inlays replace this paint below.
  bool replace=(metalness>.61&&metalness<.66)||(metalness>.78&&metalness<.9)||(metalness>.9&&metalness<.94);
  vec3 illumination=replace?vec3(0.):siteLight(pos,n,sheen*.64+skyState.w*.85);
  paint=paint*exposureTint()*exposure+base*(beam(pos,n)+illumination);
  #ifdef WORKSHOP
  if(workshop){
    // Broad indirect highlight from the lit upper hemisphere. Its energy
    // follows local fixtures and sky so unlit interiors stay dark.
    vec3 bounce=reflect(-v,n);
    float band=smoothstep(-.24,.54,bounce.y);
    float edge=smoothstep(.0,.65,rim);
    vec3 light=illumination+ambient*exposure*exposureTint();
    vec3 neutral=mix(light,vec3(dot(light,vec3(.3,.56,.14))),.68);
    float strength=polish*(.08+.32*edge+.31*band);
    paint+=neutral*strength*vec3(.72,.87,1.)*min(1.,base.g*6.);
  }
  #endif
  // Compress only bright local highlights and preserve colour ratios.
  float peak=max(paint.r,max(paint.g,paint.b));
  if(peak>.65){
    float localWeight=smoothstep(0.,.24,dot(illumination,vec3(.333)));
    paint*=mix(1.,(.65+.38*(1.-exp(-2.63*(peak-.65))))/peak,localWeight);
  }
  paint=mix(paint,paint/(1.+.55*paint),shelter);
  if(metalness>.61&&metalness<.66){
    float vein=smoothstep(.58,.84,.43*flake+.57*weather);
    paint=mix(paint,reflected*base,.27)+base*(.084+.12*vein+.086*detail)+reflected*(.09+.32*rim);
    if(metalness>.64)paint+=base*.22;
  }
  if(metalness>.78&&metalness<.9)paint=coating.rgb*1.26;
  if(metalness>.84&&metalness<.88)paint*=.29+1.58*pow(.5+.5*cos(clockTime*3.7),6.);
  if(metalness>.79&&metalness<.8){
    vec4 bulb=textureLod(lensMap,atlasUV,0.);
    float flag=floor(bulb.a*255.+.5);
    float f=mix(1.,smoothstep(.14,.7,darkness),mod(flag,2.));
    if(flag>1.5)f*=.29+1.58*pow(.5+.5*cos(clockTime*3.7),6.);
    paint=vec3(.028,.04,.047)+bulb.rgb*2.*f;
  }
  if(metalness>.9&&metalness<.94)paint=mark;
  // Contact occlusion under the fuselage, lift pods and two landing skids.
  // The sun shadow map alone can't anchor the craft inside a mountain.
  float height=ship.y-pos.y;
  if(n.y>.8&&height>0.&&height<4.){
    vec2 delta=pos.xz-ship.xz;
    vec2 airframe=abs(vec2(dot(delta,vec2(rotorState.y,-rotorState.x)),dot(delta,rotorState.xy)));
    float shade=.68*(1.-smoothstep(.15,1.,length(airframe/vec2(2.52,4.98))));
    shade+=.53*(1.-smoothstep(.35,2.09,length(airframe-vec2(3.18,2.02))));
    shade+=.52*(1.-smoothstep(.06,.4,length(vec2(airframe.x-1.02,max(.0,airframe.y-1.81)))));
    paint*=1.-min(.91,shade)*(1.-smoothstep(1.51,4.,height));
  }
  paint=mix(paint,vec3(.25,.91,1.),emitter);
  gl_FragColor=vec4(atmosphere(paint,pos),1.);
  if(clipped)discard;
}
