import * as T from 'three';
import { pass } from './film.js';

// Integrate the visible part of the sky once per outdoor layout. Pack the
// fraction blocked and its first directional moment into 30 flat slices.
// The walk, print, car and reflected views sample the same field.
const layout = `
  const vec2 tile=vec2(144.,216.);
  const vec2 grid=vec2(6.,5.);
  const vec3 skyOrigin=vec3(-2.5,-.3,-6.);
  const vec3 skyDensity=vec3(9.,6.,9.);
`;
export const openSkyCode = `
  uniform sampler2D skyField;
  ${layout}
  vec4 skyLayer(vec2 s,float i){
    return texture2D(skyField,(s+vec2(mod(i,6.),floor(i/6.)))/grid);
  }
  float skyCover(vec3 p,vec3 n){
    if(cutaway>.5)return 0.;
    vec3 loc=((p+n*.125)-skyOrigin)*skyDensity;
    float h=clamp(loc.y-.5,0.,28.9999),y=floor(h);
    vec2 st=loc.xz/tile;
    vec2 distance=min(st,vec2(1.)-st);
    float fall=smoothstep(.003,.101,min(distance.x,distance.y))*(1.-smoothstep(26.,30.,loc.y));
    if(fall<.001)return 0.;
    vec4 field=mix(skyLayer(st,y),skyLayer(st,y+1.),h-y);
    vec3 moment=field.rgb-vec3(.5);
    float cover=(field.a+1.79*dot(moment,n))/(1.+.893*max(n.y,0.));
    return fall*clamp(cover,0.,1.);
  }
`;

const width = 4,
  height = 6,
  count = width * height;
const integrate =
  layout +
  `
  uniform highp sampler2DShadow skyDepth;
  uniform mat4 viewToDepth[${count}];
  uniform vec3 direction[${count}];
  void main(){
    vec2 cell=floor(gl_FragCoord.xy/tile);
    vec2 coord=gl_FragCoord.xy-cell*tile;
    float layer=cell.x+cell.y*grid.x;
    vec3 point=skyOrigin+vec3(coord.x,layer+.5,coord.y)/skyDensity;
    vec4 sum=vec4(0.);
    for(int i=0;i<${count};i++){
      vec3 q=(viewToDepth[i]*vec4(point,1.)).xyz*.5+.5;
      vec2 uv=(vec2(i%${width},i/${width})+q.xy)/vec2(${width}.,${height}.);
      float blocked=1.-texture(skyDepth,vec3(uv,q.z-.00165));
      sum+=blocked*vec4(direction[i],1.);
    }
    gl_FragColor=sum/${count}.+vec4(.5,.5,.5,0.);
  }
`;

export function skyVisibility(renderer, scene, shared, mobile) {
  const cell = mobile ? 192 : 288,
    w = width * cell,
    h = height * cell;
  const depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType);
  depthTexture.compareFunction = T.LessEqualCompare;
  depthTexture.minFilter = depthTexture.magFilter = T.LinearFilter;
  const depth = new T.WebGLRenderTarget(w, h, { depthTexture, format: T.RedFormat });
  const field = new T.WebGLRenderTarget(144 * 6, 216 * 5, { depthBuffer: false });
  const matrices = [],
    directions = [],
    cameras = [];
  const centre = new T.Vector3(5.5, 2.2, 6);
  for (let i = 0; i < count; i++) {
    const angle = 2.39996323 * i + 0.017,
      y = (i + 0.5) / count,
      r = Math.sqrt(1 - y * y);
    const d = new T.Vector3(r * Math.cos(angle), y, r * Math.sin(angle));
    const camera = new T.OrthographicCamera(-15.4, 15.4, 15.4, -15.4, 0.1, 48.1);
    camera.position.copy(centre).addScaledVector(d, 24);
    camera.lookAt(centre);
    camera.updateMatrixWorld();
    cameras.push(camera);
    directions.push(d);
    matrices.push(new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  }
  const combine = pass(integrate, {
    skyDepth: { value: depthTexture },
    viewToDepth: { value: matrices },
    direction: { value: directions },
  });
  shared.skyField = { value: field.texture };
  const mask = new T.MeshDepthMaterial({ side: T.DoubleSide });
  mask.colorWrite = false;
  const leaves = new Map();
  function silhouette(mat) {
    if (!mat.alphaTest) return mask;
    if (!leaves.has(mat.map)) {
      const cut = new T.MeshDepthMaterial({ map: mat.map, alphaTest: mat.alphaTest, side: T.DoubleSide });
      cut.colorWrite = false;
      leaves.set(mat.map, cut);
    }
    return leaves.get(mat.map);
  }
  let dirty = true;
  function bake() {
    if (!dirty || shared.cutaway.value > 0.5) return;
    const bg = scene.background,
      old = renderer.getRenderTarget(),
      before = renderer.autoClear,
      shadow = renderer.shadowMap.enabled;
    const hidden = [],
      replaced = [];
    function gather(o, outside) {
      if (!o.visible) return;
      if (o.userData.skipSky) {
        hidden.push(o);
        o.visible = false;
        return;
      }
      if (o.isMesh) {
        if (!outside || !o.castShadow || !o.material.visible) {
          hidden.push(o);
          o.visible = false;
          return;
        }
        replaced.push([o, o.material]);
        o.material = silhouette(o.material);
      }
      for (const child of o.children) gather(child, outside || o.userData.outdoors);
    }
    try {
      gather(scene, false);
      scene.background = null;
      renderer.autoClear = false;
      renderer.shadowMap.enabled = false;
      depth.viewport.set(0, 0, w, h);
      renderer.setRenderTarget(depth);
      renderer.clear(false, true, false);
      for (let i = 0; i < count; i++) {
        depth.viewport.set((i % width) * cell, Math.floor(i / width) * cell, cell, cell);
        renderer.setRenderTarget(depth);
        renderer.render(scene, cameras[i]);
      }
      renderer.setRenderTarget(field);
      combine(renderer);
      dirty = false;
    } finally {
      renderer.setRenderTarget(old);
      scene.background = bg;
      renderer.autoClear = before;
      renderer.shadowMap.enabled = shadow;
      for (const o of hidden) o.visible = true;
      for (const [o, m] of replaced) o.material = m;
    }
  }
  return {
    bake,
    invalidate() {
      dirty = true;
    },
  };
}
