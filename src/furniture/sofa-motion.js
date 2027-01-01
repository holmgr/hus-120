import { clamp } from '../house/site.js';
import { extended, madeUp, isSleeper } from './sweef.js';

export function sofaPose(p, table) {
  return {
    seats: [0, 1].map((i) => Number(extended(p, i))),
    bed: Number(madeUp(p)),
    x: table?.x,
    z: table?.z,
  };
}
const smooth = (a, b, t) => {
  const u = clamp((t - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};
const lerp = (a, b, t) => (a === b ? b : a + (b - a) * t);
const find = (d, id) => d.pieces.find((v) => v.id === id);

// A pull is one edit. Slide a preset coffee table out of the way first,
// or wait for the seat to close before bringing the table back. Taking the
// pose from the running transition keeps a quick direction change continuous.
export function pullMotion(before, after, previous) {
  const piece = after.pieces.find((p) => {
    if (!isSleeper(p)) return false;
    const old = find(before, p.id);
    return old && old.pull !== p.pull && ['k', 'x', 'z', 'a', 'r'].every((key) => p[key] === old[key]);
  });
  if (!piece) return null;
  const old = find(before, piece.id);
  const table = piece.id === 'sofa' ? find(after, 'coffee') : null;
  const prior = table ? find(before, table.id) : null;
  const from = previous?.id === piece.id ? previous.pose : sofaPose(old, prior);
  const to = sofaPose(piece, table);
  const start = Math.max(...from.seats),
    end = Math.max(...to.seats);
  const tableMoves = !!(table && prior && prior.a === table.a && (from.x !== to.x || from.z !== to.z));
  const lead = tableMoves && end > start;
  const changing = to.seats.some((s, j) => from.seats[j] !== s);
  const duration = changing ? (from.bed !== to.bed ? 1.32 : 1.04) : 0.48;
  const actions = [];
  let time = 0,
    pose = from;
  function tick(dt) {
    time = Math.min(duration, time + dt);
    const t = time / duration,
      shift = lead ? smooth(0, 0.39, t) : end === start ? smooth(0.14, 0.81, t) : smooth(0.61, 1, t);
    const slide = smooth(
      (lead ? 0.108 : 0) + (from.bed > to.bed ? 0.161 : 0),
      1 - (tableMoves && !lead && end < start ? 0.117 : 0) - (to.bed > from.bed ? 0.161 : 0),
      t,
    );
    const bed = !changing ? smooth(0, 1, t) : to.bed > from.bed ? smooth(0.737, 1, t) : smooth(0, 0.263, t);
    pose = {
      seats: to.seats.map((s, i) => lerp(from.seats[i], s, slide)),
      bed: lerp(from.bed, to.bed, bed),
      x: lerp(from.x, to.x, shift),
      z: lerp(from.z, to.z, shift),
    };
    for (const action of actions) action(pose);
    return time === duration;
  }
  return {
    id: piece.id,
    room: piece.r,
    tableMoves,
    from,
    to,
    actions,
    tick,
    get pose() {
      return pose;
    },
  };
}
