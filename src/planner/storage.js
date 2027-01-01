import { photographicLens } from '../rendering/lens.js';
import { resolveSeat } from './seats.js';
import { withLighting } from './lighting.js';
import { privacySeat } from './sightlines.js';
import { normalPlace } from '../viewer/viewpoints.js';
import { tidyBudget } from './budget.js';
import { weatherValue } from '../rendering/weather.js';
import { validLighting } from '../rendering/solar.js';
import { fresh, defaults, validDesign, presets, sameDesign, conflict, legacyDefaults } from './design.js';
import { rooms, onPlot, walkBounds, inside } from '../house/site.js';
const getVersion = (v) =>
  v &&
  typeof v.name === 'string' &&
  v.name.length < 110 &&
  typeof v.note === 'string' &&
  v.note.length < 2100 &&
  validDesign(v.d);
const modes = ['walk', 'doll', 'plan', 'exterior'];
export function validSpot(s) {
  if (
    !s ||
    !modes.includes(s.mode) ||
    typeof s.room !== 'string' ||
    !Object.hasOwn(rooms, s.room) ||
    !validLighting(s.time)
  )
    return false;
  if (s.weather !== undefined && weatherValue(s.weather) !== s.weather) return false;
  if (s.place !== undefined && (s.mode !== 'walk' || !normalPlace(s.place))) return false;
  if (s.mode === 'plan')
    return (
      !s.probe || (Number.isFinite(s.probe.x) && Number.isFinite(s.probe.z) && onPlot(s.probe.x, s.probe.z))
    );
  const v = s.view,
    o = v?.orbit,
    b = v?.body;
  if (
    v?.seat !== undefined &&
    (s.mode !== 'walk' || typeof v.seat !== 'string' || !/^[a-zA-Z0-9_-]{1,48}\.[a-z0-9]{1,12}$/.test(v.seat))
  )
    return false;
  return (
    !!o &&
    !!b &&
    [v.eye, v.fov, b.x, b.z, b.pitch, b.yaw, o.x, o.y, o.z, o.tilt, o.heading, o.scale].every(
      (n) => Number.isFinite(n) && Math.abs(n) < 5000,
    ) &&
    o.scale >= 0.5 &&
    o.scale <= 6
  );
}
// Import only data. Never load a selected document or run code from it.
export function importCopy(text, existing = []) {
  const match = /<script type="application\/json" id="seed">([\s\S]*?)<\/script>/.exec(text);
  const data = match && parse(match[1]);
  if (!validDesign(data?.d) || !Array.isArray(data?.versions) || !data.versions.every(getVersion))
    throw Error('Choose a Hus 120 HTML file from Share or back up.');
  const result = [];
  const current = {
    name: 'Imported layout',
    note: '',
    d: data.d,
    spot: {
      room: data.room,
      mode: data.mode,
      time: data.time,
      weather: weatherValue(data.weather),
      view: data.view,
      plot: data.plot,
      clearance: data.clearance,
      probe: data.probe,
    },
  };
  const list = data.versions.slice();
  if (!list.some((v) => sameDesign(v.d, data.d))) list.unshift(current);
  for (const v of list) {
    const scene = cleanScene(v) || cleanScene({ d: v.d });
    if (!scene) throw Error('The imported design contains overlapping or invalid furniture.');
    const clean = { name: v.name, note: v.note, ...scene };
    if (
      ![...existing, ...result].some(
        (a) =>
          a.name === v.name &&
          a.note === v.note &&
          sameDesign(a.d, clean.d) &&
          JSON.stringify(a.spot) === JSON.stringify(clean.spot),
      )
    )
      result.push(clean);
  }
  return result;
}
// Add new choices to an older snapshot without replacing its furniture.
export function withDesignDefaults(d) {
  if (!d?.cfg || typeof d.cfg !== 'object' || Array.isArray(d.cfg)) return d;
  return { ...d, cfg: { ...legacyDefaults, ...d.cfg } };
}
// Bring old local designs and standalone copies forward without changing
// their path or driveway choices. Only fill options that did not exist.
function parse(text) {
  try {
    const data = JSON.parse(text);
    function upgrade(d) {
      if (!d?.cfg || typeof d.cfg !== 'object') return;
      d.cfg = withDesignDefaults(d).cfg;
      if (!Object.hasOwn(d.cfg, 'southHedge')) d.cfg.southHedge = 0;
      if (!Object.hasOwn(d.cfg, 'sideBed')) d.cfg.sideBed = 0;
      if (!Object.hasOwn(d.cfg, 'headlamps')) d.cfg.headlamps = 0;
    }
    upgrade(data?.d);
    if (Array.isArray(data?.versions)) data.versions.forEach((v) => upgrade(v?.d));
    return data;
  } catch {
    return null;
  }
}
export function createState(doc) {
  const seed = parse(doc.getElementById('seed').textContent);
  const namespace = 'hus120.demo.planner.v1.' + (seed?.token || 'main');
  let saved = null,
    support = true;
  try {
    saved = parse(localStorage.getItem(namespace));
  } catch {
    support = false;
  }
  const data = validDesign(saved?.d) ? saved : seed;
  // Introduce the owner's car once on the original planner. Keep saved
  // versions, imported copies and any later decision to leave the bay clear.
  let current = validDesign(data?.d) ? data.d : fresh(3);
  if (!seed && saved && data === saved && !saved.vehicle && current.cfg.park === 0) {
    const parked = { ...current, cfg: { ...current.cfg, park: 1 } };
    if (!parked.pieces.some((p) => conflict(p, parked))) current = parked;
  }
  const state = {
    d: current,
    sharedCopy: !!seed?.token,
    map:
      data?.mode === 'plan' && validSpot(data)
        ? { plot: data.plot === true, clearance: data.clearance === true, probe: data.probe || null }
        : null,
    versions: Array.isArray(data?.versions) ? data.versions.filter(getVersion) : [],
    room: Object.hasOwn(rooms, data?.room) ? data.room : 'living',
    weather: weatherValue(data?.weather),
    time: validLighting(data?.time) ? data.time : 0,
    mode: modes.includes(data?.mode) ? data.mode : 'walk',
    panel: 'room',
    roomOnly: false,
    flat: false,
    local: support,
    compare: null,
    selected: null,
    mini: true,
    links: data?.links !== false,
    collapsed: false,
    get presets() {
      return presets.map((v, i) => ({ ...v, d: fresh(i, this.d.cfg.survey) }));
    },
    entryView: data?.view,
  };
  const undo = [],
    redo = [];
  function snapshot(view = null) {
    return {
      vehicle: 1,
      d: state.d,
      versions: state.versions,
      room: state.room,
      mode: state.mode,
      time: state.time,
      weather: state.weather,
      links: state.links,
      ...state.map,
      view,
    };
  }
  function save(view = null) {
    try {
      localStorage.setItem(namespace, JSON.stringify(snapshot(view)));
      state.local = true;
      return true;
    } catch {
      state.local = false;
      return false;
    }
  }
  function change(next) {
    next = tidyBudget(next);
    if (next === state.d || JSON.stringify(next) === JSON.stringify(state.d)) return false;
    undo.push(state.d);
    if (undo.length > 110) undo.shift();
    redo.length = 0;
    state.d = next;
    return true;
  }
  function history(step) {
    const from = step < 0 ? undo : redo,
      to = step < 0 ? redo : undo;
    if (!from.length) return false;
    to.push(state.d);
    state.d = from.pop();
    return true;
  }
  function portable(source, view, { includeRegistration = false, backup = false } = {}) {
    if (!includeRegistration)
      source = source.replace(
        /<script type="application\/json" id="vehicle">[\s\S]*?<\/script>/,
        '<script type="application/json" id="vehicle">""</script>',
      );
    const data = {
      ...snapshot(view),
      versions: backup ? state.versions : [],
      token: 'shared-' + Date.now().toString(36),
    };
    const value = JSON.stringify(data)
      .replaceAll('<', '\\u003c')
      .replaceAll('>', '\\u003e')
      .replaceAll('&', '\\u0026');
    return (
      '<!doctype html>\n' +
      source.replace(
        /<script type="application\/json" id="seed">[\s\S]*?<\/script>/,
        () => '<script type="application/json" id="seed">' + value + '</script>',
      )
    );
  }
  return {
    state,
    save,
    change,
    history,
    undo,
    redo,
    snapshot,
    portable,
    albumKey: namespace + '.cameras',
    copiesKey: namespace + '.roomCopies',
  };
}
export function download(data, filename, type) {
  const href =
    typeof data === 'string' && data.startsWith('data:image/')
      ? data
      : URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  if (href.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(href), 30000);
}
export function stamp() {
  const time = new Date(),
    pad = (v) => String(v).padStart(2, '0');
  return (
    time.getFullYear() +
    '-' +
    pad(time.getMonth() + 1) +
    '-' +
    pad(time.getDate()) +
    ' ' +
    pad(time.getHours()) +
    pad(time.getMinutes())
  );
}

