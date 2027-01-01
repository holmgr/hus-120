import * as T from 'three';
import { roomRects, W, H } from '../house/site.js';

// A fairly small, filtered cube is sufficient to put the actual window
// and fixtures into chrome, porcelain and brushed stainless steel. The
// window highlights in the daylight model supply the very bright part.
const zones = [
  [{ x: 4.56, z: 0, X: W, Z: 8.61 }, [6.96, 1.421, 2.284]],
  [roomRects.bath, [1.32, 1.419, 6.426]],
  [roomRects.wc, [2.09, 1.413, 4.087]],
  [roomRects.study, [1.328, 1.407, 9.047]],
  [roomRects.bed, [2.52, 1.44, 1.32]],
  [roomRects.guest, [5.715, 1.415, 9.698]],
  [roomRects.hall, [3.109, 1.421, 7.88]],
  [{ x: -0.27, z: -5.84, X: 11.86, Z: -0.146 }, [5.368, 1.303, -1.476]],
  [{ x: -0.18, z: 11.08, X: 11.83, Z: 17.61 }, [3.271, 1.54, 13.826]],
];
export function specularRoom(renderer, scene, camera, compact, half) {
  const u = {
    localRoom: { value: null },
    localOrigin: { value: new T.Vector3() },
    localLower: { value: new T.Vector3() },
    localUpper: { value: new T.Vector3() },
    localStrength: { value: 0 },
  };
  const size = compact ? 96 : 192;
  let probe,
    zone = null;
  function clear() {
    u.localRoom.value = null;
    u.localStrength.value = 0;
  }
  function update(interior, walk) {
    if (!walk) return;
    const { x, z } = camera.position;
    // Include a little of the doorway in each room. For the bath and WC,
    // a useful sightline starts just outside the clear opening.
    const active = zones.find(
      ([b], i) =>
        x >= b.x - 0.16 &&
        x <= b.X + (i === 1 || i === 2 ? 0.35 : 0.16) &&
        z >= b.z - 0.035 &&
        z <= b.Z + 0.035,
    );
    if (!active) return;
    const [bounds, point] = active;
    if (!probe) {
      const target = new T.WebGLCubeRenderTarget(size, {
        type: half ? T.HalfFloatType : T.UnsignedByteType,
        generateMipmaps: true,
        minFilter: T.LinearMipmapLinearFilter,
      });
      probe = new T.CubeCamera(0.083, 141, target);
    }
    if (zone !== active) {
      probe.position.set(...point);
      probe.update(renderer, scene);
      u.localOrigin.value.copy(probe.position);
      u.localLower.value.set(
        bounds.x - 0.032,
        bounds.Z < 0 || bounds.z > 11 ? -0.242 : -0.01,
        bounds.z - 0.032,
      );
      u.localUpper.value.set(bounds.X + 0.032, H, bounds.Z + 0.032);
      zone = active;
    }
    u.localRoom.value = probe.renderTarget.texture;
    u.localStrength.value = bounds.Z < 0 || bounds.z > 11 ? 1 - interior : interior;
  }
  return {
    uniforms: u,
    clear,
    update,
    invalidate() {
      zone = null;
    },
  };
}

export const lustreCode = `
  uniform samplerCube localRoom;
  uniform vec3 localOrigin,localLower,localUpper;
  uniform float localStrength;
  vec3 reflectedRoom(vec3 p,vec3 ray,float lod){
    vec3 hit=mix(localLower,localUpper,step(vec3(0.),ray));
    vec3 t=abs(hit-p)/max(abs(ray),vec3(.0001));
    float distance=min(t.x,min(t.y,t.z));
    vec3 direction=p+ray*distance-localOrigin;
    return textureLod(localRoom,direction,lod).rgb;
  }
  vec3 specularDetail(vec3 p,vec3 n,vec3 eye,float r,float metallic,vec3 pigment,vec3 indirect,float brushed){
    if(localStrength<.002||any(lessThan(p,localLower))||any(greaterThan(p,localUpper)))return vec3(0.);
    vec3 ray=reflect(-eye,n);
    // Correct parallax by intersecting the reflected ray with the room
    // envelope, then looking up that point from the fixed capture centre.
    vec3 source=reflectedRoom(p,ray,.37+9.4*r*r+2.396*r);
    if(brushed>.5){
      // A horizontal brushing direction spreads a vertical window edge
      // along the perpendicular. Integrate the capture symmetrically.
      vec3 stretch=vec3(0.,r*.377,0.);
      source*=.31;
      source+=.228*reflectedRoom(p,ray+stretch,2.38)+.228*reflectedRoom(p,ray-stretch,2.38);
      source+=.117*reflectedRoom(p,ray+stretch*2.39,2.88)+.117*reflectedRoom(p,ray-stretch*2.39,2.88);
    }
    float grazing=pow(1.-clamp(dot(n,eye),0.,1.),5.);
    vec3 f=mix(vec3(.048),pigment,metallic);
    vec3 spec=mix(f,vec3(.91),grazing*(1.-r));
    return (min(source,vec3(3.))*spec*(.83-.235*r)-indirect*.83)*localStrength;
  }
`;
