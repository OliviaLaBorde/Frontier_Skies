varying vec2 vUV;
uniform sampler2D textureSampler;
uniform vec2 pixelSize;
void main(){
  vec2 p=vUV;
  vec2 a=vec2(pixelSize.x,0.);
  vec2 b=vec2(0.,pixelSize.y);
  vec3 rgb=texture2D(textureSampler,p).rgb;
  vec3 ns=texture2D(textureSampler,p-b).rgb+texture2D(textureSampler,p+b).rgb;
  vec3 ew=texture2D(textureSampler,p-a).rgb+texture2D(textureSampler,p+a).rgb;
  vec3 delta=abs((ns+ew)*.25-rgb);
  float edge=smoothstep(.042,.31,dot(delta,vec3(.299,.587,.114)));
  rgb=mix(rgb,(ns+ew)*.25,.44*edge);
  rgb+=(rgb-.25*(ns+ew))*(1.-edge)*.165;
  rgb=rgb*1.09-.033;
  rgb+=vec3(.008,.019,.028)*(1.-rgb)*max(0.,1.-rgb.g);
  rgb*=vec3(1.035,1.013,.987);
  rgb*=1.-.325*pow(length(p-.5),2.);
  gl_FragColor=vec4(rgb,1.);
}