const pick = (data, keys) =>
  Object.fromEntries(
    keys
      .split(' ')
      .filter((k) => Object.hasOwn(data, k))
      .map((k) => [k, data[k]]),
  );

// Keep only the design and supported viewpoint fields from an imported copy.
export function cleanScene(v) {
  const design = withDesignDefaults(v?.d);
  if (!validDesign(design)) return null;
  const cfg = pick(design.cfg, Object.keys(defaults).join(' '));
  // validDesign has checked every measurement name, range and unit.
  if (design.cfg.survey) cfg.survey = { ...design.cfg.survey };
  // The catalogue allows only bounded text and integers, known products
  // and explicit keys. Never accept URLs, photos or a second version here.
  const budget = tidyBudget(design).cfg.budget;
  if (budget)
    cfg.budget = {
      limit: budget.limit,
      rows: budget.rows.map((r) => pick(r, 'id room state sku variant qty unit label kind fabric')),
    };
  const pieces = v.d.pieces.map((p) => {
    const clean = pick(p, 'k r id x z a w d ch pull sku');
    for (const k of ['added', 'edited', 'guest']) if (typeof p[k] === 'boolean') clean[k] = p[k];
    return clean;
  });
  const d = withLighting({ cfg, pieces }, design.cfg.lighting || {});
  if (pieces.some((p) => conflict(p, d))) return null;
  if (!v.spot) return { d };
  const s = v.spot;
  if (!validSpot(s)) return null;
  const spot = pick(s, 'mode room time weather');
  if (s.place) {
    spot.place = normalPlace(s.place);
    if (s.place.seat && !privacySeat(d, s.place.id, s.place.seat)) return null;
  }
  if (typeof s.time === 'object') spot.time = pick(s.time, 'date minute');
  if (typeof s.plot === 'boolean') spot.plot = s.plot;
  if (s.mode === 'plan' && s.clearance === true) {
    spot.clearance = true;
    if (s.probe) spot.probe = pick(s.probe, 'x z');
  }
  if (s.mode !== 'plan') {
    const { view: o } = s,
      b = o.body;
    if (
      !inside(walkBounds, b.x, b.z) ||
      o.eye < 0.8 ||
      o.eye > 2.1 ||
      o.fov < 20 ||
      o.fov > 115 ||
      Math.abs(b.pitch) > 1.6
    )
      return null;
    const orbit = pick(o.orbit, 'x y z heading tilt scale');
    for (const k of ['plot', 'vertical']) if (typeof o.orbit[k] === 'boolean') orbit[k] = o.orbit[k];
    const view = {
      body: pick(b, 'x z pitch yaw'),
      orbit,
      eye: o.eye,
      fov: o.fov,
    };
    for (const key of ['verticals', 'zoomed']) if (typeof o[key] === 'boolean') view[key] = o[key];
    if (Object.hasOwn(o, 'customFov'))
      view.customFov = Number.isFinite(o.customFov) ? Math.min(93, Math.max(32, o.customFov)) : null;
    if (photographicLens(o.focalLength)) view.focalLength = o.focalLength;
    if (o.seat !== undefined) {
      const anchor = resolveSeat(d, o.seat);
      if (!anchor || s.mode !== 'walk' || anchor.room !== s.room) return null;
      view.seat = anchor.id;
      if (Number.isFinite(o.standingEye)) view.standingEye = Math.min(1.9, Math.max(0.95, o.standingEye));
    }
    if (typeof o.photo === 'boolean') view.photo = o.photo;
    if (Object.hasOwn(rooms, o.loc)) view.loc = o.loc;
    if (Number.isInteger(o.vantage) && o.vantage >= -1 && o.vantage < rooms[s.room].views.length)
      view.vantage = o.vantage;
    spot.view = view;
  }
  return { d, spot };
}
