attribute vec3 position;
uniform vec3 eye;
uniform mat4 viewProjection;
varying vec3 dir;
void main(){
  dir=position;
  gl_Position=viewProjection*vec4(eye+position,1.);
  gl_Position.z=gl_Position.w*.99999;
}
