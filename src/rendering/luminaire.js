import * as T from 'three';
import { clothCode } from '../house/drapes.js';
import { V } from './geometry.js';

// Positions on the inside of the reveal, in the same frame as the plan.
// Width and height here refer to the clear, luminous part of the opening.
const sources = [
  [3.114, 1.411, -0.092, 0.906, 1.274],
  [5.512, 1.411, -0.092, 1.294, 1.274],
  [7.091, 1.173, -0.091, 0.63, 1.643],
  [8.389, 1.411, 6.052, 1.125, 1.274],
  [7.062, 1.411, 10.994, 1.327, 1.274],
  [1.145, 1.411, 10.994, 0.911, 1.274],
];
const directions = [
  V(0, 0, 1),
  V(0, 0, 1),
  V(0, 0, 1),
  V(-1, 0, 0),
  V(0, 0, -1),
  V(0, 0, -1),
  V(0, -1, 0),
  V(0, -1, 0),
];
const near = 0.115,
  far = 14,
  tan = 3.16;
// Four disjoint parts of the aperture for the moving view, baked once
// for a design. The still accumulates more positions over successive frames.
const preview = [
  [-0.336, -0.122],
  [0.122, -0.336],
  [-0.122, 0.336],
  [0.336, 0.122],
];
export const portalCode = `
  uniform vec3 emit[32],readerAt;
  // Jitter only the shadow samples. The extent and centre of a window
  // stay fixed in reflections, while moving and when refining a still.
  const vec3 opening[6]=vec3[6](
    ${sources
      .map(
        (q) =>
          'vec3(' +
          q
            .slice(0, 3)
            .map((v) => v.toFixed(3))
            .join(',') +
          ')',
      )
      .join(',\n    ')}
  );
  uniform highp sampler2DShadow occluders;
  uniform float photographic,interior,hasPendant;
  uniform float shadeDrop[6];
  ${clothCode}
  float throughGlass(vec2 uv,float z){
    // The hardware comparison sampler filters four neighbouring results.
    // Bias in metres before mapping to the light camera's nonlinear depth.
    float receiver=max(${near},z-(.0875+.0215*z));
    float reference=(${far.toFixed(1)}-${near * far}/receiver)/${far - near};
    return 1.-texture(occluders,vec3(uv,reference));
  }
  float aperture(int i,vec3 p,vec3 n,vec3 source,float area){
    vec3 d=source-p;
    float r2=dot(d,d);
    float mu=dot(n,d)*inversesqrt(max(.05,r2));
    float face=i==3?d.x:i<3?-d.z:d.z;
    float width=clamp(face*inversesqrt(r2+.13),0.,1.);
    // The upper sky is brighter than the grass and paving seen below
    // the horizon. Integrate incidence and visibility at the same point.
    float altitude=.667+.44*smoothstep(-.59,.48,d.y*inversesqrt(r2+.01));
    float wave=.824+.204*width;
    float eaves=i>=4?.831:1.;
    return (.052+1.079*max(0.,mu))*(.294+.706*width)*area/(r2+.555*area)*altitude*wave*eaves;
  }
  float visibility(int i,vec3 p,vec3 n,float area){
    bool window=i<6;
    if(interior<.5||cutaway>.5)return window?.86*aperture(i,p,n,opening[i],area):.86;
    vec2 offset=vec2(float(i%4),float(i/4));
    float energy=0.;
    bool refining=photographic>.5;
    int taps=refining?1:4;
    for(int j=0;j<taps;j++){
      vec3 source=emit[i+8*j];
      float light=1.;
      if(window){
        float shade=(1.-dot(textiles[i].rgb,vec3(.2126,.7152,.0722)))*fold(i,p,source-p,.034);
        shade=max(shade,.87*smoothstep(shadeDrop[i]-.076,shadeDrop[i]+.076,source.y));
        light=aperture(i,p,n,source,area)*(1.-shade);
      }
      vec3 r=p+.028*n-source;
      vec3 h=i<3?vec3(-r.x,r.y,r.z):i==3?vec3(-r.z,r.y,-r.x):i<6?vec3(r.x,r.y,-r.z):vec3(r.x,-r.z,-r.y);
      if(h.z>.15){
        vec2 l=.5+h.xy/(${2 * tan}*h.z);
        vec2 boundary=abs(l-.5);
        float edge=1.-smoothstep(.405,.491,max(boundary.x,boundary.y));
        if(edge>0.){
          vec2 uv=(offset+l)*vec2(.25,.5);
          if(!refining)uv=.5*(uv+vec2(float(j%2),float(j/2)));
          light*=1.-.844*throughGlass(uv,h.z)*edge;
        }
      }
      energy+=light;
    }
    return energy/float(taps);
  }
  // Finite highlights from the windows. The apparent angular opening
  // broadens with roughness, so varnished oak and metal respond differently.
  float rectangle(int i,vec3 p,vec3 R,float r,vec2 size){
    vec3 d=opening[i]-p;
    float forward=i==3?R.x:(i<3?-R.z:R.z);
    if(forward<.045)return 0.;
    float t=(i==3?d.x:i<3?-d.z:d.z)/forward;
    if(t<0.||t>13.5)return 0.;
    vec3 miss=d-t*R;
    vec2 delta=abs(vec2(i==3?miss.z:miss.x,miss.y));
    float sigma=.048+t*(.004+.74*r*r);
    vec2 mask=1.-smoothstep(size-vec2(sigma),size+vec2(sigma),delta);
    return mask.x*mask.y*(1.-.86*smoothstep(shadeDrop[i]-sigma,shadeDrop[i]+sigma,d.y+p.y-miss.y))/(1.+.39*sigma*sigma);
  }
  vec3 highlights(vec3 p,vec3 n,vec3 eye,float r,float metal,vec3 tint){
    if(cutaway>.5||r>.76||p.y<-.01||p.y>2.7||p.x<0.||p.x>8.3||p.z<0.||p.z>10.9)return vec3(0.);
    vec3 R=reflect(-eye,n);
    float power=0.;
    const vec2 panes[6]=vec2[6](vec2(.51,.68),vec2(.70,.685),vec2(.392,.897),
      vec2(.59,.685),vec2(.69,.67),vec2(.51,.68));
    int first=p.x>4.49&&p.z<8.64?1:p.z<3.19?0:p.z>8.59&&p.x>4.58?4:p.z>7.54&&p.x<2.4?5:-1;
    if(first<0)return vec3(0.);
    int end=first==1?4:first+1;
    for(int i=first;i<end;i++)power+=rectangle(i,p,R,r,panes[i])*(1.-fold(i,p,R,.068)*(1.-textiles[i].g));
    vec3 f=mix(vec3(.051),tint,metal);
    float g=pow(1.-clamp(dot(n,eye),0.,1.),4.);
    vec3 coefficient=mix(f,vec3(.76),g*(1.-r));
    return vec3(.90,.96,1.)*coefficient*power*daylight*1.72*(1.-smoothstep(.56,.76,r));
  }
`;

