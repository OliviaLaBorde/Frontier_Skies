attribute vec3 position;
attribute vec3 normal;
attribute vec4 skin;
attribute vec2 uv;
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
  pos=(world*vec4(position,1.)).xyz;
  N=mat3(world)*normal;
  coating=skin;
  atlasUV=uv;
  // Transform to eye space first, keeping large world translations out
  // of the perspective depth calculation for thin outpost and hull details.
  vec4 cameraPos=view*vec4(pos,1.);
  gl_Position=projection*cameraPos;
}
