uniform vec3 sun;
uniform vec3 lightCenter;
uniform sampler2D atlas;
varying vec3 pos;
varying vec2 atlasUV;
void main(){
  #ifdef TREE
    float alpha=texture2D(atlas,atlasUV).a;
    if(atlasUV.y>=0. && atlasUV.y<=1. && alpha<.36)discard;
  #endif
  // Pack normalized light-space depth into two filterable color channels.
  float depth=.5-dot(pos-lightCenter,sun)/512.;
  gl_FragColor=vec4(floor(depth*255.)/255.,fract(depth*255.),0.,1.);
}
