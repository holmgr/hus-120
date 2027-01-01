import * as T from 'three';
import { pass } from './film.js';

// Look up from the floor. A camera just above the rug would clip off
// the bottoms of legs and see the tabletop through a hollow foot. Bring
// only the actual furniture supports above this plane in the shadow pass.
const vertexShader = `
  attribute float foot;
  varying float height;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    if(p.z<-.33)p.y+=.044;
    height=p.y;
    if(foot>.5&&p.y>-.025)p.y=max(p.y,.027);
    gl_Position=projectionMatrix*viewMatrix*p;
  }`;
const fragmentShader = `
  varying float height;
  void main(){
    float leg=1.-smoothstep(.032,.086,height);
    float base=1.-smoothstep(.088,.286,height);
    float seat=1.-smoothstep(.302,.572,height);
    float top=1.-smoothstep(.634,1.065,height);
    // Black with alpha one is empty space, including on an opaque canvas.
    gl_FragColor=vec4(leg,base-leg,seat-base,1.-(top-seat));
  }`;
const blur = `
  varying vec2 v;
  uniform sampler2D blockers;
  uniform float density;
  // Approximate solid angle by filtering four height bands with kernels
  // in metres. The two signed moments capture which side is sheltered.
  vec3 layer(float width,vec4 weights){
    float level=log2(max(1.,width*density));
    vec2 stepSize=width*vec2(1./12.,1./16.);
    vec3 sum=vec3(0.);
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 offset=vec2(float(x),float(y));
      vec4 mask=textureLod(blockers,v+offset*stepSize,level);
      mask.a=1.-mask.a;
      float w=float((x==0?2:1)*(y==0?2:1));
      sum+=vec3(1.,offset)*dot(mask,weights)*w;
    }
    return sum*(1./16.);
  }
  void main(){
    vec3 obstruction=layer(.012,vec4(.47,0.,0.,0.))+
      layer(.052,vec4(.216,.178,0.,0.))+
      layer(.138,vec4(.08,.209,.191,0.))+
      layer(.311,vec4(.038,.107,.144,.192));
    float core=textureLod(blockers,v,0.).r;
    gl_FragColor=vec4(min(.786,obstruction.r+.119*core),.5+1.79*obstruction.gb,core);
  }`;
export const floorContact = `
  uniform sampler2D groundContact;
  float floorLight(vec3 p,vec3 n){
    if(n.y<.14||p.y>.073||p.y<-.049||p.z< -3.49||p.z>11.1||p.x<0.||p.x>10.15)return 1.;
    vec2 uv=(p.xz+vec2(1.,4.))/vec2(12.,16.);
    vec4 blocked=texture2D(groundContact,uv);
    float height=p.y+(p.z<-.33?.044:0.);
    // The penumbra is strongest opposite the visible window. Use the
    // resulting shelter for indirect light, keeping sunlit patches clear.
    int apertureId=p.z<-.33?1:p.x>4.5?(p.z>8.6?4:p.z>3.74?3:1):p.z<5.?0:5;
    vec2 dir=opening[apertureId].xz-p.xz;
    float source=daylight*mix(.22,1.,smoothstep(.63,2.1,shadeDrop[apertureId]));
    if(p.z<-.33){dir=vec2(0.,-1.);source*=.45;}
    vec2 lamp=p.z>4.?readerAt.xz:pendantAt.xz;
    if(p.x>4.49&&p.z>=0.&&p.z<8.6){
      float glow=p.z>4.?lampFlux[17].g:lampFlux[16].g;
      vec2 towards=lamp-p.xz;
      dir=mix(dir,towards,glow/(.24+source+glow));source+=glow*.855;
    }
    float direction=dot(blocked.gb-vec2(.502),dir)*inversesqrt(dot(dir,dir)+.31);
    float amount=blocked.r+direction*.584*min(source,1.)*(1.-cutaway);
    float receive=smoothstep(.15,.83,n.y)*(1.-smoothstep(.026,.066,height));
    return 1.-clamp(amount,0.,.806)*receive;
  }`;
export function contactAtlas(renderer, scene, shared, mobile) {
  const density = mobile ? 76 : 128,
    w = 12 * density,
    h = 16 * density;
  const mask = new T.ShaderMaterial({ vertexShader, fragmentShader, side: T.DoubleSide });
  mask.defaultAttributeValues.foot = [0];
  const ground = new T.OrthographicCamera(-6, 6, 8, -8, 0.026, 1.06);
  ground.position.set(5, 0, 4);
  ground.up.set(0, 0, 1);
  ground.lookAt(5, 1, 4);
  const target = new T.WebGLRenderTarget(w, h, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  const shade = new T.WebGLRenderTarget(w, h, { depthBuffer: false });
  const soften = pass(blur, { density: { value: density }, blockers: { value: target.texture } });
  shared.groundContact = { value: shade.texture };
  let dirty = true;
  const black = new T.Color(0);
  function bake() {
    if (!dirty) return;
    const bg = scene.background,
      original = scene.overrideMaterial,
      old = renderer.getRenderTarget();
    const shadow = renderer.shadowMap.enabled,
      hidden = [];
    scene.traverseVisible((o) => {
      if (
        (o.userData.outdoors && !o.userData.terrace) ||
        o.userData.reflect ||
        o.userData.swing ||
        o.isSprite ||
        (o.isMesh && !o.castShadow)
      ) {
        hidden.push(o);
        o.visible = false;
      }
    });
    try {
      renderer.shadowMap.enabled = false;
      scene.overrideMaterial = mask;
      scene.background = black;
      renderer.setRenderTarget(target);
      renderer.render(scene, ground);
      renderer.setRenderTarget(shade);
      soften(renderer);
      dirty = false;
    } finally {
      renderer.setRenderTarget(old);
      scene.overrideMaterial = original;
      scene.background = bg;
      renderer.shadowMap.enabled = shadow;
      for (const o of hidden) o.visible = true;
    }
  }
  return {
    bake,
    invalidate() {
      dirty = true;
    },
  };
}
