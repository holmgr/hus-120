import { planFor } from '../house/survey.js';
import { PI, rad, dist, translate, roomAt } from '../house/site.js';
import { sleepers, isSleeper, madeUp, extended } from '../furniture/sweef.js';
import { padFace } from './ride-room.js';
import { lineOfSight } from '../viewer/walk.js';

// Keep chair positions and monitor offsets in the same frame used to build
// the meshes. Distances are in metres from the furniture's plan origin.
export function workstations(p) {
  const pair = p.k === 'pair',
    n = pair ? 2 : 1;
  return Array.from({ length: n }, (_, i) => {
    const x = pair ? (i - 0.5) * p.w * 0.5 : 0,
      laptop = pair && i === 1;
    return {
      x,
      z: p.d / 2 - 0.216,
      angle: i === 0 ? 8 : -11,
      laptop,
      screen: -p.d / 2 + (laptop ? Math.min(0.335, p.d * 0.574 - 0.397) : 0.232),
    };
  });
}
export function diningLayout(p) {
  const { w, d, k } = p,
    round = k === 'round' || k === 'bistro',
    bench = k === 'banquette',
    outdoor = k === 'alfresco' || k === 'bistro';
  const W = round ? (outdoor ? 0.669 : w * 0.598) : w,
    D = round ? W : bench ? 0.764 : p.sku === 'palDining' ? 0.9 : d * 0.475;
  const seats = [],
    sx = k === 'bistro' ? w / 1.61 : 1,
    sz = k === 'bistro' ? d / 0.78 : 1;
  if (round) {
    const count = outdoor ? 2 : 4;
    for (let i = 0; i < count; i++) {
      const phi = (i * 2 * PI) / count + (outdoor ? PI / 2 : PI / 4);
      const r = outdoor ? 0.613 : W / 2 + 0.114;
      seats.push({ x: r * Math.sin(phi), z: r * Math.cos(phi), a: 180 + (phi * 180) / PI });
    }
  } else {
    const n = outdoor && w > 2.65 ? 4 : bench || p.sku === 'palDining' ? 2 : 3;
    for (let i = 0; i < n; i++)
      for (const side of [-1, 1]) {
        const isBench = bench && side < 0;
        seats.push({
          x: (i - (n - 1) / 2) * (W / n) * 0.95,
          z: isBench ? -0.664 : (p.sku === 'palDining' ? 0.74 : D / 2 + 0.188) * side,
          a: side === 1 ? 180 : 0,
          bench: isBench,
        });
      }
  }
  return { W, D, sx, sz, seats, round, bench, outdoor };
}
const yawTo = (eye, target) => Math.atan2(target.x - eye.x, eye.z - target.z);
const difference = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
// Width subtended by the left and right edges works for off-centre
// viewpoints as well as a chair facing the middle of the screen.
function sight(eye, p, x, y, z, width, label, front = 1) {
  const centre = translate(p, x, z),
    left = translate(p, x - width / 2, z),
    right = translate(p, x + width / 2, z);
  const reach = dist(eye, centre),
    facing = translate(p, x, z + 0.1 * front);
  if ((eye.x - centre.x) * (facing.x - centre.x) + (eye.z - centre.z) * (facing.z - centre.z) <= 0)
    return null;
  const distance = Math.hypot(reach, y - eye.eye),
    yaw = yawTo(eye, centre);
  const degrees = (Math.abs(difference(yawTo(eye, left), yawTo(eye, right))) * 180) / PI;
  return {
    label,
    distance,
    degrees,
    turn: (difference(eye.yaw, yaw) * 180) / PI,
    yaw,
    pitch: Math.atan2(y - eye.eye, reach),
    x: centre.x,
    y,
    z: centre.z,
  };
}
export function seatViews(d) {
  const areas = planFor(d.cfg).roomRects;
  const result = [],
    screens = d.pieces.filter((p) => p.k === 'media');
  for (const p of d.pieces) {
    const { w, d: depth, k } = p;
    const add = (slot, title, x, z, eye, angle = 0, pitch = -0.12, tv = false) => {
      const pos = translate(p, x, z);
      const a = {
        ...pos,
        id: p.id + '.' + slot,
        piece: p.id,
        title,
        room: roomAt(pos.x, pos.z, areas),
        eye,
        yaw: PI - rad(p.a + angle),
        pitch,
      };
      if (tv) {
        const choices = screens
          .filter((q) => roomAt(q.x, q.z, areas) === a.room && lineOfSight(a, q, d.cfg))
          .map((q) => sight(a, q, 0, 1.245, -q.d / 2 + 0.072, q.w * 0.712, 'TV'))
          .filter(Boolean);
        if (choices.length) a.screen = choices.sort((a, b) => a.distance - b.distance)[0];
      }
      result.push(a);
      return a;
    };
    if (k === 'ride') {
      const a = add('saddle', 'Zwift Ride · Saddle', 0, -0.055, 1.395, 0, -0.4);
      if (d.cfg.ridePad) a.screen = sight(a, p, 0, padFace.y, padFace.z, padFace.w, 'iPad', -1);
    } else if (k === 'lounger') {
      const index = d.cfg.sunrest || 0;
      const title =
        p.id === 'sunbedLeft' ? 'Sunbed · Screen' : p.id === 'sunbedRight' ? 'Sunbed · Table' : 'Sunbed';
      add(
        'head',
        title,
        0,
        -depth * [0.367, 0.304, 0.212][index],
        [0.804, 0.964, 1.072][index],
        0,
        [0.465, 0.092, -0.088][index],
      );
    } else if (isSleeper(p)) {
      const m = sleepers[k];
      for (const [i, name] of ['Left', 'Right'].entries()) {
        const reclining = extended(p, i),
          bed = madeUp(p);
        const label = m.name + ' · ' + name + (bed ? ' bed' : reclining ? ' extended' : '');
        const z = -depth / 2 + (bed ? 0.32 : k === 'gorBaby' ? 0.39 : 0.49) - (reclining && !bed ? 0.058 : 0);
        add(
          i ? 'right' : 'left',
          label,
          ((i - 0.5) * (w - m.arm * 2)) / 2,
          z,
          bed ? 0.99 : reclining ? 1.045 : 1.115,
          0,
          -0.116,
          true,
        );
      }
    } else if (['sofa', 'decksofa', 'chair', 'deckchair', 'single'].includes(k)) {
      const one = k.endsWith('chair'),
        n = one ? 1 : k === 'single' || w < 2.1 ? 2 : 3;
      const title =
        k === 'chair'
          ? 'Reading chair'
          : k === 'deckchair'
            ? 'Garden chair'
            : k === 'single'
              ? 'Daybed'
              : k === 'sofa'
                ? 'Sofa'
                : 'Outdoor sofa';
      for (let i = 0; i < n; i++) {
        const slot = i === 0 && n > 1 ? 'left' : i === n - 1 && n > 1 ? 'right' : 'centre';
        const chaise = p.ch && ((p.ch < 0 && i === 0) || (p.ch > 0 && i === n - 1));
        const text = one
          ? ''
          : ' · ' +
            (slot === 'left' ? 'Left' : slot === 'right' ? 'Right' : 'Centre') +
            (chaise ? ' chaise' : '');
        add(
          slot,
          title + text,
          ((i + 0.5 - n / 2) * (w - 0.256)) / n,
          -depth / 2 + 0.396,
          k === 'single' ? 1.17 : chaise ? 1.075 : 1.125,
          0,
          -0.126,
          true,
        );
      }
    } else if (k === 'bed') {
      for (const side of [-1, 1])
        add(
          side < 0 ? 'left' : 'right',
          side < 0 ? 'Bed · Left' : 'Bed · Right',
          w * 0.236 * side,
          -depth / 2 + 0.603,
          1.155,
          0,
          -0.18,
          true,
        );
    } else if (k === 'desk' || k === 'pair') {
      for (const [i, c] of workstations(p).entries()) {
        const label = c.laptop ? 'Laptop' : 'Monitor';
        const a = add(
          'desk' + i,
          k === 'pair' ? 'Desk ' + (i + 1) + ' · ' + label : 'Desk',
          c.x,
          c.z + 0.022,
          1.22,
          180,
          c.laptop ? -0.32 : -0.21,
        );
        a.screen = sight(
          a,
          p,
          c.x,
          c.laptop ? 0.966 : 1.153,
          c.screen + (c.laptop ? -0.02 : 0.05),
          c.laptop ? 0.326 : 0.64,
          label,
        );
      }
    } else if (k === 'bench' || k === 'pouf') {
      add('centre', k === 'bench' ? 'Bench' : 'Pouf', 0, 0, k === 'bench' ? 1.156 : 1.102, 0, -0.17, true);
    } else if (['bistro', 'round', 'banquette', 'long', 'alfresco'].includes(k)) {
      const { sx, sz, seats, outdoor } = diningLayout(p);
      let chairs = 0,
        benches = 0;
      for (const [i, c] of seats.entries()) {
        const title = c.bench
          ? 'Window bench ' + ++benches
          : (outdoor ? 'Patio chair ' : 'Dining chair ') + ++chairs;
        add('chair' + i, title, c.x * sx, c.z * sz, c.bench ? 1.21 : 1.151, c.a, -0.246);
      }
    }
  }
  return result;
}
// Anchor to the physical seat across pulls, rotations and layout changes.
// When a two-seater replaces a three-seater, keep the same sofa.
export function resolveSeat(d, id, matchPiece = false) {
  if (typeof id !== 'string') return null;
  const seats = seatViews(d);
  return (
    seats.find((s) => s.id === id) || (matchPiece && seats.find((s) => s.piece === id.split('.')[0])) || null
  );
}
export function relativeView(previous, next, body) {
  return { x: next.x, z: next.z, yaw: next.yaw + difference(previous.yaw, body.yaw), pitch: body.pitch };
}