// Each opening sees the actual scene through a broad perspective camera.
// Store only depth, and reuse it between edits. For photo samples the source
// moves across the aperture to integrate the penumbra behind furniture.
export function lightAtlas(renderer, scene, shared, mobile) {
  function depthAtlas(cell, scale = 1) {
    const sw = 4 * cell * scale,
      sh = 2 * cell * scale;
    const depthTexture = new T.DepthTexture(sw, sh, T.UnsignedIntType);
    depthTexture.compareFunction = T.LessEqualCompare;
    depthTexture.magFilter = depthTexture.minFilter = T.LinearFilter;
    const target = new T.WebGLRenderTarget(sw, sh, {
      depthTexture,
      format: T.RedFormat,
      magFilter: T.NearestFilter,
      minFilter: T.NearestFilter,
    });
    return { cell, sw, sh, target };
  }
  const quick = depthAtlas(mobile ? 164 : 232, 2),
    fine = depthAtlas(mobile ? 224 : 352);
  // A link may open outdoors and skip every interior depth pass. Even
  // in an untaken shader branch, WebGL still validates shadow samplers.
  renderer.initRenderTarget(quick.target);
  const mask = new T.MeshDepthMaterial({ side: T.DoubleSide });
  mask.colorWrite = false;
  const camera = new T.PerspectiveCamera((Math.atan(tan) * 360) / Math.PI, 1, near, far);
  const emit = Array.from({ length: 32 }, () => V());
  Object.assign(shared, {
    shadeDrop: { value: new Float32Array(6).fill(3) },
    textiles: { value: Array.from({ length: 6 }, () => new T.Vector4(1, 1, 1, 0)) },
    occluders: { value: quick.target.depthTexture },
    emit: { value: emit },
    interior: { value: 0 },
    photographic: { value: 0 },
    hasPendant: { value: 1 },
    readerAt: { value: V(7.83, 1.558, 8.11) },
  });
  const point = V();
  function lights(u, v, offset) {
    for (let i = 0; i < 6; i++) {
      const [x, y, z, w, h] = sources[i];
      emit[offset + i].set(x + (i === 3 ? 0 : w * u), y + v * h, z + (i === 3 ? w * u : 0));
    }
    emit[offset + 6].copy(shared.pendantAt.value).add(point.set(0.218 * u, -0.226, 0.218 * v));
    const bamboo = shared.readerAt.value.y < 1.3,
      span = bamboo ? 0.084 : 0.196;
    emit[offset + 7].copy(shared.readerAt.value).add(point.set(span * v, bamboo ? -0.019 : -0.095, span * u));
  }
  function previewLights() {
    preview.forEach(([u, v], i) => lights(u, v, i * 8));
  }
  previewLights();
  let dirty = true,
    offCentre = false;
  const up = V(0, 1, 0),
    top = V(0, 0, -1);
  let ultraFine;
  function bake(enabled, u = 0, v = 0, ultra = false) {
    shared.interior.value = enabled ? 1 : 0;
    if (!enabled) return;
    const jittered = u !== 0 || v !== 0;
    if (jittered && ultra && !ultraFine)
      ultraFine = depthAtlas(
        Math.min(mobile ? 320 : 544, Math.floor(renderer.capabilities.maxTextureSize / 4)),
      );
    const { target, cell, sw, sh } = jittered ? (ultra ? ultraFine : fine) : quick;
    shared.occluders.value = target.depthTexture;
    if (jittered) lights(u, v, 0);
    else if (dirty || offCentre) previewLights();
    offCentre = jittered;
    if (!dirty && !jittered) return;
    const hidden = [],
      old = renderer.getRenderTarget(),
      before = renderer.autoClear,
      orig = scene.overrideMaterial,
      bg = scene.background;
    const shadow = renderer.shadowMap.enabled;
    scene.traverseVisible((o) => {
      if (
        o.userData.outdoors ||
        o.userData.swing ||
        o.isSprite ||
        o.userData.reflect ||
        (o.isMesh &&
          (!o.castShadow || (o.material.emissiveIntensity > 0 && o.material.emissive?.getHex() !== 0)))
      ) {
        hidden.push(o);
        o.visible = false;
      }
    });
    try {
      scene.background = null;
      scene.overrideMaterial = mask;
      renderer.autoClear = false;
      renderer.shadowMap.enabled = false;
      target.viewport.set(0, 0, sw, sh);
      renderer.setRenderTarget(target);
      renderer.clear(false, true, false);
      for (let j = 0; j < (jittered ? 1 : 4); j++)
        for (let i = 0; i < 8; i++) {
          const source = emit[i + 8 * j];
          camera.position.copy(source);
          camera.up.copy(i < 6 ? up : top);
          camera.lookAt(point.addVectors(source, directions[i]));
          // Use the target's pixel viewport, independent of display density.
          target.viewport.set(
            ((i % 4) + (j % 2) * 4) * cell,
            (Math.floor(i / 4) + Math.floor(j / 2) * 2) * cell,
            cell,
            cell,
          );
          renderer.setRenderTarget(target);
          renderer.render(scene, camera);
        }
      if (!jittered) dirty = false;
    } finally {
      renderer.setRenderTarget(old);
      scene.overrideMaterial = orig;
      scene.background = bg;
      renderer.autoClear = before;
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
