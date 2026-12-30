#ifdef AETHER
// World-space folded beds. No dependence on surface projection, excavation
// depth or the observer. All exposures of the same bed share a vein centre.
vec3 strata(vec3 p, vec3 host, out float vein, out float ridge){
  vec2 q=vec2(dot(p,vec3(.011,.004,-.008)),dot(p,vec3(.003,.013,.009)));
  float fold=noise2(q*.58);
  float lens=noise2(q*2.17+vec2(fold,1.31));
  float breccia=noise2(q*6.37+vec2(lens,fold)*1.8);
  float grit=noise2(q*23.3+vec2(breccia,fold)*1.07);
  float drift=(fold-.5)*41.+(lens-.5)*12.+(breccia-.5)*4.+(grit-.5)*.97;
  float bed=dot(p,vec3(.061,1.,-.178))+drift;
  float foot=max(.0001,fwidth(bed));
  float s=sin(bed*.092+fold*3.3)+.35*sin(bed*.194+breccia*4.);
  float oxide=smoothstep(.38,.76,lens*.51+fold*.38+.23*s);
  float mafic=smoothstep(-.47,.67,-s+1.35*(lens-.49)+.36*(grit-.5));
  vec3 clay=mix(vec3(.94,.74,.72),vec3(1.39,.67,.39),oxide);
  vec3 basalt=mix(vec3(.39,.44,.57),vec3(.57,.67,.71),breccia);
  vec3 stone=mix(clay,basalt,mafic);
  float pale=smoothstep(.51,.96,s+.36*(breccia-.42))*(1.-oxide*.86);
  stone=mix(stone,vec3(1.55,1.39,1.18),pale);
  float lamina=bed*.243+breccia*.74;
  float edge=abs(fract(lamina)-.5);
  float band=(1.-smoothstep(.012,.052+.22*foot,edge))*(1.-smoothstep(.32,1.7,foot));
  float v=abs(fract(bed*.059+fold*.74+breccia*.16+.037*grit)-.5);
  float ore=smoothstep(.443,.694,lens*.49+.31*breccia+.2*grit);
  vein=(1.-smoothstep(.003,.022+.026*foot,v))*ore*(1.-smoothstep(.61,4.4,foot));
  float crust=ore*(1.-smoothstep(.019,.084,v));
  float grains=dot(host,vec3(.29,.54,.17));
  stone*=.85+.21*breccia+.072*sin(lamina*6.283)*(1.-smoothstep(.27,1.86,foot));
  stone*=1.-.31*band;
  stone=mix(stone,vec3(.32,.92,.88),crust*.82);
  ridge=.032*vein-.035*band;
  return grains*mix(vec3(.81,.82,.91),stone,.82)+vec3(.088,.39,.36)*vein*(.56+grains);
}
#endif
