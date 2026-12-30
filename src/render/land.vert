attribute vec3 position;
attribute vec3 normal;
uniform mat4 viewProjection;
varying vec3 pos;
varying vec3 N;
varying float excavation;
void main(){
  pos=position;
  // An excavation mesh stores depth below the original surface in its normal length.
excavation=max(0.,length(normal)-1.);
N=normalize(normal);
  gl_Position=viewProjection*vec4(pos,1.);
}
