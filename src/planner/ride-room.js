import { rooms, translate } from '../house/site.js';

// Coordinates are in metres. The trainer faces local +Z, in both the
// floor plan and the mesh. Keep its recommended riding space separate
// from the actual feet, so a tighter arrangement can still be tried.
export const rideSpace = { w: 1.2, d: 1.5 };
export const padFace = { z: 0.558, y: 1.129, w: 0.236 };
export const cyclingRoom = (c) => ['', 'study', 'guest'][c.cycleRoom];
export const officeRoom = (c) => (c.cycleRoom === 1 ? 'guest' : 'study');
export const smallRoom = (r) => r === 'study' || r === 'guest';
export function roomName(r, c) {
  if (c?.cycleRoom && smallRoom(r)) return cyclingRoom(c) === r ? 'Cycling room' : 'Office';
  return rooms[r]?.name;
}
export function equipment(add, c, r) {
  const front = c.rideLayout === 1,
    up = c.bikeStorage === 1,
    second = r === 'study';
  const at = second
    ? front
      ? [0.65, 9.697, 0]
      : [0.65, 9.075, 180]
    : front
      ? [6.784, 9.697, 0]
      : [7.035, 10.16, 90];
  const stand = second
    ? up
      ? [2.048, 10.297, 180]
      : [2.058, 9.736, 0]
    : front
      ? up
        ? [7.934, 9.31, 0]
        : [7.942, 9.825, 0]
      : up
        ? [8.035, 9.311, 0]
        : [6.938, 9.016, 90];
  const ride = add('ride', 'ride', ...at);
  add(up ? 'bikeRack' : 'aeroad', 'road', ...stand);
  if (c.rideFan) fanAt(add, ride);
}
export function fanAt(add, ride) {
  const pt = translate(ride, 0, 0.898);
  return add('turboFan', 'fan', pt.x, pt.z, ride.a);
}
export function rideOffice(add, c, r) {
  const window = c.bikeOffice === 1,
    solo = c.bikeOffice === 2;
  if (r === 'study') {
    if (window) add('pair', 'mainDesk', 1.2, 10.155, 180, 2.18, 1.2);
    else add(solo ? 'desk' : 'pair', 'mainDesk', 0.685, 9.25, 90, solo ? 1.64 : 2.54, 1.25);
    if (!window) add('pouf', 'pouf', 1.9, 10.46);
    else add('plant', 'officeTree', 0.36, 8.15);
  } else {
    if (window) add('pair', 'mainDesk', 6.9, 10.124, 180, 2.43, 1.2);
    else add(solo ? 'desk' : 'pair', 'mainDesk', 6.942, 9.39, 0, solo ? 1.64 : 2.45, 1.25);
    add('plant', 'officeTree', window ? 5.209 : 7.998, 10.492);
  }
}
export function roomViews(d, r) {
  const c = d.cfg;
  if (r === 'living') {
    const list = rooms.living.views.slice();
    if (c.seating === 1) list[4] = [7.433, 7.657, 4.76, 6.113, 1.074];
    if (c.seating === 2) list[4] = [6.713, 5.356, 4.862, 7.611, 1.045];
    const storage = d.pieces.find((p) => p.id === 'books' && p.edited);
    if (storage) {
      const o = translate(storage, 0, 2.4);
      list[4] = [o.x, o.z, storage.x, storage.z, 1.057];
    }
    return list;
  }
  if (c.cycleRoom && smallRoom(r)) {
    const trainer = cyclingRoom(c) === r;
    const target = d.pieces.find((p) => p.id === (trainer ? 'ride' : 'mainDesk'));
    const bike = d.pieces.find((p) => p.id === 'road');
    const view = (x, z, p, y) => [x, z, p?.x ?? (r === 'study' ? 1.2 : 6.7), p?.z ?? 9.8, y];
    if (!trainer) {
      if (r === 'study')
        return c.bikeOffice === 1
          ? [
              [1.91, 7.943, 1.16, 10.43, 1.07],
              [0.44, 9.17, 1.23, 10.478, 1.08],
            ]
          : rooms.study.views;
      return [
        view(4.93, c.bikeOffice === 1 ? 8.983 : 10.46, target, 1.13),
        view(5.427, 9.702, target, 1.12),
        view(8.012, c.bikeOffice === 1 ? 8.99 : 10.524, target, 1.095),
      ];
    }
    const a = target && bike && { x: (target.x + bike.x) / 2, z: (target.z + bike.z) / 2 };
    return r === 'study'
      ? c.rideLayout
        ? [view(2.093, 7.949, a, 0.726), view(1.48, 10.632, target, 0.801)]
        : [view(1.436, 10.681, a, 0.736), view(2.093, 7.949, target, 0.751)]
      : c.rideLayout
        ? [view(4.927, 9.231, a, 0.76), view(5.62, 10.616, target, 0.828), view(4.86, 10.452, bike, 0.862)]
        : [view(4.832, 10.578, a, 0.709), view(7.46, 8.981, target, 0.767), view(4.832, 9.102, a, 0.712)];
  }
  return rooms[r].views;
}
