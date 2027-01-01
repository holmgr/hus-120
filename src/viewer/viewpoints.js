import { views, grade } from '../planner/sightlines.js';

export const overhead = {
  approach: { x: -2, z: 81, yaw: -0.89, pitch: 0.856, distance: 135, name: 'Approach' },
  row: { x: -18.5, z: 10, yaw: 1.04, pitch: 0.755, distance: 76, name: 'Our street' },
  all: { x: -27, z: 31, yaw: 1.22, pitch: 1.081, distance: 140, name: 'All 20 homes' },
  bend: { x: 4, z: 5, yaw: 1.224, pitch: 0.731, distance: 43, name: 'Our corner' },
};
export const initialPlace = () => ({ id: 'all', reverse: false, eye: 1.65, level: 1.18 });
function stop(id, name, x, z, X, Z, Y = 1.86, fov = 66) {
  return { id, name, from: [x, grade + 1.65, z], to: [X, Y, Z], fov };
}
// One visit around the loop, with views toward the street and façades.
// These are stops in public space. Never position the walker inside a
// neighbouring building.
export const stops = [
  stop('avenue', 'Along our street', -10.19, 20.44, -24, 18.86, 1.96, 63),
  stop('pair', 'The red pair', -22.53, 18.101, -25.34, 27.7, 2.25),
  stop('greens', 'Green façades', -31.75, 21.5, -25.06, 12.85, 1.36),
  stop('curve', 'North bend', -47.86, 19.92, -63.66, 35, 2.25),
  stop('pool', 'Pond path', -60.86, 8.29, -73.91, 5.51, 0.27, 61),
  stop('terraces', 'Terraced homes', -53.92, 59.86, -69.15, 46.94, 2.57),
  stop('carport', 'North parking', -64.53, 69.65, -78.38, 74.59, 1.28),
  stop('west', 'West side', -46.1, 70.43, -34.85, 66.94, 2.26),
  stop('access', 'Entrance road', 7.9, 95.46, -18.95, 79.18, 1.83),
  stop('arrival', 'Back towards home', 12.46, 43.68, 6.53, 11.67, 1.95, 49),
  stop('lot', 'South bays', 24.59, 4.36, 9.24, 5.08, 1.27),
  stop('frontage', 'At the driveway', -1.6, 20.483, 2.22, 12.88, 1.68),
];
// Clicking the gap between nearby dots should choose the nearer one.
// Plan coordinates run east across the SVG and south down the page.
export function nearStop(east, south, radius = 7.6) {
  let closest = null;
  for (const entry of stops) {
    const d = Math.hypot(entry.from[0] - south, entry.from[2] + east);
    if (d < radius) {
      closest = entry;
      radius = d;
    }
  }
  return closest;
}
export const stopAt = (id) => stops.find((s) => s.id === id);
export const placeName = (id) =>
  Object.hasOwn(overhead, id) ? overhead[id].name : stopAt(id)?.name || views.find((v) => v.id === id)?.name;
// Strip free text and derive the observer position from the viewpoint
// definition. Only bounded orbit centres and lens adjustments can travel.
export function normalPlace(p) {
  if (!p || typeof p.id !== 'string' || !placeName(p.id)) return null;
  const { id, reverse, eye, level, yaw, pitch, x, z, distance, fov } = p;
  const is = (n, a, b) => Number.isFinite(n) && n >= a && n <= b;
  if (
    typeof reverse !== 'boolean' ||
    ![1.22, 1.65].includes(eye) ||
    ![1.18, 1.64].includes(level) ||
    !is(yaw, -Math.PI, Math.PI)
  )
    return null;
  const base = { id, reverse, eye, level, yaw, pitch };
  if (p.seat !== undefined) {
    if (
      !views.some((v) => v.id === id) ||
      typeof p.seat !== 'string' ||
      !/^[a-zA-Z0-9_-]{1,48}\.[a-z0-9]{1,12}$/.test(p.seat)
    )
      return null;
    base.seat = p.seat;
  }
  if (Object.hasOwn(overhead, id))
    return is(x, -69, 18) && is(z, -6, 88) && is(pitch, 0.19, 1.56) && is(distance, 24, 213)
      ? { ...base, x, z, distance }
      : null;
  return is(fov, 23, 87) && is(pitch, -1.38, 1.26) ? { ...base, fov } : null;
}
