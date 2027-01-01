import * as T from 'three';
import { coverCode } from './weather.js';

// Only redraw the weather layer while the camera is at rest. The film and
// its resolved depth are the same ones used for the last photo sample.
export function precipitation(renderer, scene, camera, shared, target, mobile) {
  const side = mobile ? 1024 : 2048;
  const depth = new T.WebGLRenderTarget(side, side, {
    format: T.RedFormat,
    depthTexture: new T.DepthTexture(side, side, T.UnsignedIntType),
  });
  shared.catchment = { value: null };
  const ceiling = new T.OrthographicCamera(-23, 23, 23, -23, 0.1, 24.1);
  ceiling.position.set(4, 20, 5);
  ceiling.up.set(0, 0, -1);
  ceiling.lookAt(4, 0, 5);
  const mask = new T.MeshDepthMaterial({ side: T.DoubleSide });
  mask.colorWrite = false;
  const masked = new Map();
  let dirty = true;
  function collect() {
    if (!dirty || shared.atmosphere.value.y < 0.5 || shared.cutaway.value > 0.5) return;
    const bg = scene.background,
      old = renderer.getRenderTarget(),
      before = renderer.autoClear,
      shadow = renderer.shadowMap.enabled;
    const hidden = [],
      replaced = [];
    try {
      scene.traverseVisible((o) => {
        if (!o.isMesh) return;
        const m = o.material;
        if (!m.visible || !o.castShadow || o.userData.reflect || o.userData.backdropTrees) {
          hidden.push(o);
          o.visible = false;
          return;
        }
        let material = mask;
        if (m.alphaTest > 0 && m.map) {
          if (!masked.has(m.map)) {
            const cut = new T.MeshDepthMaterial({ side: T.DoubleSide, map: m.map, alphaTest: m.alphaTest });
            cut.colorWrite = false;
            masked.set(m.map, cut);
          }
          material = masked.get(m.map);
          material.alphaTest = m.alphaTest;
        }
        replaced.push([o, m]);
        o.material = material;
      });
      scene.background = null;
      renderer.autoClear = false;
      renderer.shadowMap.enabled = false;
      renderer.setRenderTarget(depth);
      renderer.clear(false, true, false);
      renderer.render(scene, ceiling);
      shared.catchment.value = depth.depthTexture;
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
  const motion = new T.Scene(),
    size = { value: new T.Vector2() },
    phase = { value: 0 };
  const shape = new T.InstancedBufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  shape.setIndex([0, 1, 2, 2, 1, 3]);
  shape.instanceCount = mobile ? 19700 : 32700;
  const uniform = { ...shared, px: size, phase, sceneZ: { value: target.depthTexture } };
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: uniform,
    vertexShader: `
      ${coverCode}
      uniform float phase,daylight;
      uniform vec3 atmosphere;
      uniform vec2 px;
      varying vec2 uvDrop;
      varying float strength;
      vec3 seed( float k ){
        vec3 v=fract(k*vec3(.103109,.11369,.13787));
        v+=dot(v,v.yzx+31.13);
        return fract((v.xxy+v.yzz)*v.zyx);
      }
      void main(){
        float id=float(gl_InstanceID)+1.;
        vec3 r=seed(id),q=seed(id+732.9);
        bool snow=atmosphere.z>.5;
        float age=phase*(snow?.768+q.z*.624:6.25+q.z*2.489);
        vec3 p=vec3(r.x*32.-12.,mod(r.y*11.54-age,11.54)-.94,r.z*32.-11.);
        p.xz+=vec2(.21,-.064)*age;
        if(snow)p.xz+=vec2(cos(q.y*13.+age*.76),sin(q.x*9.+age))*.24;
        p.xz=cameraPosition.xz+mod(p.xz-cameraPosition.xz+16.,32.)-16.;
        bool indoor=p.y<2.99&&p.x>-.16&&p.x<8.63&&p.z>-.34&&p.z<11.24;
        vec4 b=viewMatrix*vec4(p,1.);
        float d=-b.z;
        if(indoor||d<.315||d>18.||exposedToSky(p)<.44){
          gl_Position=vec4(0.,0.,2.,1.);strength=0.;uvDrop=vec2(0.);return;
        }
        float pixel=2.*d/(px.y*projectionMatrix[1][1]);
        float radius=snow?.0036+.0107*q.x*q.x:.0007+.00118*q.x;
        float wide=max(radius,(snow?1.09:.78)*pixel);
        float span=snow?wide*(1.+q.z*.24):.027+.041*q.z;
        vec2 axis=snow?vec2(sin(r.z*80.),cos(r.z*80.)):normalize((viewMatrix*vec4(-.21,1.,.064,0.)).xy);
        b.xy+=position.y*axis*span+position.x*vec2(axis.y,-axis.x)*wide;
        strength=smoothstep(.35,1.31,d)*(1.-smoothstep(8.,16.,d))*min(1.,radius/wide);
        strength*=(snow?.996:.648)*(.687+.313*q.y);
        gl_Position=projectionMatrix*b;uvDrop=position.xy;
      }`,
    fragmentShader: `
      uniform vec3 atmosphere;
      uniform vec2 px;
      uniform sampler2D sceneZ;
      uniform float daylight;
      varying vec2 uvDrop;
      varying float strength;
      void main(){
        float r=dot(uvDrop,uvDrop);
        if(r>=1.||gl_FragCoord.z>texture2D(sceneZ,gl_FragCoord.xy/px).r+.000001)discard;
        float s=strength*(1.-smoothstep(.043,.99,r));
        vec3 light=mix(atmosphere.z>.5?vec3(.294,.385,.522):vec3(.104,.153,.226),vec3(.887,.942,1.),smoothstep(0.,.578,daylight));
        gl_FragColor=vec4(light,s);
        #include <colorspace_fragment>
      }`,
  });
  const drops = new T.Mesh(shape, material);
  drops.frustumCulled = false;
  motion.add(drops);
  function paint(time) {
    if (shared.atmosphere.value.y < 0.5 || shared.cutaway.value > 0.5) return;
    phase.value = time;
    size.value.set(target.width, target.height);
    uniform.sceneZ.value = target.depthTexture;
    const clear = renderer.autoClear;
    try {
      renderer.autoClear = false;
      renderer.render(motion, camera);
    } finally {
      renderer.autoClear = clear;
    }
  }
  return {
    collect,
    paint,
    invalidate() {
      dirty = true;
    },
  };
}
