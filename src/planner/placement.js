import { mid, round, translate, rooms, PI, footprint } from '../house/site.js';
import { planFor } from '../house/survey.js';
import { isSleeper, changeFrame } from '../furniture/sweef.js';
import { offer, products, wallRun } from '../furniture/products.js';
import {
  makePiece,
  changeOption,
  labels,
  conflict,
  validDesign,
  shapeParts,
  staticSolids,
} from './design.js';
import { findRoomFor } from './editor.js';

export function targets(d, sku, room) {
  const item = products[sku];
  if (!item.k) return [];
  return d.pieces.filter((p) => {
    if (p.r !== room) return false;
    if (item.shape === 'sofa')
      return p.id === 'guestSofa' ? item.k === 'gorBaby' : isSleeper(p) || p.k === 'sofa';
    if (item.k === 'stringshelf') return p.k === 'stringshelf' || p.k === 'bookcase';
    if (item.k === 'sinnerlig') return p.k === 'floorlamp' || p.k === 'sinnerlig';
    if (item.k === 'desk') return p.k === 'desk' || p.k === 'pair';
    return item.k === p.k;
  });
}
export function fitNearby(q, d, max) {
  for (let i = 1; i <= max / 0.025; i++) {
    const count = Math.ceil(Math.PI * 2 * i);
    for (let j = 0; j < count; j++) {
      const a = (PI * 2 * j) / count;
      const p = {
        ...q,
        x: Math.round((q.x + Math.cos(a) * i * 0.025) * 100) / 100,
        z: Math.round((q.z + Math.sin(a) * i * 0.025) * 100) / 100,
      };
      if (!conflict(p, d)) return p;
    }
  }
  return null;
}
function restyle(d, item, r) {
  const c = { ...d.cfg },
    f = item.finishes[item.variant];
  if (item.shape === 'sofa') {
    if (r === 'guest') c.guestLinen = { 0: 1, 2: 0, 3: 3 }[f.colour];
    else c.upholstery = f.colour;
    c.sofaWeave = f.weave;
  } else if (item.k === 'stringshelf') c.shelfFinish = item.variant;
  return { ...d, cfg: c };
}
function standard(d, item, id) {
  const change = (name, v) => {
    d = changeOption(d, name, v);
  };
  if (id === 'sofa') {
    if (item.k !== 'bjornen') change('gorSize', ['gorBaby', 'gorillan', 'gorXL'].indexOf(item.k));
    change('sofaModel', item.k === 'bjornen' ? 2 : 1);
  } else if (id === 'books') {
    change('shelving', 0);
    change('shelfWidth', item.width);
  } else if (id === 'lamp') change('readingLight', 0);
  return d;
}
function replacePiece(d, old, next) {
  const anchored = ['bed', 'desk', 'stringshelf'].includes(next.k);
  let p = anchored ? changeFrame(old, next) : { ...next, x: old.x, z: old.z, a: old.a, edited: true };
  if (old.added) p.added = true;
  if (old.guest) p.guest = true;
  // The two nightstands follow the new outer rails, keeping hand edits.
  if (p.id === 'mainBed') {
    d = {
      ...d,
      cfg: { ...d.cfg, bedWidth: 1 },
      pieces: d.pieces.map((other) => {
        if (!['nightL', 'nightR'].includes(other.id) || other.edited) return other;
        const point = translate(p, (other.id === 'nightL' ? -1 : 1) * (p.w / 2 + 0.24), -p.d / 2 + 0.192);
        return { ...other, x: round(point.x), z: round(point.z) };
      }),
    };
  }
  if (conflict(p, d)) p = fitNearby(p, d, 0.525) || p;
  return { ...d, pieces: d.pieces.map((a) => (a.id === p.id ? p : a)) };
}
// Choose an open seating bay before looking for the nearest legal fit.
// Leave room to pull out dining chairs and keep every foot on the decking.
function outdoorSeat(d, p) {
  if (!rooms[p.r].outside || !['bench', 'lounger', 'deckchair', 'alfresco'].includes(p.k)) return p;
  const plan = planFor(d.cfg),
    b = plan.roomRects[p.r];
  const blocks = [
    ...staticSolids(d.cfg),
    ...plan.thresholds,
    ...d.pieces.flatMap((item) => {
      const margin = item.k === 'alfresco' ? 0.35 : item.k === 'decktable' ? 0.22 : 0;
      return shapeParts(item).map((r) => ({
        x: r.x - margin,
        z: r.z - margin,
        X: r.X + margin,
        Z: r.Z + margin,
      }));
    }),
  ];
  const door = plan.doors.find((v) => v.id === (p.r === 'deck' ? 'terrace' : 'front'));
  if (door && ['deck', 'front'].includes(p.r)) {
    const reach = door.width + 0.64;
    blocks.push({
      ...door,
      x: door.x - 0.14,
      X: door.X + 0.14,
      ...(p.r === 'deck' ? { z: door.z - reach } : { Z: door.Z + reach }),
    });
  }
  let pick = p,
    score = 0;
  const step = 0.13;
  for (const a of p.r === 'deck' ? [180, 90] : [0, 90]) {
    const [w, h] = a === 90 ? [p.d, p.w] : [p.w, p.d];
    for (let x = b.x + w / 2 + 0.03; x < b.X - w / 2; x += step)
      for (let z = b.z + h / 2 + 0.03; z < b.Z - h / 2; z += step) {
        const v = { ...p, x: round(x), z: round(z), a },
          rect = footprint(v);
        const edge = Math.min(rect.x - b.x, b.X - rect.X, rect.z - b.z, b.Z - rect.Z);
        let gap = Math.min(0.7, 1.8 * edge);
        for (const q of blocks) {
          gap = Math.min(gap, Math.max(q.x - rect.X, rect.x - q.X, q.z - rect.Z, rect.z - q.Z));
          if (gap <= score) break;
        }
        const rating = gap - 0.018 * Math.hypot(x - p.x, z - p.z) - (a === 90 ? 0.02 : 0);
        if (rating > score && !conflict(v, d)) {
          score = rating;
          pick = v;
        }
      }
  }
  return pick;
}
export function placeProduct(d, sku, variant, room, target = '') {
  const item = offer(sku, variant);
  if (!Object.hasOwn(rooms, room)) throw Error('Choose a room.');
  let id = target;
  if (item.paint) {
    const wall = wallRun(d.cfg, room);
    if (!wall) throw Error('Choose a room with a feature wall.');
    const i = labels[wall.field].items.indexOf(item.paint);
    if (i < 0) throw Error('This wall has no matching finish.');
    return { d: changeOption(d, wall.field, i), id: null, room, field: wall.field };
  }
  if (!item.k) throw Error('This accessory is available in the budget only.');
  const old = targets(d, sku, room).find((v) => v.id === target);
  if (target && !old) throw Error('Choose a matching piece to replace.');
  d = restyle(d, item, room);
  if (['sofa', 'books', 'lamp', 'guestSofa'].includes(id)) d = standard(d, item, id);
  else {
    const b = mid(planFor(d.cfg).roomRects[room]),
      w = item.k === 'stringshelf' ? [0.61, 0.81, 1.2][item.width] : item.w;
    const template = makePiece(item.k, id, b.x, b.z, 0, w, item.d, {
      r: room,
      ...(item.fixed ? { sku } : {}),
    });
    if (old) d = replacePiece(d, old, template);
    else {
      if (d.pieces.length >= 180) throw Error('Remove an item before adding more furniture.');
      if (room === 'guest' && item.k === 'bed') template.guest = true;
      const open = findRoomFor(d, item.k, room, template);
      if (!open) throw Error('No clear space. Try a different room or add it to the budget only.');
      const piece = outdoorSeat(d, open);
      id = piece.id;
      d = { ...d, pieces: d.pieces.concat(piece) };
    }
  }
  const problem = d.pieces.find((v) => conflict(v, d));
  if (problem || !validDesign(d))
    throw Error('This would overlap furniture or a doorway. Move nearby pieces or use the budget only.');
  return { d, id, room };
}
