import * as T from 'three';
import { W, D } from '../house/site.js';

// Varnished wood, stone and glass reflect furnishings outside the view too.
// Project a second camera into the actual room. Clip at the surface to
// exclude everything below it, including the floor slab and the base units.
export function glossViews(renderer, scene, camera, compact, half) {
  const virtual = new T.PerspectiveCamera(),
    flipX = new T.Matrix4().makeScale(-1, 1, 1);
  const surface = new T.Plane(),
    clip = new T.Vector4(),
    q = new T.Vector4();
  const mirrorY = new T.Matrix4().makeScale(1, -1, 1),
    vp = new T.Matrix4(),
    frustum = new T.Frustum();
  const sides = compact ? 352 : 576;
  const opts = {
    type: half ? T.HalfFloatType : T.UnsignedByteType,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  };
  function receiver(height, lower, upper) {
    const target = new T.WebGLRenderTarget(1, 1, opts),
      box = new T.Box3(new T.Vector3(...lower), new T.Vector3(...upper));
    const uniforms = {
      roomView: { value: null },
      roomProjection: { value: new T.Matrix4() },
      sheen: { value: 0 },
      sheenSize: { value: sides },
    };
    return { height, target, box, uniforms };
  }
  const floor = receiver(0.003, [0, -0.01, 0], [W, 0.009, D]);
  const counter = receiver(0.907, [W - 0.665, 0.9, 0], [W, 0.93, 3.376]);
  const rain = receiver(-0.188, [-26, -0.27, 10], [35, -0.13, 39]);
  const boards = receiver(-0.046, [-8, -0.086, -3.39], [11, -0.01, -0.29]);
  const tilt = new T.Vector3(0, 1, 0);
  function capture({ height, target, uniforms }, studio) {
    const extent = studio?.studio ? sides * 3.1 : studio?.ultra ? sides * 2.5 : studio ? sides * 2 : sides;
    uniforms.sheenSize.value = extent;
    mirrorY.elements[13] = 2 * height;
    // The local X flip keeps the virtual camera right handed. Its signed
    // projection offset still matches a shifted architectural lens.
    virtual.matrix.multiplyMatrices(mirrorY, camera.matrixWorld).multiply(flipX);
    virtual.matrix.decompose(virtual.position, virtual.quaternion, virtual.scale);
    virtual.updateMatrixWorld(true);
    virtual.projectionMatrix.copy(camera.projectionMatrix);
    const m = virtual.projectionMatrix.elements;
    m[8] *= -1;
    surface.set(tilt, -height - 0.007).applyMatrix4(virtual.matrixWorldInverse);
    clip.set(surface.normal.x, surface.normal.y, surface.normal.z, surface.constant);
    q.set((Math.sign(clip.x) + m[8]) / m[0], (Math.sign(clip.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]);
    const coverage = clip.dot(q);
    if (coverage <= 0.001) return false;
    clip.multiplyScalar(2 / coverage);
    m[2] = clip.x;
    m[6] = clip.y;
    m[10] = 1 + clip.z;
    m[14] = clip.w;
    virtual.projectionMatrixInverse.copy(virtual.projectionMatrix).invert();
    uniforms.roomProjection.value.multiplyMatrices(virtual.projectionMatrix, virtual.matrixWorldInverse);
    const width = Math.max(16, Math.round(extent * Math.min(camera.aspect, 1)));
    const heightPx = Math.max(16, Math.round(extent * Math.min(1 / camera.aspect, 1)));
    target.setSize(width, heightPx);
    renderer.setRenderTarget(target);
    renderer.render(scene, virtual);
    return true;
  }
  function clear() {
    for (const slot of [floor, counter, rain, boards]) {
      slot.uniforms.roomView.value = null;
      slot.uniforms.sheen.value = 0;
    }
  }
  function update(inside, studio = false, wet = false) {
    if (inside <= 0 && !wet) return;
    const eye = camera.position;
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const drive =
      wet && eye.z > 7.72 && eye.y > 0.008 && frustum.intersectsBox(rain.box) && capture(rain, studio);
    const terrace =
      wet && eye.z < 5.4 && eye.y > 0.032 && frustum.intersectsBox(boards.box) && capture(boards, studio);
    const ground = inside > 0 && eye.y > 0.048 && frustum.intersectsBox(floor.box) && capture(floor, studio);
    const kitchen =
      inside > 0 &&
      eye.x > 3.74 &&
      eye.z < 8.72 &&
      eye.y > 0.95 &&
      frustum.intersectsBox(counter.box) &&
      capture(counter, studio);
    // Bind only after both passes so neither one can sample its render target.
    if (drive) {
      rain.uniforms.roomView.value = rain.target.texture;
      rain.uniforms.sheen.value = 1;
    }
    if (terrace) {
      boards.uniforms.roomView.value = boards.target.texture;
      boards.uniforms.sheen.value = 1;
    }
    if (ground) {
      floor.uniforms.roomView.value = floor.target.texture;
      floor.uniforms.sheen.value = inside;
    }
    if (kitchen) {
      counter.uniforms.roomView.value = counter.target.texture;
      counter.uniforms.sheen.value = inside;
    }
  }
  return {
    clear,
    update,
    rain: rain.uniforms,
    boards: boards.uniforms,
    floor: floor.uniforms,
    counter: counter.uniforms,
  };
}
export const glossCode = `
  uniform sampler2D roomView;
  uniform mat4 roomProjection;
  uniform float sheen,sheenSize;
  vec3 polish(vec3 value,vec3 p,vec3 n,vec3 eye,float rough){
    if(sheen<.001||n.y<.89)return value;
    vec4 projected=roomProjection*vec4(p,1.);
    vec2 uv=projected.xy/projected.w*.5+.5;
    float graze=pow(1.-clamp(dot(n,eye),0.,1.),4.);
    float spread=rough*rough*.061;
    uv+=n.xz*(.031+.036*graze);
    float lod=log2(max(1.,sheenSize*spread));
    vec3 mirrored=textureLod(roomView,uv,lod).rgb;
    // Soft, tinted sheen on open-pore wood, sharper grazing glints on
    // polished composite. The existing surface colour remains dominant.
    float strength=mix(.072,.046,smoothstep(.15,.55,rough));
    strength+=graze*(.687-.671*rough);
    return mix(value,min(mirrored,vec3(3.2)),strength*sheen);
  }
`;

export const wetGloss = `
  vec3 wetPaving(vec3 colour,vec3 p,vec3 normalAt,vec3 atEye,float timber){
    if(sheen<.001||atmosphere.y<.5||atmosphere.z>.5||normalAt.y<.69||p.y>.0)return colour;
    vec4 projected=roomProjection*vec4(p,1.);
    vec2 uv=projected.xy/projected.w*.5+.5;
    float edge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
    if(edge<=.0||projected.w<=.0)return colour;
    float incidence=1.-clamp(dot(atEye,vec3(0.,1.,0.)),0.,1.);
    float graze=pow(incidence,4.);
    vec2 plane=p.xz*1.94;
    float noise=wnoise(plane)*.55+wnoise(plane*3.86)*.33+wnoise(plane*24.)*.12;
    float smoothWater=smoothstep(.376,.731,noise);
    vec2 wave=vec2(wnoise(plane*18.57),wnoise(plane*13.53))-.5;
    uv+=wave*.00424+clamp(normalAt.xz,vec2(-.28),vec2(.28))*.024;
    float lod=log2(max(1.,sheenSize*mix(.023,.002,smoothWater)));
    vec3 mirrored=textureLod(roomView,uv,lod).rgb;
    float intensity=mix(.087+.342*graze,.331+.573*graze,smoothWater);
    intensity*=smoothstep(.0,.052,edge)*mix(.44,1.,exposedToSky(p))*(1.-.46*timber);
    return mix(colour,min(mirrored,vec3(3.76)),intensity);
  }
`;
