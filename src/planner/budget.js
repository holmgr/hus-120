import { keys, rooms } from '../house/site.js';
import { roomName } from './ride-room.js';
import { isSleeper } from '../furniture/sweef.js';
import { offer, products, wallRun, panelFields } from '../furniture/products.js';

export const states = { buy: 'Want to buy', own: 'Already owned', maybe: 'Undecided' };
export const money = (n) => String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f') + ' kr';
export const difference = (n) => (n < 0 ? '−' : n > 0 ? '+' : '') + money(n);
export const maxUnit = 9999999,
  maxRows = 150;
const natural = (x, max) => Number.isInteger(x) && x >= 0 && x <= max;
const only = (v, allowed) =>
  !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).every((k) => allowed.includes(k));
function validRow(r) {
  if (
    !only(r, ['id', 'room', 'state', 'unit', 'qty', 'sku', 'variant', 'label', 'kind', 'fabric']) ||
    typeof r.id !== 'string' ||
    !/^[pmw]:[a-zA-Z0-9_-]{1,48}$/.test(r.id) ||
    typeof r.room !== 'string' ||
    !Object.hasOwn(rooms, r.room) ||
    typeof r.state !== 'string' ||
    !Object.hasOwn(states, r.state) ||
    !natural(r.unit, maxUnit) ||
    !natural(r.qty, 999) ||
    !r.qty
  )
    return false;
  if (r.id.startsWith('w:') && (!Object.hasOwn(panelFields, r.room) || r.id !== 'w:' + r.room)) return false;
  if (
    r.fabric !== undefined &&
    (!r.id.startsWith('p:') ||
      typeof r.sku !== 'string' ||
      !Object.hasOwn(products, r.sku) ||
      products[r.sku].shape !== 'sofa' ||
      !natural(r.fabric, 11))
  )
    return false;
  if (
    r.kind !== undefined &&
    (!r.id.startsWith('p:') ||
      r.sku !== undefined ||
      typeof r.kind !== 'string' ||
      !/^[a-zA-Z0-9_-]{1,48}$/.test(r.kind))
  )
    return false;
  if (r.sku === undefined)
    return (
      !r.id.startsWith('w:') &&
      r.variant === undefined &&
      typeof r.label === 'string' &&
      r.label.trim().length > 0 &&
      r.label.length <= 72 &&
      !/[\x00-\x1f\x7f]/.test(r.label)
    );
  return (
    typeof r.sku === 'string' &&
    Object.hasOwn(products, r.sku) &&
    r.label === undefined &&
    natural(r.variant, products[r.sku].finishes.length - 1)
  );
}
export function validBudget(v) {
  return (
    v === undefined ||
    (only(v, ['rows', 'limit']) &&
      natural(v.limit, maxUnit) &&
      Array.isArray(v.rows) &&
      v.rows.length <= maxRows &&
      v.rows.every(validRow) &&
      new Set(v.rows.map((r) => r.id)).size === v.rows.length)
  );
}
const current = (d) => d.cfg.budget || { limit: 0, rows: [] };
export function budgetKey(c, r) {
  const b = c.budget;
  if (!b) return '';
  const rows = b.rows
    .filter((v) => !r || v.room === r)
    .map((v) => [v.id, v.room, v.state, v.unit, v.qty, v.sku, v.variant, v.label, v.kind, v.fabric])
    .sort((a, b) => a[0].localeCompare(b[0]));
  const limit = r ? 0 : b.limit;
  return limit || rows.length ? JSON.stringify([limit, rows]) : '';
}
function replace(d, rows, limit = current(d).limit) {
  const cfg = { ...d.cfg },
    budget = { limit, rows };
  if (!validBudget(budget)) throw Error('Check the budget values or remove a line to make space.');
  if (rows.length || limit) cfg.budget = budget;
  else delete cfg.budget;
  return { ...d, cfg };
}
export function borrowBudget(base, other, areas) {
  const keep = current(base).rows.filter((r) => !areas.includes(r.room));
  return replace(base, keep.concat(current(other).rows.filter((r) => areas.includes(r.room))));
}
function match(piece, c) {
  if (piece.sku) return [piece.sku, 0];
  if (piece.k === 'sinnerlig') return ['sinnerlig', 0];
  if (piece.k === 'stringshelf')
    return [piece.w > 1 ? 'stringDouble' : piece.w < 0.71 ? 'string58' : 'string78', c.shelfFinish];
  if (isSleeper(piece)) {
    const guest = piece.r === 'guest',
      colour = guest ? [2, 0, 4, 3, 5][c.guestLinen] : c.upholstery;
    const weave = guest ? 0 : c.sofaWeave;
    const index = products[piece.k].finishes.findIndex((f) => f.colour === colour && f.weave === weave);
    return index < 0 ? [piece.k, 0, 2 * colour + weave] : [piece.k, index];
  }
}
export function finishLabel(r) {
  if (!r?.sku) return '';
  if (r.fabric === undefined) return offer(r.sku, r.variant).finish;
  const tone = ['Oat', 'Mist grey', 'Forest', 'Cocoa', 'Dusty rose', 'Navy'][Math.floor(r.fabric / 2)];
  return tone + (r.fabric % 2 ? ' · plain weave' : ' · corduroy') + ' · visual estimate';
}
function automatic(d) {
  const result = [];
  function append(id, room, sku, variant, qty, state = 'maybe', fabric) {
    result.push({
      id,
      room,
      sku,
      variant,
      qty,
      state,
      unit: offer(sku, variant).price,
      ...(fabric === undefined ? {} : { fabric }),
    });
  }
  for (const p of d.pieces) {
    const ref = match(p, d.cfg);
    if (ref)
      append(
        'p:' + p.id,
        p.r,
        ref[0],
        ref[1],
        1,
        p.k === 'sinnerlig' && p.id === 'lamp' ? 'own' : 'maybe',
        ref[2],
      );
  }
  for (const room of Object.keys(panelFields)) {
    const data = wallRun(d.cfg, room);
    if (data.sku) append('w:' + room, room, data.sku, 0, data.qty);
  }
  return result;
}
// Stored overrides are tied to the product, colour and piece identity. A
// replacement must never inherit someone else's price or ownership flag.
function reconcile(d, includeDefaults) {
  const rows = new Map(current(d).rows.map((r) => [r.id, r])),
    output = [];
  for (const a of automatic(d)) {
    const r = rows.get(a.id);
    if (r?.sku === a.sku && r.variant === a.variant && r.fabric === a.fabric)
      output.push({ ...r, room: a.room, qty: a.qty });
    else if (includeDefaults) output.push(a);
    rows.delete(a.id);
  }
  for (const r of rows.values()) {
    if (r.id.startsWith('m:')) output.push(r);
    else if (!r.sku && r.id.startsWith('p:')) {
      const piece = d.pieces.find((p) => p.id === r.id.slice(2));
      if (piece && (!r.kind || r.kind === piece.k))
        output.push({ ...r, kind: piece.k, room: piece.r, qty: 1 });
    }
  }
  return output;
}
export function tidyBudget(d) {
  if (!d.cfg.budget) return d;
  const rows = reconcile(d, false);
  return JSON.stringify(rows) === JSON.stringify(d.cfg.budget.rows) ? d : replace(d, rows);
}
export function lines(d) {
  return reconcile(d, true);
}
export function setLimit(d, n) {
  return replace(d, current(d).rows, n);
}
function save(d, r) {
  return replace(
    d,
    current(d)
      .rows.filter((v) => v.id !== r.id)
      .concat(r),
  );
}
export function updateLine(d, id, patch) {
  const old = lines(d).find((v) => v.id === id);
  if (!old) throw Error('Choose an item in this design.');
  const row = { ...old, ...patch, id };
  if (!id.startsWith('m:')) row.qty = old.qty;
  return save(d, row);
}
export function addLine(d, input) {
  const piece = input.id?.startsWith('p:') && d.pieces.find((v) => v.id === input.id.slice(2));
  if (
    !(input.id?.startsWith('m:') || (piece && !input.sku && piece.r === input.room)) ||
    lines(d).some((v) => v.id === input.id)
  )
    throw Error('Choose a new line.');
  const row = { qty: 1, state: 'maybe', ...input };
  if (piece) row.kind = piece.k;
  if (input.sku) {
    row.variant ??= 0;
    row.unit ??= offer(row.sku, row.variant).price;
  }
  return save(d, row);
}
export function removeLine(d, id) {
  return replace(
    d,
    current(d).rows.filter((v) => v.id !== id),
  );
}
const empty = () => ({ buy: 0, own: 0, maybe: 0, count: 0, units: 0 });
export function spending(d) {
  const totals = {
    ...empty(),
    limit: current(d).limit,
    rooms: Object.fromEntries(keys.map((k) => [k, empty()])),
  };
  for (const row of lines(d))
    for (const t of [totals, totals.rooms[row.room]]) {
      t[row.state] += row.qty * row.unit;
      t.count++;
      t.units += row.qty;
    }
  totals.left = totals.limit ? totals.limit - totals.buy : null;
  return totals;
}
export function budgetDelta(a, b, includeMaybe = false) {
  const before = spending(a),
    after = spending(b);
  const spend = (t) => t.buy + (includeMaybe ? t.maybe : 0);
  const current = spend(before),
    selected = spend(after);
  return {
    before,
    after,
    current,
    selected,
    total: selected - current,
    rooms: Object.fromEntries(keys.map((k) => [k, spend(after.rooms[k]) - spend(before.rooms[k])])),
  };
}
export function exportList(d) {
  const header = [
    'Room',
    'Brand',
    'Product',
    'Finish',
    'Status',
    'Qty',
    'Unit SEK',
    'Total SEK',
    'Planned SEK',
    'Price basis',
    'Product links',
  ];
  const data = lines(d).map((r) => {
    const item = r.sku ? offer(r.sku, r.variant) : null;
    return [
      roomName(r.room, d.cfg),
      item?.brand || '',
      item?.name || r.label,
      finishLabel(r),
      states[r.state],
      r.qty,
      r.unit,
      r.qty * r.unit,
      r.state === 'buy' ? r.unit * r.qty : 0,
      r.unit !== item?.price ? 'Custom' : item.from ? 'From' : 'Reference',
      item?.parts.map((a) => a.url).join(' ') || '',
    ];
  });
  const quote = (v) =>
    '"' + (/^[\s\uFEFF]*[=+@-]/.test(v) ? "'" : '') + String(v).replaceAll('"', '""') + '"';
  return '\uFEFF' + [header, ...data].map((line) => line.map(quote).join(';')).join('\r\n') + '\r\n';
}
