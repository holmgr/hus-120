import { delta } from './survey.js';
import * as T from 'three';
import { units, settings, spectrum, fixtureCount, extraCount } from '../planner/lighting.js';
import { spots } from './site.js';

// Coordinates of the underside of each lens. The last three sources follow
// their shades, including the flush mount when a room is used for riding.
const N = extraCount + 10,
  near = 0.055,
  far = 6.9,
  tan = 1.613;
const centres = [...spots.map(([x, z]) => [x, 2.661, z]), [0.83, 2.555, 4.14], [1.96, 2.555, 4.08]];
export const fixtureCode = `
  uniform highp sampler2DShadow spotDepth;
  uniform vec3 downAt[16];
  uniform vec3 lampFlux[${fixtureCount + extraCount}];
  uniform vec3 pool[9];
  uniform float socketAt[${N}];
  uniform vec4 accents[${N}];
  uniform vec3 accentAim[${N}];
  uniform int accentCount;
  // The down-light cameras face -Y, with the top of each tile pointing
  // towards the garden. Clamp sample coordinates inside the tile border.
  float shaft(int i,vec3 p,vec3 n){
    vec3 d=downAt[i]-p;
    if(d.y<.012)return 0.;
    float d2=dot(d,d);
    vec3 l=d*inversesqrt(d2);
    float cone=(i<11)?smoothstep(.555,.942,l.y):smoothstep(.398,.798,l.y);
    float nl=max(0.,dot(n,l));
    if(cone<.001||nl<.001)return 0.;
    float clear=1.;
    if(cutaway<.5){
      d-=n*.016;
      float z=max(${near},d.y-.018-(.002+.008*(1.-nl))*d.y);
      float depth=(${far}-${far * near}/z)/${far - near};
      vec2 uv=vec2(-d.x,d.z)/(${2 * tan}*max(.035,d.y));
      float edge=max(abs(uv.x),abs(uv.y));
      vec2 addr=(vec2(i%4,i/4)+.5+clamp(uv,vec2(-.493),vec2(.493)))*.25;
      float shadow=texture(spotDepth,vec3(addr,depth));
      clear=1.-.84*(1.-shadow)*(1.-smoothstep(.383,.49,edge));
    }
    return cone*clear*nl/(d2+.52);
  }
  // Finite sources for glossy surfaces. The wide lobe at high roughness
  // is deliberately dimmer, to preserve a compact glint on polished rims.
  float glint(vec3 d,vec3 ray,float radius,float spread){
    float along=dot(d,ray);
    if(along<.003)return 0.;
    vec3 miss=d-ray*along;
    float blur=radius+.035*along+spread*along;
    float x=dot(miss,miss)/(blur*blur);
    return 1./((1.+x*3.1)*(1.+x*3.1))*(radius+.021)/blur;
  }
  vec3 fixtureHighlights(vec3 p,vec3 n,vec3 eye,float r,float metal,vec3 tint){
    if(cutaway>.5||r>.54||p.x<0.||p.x>8.3||p.z<0.||p.z>10.9||p.y>2.66)return vec3(0.);
    vec3 ray=reflect(-eye,n);
    float s=r*r*.83;
    vec3 power=vec3(0.);
    if(p.x<2.435&&p.z>=3.19&&p.z<7.54){
      bool bath=p.z>5.04;
      for(int i=8;i<13;i++){
        if(bath==(i<11))power+=lampFlux[i]*glint(downAt[i]-p,ray,i<11?.055:.139,s)*1.93;
      }
      vec3 strip=vec3(1.95,1.93,bath?7.327:3.405)-p;
      strip.x=clamp(ray.x*abs(strip.z)/max(.18,abs(ray.z)),strip.x-.216,strip.x+.216);
      vec3 mirrorLamp=lampFlux[bath?21:22];
      power+=mirrorLamp*glint(strip,ray,.041,s)*2.1;
      strip.y-=.749;
      power+=mirrorLamp*glint(strip,ray,.025,s)*1.136;
    }else if(p.x>4.49&&p.z<8.63){
      if(p.z<5.55){
        for(int i=3;i<8;i++)power+=lampFlux[i]*glint(downAt[i]-p,ray,.042,s)*2.24;
        power+=lampFlux[16]*glint(pendantAt-p,ray,.226,s)*1.04;
        vec3 strip=vec3(8.012,1.438,1.637)-p;
        strip.z=clamp(ray.z*abs(strip.x)/max(.18,abs(ray.x)),strip.z-1.534,strip.z+1.534);
        power+=lampFlux[20]*glint(strip,ray,.026,s)*1.65;
        power+=lampFlux[29]*glint(vec3(7.84,1.40,2.56)-p,ray,.047,s)*1.35;
      }else if(readerAt.x>-.01)power+=lampFlux[17]*glint(readerAt-p,ray,.153,s)*1.26;
    }else if(p.x<2.43&&p.z>7.54||p.x>4.49&&p.z>8.63||p.z<3.19){
      int lamp=p.z<3.19?13:p.x>4.49?15:14;
      power+=lampFlux[lamp]*glint(downAt[lamp]-p,ray,.18,s)*1.16;
    }else{
      for(int i=0;i<3;i++)power+=lampFlux[i]*glint(downAt[i]-p,ray,.047,s)*1.733;
    }
    vec3 f=mix(vec3(.052),tint,metal);
    float fresnel=pow(1.-clamp(dot(n,eye),0.,1.),4.);
    return mix(f,vec3(.69),fresnel)*power*(1.-smoothstep(.34,.55,r));
  }
  vec3 overhead(vec3 p,vec3 n,float lounge,float hall,float wet,float back,float front,float south){
    vec3 ceiling=vec3(0.);
    if(p.z<6.45&&lounge>.001){
      for(int i=3;i<8;i++)ceiling+=lampFlux[i]*shaft(i,p,n)*lounge*.923;
    }
    if(hall>.001&&p.x<5.4&&p.z>3.){
      for(int i=0;i<3;i++)ceiling+=lampFlux[i]*shaft(i,p,n)*hall*1.164;
    }
    if(wet>.001){
      if(p.z<5.15)ceiling+=1.36*wet*(lampFlux[11]*shaft(11,p,n)+lampFlux[12]*shaft(12,p,n));
      else for(int i=8;i<11;i++)ceiling+=lampFlux[i]*shaft(i,p,n)*wet*1.097;
    }
    if(back*(1.-south)>.001)ceiling+=lampFlux[13]*1.126*shaft(13,p,n)*back*(1.-south);
    if(front>.001)ceiling+=1.174*front*mix(lampFlux[14]*shaft(14,p,n),lampFlux[15]*shaft(15,p,n),south);
    return ceiling;
  }
  // The axis of a moveable desk lamp follows the shade. Model the
  // luminous area instead of an unbounded point at touching distance.
  vec3 localLight(vec3 p,vec3 n){
    vec3 sum=vec3(0.);
    if(p.y>3.1||p.z< -5.7||p.z>11.05||p.x< -1.||p.x>9.6)return sum;
    for(int i=0;i<accentCount;i++){
      vec4 source=accents[i];
      vec3 d=p-source.xyz;
      float d2=dot(d,d);
      bool task=source.w<0.,floorLamp=source.w< -1.5;
      if(d2>(floorLamp?9.:task?1.69:.26))continue;
      int channel=int(socketAt[i]);
      vec3 flux=channel<0?vec3(0.):lampFlux[channel];
      vec3 dir=d*inversesqrt(d2+.0002);
      float diffuse=.122+.878*max(0.,-dot(n,dir));
      if(floorLamp){
        sum+=flux*diffuse*.967*(1.-smoothstep(3.,9.,d2))/(d2+.42);
      }else if(task){
        float beam=smoothstep(.43,.934,dot(dir,accentAim[i]));
        sum+=flux*diffuse*(.05+.555*beam)*(1.-smoothstep(.73,1.69,d2))/(d2+.131);
      }else{
        sum+=flux*vec3(.89,.66,.42)*diffuse*.013*source.w*(1.-smoothstep(.069,.247,d2))/(d2+.012);
      }
    }
    return sum*(1.-.54*cutaway);
  }
`;

