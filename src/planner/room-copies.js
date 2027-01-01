import { groups, roomSet, roomVersion, validDesign, conflict, defaults } from './design.js';
import { units } from './lighting.js';
import { validBudget } from './budget.js';

const fields = (room) =>
  roomSet(room)
    .flatMap((r) => Object.keys(groups[r]))
    .filter((k) => k !== 'floorTone');
const isName = (name) =>
  typeof name === 'string' && name.trim().length > 0 && name.length <= 52 && !/[\x00-\x1f\x7f]/.test(name);
const known = (room) => typeof room === 'string' && Object.hasOwn(groups, room);
export function captureRoom(d, room, name) {
  if (!known(room) || !isName(name?.trim())) throw Error('Choose a name up to 52 characters.');
  const areas = roomSet(room),
    cfg = Object.fromEntries(fields(room).map((k) => [k, d.cfg[k]]));
  const lighting = units(d, true).filter((l) => areas.includes(l.room) && d.cfg.lighting?.[l.id]);
  if (lighting.length)
    cfg.lighting = Object.fromEntries(lighting.map((l) => [l.id, d.cfg.lighting[l.id].slice()]));
  if (d.cfg.survey) cfg.survey = { ...d.cfg.survey };
  const rows = d.cfg.budget?.rows.filter((v) => areas.includes(v.room)).map((v) => ({ ...v }));
  if (rows?.length) cfg.budget = { limit: 0, rows };
  const pieces = d.pieces.filter((p) => areas.includes(p.r)).map((p) => ({ ...p }));
  return { room, name: name.trim(), cfg, pieces };
}
export function unpackRoom(c) {
  if (!c || !known(c.room) || !isName(c.name) || !c.cfg || !Array.isArray(c.pieces)) return null;
  const areas = roomSet(c.room),
    keys = fields(c.room);
  if (
    !Object.keys(c.cfg).every(
      (k) => keys.includes(k) || k === 'survey' || k === 'budget' || k === 'lighting',
    ) ||
    keys.some((k) => !Object.hasOwn(c.cfg, k) && k !== 'bedCover' && !k.endsWith('Blind')) ||
    !validBudget(c.cfg.budget) ||
    c.cfg.budget?.limit ||
    c.cfg.budget?.rows.some((v) => !areas.includes(v.room)) ||
    !c.pieces.every((p) => areas.includes(p?.r))
  )
    return null;
  const d = { cfg: { ...defaults, ...c.cfg }, pieces: c.pieces };
  if (!validDesign(d)) return null;
  const allowed = new Set(
    units(d, true)
      .filter((l) => areas.includes(l.room))
      .map((l) => l.id),
  );
  return Object.keys(c.cfg.lighting || {}).every((key) => allowed.has(key)) ? d : null;
}
export function roomRecords(text) {
  try {
    const list = JSON.parse(text);
    return Array.isArray(list) ? list.filter((c) => unpackRoom(c)) : [];
  } catch {
    return [];
  }
}
export function restoreRoom(d, copy) {
  const source = unpackRoom(copy);
  if (!source) throw Error('This room copy is invalid.');
  const next = roomVersion(d, source, copy.room);
  if (!validDesign(next) || next.pieces.some((p) => conflict(p, next)))
    throw Error(
      'This copy won’t fit the current layout. Check for overlaps or changes to your measurements.',
    );
  return next;
}
