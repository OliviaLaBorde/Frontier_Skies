attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
attribute vec4 world0;
attribute vec4 world1;
attribute vec4 world2;
attribute vec4 world3;
uniform vec3 eye;
#if defined(HERBS) || defined(TREE)
uniform vec3 ship;
uniform vec3 rotorState;
#endif
#ifdef HERBS
uniform float grassRange;
#ifdef AETHER
uniform vec4 tracks[8];
#endif
#endif
#ifdef STAND
uniform vec3 detailOrigin;
uniform float detailRadius;
uniform float canopyRange;
#endif
uniform float clockTime;
#ifdef AETHER
uniform float darkness;
uniform float unfolding;
// The root and species are constant per instance. Interpolating the ID
// can switch lantern emission off on individual pixels as a card sways.
flat varying vec3 organism;
#endif
uniform vec4 breeze;
uniform mat4 viewProjection;
varying vec3 pos;
varying vec3 N;
varying vec2 atlasUV;
varying vec3 plantData;
uniform vec4 selection;
varying float picked;
#if defined(AETHER) && defined(STAND)
varying vec4 overhead;
#endif
void main(){
  vec3 root=world3.xyz;
  #ifdef AETHER
    organism=vec3(root.xz,world1.w);
  #endif
  picked=0.;
  if(selection.z>0. && distance(root.xz,selection.xy)<selection.z){
    #if defined(STAND) || defined(TREE)
      if(selection.w<.5 || selection.w==1.)picked=1.;
    #elif defined(STONE)
      if(selection.w<.5 || selection.w==2.)picked=1.;
    #else
      if(selection.w<.5 || (world1.w>=4. ? selection.w==3. : selection.w==4.))picked=1.;
    #endif
  }
  #if !defined(STONE)
    vec2 wave=root.xz-breeze.zw;
    float gust=1.+.28*sin(dot(wave,vec2(.193,.071)))+.16*sin(dot(wave,vec2(.065,-.238)));
  #endif
  float seed=fract(root.x*13.319+root.z*5.679);
  float h=world1.y;
  vec3 p=position;
  atlasUV=uv;
  #if defined(AETHER) && (defined(TREE) || defined(STAND))
    float breadth=mix(.82,1.14,seed);
    #ifdef TREE
      // Taper the deformation to zero at the collidable trunk.
      // Landmark trunks and limbs stay registered to their collision profiles.
      float lift=h>70.?0.:smoothstep(.10,.84,p.y);
      float turn=(seed-.5)*lift*1.18;
      mat2 twist=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
      p.xz=twist*p.xz*mix(1.,breadth,lift);
      p.xz+=vec2(.091*(seed-.5),.037*sin(17.*seed))*lift;
      if(h<=70.)p.y+=p.x*.27*(seed-.5);
    #endif
  #endif
  #if defined(AETHER) && defined(STONE)
    // Shear the growth direction per root, keeping footings embedded.
    if(uv.x>1.5){
      p.xz+=vec2(seed-.5,.45*sin(seed*21.))*max(0.,p.y)*.39;
      p.y*=1.+.095*sin(p.x*4.7+seed*9.)*clamp(1.-p.y,0.,1.);
    }
  #endif
  mat3 basis=mat3(world0.xyz,world1.xyz,world2.xyz);
  // Rotation and independent scale only, so inverse transpose is cheap.
  vec3 scale2=vec3(dot(world0.xyz,world0.xyz),dot(world1.xyz,world1.xyz),dot(world2.xyz,world2.xyz));
  N=normalize(basis*(normal/max(scale2,vec3(.000001))));
  #if defined(AETHER) && defined(TREE)
    N.xz=twist*N.xz;
  #endif
  float dst=length(root-eye);
  plantData=vec3(seed,p.y,dst);
  #ifdef STAND
    // Use the same root and reach as the CPU canopy selection in both
    // views. A millimetre of overlap covers float precision at the seam.
    float beyond=length(root-detailOrigin)-detailRadius-world0.w;
    if(beyond<-.001)h=0.;
    if(canopyRange>0.)h*=1.-smoothstep(.8*canopyRange,canopyRange,dst);
    vec3 toEye=eye-root;
    vec3 right=normalize(vec3(-toEye.z,0.,toEye.x)+vec3(.00001,0.,0.));
    #ifdef AETHER
    // Turn towards the eye at altitude. Keep the crown near its actual
    // height as the vertically projected trunk disappears beneath it.
    vec3 look=normalize(toEye+vec3(.00001,0.,0.));
    float top=smoothstep(.44,.89,look.y);
    vec2 cell=vec2((world1.w+.008+.984*uv.x)/6.,.008+.984*uv.y);
    atlasUV=cell*vec2(1.,.375);
    overhead=vec4(cell.x,.375+.25*cell.y,top,smoothstep(0.,55.,beyond));
    vec3 vertical=normalize(mix(vec3(0.,1.,0.),cross(right,look),smoothstep(.18,.96,look.y)));
    pos=root+h*(right*position.x*breadth+vec3(0.,mix(.52,.76,top),0.)+vertical*(.5-uv.y)*mix(1.12,breadth,top));
    N=normalize(mix(vec3(toEye.x,0.,toEye.z),vec3(0.,dst,0.),top));
    #else
    atlasUV=(vec2(floor(seed*4.),0.)+uv)*vec2(.25,.5);
    pos=root+right*h*position.x*.51+vec3(0.,position.y*h-smoothstep(420.,1600.,dst)*1.35,0.);
    N=normalize(vec3(toEye.x,0.,toEye.z));
    #endif
  #else
    #ifdef HERBS
      float kind=world1.w;
      #ifdef AETHER
      if(kind>5.5 && kind<6.5 && floor(uv.x)==6.){
        float opened=smoothstep(.08,.79,unfolding+.12*(seed-.5));
        p.xz*=mix(.29,1.,opened);
        p.y+=uv.y*.18*(1.-opened);
      }
      if(kind==5.)p*=1.-smoothstep(74.,98.,dst);
      if(kind<4.)atlasUV=vec2((kind+.008+.984*uv.x)*.25,.752+uv.y*.246);
      #else
      atlasUV=kind<4.?vec2((kind+uv.x)*.25,.75+uv.y*.25):vec2(.5+.5*uv.x,.5+.25*uv.y);
      #endif
      p.x+=(kind>4.5?.028:.13)*sin(clockTime*1.45+root.x*.81+root.z*.32)*p.y*p.y;
      p.y*=1.-smoothstep(grassRange*(37./53.),grassRange,dst)*step(kind,3.5);
      plantData.y=position.y;
    #endif
    pos=root+basis*p;
    #ifdef HERBS
      #ifdef AETHER
      if(kind<4.5 && tracks[0].w>0. && tracks[0].w<3.){
        vec3 touch=root-tracks[0].xyz;
        float sway=(1.-smoothstep(.13,1.01,length(touch)))*max(0.,position.y);
        pos.xz+=touch.xz*sway*.56;
        pos.y-=h*sway*.43;
      }
      if(kind>6.5 && kind<7.5){
        vec3 dir=normalize(eye-root);
        vec3 side=normalize(cross(vec3(0.,1.,0.),dir)+vec3(.00001,0.,0.));
        float t=seed*54.+clockTime*.56;
        pos=root+h*(side*p.x+cross(dir,side)*p.y)*smoothstep(.1,.54,darkness)*(1.-smoothstep(29.,49.,dst))
           +vec3(.61*sin(t),.73*sin(t*.74),.65*cos(t*1.3));
      }
      #endif
      vec2 radial=root.xz-ship.xz;
      float flow=rotorState.z*(1.-smoothstep(4.,14.,length(root-ship)))*(1.-smoothstep(0.,3.,root.y-ship.y));
      #ifdef AETHER
      if(kind==7.)pos.xz+=radial/max(1.,length(radial))*flow*2.6+breeze.xy*gust*.13;
      #endif
      float wash=step(kind,6.5)*flow*max(0.,position.y);
      pos.xz+=radial/max(1.,length(radial))*wash*(.68+.15*sin(clockTime*23.+root.x*5.));
      pos.y-=wash*h*.63;
    #endif
  #endif
  #ifdef HERBS
    pos.xz+=step(kind,6.5)*breeze.xy*gust*position.y*position.y*h*.034*(.75+.21*sin(root.x*.51+root.z*.37+clockTime*2.8));
  #endif
  #if defined(TREE) || defined(STAND)
    float flex=position.y*position.y*(.74+.26*sin(1.67*clockTime+seed*6.28+root.x*.098));
    pos.xz+=breeze.xy*gust*flex*h*.0036*(h>70.?step(0.,uv.y)*.38:1.);
    #ifdef TREE
      // Flutter the tips without moving the bark or the suspended fruit.
      if(uv.y>=0. && uv.y<=1. && dst<110.){
        #ifdef AETHER
        float tip=fract(uv.x*4.);
        #else
        float tip=uv.y;
        #endif
        float leaf=smoothstep(.0,.8,tip)*(1.-smoothstep(58.,110.,dst));
        float ripple=sin(4.73*clockTime+dot(pos,vec3(1.41,.54,.87)));
        pos.y+=ripple*leaf*(.016+.008*length(breeze.xy)*gust);
        vec3 delta=pos-ship;
        float wash=rotorState.z*leaf*(1.-smoothstep(4.,14.,length(delta)))*(1.-smoothstep(0.,3.,delta.y));
        pos.xz+=wash*.43*delta.xz/max(1.,length(delta.xz));
        pos.y-=wash*.46;
      }
    #endif
  #endif
  gl_Position=viewProjection*vec4(pos,1.);
}