export function localLights(renderer, scene, shared, mobile) {
  const cell = mobile ? 144 : 224,
    side = 4 * cell;
  const depthTexture = new T.DepthTexture(side, side, T.UnsignedIntType);
  depthTexture.compareFunction = T.LessEqualCompare;
  depthTexture.minFilter = depthTexture.magFilter = T.LinearFilter;
  const target = new T.WebGLRenderTarget(side, side, {
    depthTexture,
    format: T.RedFormat,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  });
  renderer.initRenderTarget(target);
  const camera = new T.PerspectiveCamera((Math.atan(tan) * 360) / Math.PI, 1, near, far);
  camera.up.set(0, 0, -1);
  const mask = new T.MeshDepthMaterial({ side: T.DoubleSide });
  mask.colorWrite = false;
  const downAt = Array.from({ length: 16 }, (_, i) => new T.Vector3(...(centres[i] || [0, -10, 0])));
  const accents = Array.from({ length: N }, () => new T.Vector4());
  const accentAim = Array.from({ length: N }, () => new T.Vector3());
  const accentCount = { value: 0 },
    at = new T.Vector3();
  const socketAt = new Float32Array(N);
  const lampFlux = Array.from({ length: fixtureCount + extraCount }, () => new T.Vector3());
  const pool = Array.from({ length: 9 }, () => new T.Vector3());
  const roomIds = ['living', 'kitchen', 'bed', 'study', 'guest', 'hall', 'bath', 'wc', 'closet'];
  const watts = [
    0.33, 0.33, 0.34, 0.125, 0.125, 0.125, 0.125, 0.125, 0.227, 0.226, 0.227, 1, 0.65, 0.63, 0.625, 0.625,
    0.255, 1, 0.185, 0.185, 0.22, 0.32, 0.35, 0, 0, 0, 0, 0, 0, 0.085,
  ];
  let design = null,
    items = [];
  // Pool only a small fraction of each fitting for indirect bounce and
  // spill through the windows. The directed lobes stay at the source.
  function tune(d) {
    if (d && d !== design) {
      design = d;
      items = units(d);
    }
    for (const v of lampFlux) v.setScalar(0);
    for (const v of pool) v.setScalar(0);
    for (const l of items) {
      const { kelvin, on, level } = settings(design, l, shared.lamps.value);
      if (!on) continue;
      const flux = lampFlux[l.slot].fromArray(spectrum(kelvin)).multiplyScalar(level * 0.01);
      const idx = roomIds.indexOf(l.room);
      if (idx >= 0)
        pool[idx].addScaledVector(flux, watts[l.slot] ?? (l.id.startsWith('desk.') ? 0.154 : 0.559));
    }
  }
  Object.assign(shared, {
    lampFlux: { value: lampFlux },
    pool: { value: pool },
    socketAt: { value: socketAt },
    downAt: { value: downAt },
    spotDepth: { value: depthTexture },
    accents: { value: accents },
    accentAim: { value: accentAim },
    accentCount,
  });
  let dirty = true,
    moved = true;
  function collect() {
    let count = 0;
    const dy = delta(scene.userData.planConfig, 'ceiling');
    centres.forEach((v, i) => {
      downAt[i].y = v[1] + dy;
    });
    scene.updateMatrixWorld();
    scene.traverse((o) => {
      if (!o.userData.lights) return;
      for (const { at: origin, axis, power, slot, socket } of o.userData.lights) {
        at.copy(origin).applyMatrix4(o.matrixWorld);
        if (slot !== undefined) {
          downAt[slot].copy(at);
          continue;
        }
        if (count === N) continue;
        socketAt[count] = socket ?? -1;
        accents[count].set(at.x, at.y, at.z, power);
        if (axis) accentAim[count].copy(axis).transformDirection(o.matrixWorld);
        count++;
      }
    });
    accentCount.value = count;
    moved = false;
  }
  function bake(inside) {
    if (moved) collect();
    if (!dirty || !inside) return;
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
      target.viewport.set(0, 0, side, side);
      renderer.setRenderTarget(target);
      renderer.clear(false, true, false);
      for (const [i, s] of downAt.entries()) {
        camera.position.copy(s);
        camera.lookAt(s.x, s.y - 1, s.z);
        target.viewport.set((i % 4) * cell, Math.floor(i / 4) * cell, cell, cell);
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
      }
      dirty = false;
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
    tune,
    invalidate() {
      dirty = moved = true;
    },
    move() {
      moved = true;
    },
  };
}
