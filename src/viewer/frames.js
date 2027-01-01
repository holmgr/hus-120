import { clamp, rooms } from '../house/site.js';
import { navMesh } from './walk.js';
import { roomName } from '../planner/ride-room.js';
import { framing, cameraAngles, uprightPitch } from '../rendering/lens.js';
import { validLighting } from '../rendering/solar.js';
import { weatherValue } from '../rendering/weather.js';

// Saved cameras are independent of the scene. The sensor gate, lens
// shift and orientation are retained across viewport and device changes.
export const maxFrames = 12;
export const poseKeys = ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'fov', 'shift', 'ratio'];
export function safeFrame(f) {
  if (
    !f ||
    !Object.hasOwn(rooms, f.room) ||
    !['walk', 'exterior', 'doll'].includes(f.mode) ||
    !validLighting(f.time) ||
    weatherValue(f.weather) !== f.weather ||
    typeof f.title !== 'string' ||
    !f.title.trim() ||
    f.title.length > 64
  )
    return null;
  if (!poseKeys.every((k) => Number.isFinite(f[k]) && Math.abs(f[k]) <= 320)) return null;
  if (
    f.ratio < 0.165 ||
    f.ratio > 8 ||
    f.fov < 3 ||
    f.fov > 125 ||
    Math.abs(f.shift) > 3 ||
    Math.abs(f.pitch) > 1.59 ||
    Math.abs(f.roll) > 3.15
  )
    return null;
  const time = typeof f.time === 'object' ? { minute: f.time.minute, date: f.time.date } : f.time;
  return {
    title: f.title.trim(),
    room: f.room,
    time,
    weather: f.weather,
    mode: f.mode,
    ...(Array.isArray(f.target) &&
    f.target.length === 3 &&
    f.target.every(Number.isFinite) &&
    f.target[0] >= 0.35 &&
    f.target[0] <= 96 &&
    f.target.slice(1).every((v) => v >= 0 && v <= 1)
      ? { target: [...f.target] }
      : {}),
    ...(f.reference === true && f.room === 'garden' && f.z < -9 ? { reference: true } : {}),
    ...(Array.isArray(f.grade) && f.grade.length === 2 && f.grade.every(Number.isFinite)
      ? { grade: cleanGrade(f.grade[0], 100 * f.grade[1]) }
      : {}),
    ...Object.fromEntries(poseKeys.map((k) => [k, f[k]])),
  };
}
export function shotFromCamera(cam, props) {
  const turn = cam.rotation.clone().setFromQuaternion(cam.quaternion, 'YXZ');
  const { x, y, z } = cam.position;
  return safeFrame({
    ...props,
    x,
    y,
    z,
    yaw: -turn.y,
    pitch: turn.x,
    roll: -turn.z,
    fov: cam.fov,
    shift: cam.projectionMatrix.elements[9],
    ratio: cam.aspect,
  });
}
// A centred crop of the original gate. Vertical shift is a displacement
// on that gate and scales with the crop along with the focal length.
export function cropFactor(ratio, format = 0) {
  const target = format || ratio;
  return { width: Math.min(1, target / ratio), height: Math.min(1, ratio / target), ratio: target };
}
export function cropLens(frame, format = 0) {
  const crop = cropFactor(frame.ratio, format);
  return {
    ...frame,
    ratio: crop.ratio,
    shift: frame.shift / crop.height,
    fov: (Math.atan(Math.tan((frame.fov * Math.PI) / 360) * crop.height) * 360) / Math.PI,
  };
}
export function orient(camera, f) {
  camera.aspect = f.ratio;
  camera.near = f.mode === 'walk' ? 0.038 : 0.16;
  camera.far = f.mode === 'walk' ? 141 : 342;
  camera.position.set(f.x, f.y, f.z);
  camera.rotation.set(f.pitch, -f.yaw, -f.roll, 'YXZ');
  camera.fov = f.fov;
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[9] = f.shift;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld(true);
}
export function proofSize(ratio, mobile, large = false) {
  const scale = large ? (mobile ? 1270 : 1710) : mobile ? 641 : 904;
  const w = Math.min(scale, Math.round(scale * ratio)),
    h = Math.min(scale, Math.round(scale / ratio));
  return { width: w, height: h, passes: large ? (mobile ? 10 : 17) : mobile ? 4 : 6, proof: true };
}
// Compare the elevations in the same 4:3 gate. A least squares fit to
// window corners and eaves establishes the two street views. The shed
// and terrace have different positions here, so use equivalent sightlines.
export const studies = [
  ['From the street', 'front', 5.4825, 1.3973, 27.0147, -0.00092, -0.01644, -0.00283, 1000, 1054],
  ['Front corner', 'front', 10.6828, 1.4579, 20.2317, -0.58769, -0.06823, -0.01962, 1028.41, 1054],
  ['Along the gable', 'side', 9.3412, 1.3355, 15.5259, -0.11703, -0.01827, -0.02649, 1007.29, 1054],
  ['Garden elevation', 'garden', 5.3628, 1.3566, -12.8629, -2.87365, -0.04113, -0.01139, 1009.4, 556],
  ['Across the terrace', 'deck', 9.665, 1.323, -1.174, -1.37, -0.128, 0, 1010, 887],
  ['Garden shed', 'garden', 3.95, 1.44, -6.84, 2.484, -0.137, 0, 1004, 596],
  ['Deck edge', 'deck', 3.214, 1.389, -2.148, 1.14, -0.346, 0, 990, 596],
].map(([title, room, x, y, z, yaw, pitch, roll, focal, minute]) => ({
  title,
  room,
  x,
  y,
  z,
  yaw,
  pitch,
  roll,
  fov: (360 / Math.PI) * Math.atan(532.5 / focal),
  shift: 0,
  ratio: 4 / 3,
  time: { date: '2026-07-12', minute },
  weather: 0,
  mode: 'walk',
  reference: true,
}));
// Preset room views can follow the furniture. Solve from the same
// walkable positions as Walk, but hold a 4:3 gate on every device.
// Pinning one of these suggestions turns it into a fixed camera.
const interiors = [
  ['living', 0, 0, 'Living room'],
  ['living', 3, 3, 'Sofa'],
  ['kitchen', 0, 0, 'Kitchen & dining'],
  ['bed', 0, 1, 'Main bedroom'],
  ['study', 0, 0],
  ['guest', 0, 0],
  ['hall', 0, 0, 'Entrance hall'],
  ['bath', 0, 0, 'Bathroom'],
  ['living', 4, 3, 'Reading corner'],
];
export function interiorStudies(design) {
  const nav = navMesh(design),
    ratio = 4 / 3;
  return interiors.map(([room, index, time, name]) => {
    const station = nav.station(room, index);
    const fov = cameraAngles(framing(room, index), ratio).vertical;
    const { pitch, shift } = uprightPitch(station.pitch, fov);
    return {
      room,
      title: name || roomName(room, design.cfg),
      mode: 'walk',
      time,
      weather: 0,
      x: station.x,
      y: station.eye,
      z: station.z,
      yaw: station.yaw,
      pitch,
      shift,
      roll: 0,
      ratio,
      fov,
    };
  });
}
export function studyIndex(hash) {
  const n = Number(/^#showcase-([1-9]\d?)$/.exec(hash)?.[1]);
  return n >= 1 && n <= studies.length ? n - 1 : -1;
}
// A temporary lighting choice can be rendered, exported or saved as a
// new camera. The existing camera never changes when comparing skies.
export function relight(f, choice, current) {
  if (choice === 'current') return { ...f, time: current.time, weather: current.weather };
  return ['0', '1', '2', '3'].includes(choice) ? { ...f, weather: Number(choice) } : f;
}
export function albumData(raw) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {}
  const frames = Array.isArray(data?.frames)
    ? data.frames.map(safeFrame).filter(Boolean).slice(0, maxFrames)
    : [];
  return { auto: data?.auto !== false, frames };
}
export const cameraFormats = [
  ['Original', 0],
  ['3:2', 1.5],
  ['4:3', 4 / 3],
  ['4:5', 0.8],
  ['16:9', 16 / 9],
];
export const cleanGrade = (ev, warm) => [
  clamp(Number(ev) || 0, -1.5, 1.5),
  clamp(Number(warm) || 0, -100, 100) / 100,
];
