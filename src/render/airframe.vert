attribute vec3 position;
attribute vec3 normal;
attribute vec4 skin;
attribute vec2 uv;
#ifdef THIN_INSTANCES
attribute vec4 world0;
attribute vec4 world1;
attribute vec4 world2;
attribute vec4 world3;
attribute vec4 instanceColor;
#endif
uniform mat4 world;
uniform mat4 view;
uniform mat4 projection;
varying vec3 pos;
varying vec3 N;
varying vec4 coating;
varying vec2 atlasUV;
varying vec3 localPos;
void main(){
  localPos=position;
  coating=skin;
  atlasUV=uv;
  #ifdef THIN_INSTANCES
    mat4 placement=mat4(world0,world1,world2,world3);
    if(abs(skin.w-.794)<.0001)atlasUV=instanceColor.xy;
  #else
    mat4 placement=world;
  #endif
  pos=(placement*vec4(position,1.)).xyz;
  N=mat3(placement)*normal;
  // Transform to eye space first, keeping large world translations out
  // of the perspective depth calculation for thin outpost and hull details.
  vec4 cameraPos=view*vec4(pos,1.);
  gl_Position=projection*cameraPos;
}
