import { PI, rad, clamp } from '../house/site.js';

export const walkEye = 1.42;

// Names describe the angle even when the furniture is rearranged.
const cameraNames = {
  living: ['From the kitchen', 'Towards the window', 'Across the room', 'Sofa view', 'Shelf view'],
  kitchen: ['From the living room', 'From the terrace door', 'Worktop'],
  bed: ['From the door', 'Headboard wall', 'From the window'],
  study: ['From the door', 'Across the room'],
  guest: ['Across the room', 'Towards the window', 'From the corner'],
  hall: ['From the entrance', 'Towards the front door', 'Along the passage', 'From the bedrooms'],
  bath: ['Shower', 'Vanity', 'Laundry'],
  wc: ['Basin', 'From the corner'],
  closet: ['From the bedroom', 'Towards the shelves'],
  deck: ['Along the terrace', 'Towards the shed', 'From the kitchen door'],
  garden: ['From the lawn', 'Towards the kitchen', 'Garden shed', 'Tree view'],
  side: ['Towards the garden', 'Towards the street', 'Hedge from the street'],
  front: ['Driveway', 'Parking bay', 'Front door', 'Across the driveway', 'Street view', 'Front view'],
};
export function cameraNamesFor(room, cycling, sofa) {
  if (room === 'study' || room === 'guest') {
    if (cycling)
      return room === 'study' ? ['Both bikes', 'Zwift Ride'] : ['Both bikes', 'Zwift Ride', 'Road bike'];
    if (sofa && room === 'guest') return ['Across the room', 'Towards the window', 'Sofa view'];
  }
  return cameraNames[room];
}

// Angles are calibrated for a 1.37:1 canvas, after subtracting the design
// panel. A softly changing diagonal angle leaves enough horizontal context
// on a phone without stretching the room on an ultra-wide monitor.
export function framing(room, index = 0) {
  if (room === 'living' && index === 4) return 55;
  if (room === 'living' && index === 3) return 62;
  if (room === 'guest' && index === 2) return 69;
  // The last two street viewpoints retain the three-quarter angle
  // and a wider straight-on composition from the walkable street.
  if (room === 'front') return [54, 38, 64, 41, 54, 75][index] || 54;
  if (room === 'garden' && index === 3) return 53;
  if (room === 'side') return [64, 64, 53][index] || 64;
  return (
    { bath: 74, wc: 81, closet: 73, study: 72, guest: 72, bed: 70, hall: 70, deck: 66, garden: 64 }[room] ||
    69
  );
}
const aspectScale = (a) => (1.37 / a) ** (a < 1.37 ? 0.6 : 0.48);
export const photographicLens = (mm) => mm === 24 || mm === 16;
// Match the diagonal angle of a full-frame equivalent lens. Convert it
// to the same field slider as Auto, accounting for the visible canvas.
// The existing safety limits on very elongated canvases still apply.
export function lensFraming(mm, aspect) {
  const a = clamp(aspect, 0.28, 4.4);
  const half = Math.hypot(36, 24) / (2 * mm * Math.hypot(a, 1));
  return clamp((360 / PI) * Math.atan(half / aspectScale(a)), 32, 93);
}
export function cameraAngles(base, aspect) {
  const half = Math.tan(rad(base) * 0.5);
  const a = clamp(aspect, 0.28, 4.4);
  const extent = Math.min(Math.tan(rad(53)), Math.tan(rad(54)) / a, half * aspectScale(a));
  return { vertical: (2 * Math.atan(extent) * 180) / PI, horizontal: (2 * Math.atan(a * extent) * 180) / PI };
}

// A driveway detail shot uses a long lens. Once the viewer walks away
// from that position, return to a general-purpose exterior or room angle.
export const walkingFraming = (room) =>
  ['front', 'deck', 'side', 'garden'].includes(room) ? 66 : framing(room);

// Two-point perspective. Use an off-centre image plane near the horizon.
// Gradually engage normal pitch when looking steeply up or down. The centre
// ray retains the direction that was selected by the user at every angle.
export function uprightPitch(pitch, fov, enabled = true) {
  if (!enabled) return { pitch, shift: 0 };
  const u = clamp((Math.abs(pitch) - rad(13)) / rad(33), 0, 1);
  const residual = pitch * (1 - u * u * (3 - 2 * u));
  return { pitch: pitch - residual, shift: Math.tan(residual) / Math.tan(rad(fov) * 0.5) };
}
