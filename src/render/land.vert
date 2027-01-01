attribute vec3 position;
attribute vec3 normal;
uniform mat4 viewProjection;
varying vec3 pos;
varying vec3 N;
varying float excavation;
varying float openCut;
void main(){
  pos=position;
  // Open cuts encode depth as 1/(1+d), covered cuts as 1+d.
  float size=max(length(normal),.0001);
  excavation=max(size,1./size)-1.;
  openCut=1.-step(.9999,size);
  N=normalize(normal);
  gl_Position=viewProjection*vec4(pos,1.);
}
