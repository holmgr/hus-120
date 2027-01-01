import { dialogs } from './ui/dialogs.js';
import { navigation } from './viewer/navigation.js';
import { photos } from './ui/photos.js';
import { comparison } from './ui/comparison.js';
import { money, spending } from './planner/budget.js';
import { privacyOptions } from './planner/privacy-options.js';
import { views as privacyViews, privacySeats, privacySeat } from './planner/sightlines.js';
import { nearStop, stopAt } from './viewer/viewpoints.js';
import { lightPanel, lightsRoom } from './ui/lamp-panel.js';
import { initialPlace, changePlace, outlookPose, placePanel, placeTools } from './viewer/place.js';
import { copyDialog } from './ui/copy-dialog.js';
import { shop, budgetWarning } from './ui/shop.js';
import { fitNearby } from './planner/placement.js';
import { cyclingRoom, officeRoom, roomName } from './planner/ride-room.js';
import { createChecks, checks, checkFor } from './viewer/everyday.js';
import { planFor } from './house/survey.js';
import { editMeasurements } from './planner/measurements.js';

import { studyIndex, studies } from './viewer/frames.js';
import { cameraAlbum } from './ui/album.js';

import { seatViews } from './planner/seats.js';
import { isSleeper, optionFor } from './furniture/sweef.js';
import { linkedExample, applyExample, settings, exampleFit } from './sofas/sofa-examples.js';
import { versionDialog } from './ui/version-dialog.js';
import { walkEye, cameraNamesFor } from './rendering/lens.js';
import { makeMaterials } from './rendering/materials.js';
import { createViewer, walkKeys } from './viewer/viewer.js';
import { PI, keys, rooms, roomAt, clamp } from './house/site.js';
import {
  groups,
  adjusted,
  changeOption,
  resetRoom,
  kindName,
  conflict,
  roomVersion,
  validDesign,
  sameDesign,
} from './planner/design.js';
import { linework, dimensions, lotBox } from './planner/drawing.js';
import { createEditor, findRoomFor, cm, sizeLimits } from './planner/editor.js';
import { icon, button, escape } from './ui/icons.js';
import { studyPanel, sunButton, plantingLink } from './ui/sun-panel.js';
import { weatherLink, weatherValue } from './rendering/weather.js';

import { swedishNow, isStudy, localMinute, presetMinutes } from './rendering/solar.js';
import {
  topBar,
  editBar,
  finishPanel,
  roomPanel,
  catalogPanel,
  itemPanel,
  designsPanel,
  changeList,
  roomList,
  timeList,
  weatherList,
  projectInfo,
  guide,
} from './ui/panels.js';
import { createState, download, stamp, validSpot, importCopy } from './planner/storage.js';

const $ = (q) => document.querySelector(q);
const original = document.documentElement.outerHTML;
const store = createState(document),
  state = store.state;
const mobile = matchMedia('(max-width: 760px) and (min-height: 491px), (max-width: 549px)');
const touch = matchMedia('(pointer:coarse)');
state.mini = !mobile.matches;
const top = $('#top'),
  panel = $('#panel'),
  canvas = $('#scene'),
  popup = $('#popup'),
  dialog = $('#dialog'),
  viewer = $('#viewer'),
  plan = $('#plan');
const toast = $('#toast'),
  mapBox = $('#mapBox'),
  mini = $('#mini'),
  pin = $('#mapPin'),
  hints = $('#hints'),
  toolArea = $('#sceneTools'),
  joystick = $('#joystick');
let lab = null,
  cameras = null,
  view = null,
  toastTimer,
  hintTimer,
  savedTimer,
  opened = false;
let place = initialPlace(),
  returnTo = null;
const selected = () => state.d.pieces.find((v) => v.id === state.selected);
const resolve = (k) => (k?.startsWith('p') ? state.presets[+k.slice(1)] : state.versions[+k.slice(1)]);
const tool = (act, ic, name, cl = 'float-button', sz = 18) => button(ic, name, act, cl, sz);
const onPlan = () => state.mode === 'plan',
  onFoot = () => state.mode === 'walk';
const byId = (id) => document.getElementById(id);
function say(message, warn = false) {
  clearTimeout(toastTimer);
  toast.classList.toggle('warn', warn);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(
    () => {
      toast.hidden = true;
    },
    warn ? 3400 : 2450,
  );
}
function mapOptions() {
  return {
    plot: editor.plot,
    clearance: onPlan() && editor.heat,
    probe: onPlan() && editor.heat ? editor.probe : null,
  };
}
function save() {
  state.map = mapOptions();
  clearTimeout(savedTimer);
  if (lab?.active) return;
  cameras?.change();
  store.save(view?.view());
  storageStatus();
}
function storageStatus() {
  let warning = panel.querySelector('.save-warning');
  if (state.local) warning?.remove();
  else if (!warning) {
    warning = document.createElement('button');
    warning.className = 'save-warning';
    warning.dataset.act = 'export';
    warning.textContent = 'Changes not saved on this device · Download a backup';
    panel.prepend(warning);
  }
  const status = panel.querySelector('[data-autosave]');
  if (status) status.hidden = !state.local;
}
function historyUI() {
  const u = $('[data-act="undo"]'),
    r = $('[data-act="redo"]');
  if (u) u.disabled = !store.undo.length;
  if (r) r.disabled = !store.redo.length;
}
function header() {
  top.innerHTML = topBar(state);
  historyUI();
}
function expandMobile(value = true) {
  opened = value;
  document.body.classList.toggle('expanded', mobile.matches && value);
  panel.querySelector('.mobileToggle')?.setAttribute('aria-expanded', String(value));
}
function checkMenu(node) {
  const first = checkFor(state.room, state.d);
  const keys = [first, ...Object.keys(checks).filter((k) => k !== first)];
  menu(
    node,
    `<div class="choice-list"><h4>Temporary tests</h4>${keys
      .map((k) => {
        const [name, title, glyph] = checks[k];
        return `<button class="menu-row" data-check="${k}">${icon(glyph, 17)}<span>${escape(name)}<small>${escape(title)}</small></span></button>`;
      })
      .join(
        '',
      )}<h4>Live design</h4><button class="menu-row" data-act="checkPrivacy">${icon('eye', 17)}Privacy</button></div>`,
  );
}
let checkOrigin = null;
function beginCheck(key) {
  if (state.editing) setEditing(false);
  if (!view || state.flat) return;
  if (!lab?.active) checkOrigin = onFoot() ? null : { mode: state.mode, view: view.view() };
  if (!onFoot()) setMode('walk');
  if (state.collapsed) collapse(false);
  lab ??= createChecks({
    s: state,
    view,
    panel,
    render: () => renderPanel(),
    expand: expandMobile,
    notify: () => {
      document.body.classList.toggle('testing', !!lab?.active);
      mapUI();
      doorLinks();
      hints.hidden = true;
    },
  });
  lab.start(key);
  expandMobile(false);
}
function reviewCheck() {
  if (!lab?.active) return;
  const design = lab.design;
  const obstruction = design.pieces.find((p) => conflict(p, design));
  const preview = changeList(state, { d: design, name: checks[lab.kind][0] }, true);
  const note = obstruction
    ? `<p>Move the ${escape(kindName(obstruction).toLowerCase())} in Floor plan to clear this layout first.</p>`
    : '<p>This updates your current layout. Existing saved versions stay as they are. Undo restores the previous layout in one step.</p>';
  const buttons = obstruction
    ? '<button class="wide secondary" data-act="close">Back to test</button>'
    : actions('Apply layout', 'keepCheck');
  modal(preview + note + buttons, 'review');
}
function keepCheck() {
  if (!lab?.active) return;
  const design = lab.design;
  if (!validDesign(design) || design.pieces.some((p) => conflict(p, design))) return;
  const room = lab.kind === 'bike' ? cyclingRoom(design.cfg) : lab.kind === 'sofa' ? 'living' : 'front';
  dialog.close();
  lab.close();
  checkOrigin = null;
  commit(design);
  goRoom(room, 0, true);
  save();
  say('Layout applied. Use Undo to restore the previous one.');
}
function endCheck(restoreMode = false) {
  if (!lab?.active) return;
  const before = checkOrigin;
  checkOrigin = null;
  lab.close();
  if (restoreMode && before) {
    setMode(before.mode, true);
    if (!onPlan()) view.setView(before.view);
  }
  renderPanel();
  expandMobile(false);
  controls();
  hints.hidden = true;
  save();
}
const lamps = lightPanel({
  s: state,
  panel,
  overlay: $('#lampMarkers'),
  viewer: () => view,
  commit,
  show: showLamps,
  refresh: renderPanel,
  visit: (r) => goRoom(r, 0, true),
});
function showLamps(r = state.room) {
  if (!view || state.flat || state.compare) return;
  endCheck();
  closeMenu();
  if (state.editing) setEditing(false);
  if (onPlan()) setMode('walk');
  if (state.collapsed) collapse(false);
  lamps.chooseRoom(r);
  state.panel = 'lamps';
  renderPanel();
  controls();
  expandMobile(true);
  panel.querySelector('[data-light-room]')?.focus({ preventScroll: true });
}
function showPlace(id = 'all', restore = null) {
  if (!view || state.flat || state.compare) return;
  endCheck();
  closeMenu();
  if (state.editing) setEditing(false);
  if (state.panel !== 'place') returnTo = !onFoot() ? { mode: state.mode, view: view.view() } : null;
  if (!onFoot()) setMode('walk');
  if (state.collapsed) collapse(false);
  place = initialPlace();
  state.panel = 'place';
  if (restore) {
    const { id, reverse, eye, level } = restore;
    place = { id, reverse, eye, level };
    const seat = privacySeat(state.d, id, restore.seat);
    if (seat) place.seat = seat.id;
    const lens = Number.isFinite(restore.yaw) && (!restore.seat || seat) ? restore : null;
    view.setOutlook(outlookPose(state, place), lens);
    renderPanel();
    controls();
    expandMobile(false);
  } else movePlace(id);
}
function seatPrivacy(a, reverse = true) {
  const id = privacyViews.find((v) => v.room === a?.room)?.id;
  if (id) showPlace(id, { ...initialPlace(), id, reverse, seat: a.id });
  else showPlace('parking');
}
function movePlace(id) {
  changePlace(place, id);
  view.setOutlook(outlookPose(state, place));
  renderPanel(['reset', 'reverse', 'inside', 'outside', 'sit', 'stand', 'lower', 'taller'].includes(id));
  controls();
  expandMobile(false);
}
function quitPlace(revert = false) {
  const before = returnTo;
  returnTo = null;
  toRoom();
  if (revert && before) {
    setMode(before.mode, true);
    if (before.mode !== 'plan') view.setView(before.view);
  }
  expandMobile(false);
  save();
}
function markSightline() {
  const dot = toolArea.querySelector('[data-sight-marker]');
  if (!dot) return;
  const target = state.sightMarker !== false && view?.outlookTarget();
  dot.hidden = !target;
  if (target) {
    dot.style.left = target.x + '%';
    dot.style.top = target.y + '%';
  }
}
function refreshSightline() {
  const button = toolArea.querySelector('[data-act="sightMarker"]'),
    result = panel.querySelector('[data-sight-result]');
  if (!button || !result) return;
  button.querySelector('span').textContent = result.querySelector('b').textContent;
  button.setAttribute('aria-pressed', String(state.sightMarker !== false));
  button.dataset.blocked = toolArea.querySelector('[data-sight-marker]').dataset.blocked =
    result.dataset.blocked;
  markSightline();
}
function pointOnMap() {
  const marker = panel.querySelector('[data-place-bearing]');
  if (marker && view?.inOutlook)
    marker.setAttribute('transform', 'rotate(' + (view.outlookView().yaw * 180) / PI + ')');
}
const roomPanels = new Map();
let inspectedRoom;
function renderPanel(keep = false) {
  const previous = panel.querySelector('.room-sections');
  if (previous)
    roomPanels.set(previous.dataset.roomKey, {
      scroll: panel.querySelector('.scroll').scrollTop,
      open: new Set(Array.from(previous.querySelectorAll('details[open]'), (el) => el.dataset.section)),
      piece: previous.querySelector('#roomPiece')?.value,
    });
  lamps.cancel();
  if (view?.inOutlook && state.panel !== 'place') {
    view.setOutlook(null);
    controls();
  }
  if (lab?.active && state.panel !== 'trial') lab.close();
  const scroll = keep ? panel.querySelector('.scroll')?.scrollTop || 0 : 0;
  let html;
  if (state.panel === 'trial' && lab?.active) html = lab.html();
  else if (state.panel === 'place')
    html = placePanel(state, place, view?.app.shared.lamps.value, view?.curtainCrossings);
  else if (state.panel === 'lamps') html = lamps.html();
  else if (state.panel === 'item' && selected()) html = itemPanel(state, selected(), editor.gaps);
  else if (state.panel === 'finish' && state.editing && state.surface)
    html = finishPanel(state, state.surface);
  else if (state.panel === 'catalog') html = catalogPanel(state);
  else if (state.panel === 'designs') html = designsPanel(state);
  else {
    state.panel = 'room';
    html = roomPanel(state);
  }
  panel.innerHTML = html;
  panel.dataset.page = state.panel;
  storageStatus();
  lab?.refresh();
  lamps.rebuild();
  if (state.panel === 'place') {
    pointOnMap();
    refreshSightline();
  }
  const saved = state.panel === 'room' && roomPanels.get(state.room);
  if (saved) {
    for (const section of panel.querySelectorAll('[data-section]'))
      section.open = saved.open.has(section.dataset.section);
    const picker = panel.querySelector('#roomPiece');
    if (picker && Array.from(picker.options).some((o) => o.value === saved.piece)) picker.value = saved.piece;
    panel.querySelector('.scroll').scrollTop = saved.scroll;
  } else if (scroll) panel.querySelector('.scroll').scrollTop = scroll;
  if (state.panel === 'room' && inspectedRoom) {
    if (inspectedRoom === state.room) panel.querySelector('#roomPiece')?.focus({ preventScroll: true });
    inspectedRoom = null;
  }
  panel.querySelector('.mobileToggle')?.setAttribute('aria-expanded', String(opened));
  const show = $('#openPanel');
  show.innerHTML =
    icon('panel', 17) +
    (state.panel === 'place'
      ? 'Neighbourhood'
      : state.panel === 'lamps'
        ? 'Lamps'
        : escape(roomName(state.room, state.d.cfg)));
  panel.classList.toggle('mobile-detail', state.panel !== 'room');
  editControls();
  doorLinks();
}
function editControls() {
  const target = $('#editTools');
  viewer.dataset.editing = String(!!state.editing);
  target.hidden = !state.editing;
  if (state.editing) target.innerHTML = editBar(state, selected());
  view?.direct.draw();
}
function setEditing(next = !state.editing) {
  if (!view || state.flat) return;
  closeMenu();
  endCheck();
  if (next) {
    if (onPlan()) setMode('doll');
    if (view.seated) view.rise();
    if (state.collapsed) collapse(false);
    state.widths = false;
  }
  view.stop();
  state.editing = next;
  state.surface = null;
  state.panel = selected() ? 'item' : 'room';
  header();
  renderPanel();
  controls();
  expandMobile(false);
  if (next) {
    hints.hidden = true;
    canvas.focus({ preventScroll: true });
  }
}
function selectDirect(id, field = null) {
  state.selected = id;
  state.surface = field;
  const p = selected();
  if (p) {
    state.room = roomAt(p.x, p.z, planFor(state.d.cfg).roomRects);
    state.panel = 'item';
  } else if (field) {
    if (field !== 'floorTone') state.room = keys.find((k) => Object.hasOwn(groups[k], field)) || state.room;
    state.panel = 'finish';
  } else state.panel = 'room';
  renderPanel();
  mapUI();
  if (mobile.matches) expandMobile(false);
}
function changePiece(p) {
  if (onPlan()) return editor.change(p);
  if (!state.editing) return false;
  const why = conflict(p, state.d);
  if (why) {
    say(why, true);
    return false;
  }
  const next = { ...p, edited: true };
  if (next.added) next.r = roomAt(next.x, next.z, planFor(state.d.cfg).roomRects);
  state.selected = p.id;
  state.surface = null;
  state.panel = 'item';
  commit({ ...state.d, pieces: state.d.pieces.map((v) => (v.id === p.id ? next : v)) }, 'edit');
  return true;
}
function collapse(v) {
  state.collapsed = v;
  document.body.classList.toggle('collapsed', v);
  $('#openPanel').hidden = !v;
  if (!v && mobile.matches) expandMobile(true);
}
function toRoom(keep = false) {
  state.panel = 'room';
  state.selected = null;
  if (onPlan() && editor.selected) return editor.select(null);
  renderPanel(keep);
}
function listDesigns() {
  if (state.editing) setEditing(false);
  lab?.close();
  if (state.collapsed) collapse(false);
  state.panel = state.panel === 'designs' ? 'room' : 'designs';
  state.roomOnly = false;

  renderPanel();
  expandMobile(true);
}
function mapUI() {
  mapBox.hidden = state.panel === 'place' || !!state.editing || !state.mini || !onFoot();
  if (mapBox.hidden) return;
  const b = dimensions(lotBox, false, 0);
  // A single navigation drawing follows the current room and design.
  mini.innerHTML = `<svg viewBox="${b.join(' ')}" aria-hidden="true">${linework(lab?.design || state.d, { mini: true, highlight: state.room })}</svg>`;
  if (!mapBox.querySelector('.map-hide'))
    mapBox.insertAdjacentHTML('beforeend', tool('hideMap', 'minus', 'Minimise map', 'map-hide', 14));
  if (view) markPosition(view.pos);
}
function markPosition(p) {
  if (mapBox.hidden) return;
  const w = mini.clientWidth,
    h = mini.clientHeight;
  const x = clamp((-p.z + lotBox.Z) / (lotBox.Z - lotBox.z), 0.018, 0.982),
    y = clamp((p.x - lotBox.x) / (lotBox.X - lotBox.x), 0.034, 0.962);
  pin.style.left = mini.offsetLeft + x * w + 'px';
  pin.style.top = mini.offsetTop + y * h + 'px';
  pin.style.transform = 'translate(-50%,-50%) rotate(' + p.yaw + 'rad)';
}
let linkKey = '';
function doorLinks() {
  const guide = $('#widths');
  const sections =
    view && state.widths && onFoot() && !state.compare && state.panel === 'room' ? view.widthGuides() : [];
  guide.toggleAttribute('hidden', !sections.length);
  if (sections.length)
    guide.innerHTML = sections
      .map(({ u, v, U, V, label }) => {
        const angle = Math.atan2(V - v, U - u),
          dx = Math.sin(angle) * 7,
          dy = Math.cos(angle) * 7;
        const d = `M${u} ${v}L${U} ${V}M${u - dx} ${v + dy}l${2 * dx} ${-2 * dy}M${U - dx} ${V + dy}l${2 * dx} ${-2 * dy}`;
        return `<path d="${d}" stroke="#fff" stroke-width="4"/><path d="${d}" stroke="#174537" stroke-width="2"/><g transform="translate(${(u + U) / 2} ${(v + V) / 2})"><rect x="-37" y="-13" width="74" height="26" rx="8" fill="#174537" stroke="#fff" stroke-width="1.5"/><text text-anchor="middle" y="4.3" fill="#fff">${label}</text></g>`;
      })
      .join('');
  const links = $('#links');
  links.hidden =
    state.panel === 'place' ||
    state.panel === 'lamps' ||
    !!state.editing ||
    !onFoot() ||
    sections.length > 0 ||
    !state.links ||
    !view ||
    !!state.compare ||
    state.panel === 'designs' ||
    state.panel === 'trial';
  if (links.hidden) return;
  const items = view.shortcuts();
  const key = state.d.cfg.cycleRoom + ' ' + items.map((x) => x.room).join(' ');
  if (linkKey !== key) {
    linkKey = key;
    links.innerHTML = items
      .map(
        (x) =>
          `<button class="shortcut" aria-label="Enter ${roomName(x.room, state.d.cfg)}" data-jump="${x.room}" data-index="${x.angle}">${icon('up', 19)}<span>${roomName(x.room, state.d.cfg)}</span></button>`,
      )
      .join('');
  }
  for (let i = 0; i < items.length; i++) {
    const { x, y } = items[i];
    links.children[i].style.transform =
      'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) translate(-50%,-50%)';
  }
}
function screenSize(a) {
  const n = a.screen;
  return n ? `${n.label} ${n.distance.toFixed(2)} m · ${Math.round(n.degrees)}° wide` : '';
}
function seatMenu(n) {
  const all = seatViews(state.d),
    choice = view.seated?.id;
  const order = [state.room, ...keys.filter((k) => k !== state.room)];
  const areas = order
    .map((k) => {
      const room = all.filter((a) => a.room === k);
      if (!room.length) return '';
      const counts = new Map();
      return (
        `<h4>${roomName(k, state.d.cfg)}</h4>` +
        room
          .map((a) => {
            const num = (counts.get(a.title) || 0) + 1;
            counts.set(a.title, num);
            const note = screenSize(a);
            return `<button class="menu-row" data-seat="${escape(a.id)}" aria-pressed="${choice === a.id}">
        <span>${escape(a.title)}${num === 1 ? '' : ' ' + num}${note ? ' <small>' + note + '</small>' : ''}</span>${choice === a.id ? icon('check', 16) : ''}</button>`;
          })
          .join('')
      );
    })
    .join('');
  menu(
    n,
    `<div class="seat-list"><div class="seat-title"><h3>Take a seat</h3>${tool('dismiss', 'close', 'Close seats', 'tool', 17)}</div>
    <p>Left and right as you face the furniture.</p>
    ${choice && privacyViews.some((v) => v.room === view.seated.room) ? `<button class="menu-row" data-act="seatPrivacy">${icon('eye', 17)}Check privacy from here</button>` : ''}
    ${choice ? `<button class="menu-row" data-act="rise">${icon('walk', 17)}Stand up</button>` : ''}
    ${areas || '<p>Add a seat in Floor plan first.</p>'}</div>`,
    'left',
  );
}
function pickSeat(id) {
  lab?.close();
  if (!view || !onFoot() || !view.sit(id)) return;
  state.panel = 'room';
  state.selected = null;
  currentRoom(view.location);
  if (mobile.matches) expandMobile(false);
  hints.hidden = true;
  save();
}
function leaveSeat() {
  if (view?.rise()) {
    cameraChanged(view.pos, state.mode, view.vantage);
    save();
  }
}
let lastSeat = '';
function seatBadge() {
  const target = $('#seatBadge'),
    trigger = $('[data-act="seats"]');
  if (!target || !trigger) return;
  const a = view?.seated,
    stamp = a ? JSON.stringify([a.id, a.title, screenSize(a), view.view().eye]) : '';
  if (stamp === lastSeat) return;
  lastSeat = stamp;
  trigger.setAttribute('aria-pressed', String(!!a));
  target.hidden = !a;
  trigger.querySelector('span').textContent = a ? 'Seats' : 'Sit down';
  joystick.hidden = !!state.editing || !!a || !touch.matches;
  if (!a) {
    target.innerHTML = '';
    return;
  }
  hints.hidden = true;
  const screen = a.screen,
    info = screen ? screenSize(a) : Math.round(view.view().eye * 100) + ' cm eye height';
  const face = screen
    ? `<button data-act="faceScreen" title="${Math.round(Math.abs(screen.turn))}° from straight ahead">Face ${['TV', 'iPad'].includes(screen.label) ? screen.label : 'screen'}</button>`
    : '';
  target.innerHTML = `<div><strong>${escape(a.title)}</strong><small>${info}</small></div>${face}<button class="primary" data-act="rise">Stand up</button>`;
}
function cameraChanged(body, mode, vantage) {
  seatBadge();
  lamps.draw();
  if (state.panel === 'place') markSightline();
  doorLinks();
  markPosition(body);
  const t = $('#angleLabel');
  if (!t) return;
  if (view?.seated) t.textContent = view.seated.id === 'ride.saddle' ? 'Saddle' : 'Seated';
  else t.textContent = angleNames()[vantage] || 'Free view';
}
const narrowPlan = matchMedia('(max-width: 1279px)');
narrowPlan.addEventListener('change', () => {
  if (onPlan()) planTools();
});
function planCommands(compact) {
  const measuring = editor.mode === 'measure';
  const suppressed = editor.heat || measuring || editor.selected;
  const command = (act, glyph, label, pressed, disabled = false) =>
    `<button data-act="${act}" class="${compact ? 'menu-row' : ''}" ${pressed === undefined ? '' : `aria-pressed="${pressed}"`} ${disabled ? 'disabled title="Room labels are hidden during measurement, route checks and furniture selection."' : ''}>${icon(glyph, 17)}<span>${label}</span></button>`;
  return [
    command('measure', 'measure', measuring ? 'Finish measuring' : 'Measure distance', measuring),
    measuring
      ? compact
        ? command('clearMeasure', 'reset', 'Clear measurement')
        : tool('clearMeasure', 'reset', 'Clear measurement', 'tool', 16)
      : '',
    command('measurements', 'edit', 'House measurements'),
    command('clearance', 'walk', editor.heat ? 'End route check' : 'Check a route', editor.heat),
    command(
      'labels',
      editor.labels && !suppressed ? 'eye' : 'eyeOff',
      suppressed ? 'Labels paused' : 'Labels',
      !!editor.labels && !suppressed,
      !!suppressed,
    ),
  ].join('');
}
function planTools() {
  const v = editor.plot;
  const label = editor.heat ? 'Route active' : editor.mode === 'measure' ? 'Measuring' : 'Plan tools';
  $('#planTools').innerHTML =
    `<button data-act="plot" aria-pressed="${v}" aria-label="Plan area · ${v ? 'Whole plot' : 'House &amp; deck'}" title="Choose plan area">${icon('home', 17)}<span>${v ? 'Whole plot' : 'House &amp; deck'}</span>${icon('down', 12)}</button>
    <i class="vsep"></i>
    ${narrowPlan.matches ? `<button data-act="planMenu" aria-expanded="false" aria-controls="popup">${label}${icon('down', 13)}</button>` : planCommands(false)}
    ${tool('fit', 'fit', 'Fit plan', 'tool', 17)}`;
}
function photoStatus(enabled, passes = 0, printing = false) {
  const button = byId('quality');
  if (!button || !view) return;
  button.dataset.refining = String(enabled);
  button.style.setProperty('--ready', Math.min(100, (100 * passes) / view.app.samples) + '%');
  button.title = printing ? 'Rendering photo…' : 'Photo';
  button.disabled = printing;
}
const menuItem = (act, glyph, label) =>
  `<button class="menu-row" data-act="${act}">${icon(glyph, 18)}<span>${label}</span></button>`;
function photoMenu(node) {
  const available = cameraAllowed();
  menu(
    node,
    [
      menuItem('photo', 'download', 'Download PNG'),
      menuItem('render', 'photo', 'Render photo'),
      available && !cameras.full ? menuItem('saveAngle', 'bookmark', 'Save angle') : '',
      available ? menuItem('album', 'stack', 'Saved angles &amp; gallery') : '',
      menuItem('cameraSettings', 'eye', 'Camera settings'),
    ].join(''),
  );
}
function sceneMenu(node) {
  const item = menuItem;
  menu(
    node,
    `<div class="compact-commands">
    ${onPlan() && cameraAllowed() ? item('album', 'bookmark', 'Saved angles') : ''}
    ${onPlan() ? item('photo', 'download', 'Download plan') : ''}
    ${onFoot() && !view?.inOutlook ? item(state.mini ? 'hideMap' : 'showMap', 'map', state.mini ? 'Hide mini map' : 'Show mini map') : ''}
    ${item(state.collapsed ? 'openPanel' : 'hidePanel', 'panel', state.collapsed ? 'Show options' : 'Hide options')}
    ${item('full', document.fullscreenElement ? 'shrink' : 'expand', document.fullscreenElement ? 'Exit full screen' : 'Full screen')}
    ${item('help', 'help', 'Controls and help')}
    <div><span>Zoom</span>${tool('zoomOut', 'minus', 'Zoom out', 'tool')}${tool('zoomIn', 'plus', 'Zoom in', 'tool')}</div>
  </div>`,
  );
}
function controls() {
  const inspecting = state.panel === 'place',
    walk = onFoot() && !inspecting,
    isPlan = onPlan();
  viewer.dataset.inspecting = String(inspecting);
  viewer.dataset.mode = state.mode;
  canvas.hidden = isPlan;
  plan.hidden = !isPlan;
  joystick.hidden = !!state.editing || !walk || !touch.matches;
  let left = '',
    middle = '';
  if (inspecting) left = placeTools(state, place);
  else if (walk) {
    left = `<div class="float-bar camera-angles">${tool('prevAngle', 'prev', 'Previous camera angle', 'tool', 16)}<button id="angleLabel" data-act="angles" title="Choose a camera angle" aria-controls="popup" aria-expanded="false">Free view</button>${tool('nextAngle', 'next', 'Next camera angle', 'tool', 16)}</div>`;
    left += `<button class="float-button seat-trigger" data-act="seats" aria-label="Take a seat" title="Take a seat" aria-haspopup="true" aria-pressed="false">${icon('chair', 19)}<span>Sit down</span></button><div class="float-bar" id="seatBadge" hidden></div>`;
    if (!state.mini && !mobile.matches) left += tool('showMap', 'map', 'Show map', 'float-button mini-open');
  } else if (!isPlan) {
    middle = `<div class="float-bar scope"><button data-act="cutaway" aria-pressed="${state.mode === 'doll' && !view?.wholePlot}">Cutaway</button><button data-act="wholePlot" aria-pressed="${state.mode === 'doll' && view?.wholePlot}">Whole plot</button><button data-mode="exterior" aria-pressed="${state.mode === 'exterior'}">Exterior</button>${tool('fit', 'fit', 'Reset view', 'tool', 17)}</div>`;
  } else planTools();
  const floats = mobile.matches
    ? `<button type="button" class="float-button compact-menu" data-act="sceneMenu" aria-label="More view tools" aria-expanded="false" aria-controls="popup">${icon('more', 20)}</button>
    ${walk ? tool('eye', 'eye', 'Eye height and camera controls', 'float-button quick-eye') : ''}`
    : `<div class="scene-right">${tool('full', document.fullscreenElement ? 'shrink' : 'expand', 'Toggle fullscreen')}${isPlan ? tool('photo', 'download', 'Download plan') : ''}${!isPlan ? tool('hidePanel', 'panel', 'Hide options (H)') : ''}</div>
    <div class="scene-zoom">${walk ? tool('eye', 'eye', 'Eye height and camera controls') : ''}<div class="float-bar zoom">${tool('zoomIn', 'plus', 'Zoom in', 'tool', 18)}<i></i>${tool('zoomOut', 'minus', 'Zoom out', 'tool', 18)}</div>${tool('help', 'help', 'Controls and help (?)')}</div>`;
  const quality = isPlan
    ? ''
    : `<button type="button" class="float-button quality" data-act="photoMenu" id="quality" aria-label="Photo" aria-expanded="false" aria-controls="popup">${icon('photo', 17)}<span>Photo</span></button>`;
  lastSeat = '';
  toolArea.innerHTML = left + middle + floats + quality;
  photoStatus(view?.photo, view?.passes);
  if (inspecting) refreshSightline();
  mapUI();
  if (view && walk) cameraChanged(view.pos, state.mode, view.vantage);
  else doorLinks();
  hints.innerHTML = isPlan
    ? ''
    : walk
      ? `<div class="tourTip"><span>${icon('move', 16)} Drag to look</span><i></i><span>${icon('mouse', 16)} ${touch.matches ? 'Tap' : 'Click'} floor to walk</span></div>`
      : `<div class="tourTip"><span>${icon('rotate', 17)}Drag to orbit</span><i></i><span>${icon('walk', 16)} Select a room to enter</span></div>`;
  if (touch.matches && !state.editing) hintTimer = resetHintTimer(hintTimer);
  else clearTimeout(hintTimer);
  hints.hidden =
    state.panel === 'lamps' ||
    inspecting ||
    !!state.editing ||
    !!lab?.active ||
    !!view?.seated ||
    (!!state.widths && walk && ['hall', 'side'].includes(state.room));
}
function resetHintTimer(id) {
  clearTimeout(id);
  return setTimeout(() => {
    hints.hidden = true;
  }, 4500);
}
function dismissTip() {
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => {
    hints.hidden = true;
  }, 1100);
}
function currentRoom(r) {
  if (!Object.hasOwn(rooms, r)) return;
  if (r !== state.room && state.panel === 'item' && !state.editing) {
    state.selected = null;
    state.panel = 'room';
  }
  state.room = r;
  if (state.panel === 'room' || state.panel === 'designs') renderPanel(state.panel === 'designs');
  mapUI();
  if (view && onFoot()) cameraChanged(view.pos, state.mode, view.vantage);
}
const sunlight = studyPanel(popup, (time) => {
  state.time = time;
  const n = top.querySelector('.day');
  if (n) n.innerHTML = sunButton(time, state.weather);
  view?.setTime(time);
  if (state.panel === 'lamps') renderPanel(true);
  clearTimeout(savedTimer);
  savedTimer = setTimeout(save, 240);
});
function sunMenu(n, activate = false) {
  if (activate && !isStudy(state.time)) {
    const now = swedishNow();
    chooseLighting({ date: now.date, minute: presetMinutes[state.time] ?? 720 });
    n = top.querySelector('.day');
  }
  const room = roomName(lightsRoom(state.room), state.d.cfg);
  const study = isStudy(state.time);
  const times = study ? sunlight.create(state.time, timeList(state)) : timeList(state);
  menu(
    n,
    `<button class="menu-row open-lamps" data-act="lamps">${icon('bulb', 18)}<span>Room lights<small>${escape(room)}</small></span>${icon('next', 15)}</button><h4>Time of day</h4>` +
      times +
      weatherList(state, view?.wind),
  );
  if (study && !popup.hidden) sunlight.start();
}
function chooseLighting(i) {
  state.time = isStudy(i) ? localMinute(i) : i;
  header();
  view?.setTime(state.time, state.weather);
  save();
  if (state.panel === 'lamps' || state.panel === 'place') renderPanel(true);
}
function sofaViewIndex(r) {
  return r === 'guest' ? 2 : 3;
}
function aimAtSofa() {
  if (!view || !onFoot()) return;
  view.go(state.room, sofaViewIndex(state.room));
  if (mobile.matches) expandMobile(false);
  dismissTip();
  save();
}
function apply(keep = true) {
  if (state.selected && !selected()) {
    state.selected = null;
    state.panel = 'room';
  }
  if (onPlan()) {
    if (state.panel === 'item' && selected())
      state.room = roomAt(selected().x, selected().z, planFor(state.d.cfg).roomRects);
    editor.show(state.d, state.selected);
    planTools();
  } else {
    // A comparison keeps both images on the same camera. Once a layout
    // is applied or undone, re-aim only if the selected seat moved.
    const track = state.panel === 'place' && place.seat && view?.loaded;
    const prior = track && privacySeat(track, place.id, place.seat);
    view?.update(state.d);
    if (track) {
      const next = privacySeat(state.d, place.id, place.seat);
      if (!next) delete place.seat;
      if (!prior || !next || prior.x !== next.x || prior.z !== next.z || prior.eye !== next.eye) {
        view.setOutlook(outlookPose(state, place));
        controls();
      }
    }
    if (view?.seated && onFoot()) state.room = view.location;
  }
  renderPanel(keep);
  mapUI();
  historyUI();
  save();
}
function commit(design, from = 'design') {
  if (!store.change(design)) return;
  if (from === 'pull' && !onPlan() && view) view.update(design, { slide: true });
  if (from === 'parking' && !onPlan() && view) {
    const plot = view.wholePlot;
    view.stageDrive();
    view.update(design, { drive: true });
    if (plot !== view.wholePlot) controls();
    if (mobile.matches) expandMobile(false);
  }
  if (from === 'edit' && selected()) {
    state.panel = 'item';
    state.room = roomAt(selected().x, selected().z, planFor(state.d.cfg).roomRects);
  }
  apply(true);
}
function changeHistory(step) {
  endCheck();
  if (!store.history(step)) return;
  apply(true);
  say(step < 0 ? 'Change undone' : 'Change restored');
}
function setOption(k, i, node, confirmed = false) {
  if (state.d.cfg[k] === i && !adjusted(state.d, k)) return;
  const next = changeOption(state.d, k, i);
  const obstacle = next.pieces.find((p) => conflict(p, next) && !conflict(p, state.d) && p.added);
  if (obstacle) {
    say(
      'Move the extra ' + kindName(obstacle).toLowerCase() + ' on the floor plan to clear this layout.',
      true,
    );
    return;
  }
  const blocked = next.pieces.find((p) => isSleeper(p) && conflict(p, next));
  if (blocked) {
    const reason = conflict(blocked, next);
    const message = reason.startsWith('Overlaps ')
      ? 'This position overlaps ' + reason.slice(9) + '.'
      : 'This position blocks the doorway.';
    say(message + ' Move furniture in Floor plan first.', true);
    return;
  }
  const bad = next.pieces.find((p) => conflict(p, next));
  if (bad) {
    say(
      'This layout would overlap the ' + kindName(bad).toLowerCase() + '. Move it on the floor plan first.',
      true,
    );
    return;
  }
  const warning = !confirmed && budgetWarning(state.d, next);
  if (warning) {
    modal('<h2>Reset budget details?</h2>' + warning + actions('Apply change', 'confirmOption'), 'review');
    dialog.querySelector('[data-act=confirmOption]').onclick = () => {
      dialog.close();
      setOption(k, i, node, true);
    };
    return;
  }
  const keyboard = confirmed || node?.matches(':focus-visible');
  const rider = view?.seated?.id === 'ride.saddle';
  const shelf = onFoot() && state.room === 'living' && view?.vantage === 4 && k === 'seating';
  const recenter = onFoot() && view?.vantage >= 0 && ['rideLayout', 'bikeOffice'].includes(k);
  const follow = onFoot() && view?.vantage === sofaViewIndex(state.room) && k === 'seating';
  commit(
    next,
    k === 'park' || k === 'headlamps'
      ? 'parking'
      : ['sofaPull', 'bjornPull', 'guestPull'].includes(k)
        ? 'pull'
        : 'design',
  );
  if (follow) aimAtSofa();
  if (k === 'cycleRoom') {
    const dest = cyclingRoom(state.d.cfg) || state.room;
    if (rider && i) {
      goRoom(dest);
      pickSeat('ride.saddle');
    } else goRoom(dest, 0, false);
    save();
  } else if (recenter || shelf) {
    view.go(state.room, view.vantage);
    save();
  }
  if (state.panel === 'place' && mobile.matches) expandMobile(false);
  if (keyboard)
    panel
      .querySelector(`[data-opt="${k}"][aria-pressed=true],[data-opt="${k}"][role="switch"]`)
      ?.focus({ preventScroll: true });
}
const editor = createEditor(plan, {
  commit: (design, from) => {
    commit(design, from);
  },
  error: (m) => say(m, true),
  selected: (id) => {
    state.selected = id;
    state.panel = id ? 'item' : 'room';
    planTools();
    if (id && selected()) state.room = roomAt(selected().x, selected().z, planFor(state.d.cfg).roomRects);
    renderPanel();
    if (mobile.matches) expandMobile(false);
  },
  tool: planTools,
  scope: planTools,
  labels: planTools,
  widths: () => {
    if (document.body.dataset.ready === 'true') save();
  },
  locate: (r) => {
    if (state.room !== r) {
      state.room = r;
      state.panel = 'room';
      renderPanel();
    }
  },
});
function chooseAdd(k, copy = false) {
  if (state.d.pieces.length >= 180) {
    say('Remove an item before adding more furniture.', true);
    return;
  }
  const src = copy ? selected() : null;
  const room =
    !copy &&
    [
      'lounger',
      'trolley',
      'veg',
      'planter',
      'alfresco',
      'deckchair',
      'decksofa',
      'decktable',
      'bistro',
      'pot',
    ].includes(k) &&
    !rooms[state.room].outside
      ? 'deck'
      : state.room;
  const p = findRoomFor(state.d, k, room, src);
  if (!p) {
    say('No clear space in this room. Move a piece or try another room.', true);
    return;
  }
  commit({ ...state.d, pieces: state.d.pieces.concat(p) });
  if (onPlan()) editor.reveal(p);
  else {
    if (p.r !== state.room) goRoom(p.r);
    if (onFoot() && !state.editing) view.findProduct(p, true);
    selectDirect(p.id);
  }
  say('Added ' + kindName(p).toLowerCase());
}
function removePiece() {
  if (!selected()) return;
  const old = selected();
  state.selected = null;
  state.panel = 'room';
  commit({ ...state.d, pieces: state.d.pieces.filter((p) => p.id !== old.id) });
  say('Removed ' + kindName(old).toLowerCase() + '. Undo to bring it back.');
}
function nudgePiece(dx, dz) {
  if (!selected()) return;
  if (onPlan()) editor.nudge(dx, dz);
  else {
    const p = selected(),
      angle = onFoot() ? -view.pos.yaw : view.view().orbit.heading;
    const x = p.x + dx * Math.cos(angle) + dz * Math.sin(angle),
      z = p.z - dx * Math.sin(angle) + dz * Math.cos(angle);
    changePiece({ ...p, x: Math.round(x * 1000) / 1000, z: Math.round(z * 1000) / 1000 });
  }
}
function rotatePiece(turn = 90) {
  const p = selected();
  if (!p) return;
  const q = { ...p, a: (((p.a - turn) % 360) + 360) % 360, edited: true };
  if (conflict(q, state.d)) {
    const short = fitNearby(q, state.d, 0.985);
    if (short) {
      changePiece(short);
      say('Rotated and shifted to fit');
      return;
    }
  }
  changePiece(q);
}
function pullSelected(i, node) {
  const p = selected();
  if (!isSleeper(p) || optionFor(p)) return;
  if (p.pull === i) return;
  const keyboard = node.matches(':focus-visible');
  if (changePiece({ ...p, pull: i }) && keyboard)
    panel.querySelector('[data-item-pull][aria-pressed=true]')?.focus({ preventScroll: true });
}
function resizePiece() {
  const p = selected();
  if (!p) return;
  const w = +$('#width').value / 100,
    depth = p.k === 'round' ? w : +$('#depth').value / 100;
  const [lo, hi, min, max] = sizeLimits(p);
  if (cm(w) < lo || cm(w) > hi || cm(depth) < min || cm(depth) > max) {
    say('Choose a size within the shown range.', true);
    return;
  }
  const q = { ...p, w, d: depth, edited: true };
  if (conflict(q, state.d)) {
    const near = fitNearby(q, state.d, 0.58);
    if (near) {
      changePiece(near);
      say('Resized and shifted to fit');
      return;
    }
  }
  if (changePiece(q)) say('Size updated');
}

const { menu, closeMenu, modal, actions, ownsMenu } = dialogs({
  dialog,
  popup,
  stopView: () => view?.stop(),
  stopStudy: () => sunlight.stop(),
});
function saveForm(index = -1) {
  endCheck();
  const scene = state.versions[index] || {
    name: 'Version ' + (state.versions.length + 1),
    note: '',
    d: state.d,
    spot: {
      room: state.room,
      time: state.time,
      weather: state.weather,
      mode: state.mode,
      ...mapOptions(),
      view: view?.view(),
      ...(state.panel === 'place' && view?.inOutlook ? { place: { ...place, ...view.outlookView() } } : {}),
    },
  };
  versionDialog(dialog, modal, scene, index, (v) => {
    if (index < 0) state.versions.unshift(v);
    else state.versions[index] = v;
    dialog.close();
    save();
    header();
    if (state.panel === 'designs') renderPanel();
    else if (state.panel === 'place' || state.panel === 'lamps') renderPanel(true);
    say(
      (index < 0 ? 'Saved “' : 'Updated “') +
        v.name +
        '”' +
        (state.local ? ' on this device' : ' for this session'),
      !state.local,
    );
  });
}
const { goRoom, setMode, switchView } = navigation({
  state,
  editor,
  viewer: () => view,
  closeLab: () => lab?.close(),
  endCheck,
  quitPlace,
  closeMenu,
  header,
  renderPanel,
  controls,
  expandMobile,
  mobile,
  canvas,
  plan,
});
const shopping = shop({
  s: state,
  dialog,
  modal,
  commit,
  locate(p) {
    goRoom(p.r, 0, !onPlan());
    if (onPlan()) editor.reveal(p);
    else {
      view?.findProduct(p, true);
      if (state.editing) selectDirect(p.id);
    }
    if (mobile.matches) expandMobile(false);
    save();
  },
  placed({ d: design, id, room, field }, item) {
    commit(design);
    if (
      state.room !== room ||
      (onFoot() && ['stringshelf', 'sinnerlig'].includes(item.k) && room === 'living')
    )
      goRoom(room, room === 'living' && ['stringshelf', 'sinnerlig'].includes(item.k) ? 4 : 0);
    else if (item.shape === 'sofa' && room === 'living' && onFoot()) aimAtSofa();
    const piece = id && design.pieces.find((p) => p.id === id);
    if (onPlan() && piece) editor.reveal(piece);
    else if (onFoot() && piece) view.findProduct(piece, !!piece.added);
    if (state.editing || (!onPlan() && piece)) selectDirect(id, field);
    if (field && !state.editing) {
      if (state.panel !== 'room') toRoom();
      revealRoomField(panel.querySelector('[data-opt="' + field + '"]')?.closest('.field'));
    }
    if (mobile.matches) expandMobile(false);
    say(item.name + ' in ' + roomName(room, design.cfg).toLowerCase() + '. Undo to restore.');
    save();
  },
});

let roomPreview = null;
const roomCopies = copyDialog({
  s: state,
  dialog,
  modal,
  key: store.copiesKey,
  propose(version) {
    roomPreview = version;
    if (state.editing) setEditing(false);
    compare('room-copy');
  },
});
let viewDiff = null;
function compareHere(what) {
  if (!view || state.compare || !['place', 'lamps'].includes(state.panel)) return;
  const stored = what === 'saved';
  const pick = stored ? panel.querySelector('[data-saved-alternative]')?.value : null;
  const version = stored
    ? pick
      ? resolve(pick)
      : null
    : privacyOptions(state.d, place.id, view.app.shared.lamps.value)[what];
  if (!version?.d) {
    say('This choice is no longer available.', true);
    renderPanel(true);
    return;
  }
  if (sameDesign(version.d, state.d)) {
    say('That design matches the current one.');
    return;
  }
  viewDiff = { name: version.name, d: version.d, stored };
  compare('view-diff');
}
function proposal(key) {
  if (key === 'view-diff') return viewDiff;
  if (key === 'room-copy') return roomPreview;
  const v = resolve(key);
  if (!v || !state.roomOnly) return v;
  let design;
  try {
    design = roomVersion(state.d, v.d, state.room);
  } catch (e) {
    say(e.message, true);
    return null;
  }
  if (!validDesign(design) || design.pieces.some((p) => conflict(p, design))) {
    say('These rooms would overlap. Move the extra pieces or use the whole design.', true);
    return null;
  }
  return { ...v, d: design };
}
function useVersion(key, revisit = false) {
  const version = proposal(key);
  if (!version) return;
  state.panel = 'room';
  state.selected = null;
  if (!revisit || !sameDesign(version.d, state.d)) store.change(version.d);
  if (revisit && validSpot(version.spot)) {
    const a = version.spot;
    state.room = a.room;
    state.time = a.time;
    state.weather = weatherValue(a.weather);
    const mode = state.flat ? 'plan' : a.mode;
    if (state.mode !== mode) setMode(mode, true);
    if (view) {
      view.update(state.d);
      view.go(state.room, 0, false);
      view.setTime(state.time, state.weather);
      if (!onPlan()) view.setView(a.view);
    }
    if (onPlan()) {
      editor.show(state.d, null);
      editor.setTool('move');
      editor.togglePlot(!!a.plot || !!rooms[a.room].outside);
      editor.setHeat(a.clearance === true, a.probe);
    }
    header();
    controls();
  }
  apply(false);
  if (revisit && version.spot?.place && validSpot(version.spot) && view && !state.flat)
    showPlace(version.spot.place.id, version.spot.place);
  if (mobile.matches) expandMobile(false);
  say('Using “' + version.name + '”');
}
function shareDialog() {
  endCheck();
  const versions = state.versions
    .map(
      (v) =>
        `<li><strong>${escape(v.name)}</strong> · ${money(spending(v.d).buy)} planned${v.note ? '<p>' + escape(v.note) + '</p>' : ''}</li>`,
    )
    .join('');
  modal(
    `<h2>Share or back up</h2>
  <p>Each HTML download includes your design, measurements, viewpoint and current budget (${money(spending(state.d).buy)} planned). Room copies, personal camera collections and apartment photos stay on this device.</p>
  ${JSON.parse($('#vehicle').textContent) ? '<label class="plate-choice"><input type="checkbox" id="sharePlate"> Include the car’s registration number</label>' : ''}
  <section><h3>Current design only</h3><p>No saved versions, version notes or previous budgets.</p>
  <button class="wide primary" data-act="doExport">Share current design</button></section>
  ${
    versions
      ? `<section><h3>Full backup</h3><p>Also includes ${state.versions.length} saved ${state.versions.length === 1 ? 'version' : 'versions'} with notes, viewpoints and budgets.</p>
  <details><summary>Included versions and notes</summary><ul>${versions}</ul></details>
  <button class="wide secondary" data-act="backup">Back up all versions</button></section>`
      : '<p>No saved versions yet. The current design is your full backup.</p>'
  }`,
    'export-options',
  );
}
function exportCopy(backup) {
  const data = store.portable(original, view?.view(), {
    includeRegistration: !!$('#sharePlate')?.checked,
    backup,
  });
  download(
    data,
    'Hus 120 – ' + (backup ? 'Backup' : 'Design') + ' – ' + stamp() + '.html',
    'text/html;charset=utf-8',
  );
  dialog.close();
  say(backup ? 'Downloaded a full backup' : 'Downloaded the current design');
}
const { planImage, photoTitle, cameraAllowed, composeShot, studioPrint, photograph } = photos({
  state,
  editor,
  plan,
  dialog,
  modal,
  viewer: () => view,
  album: () => cameras,
  checking: () => lab?.active,
  say,
});
let comparisonOpener;
function closeCompare(load = false) {
  if (!state.compare) return;
  cancelComparison();
  if (dialog.open && dialog.classList.contains('review')) dialog.close();
  const k = state.compare;
  const revisit = state.revisit;
  state.compare = null;
  state.revisit = false;
  if (view && view.loaded !== state.d) {
    view.update(state.d, { keep: true });
    if (!onPlan()) view.draw();
  }

  view?.setPaused(false);
  top.inert = false;
  panel.inert = false;
  document.body.classList.remove('comparing');
  if (k === 'view-diff') {
    const chosen = viewDiff;
    viewDiff = null;
    if (load && chosen) {
      commit(chosen.d);
      say('Applied “' + chosen.name + '” · Undo to restore');
    } else renderPanel(true);
    if (mobile.matches) expandMobile(!load);
  } else if (load) useVersion(k, revisit);
  else if (mobile.matches) expandMobile(true);
  if (!load && comparisonOpener?.isConnected) comparisonOpener.focus({ preventScroll: true });
  comparisonOpener = null;
}
function reviewChanges() {
  const v = proposal(state.compare);
  if (v) modal(changeList(state, v), 'review');
}
function reviewRoom(r) {
  const key = state.compare,
    revisit = state.revisit;
  if (!key || !Object.hasOwn(rooms, r) || state.flat) return;
  dialog.close();
  closeCompare();
  goRoom(r, 0, true);
  state.panel = 'designs';
  renderPanel();
  compare(key, revisit);
}
const { compare, cancel: cancelComparison } = comparison({
  state,
  viewer: () => view,
  editor,
  planImage,
  proposal,
  closeCompare,
  begin() {
    toast.hidden = true;
    expandMobile(false);
    top.inert = true;
    panel.inert = true;
  },
  say,
});
function mapClick(e) {
  if (!e.detail) {
    menu(mini, roomList(state), 'left');
    return;
  }
  const area = mini.getBoundingClientRect(),
    x = lotBox.x + ((e.clientY - area.top) / area.height) * (lotBox.X - lotBox.x),
    z = lotBox.Z - ((e.clientX - area.left) / area.width) * (lotBox.Z - lotBox.z);
  goRoom(roomAt(x, z, planFor(state.d.cfg).roomRects), 0, true);
}
function angleNames() {
  const cfg = state.d.cfg;
  return cameraNamesFor(state.room, cyclingRoom(cfg) === state.room, !cfg.cycleRoom && cfg.guestUse === 3);
}
function cameraList(n) {
  if (!view || !onFoot()) return;
  const names = angleNames();
  const items = names
    .map((name, i) => {
      const current = !view.seated && view.vantage === i;
      return `<button type="button" class="menu-row" data-jump="${state.room}" data-index="${i}" aria-pressed="${current}">
      <small>${String(i + 1).padStart(2, '0')}</small><span>${escape(name)}</span>${current ? icon('check', 16) : ''}</button>`;
    })
    .join('');
  menu(
    n,
    `<div class="angle-list" role="group" aria-label="Camera angles"><h4>${escape(roomName(state.room, cfg))}</h4>${items}</div><button class="menu-row cameras-entry" data-act="album">${icon('bookmark', 16)}<span>Saved angles</span>${icon('next', 14)}</button>`,
    'left',
  );
}
function setAngle(step) {
  if (!onFoot() || !view) return;
  if (view.seated) {
    const choices = seatViews(state.d).filter((a) => a.room === state.room);
    if (choices.length) {
      const index = choices.findIndex((a) => a.id === view.seated.id);
      pickSeat(choices[(index + step + choices.length) % choices.length].id);
      return;
    }
  }
  const value = view.vantage < 0 ? 0 : view.vantage + step;
  goRoom(state.room, value, true);
  dismissTip();
}
function deleteVersion(i) {
  if (state.versions[i]) {
    modal(
      `<h2>Delete version?</h2><p>You will lose “${escape(state.versions[i].name)}” and its note. Your current design will stay here.</p>${actions('Delete', 'confirmDelete', 'danger')}`,
    );
    dialog.dataset.remove = i;
  }
}
function undoReset() {
  commit(resetRoom(state.d, state.room));
  say('Room reset. Undo to bring back your layout.');
}
function cameraMenu(n) {
  const v = view.view(),
    cm = Math.round(v.eye * 100);
  const preset = (value, label) =>
    `<button data-eye="${value}" aria-pressed="${v.eye === value}">${label}</button>`;
  const toggle = (action, label, checked) =>
    `<button class="switch" data-act="${action}" role="switch" aria-checked="${checked}">${label}<i></i></button>`;
  const preview = toggle('quality', 'Refine still previews', view.photo);
  if (!onFoot() || state.panel === 'place') {
    menu(n, `<div class="camera-menu">${preview}</div>`);
    return;
  }
  menu(
    n,
    `<div class="camera-menu">
    ${preview}
    <label for="heightRange">${v.seat ? 'Seated eye height' : 'Eye height'} <output id="eyeValue">${cm} cm</output></label>
    <input id="heightRange" type="range" min="95" max="${v.seat ? 155 : 190}" step="1" value="${cm}">
    <div class="options segment">${v.seat ? preset(1.02, 'Low') + preset(1.15, 'Mid') + preset(1.25, 'High') : preset(1.11, 'Seated') + preset(walkEye, 'Walking') + preset(1.72, 'Tall')}</div>
    <label for="angleRange">Field of view <output id="angleValue"></output></label>
    <input id="angleRange" type="range" min="32" max="93" step="1" value="${Math.round(v.fov)}">
    <div class="options segment lens-presets" role="group" aria-label="Camera lenses">
      <button data-act="autoAngle" aria-pressed="${v.customFov === null && !v.zoomed}">Auto</button>
      <button data-act="chooseLens" data-focal="24" aria-pressed="${v.focalLength === 24 && !v.zoomed}" title="Match the 24 mm equivalent lens in the showcase photos">Photo 24 mm</button>
      <button data-act="chooseLens" data-focal="16" aria-pressed="${v.focalLength === 16 && !v.zoomed}" title="Wider view for a small room">Wide 16 mm</button>
    </div>
    ${toggle('verticals', 'Keep walls upright', v.verticals)}
    ${toggle('links', 'Room shortcuts', state.links)}
    <button class="menu-row" data-act="resetAngle">${icon('reset', 16)}Reset camera</button>
    </div>`,
  );
  if (popup.hidden) return;
  syncLens();
}
function syncLens() {
  if (!$('#angleValue')) return;
  const { horizontal, vertical } = view.field();
  const degrees = Math.round(horizontal) + '° × ' + Math.round(vertical) + '°';
  $('#angleValue').textContent = degrees;
  $('#angleRange').setAttribute('aria-valuetext', degrees);
  $('#heightRange').setAttribute('aria-valuetext', $('#eyeValue').textContent);
}
popup.addEventListener('input', (e) => {
  const n = e.target;
  if (n.id === 'heightRange') {
    view.stand(+n.value / 100);
    $('#eyeValue').textContent = n.value + ' cm';
    for (const preset of popup.querySelectorAll('[data-eye]'))
      preset.setAttribute('aria-pressed', +preset.dataset.eye === +n.value / 100);
  } else if (n.id === 'angleRange') {
    view.lens({ customFov: +n.value });
    for (const n of popup.querySelectorAll('.lens-presets button')) n.setAttribute('aria-pressed', false);
  } else return;
  syncLens();
  clearTimeout(savedTimer);
  savedTimer = setTimeout(save, 195);
});
const action = {
  everyday: () => beginCheck(),
  checks: checkMenu,
  checkPrivacy: () => showPlace(privacyViews.find((v) => v.room === state.room)?.id || 'parking'),
  endCheck: () => endCheck(true),
  reviewCheck,
  keepCheck,
  project: () => modal(projectInfo(state), 'about'),
  help: () => modal(guide(state)),
  measurements: () => {
    if (state.compare) closeCompare();
    endCheck();
    editMeasurements({
      s: state,
      dialog,
      modal,
      apply: (design) => {
        commit(design);
        say(design.cfg.survey ? 'Measurements updated' : 'Restored plan dimensions');
      },
    });
  },
  undo: () => changeHistory(-1),
  redo: () => changeHistory(1),
  rooms: (n) => menu(n, roomList(state), 'left'),
  time: (n) => sunMenu(n),
  study: () => sunMenu(null, true),
  dismiss: closeMenu,
  previous: () => goRoom(keys[(keys.indexOf(state.room) - 1 + keys.length) % keys.length]),
  next: () => goRoom(keys[(keys.indexOf(state.room) + 1) % keys.length]),
  sofaView: aimAtSofa,
  tryExample,
  tryPersonal,
  shelfView: () => {
    goRoom('living', 4, true);
    revealShelves();
    save();
  },
  saddle: enterRide,
  ridePlan: () => {
    const p = state.d.pieces.find((v) => v.id === 'ride');
    if (!p) return;
    const r = roomAt(p.x, p.z, planFor(state.d.cfg).roomRects);
    if (!onPlan()) setMode('plan');
    if (editor.heat) editor.setHeat(false);
    editor.reveal(p);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (onPlan() && editor.selected === p.id) editor.focusRoom(r);
      }),
    );
    save();
  },
  angles: cameraList,
  prevAngle: () => setAngle(-1),
  nextAngle: () => setAngle(1),
  map: (_, e) => mapClick(e),
  hideMap: () => {
    state.mini = false;
    controls();
  },
  showMap: () => {
    state.mini = true;
    controls();
  },
  zoomIn: () => (onPlan() ? editor.zoom(1.22) : view.zoom(1.13)),
  zoomOut: () => (onPlan() ? editor.zoom(1 / 1.22) : view.zoom(1 / 1.13)),
  fit: () => (onPlan() ? editor.fit() : view.resetOrbit(view.wholePlot, state.room)),
  cutaway: () => {
    setMode('doll');
    view.resetOrbit(false);
    controls();
  },
  wholePlot: () => {
    setMode('doll');
    view.resetOrbit(true);
    controls();
  },
  widths: () => {
    state.widths = !state.widths;
    if (state.widths && !view.widthGuides().length) goRoom(state.room, 0, true);
    else renderPanel(true);
    if (state.widths) {
      hints.hidden = true;
      if (mobile.matches) expandMobile(false);
    }
  },
  sceneMenu,
  eye: cameraMenu,
  photoMenu,
  cameraSettings: () => {
    cameraMenu(byId('quality'));
    popup.querySelector('[data-act=quality]')?.focus({ preventScroll: true });
  },
  saveAngle: () => cameras.pin(),
  seats: seatMenu,
  seatPrivacy: () => seatPrivacy(view?.seated),
  rise: leaveSeat,
  faceScreen: () => view?.faceScreen(),
  autoAngle: () => {
    view.lens({ customFov: null });
    save();
  },
  chooseLens: (n) => {
    view.lens({ focalLength: +n.dataset.focal });
    save();
  },
  verticals: () => {
    view.lens({ verticals: !view.view().verticals });
    save();
  },
  links: () => {
    state.links = !state.links;
    doorLinks();
    save();
  },
  resetAngle: () => {
    view.lens({ eye: walkEye, verticals: true, customFov: null });
    goRoom(state.room, 0, true);
    save();
  },
  full: async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else collapse(!state.collapsed);
    } catch {
      collapse(!state.collapsed);
    }
  },
  hidePanel: () => collapse(true),
  openPanel: () => collapse(false),
  mobile: () => expandMobile(!opened),
  quality: () => {
    view.quality(!view.photo);
    save();
    say(view.photo ? 'Previews sharpen when you pause' : 'Quick previews on');
  },
  album: () => cameras?.open(),
  render: studioPrint,
  photo: photograph,
  save: () => saveForm(),
  close: () => dialog.close(),
  lamps: () => showLamps(),
  lampDone: () => {
    toRoom();
    controls();
    expandMobile(false);
    top.querySelector('.day')?.focus({ preventScroll: true });
  },
  place: () => showPlace(),
  placeDone: () => quitPlace(true),
  sightMarker: () => {
    state.sightMarker = state.sightMarker === false;
    refreshSightline();
  },
  roomCopies: () => {
    endCheck();
    roomCopies();
  },
  catalogue: () => {
    endCheck();
    shopping.open();
  },
  budget: () => {
    endCheck();
    shopping.open('budget');
  },
  shopPiece: () => shopping.open('match', selected()),
  shopWall: () => shopping.open('walls'),
  pricePiece: () => shopping.open('budget', selected()),
  edit3d: () => setEditing(),
  finishEdit: () => setEditing(false),
  snap: () => {
    state.snap = state.snap === false;
    editControls();
  },
  designs: listDesigns,
  toRoom: () => {
    const fromList = inspectedRoom === state.room;
    toRoom();
    if (fromList) expandMobile(true);
  },
  finishPiece: () => {
    const fromList = inspectedRoom === state.room;
    toRoom();
    expandMobile(fromList);
  },
  export: shareDialog,
  doExport: () => exportCopy(false),
  backup: () => exportCopy(true),
  import: () => $('#importCopy').click(),
  changes: reviewChanges,
  closeCompare: () => closeCompare(false),
  useCompare: () => closeCompare(true),
  confirmDelete: () => {
    state.versions.splice(+dialog.dataset.remove, 1);
    dialog.close();
    save();
    header();
    renderPanel();
  },
  inspectPiece: () => {
    const piece = state.d.pieces.find((p) => p.id === panel.querySelector('#roomPiece').value);
    if (!piece) return;
    if (onPlan() && editor.mode === 'measure') editor.setTool('move');
    inspectedRoom = state.room;
    if (onPlan()) editor.reveal(piece);
    else selectDirect(piece.id);
    expandMobile(true);
    panel.querySelector('.sub-head button')?.focus({ preventScroll: true });
  },
  arrange: () => setMode('plan'),
  resetRoom: undoReset,
  add: () => {
    if (editor.mode === 'measure') editor.setTool('move');
    state.panel = 'catalog';
    renderPanel();
    expandMobile(true);
  },
  rotate: () => rotatePiece(),
  rotateLeft: () => rotatePiece(-15),
  rotateRight: () => rotatePiece(15),
  gaps: (n) => n.setAttribute('aria-checked', String(editor.toggleGaps())),
  copy: () => {
    if (selected()) chooseAdd(selected().k, true);
  },
  delete: removePiece,
  planMenu: (n) => menu(n, planCommands(true), 'left'),
  plot: (n) =>
    menu(
      n,
      `<button class="menu-row" data-scope="home" aria-pressed="${!editor.plot}"><span>House & deck</span></button><button class="menu-row" data-scope="plot" aria-pressed="${editor.plot}"><span>Whole plot</span></button>`,
      'left',
    ),
  measure: () => {
    editor.setTool(editor.mode === 'measure' ? 'move' : 'measure');
    if (mobile.matches) expandMobile(false);
  },
  clearance: () => {
    editor.setHeat();
    if (mobile.matches) expandMobile(false);
  },
  clearRoute: () => editor.removeRoute(),
  clearMeasure: () => editor.setTool('measure'),
  labels: () => editor.setLabels(),
};

panel.addEventListener('input', (e) => {
  lab?.input(e.target);
  lamps.slider(e.target, false);
});
panel.addEventListener('pointercancel', (e) => {
  if (e.target.matches('[data-dimmer]')) {
    lamps.cancel();
    renderPanel(true);
  }
});
panel.addEventListener('change', (e) => {
  if (e.target.matches('[data-privacy-target]') && state.panel === 'place') {
    const seat = privacySeat(state.d, place.id, e.target.value);
    if (seat) place.seat = seat.id;
    else delete place.seat;
    movePlace('reset');
    if (!mobile.matches) panel.querySelector('[data-privacy-target]')?.focus({ preventScroll: true });
    return;
  }
  if (e.target.matches('[data-light-room]')) {
    lamps.chooseRoom(e.target.value);
    renderPanel();
  }
  lamps.slider(e.target, true);
  if (e.target.matches('[data-experiment]')) beginCheck(e.target.value);
});
document.addEventListener('click', (e) => {
  const map = e.target.closest('[data-street-map]');
  if (map && state.panel === 'place') {
    const transform = map.getScreenCTM();
    if (!transform) return;
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(transform.inverse());
    const stop = nearStop(x, y, Math.max(5.3, 17 / transform.a));
    if (stop) movePlace(stop.id);
    return;
  }
  const n = e.target.closest('button');
  if (!n) return;
  if (!ownsMenu(n)) closeMenu();
  const a = n.dataset;
  if (lab?.active && lab.button(n)) return;
  if (lamps.button(n)) return;

  if (a.check) return beginCheck(a.check);
  if (a.nudge !== undefined) {
    const step = e.shiftKey ? 0.01 : 0.05;
    const [dx, dy] = [
      [-step, 0],
      [0, -step],
      [0, step],
      [step, 0],
    ][a.nudge];
    nudgePiece(dx, dy);
    panel.querySelector(`[data-nudge="${a.nudge}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (a.viewDiff) {
    compareHere(a.viewDiff);
    return;
  }
  if (a.privacyChart && state.panel === 'place') {
    state.section = a.privacyChart === 'section';
    renderPanel(true);
    return;
  }
  if (a.place && state.panel === 'place') {
    movePlace(a.place);
    return;
  }
  if (a.act && action[a.act]) {
    const restore =
      !e.detail && panel.contains(n) && ['rotate', 'rotateLeft', 'rotateRight', 'copy'].includes(a.act);
    const planCommand = !e.detail && ['measure', 'clearMeasure', 'clearance', 'labels'].includes(a.act);
    action[a.act](n, e);
    if (planCommand) {
      const control = narrowPlan.matches ? 'planMenu' : a.act;
      $('#planTools [data-act="' + control + '"]')?.focus({ preventScroll: true });
    }
    if (restore) panel.querySelector(`[data-act="${a.act}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (a.mode) {
    switchView(a.mode);
    if (!e.detail) document.querySelector(`button[data-mode="${a.mode}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (a.room) {
    goRoom(a.room, 0, false);
    if (!e.detail && popup.contains(n)) panel.querySelector('.roomTitle')?.focus({ preventScroll: true });
    return;
  }
  if (a.jump) {
    goRoom(a.jump, Number(a.index), true);
    dismissTip();
    return;
  }
  if (a.opt) {
    setOption(a.opt, +a.val, n);
    return;
  }
  if (a.itemPull) {
    pullSelected(+a.val, n);
    return;
  }
  if (a.wind) {
    view?.setWind(+a.wind);
    return;
  }
  if (a.weather) {
    state.weather = weatherValue(+a.weather);
    chooseLighting(state.time);
    return;
  }
  if (a.time) {
    chooseLighting(+a.time);
    return;
  }
  if (a.seat) {
    pickSeat(a.seat);
    return;
  }
  if (a.eye) {
    view?.stand(+a.eye);
    save();
    return;
  }
  if (a.apply) {
    state.roomOnly = a.apply === 'room';
    renderPanel(true);
    return;
  }
  if (a.revisit) {
    if (sameDesign(resolve(a.revisit).d, state.d)) useVersion(a.revisit, true);
    else {
      comparisonOpener = n;
      compare(a.revisit, true);
    }
    return;
  }
  if (a.compare) {
    comparisonOpener = n;
    compare(a.compare);
    return;
  }
  if (a.review) {
    reviewRoom(a.review);
    return;
  }
  if (a.edit !== undefined) {
    saveForm(+a.edit);
    return;
  }
  if (a.trash !== undefined) {
    deleteVersion(+a.trash);
    return;
  }
  if (a.add) {
    chooseAdd(a.add);
    return;
  }
  if (a.scope) {
    editor.togglePlot(a.scope === 'plot');
    return;
  }
});
$('#importCopy').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  try {
    const versions = importCopy(await file.text(), state.versions);
    if (!versions.length) {
      say('These versions are already in My designs.');
      return;
    }
    state.versions.unshift(...versions);
    save();
    header();
    state.panel = 'designs';
    state.roomOnly = false;
    renderPanel();
    say(
      'Imported ' +
        versions.length +
        (versions.length === 1 ? ' version' : ' versions') +
        (state.local ? '' : ' for this session'),
      !state.local,
    );
  } catch (error) {
    say(error.message || 'Could not import that file.', true);
  }
});
document.addEventListener('submit', (e) => {
  e.preventDefault();

  if (e.target.id === 'resizeForm') resizePiece();
});
document.addEventListener('pointerdown', (e) => {
  if (e.target === canvas) dismissTip();
});
document.addEventListener('fullscreenchange', () => {
  controls();
  view?.resize();
});
document.addEventListener('keydown', (e) => {
  if (
    !document.body.dataset.ready ||
    dialog.open ||
    e.target.matches('input:not([type=range]), textarea, [contenteditable=true]')
  )
    return;
  const key = e.key.toLowerCase(),
    mod = e.metaKey || e.ctrlKey;
  if (key === 'escape') {
    if (view?.direct.cancel()) return;
    if (state.compare) closeCompare();
    else if (!popup.hidden) closeMenu(true);
    else if (lab?.active) endCheck(true);
    else if (state.panel === 'place') quitPlace(true);
    else if (state.panel === 'lamps') action.lampDone();
    else if (view?.seated) leaveSeat();
    else if (state.collapsed) collapse(false);
    else if (onPlan() && editor.mode === 'measure') editor.setTool('move');
    else if (onPlan() && editor.heat && editor.probe) editor.removeRoute();
    else if (onPlan() && editor.heat) editor.setHeat(false);
    else if (state.panel !== 'room') toRoom();
    else if (state.editing) setEditing(false);
    else if (mobile.matches && opened) expandMobile(false);
    else view?.stop();
    return;
  }
  if (state.compare || e.target.matches('input[type=range],select')) return;
  if (mod && key === 'z') {
    e.preventDefault();
    changeHistory(e.shiftKey ? 1 : -1);
    return;
  }
  if (mod && key === 's') {
    e.preventDefault();
    saveForm();
    return;
  }
  if (mod || e.altKey) return;
  if (['1', '2', '3'].includes(key)) {
    switchView(['walk', 'doll', 'plan'][+key - 1]);
    return;
  }
  if (key === 'h') {
    collapse(!state.collapsed);
    return;
  }
  if (key === '?') {
    modal(guide(state));
    return;
  }
  if (key === 'p' && cameraAllowed()) {
    cameras.open();
    return;
  }
  if (key === 'e' && !state.flat) {
    setEditing();
    return;
  }
  if (!onPlan() && !state.editing && key === 'r') {
    studioPrint();
    return;
  }
  if ((onPlan() || state.editing) && selected()) {
    if (key === 'r') rotatePiece();
    if (key === 'backspace' || key === 'delete') {
      e.preventDefault();
      removePiece();
    }
    if (e.code.startsWith('Arrow')) {
      e.preventDefault();
      const step = e.shiftKey ? 0.01 : 0.05;
      const dx = (+(key === 'arrowright') - +(key === 'arrowleft')) * step,
        dz = (+(key === 'arrowdown') - +(key === 'arrowup')) * step;
      nudgePiece(dx, dz);
    }
    return;
  }
  if (state.panel === 'place' && stopAt(place.id) && (key === 'arrowleft' || key === 'arrowright')) {
    e.preventDefault();
    closeMenu();
    if (!e.repeat) movePlace(key === 'arrowleft' ? 'prevStop' : 'nextStop');
    return;
  }
  if (onFoot() && walkKeys.includes(e.code)) {
    e.preventDefault();
    closeMenu();
    view?.hot(e.code, true, e.timeStamp);
    dismissTip();
  }
});
document.addEventListener('keyup', (e) => {
  if (walkKeys.includes(e.code)) view?.hot(e.code, false, e.timeStamp);
});
window.addEventListener('resize', () => {
  closeMenu();
  if (state.compare) closeCompare();
  if (view) markPosition(view.pos);
});
mobile.addEventListener('change', () => {
  state.mini = !mobile.matches;
  expandMobile(false);
  controls();
});

// Keep the options sheet drag area away from furniture, controls and
// scrolling lists. The chevron remains a keyboard and single-tap option.
let swipe = null,
  ignoreTap = 0;
panel.addEventListener('pointerdown', (e) => {
  if (!mobile.matches || !e.isPrimary || e.button !== 0 || !e.target.closest('.room-head')) return;
  ignoreTap = 0;
  swipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
  e.target.setPointerCapture(e.pointerId);
});
panel.addEventListener('pointercancel', () => {
  swipe = null;
});
panel.addEventListener('pointerup', (e) => {
  if (swipe?.id !== e.pointerId) return;
  const dy = e.clientY - swipe.y,
    dx = e.clientX - swipe.x;
  swipe = null;
  if (Math.abs(dy) < 30 || Math.abs(dx) > Math.abs(dy)) return;
  ignoreTap = performance.now() + 400;
  expandMobile(dy < 0);
});
panel.addEventListener(
  'click',
  (e) => {
    if (e.detail && performance.now() < ignoreTap && e.target.closest('.room-head')) {
      e.stopPropagation();
      e.preventDefault();
      ignoreTap = 0;
    }
  },
  true,
);
let stickTouch;
function joystickDrag(e) {
  if (e.pointerId !== stickTouch) return;
  const b = joystick.getBoundingClientRect(),
    x = e.clientX - b.left - b.width / 2,
    z = e.clientY - b.top - b.height / 2;
  const scale = Math.max(26, Math.hypot(x, z)),
    dx = x / scale,
    dz = z / scale;
  joystick.firstElementChild.style.transform = 'translate(' + dx * 23 + 'px,' + dz * 23 + 'px)';
  view?.setStick(dx, dz);
}
function joystickEnd() {
  stickTouch = null;
  view?.setStick(0, 0);
  joystick.firstElementChild.style.transform = '';
}
joystick.onpointerdown = (e) => {
  joystick.setPointerCapture(e.pointerId);
  stickTouch = e.pointerId;
  joystickDrag(e);
};
joystick.onpointermove = joystickDrag;
joystick.onpointerup = joystick.onpointercancel = joystickEnd;
window.addEventListener('pagehide', () => {
  if (document.body.dataset.ready) save();
});
function ready() {
  storageStatus();
  $('#loading').hidden = true;
  top.inert = panel.inert = toolArea.inert = false;
  document.body.dataset.ready = 'true';
}
function backup(message) {
  view?.stop();
  state.flat = true;
  state.mode = 'plan';
  state.panel = 'room';
  const map = state.map;
  setMode('plan');
  if (map && !linkedRoom()) {
    editor.togglePlot(!!map.plot);
    editor.setHeat(!!map.clearance, map.probe);
  }
  ready();
  revealSofaOptions();
  linkedTools();
  say(message, true);
}
// A catalogue link first frames the room. Keep the current design untouched
// until the visitor chooses to try the example, then make one undoable edit.
let offered = null;
function showExample() {
  const ex = linkedExample(location.hash);
  if (!ex || dialog.open) return;
  offered = ex;
  const guest = ex.room === 'guest';
  const fit = exampleFit(ex);
  const position = ex.state === 'Chaise' ? 'Left chaise' : ex.state;
  const name = ex.label + ' · ' + position;
  const spot = guest ? 'Guest room' : settings[ex.scene].label + ' · Living room';
  const detail =
    guest && state.d.cfg.cycleRoom
      ? 'This restores the study and turns Bedroom 3 into a guest room with a compact sofa bed.'
      : guest
        ? 'This sets the guest room to the compact sofa bed and changes its textiles.'
        : settings[ex.scene].place === state.d.cfg.seating
          ? 'This changes the sofa and fabric. A table you placed by hand stays put.'
          : 'This changes the living room layout, sofa and fabric. It resets the standard furniture positions in this room.';
  modal(
    `<h2>Try this sofa?</h2><p>${spot}</p>
    <div class="sofa-offer"><h3>${name}</h3><span>${fit.approximate ? 'Approx. ' : ''}${fit.w} × ${fit.depth} cm</span></div>
    <p>${detail} You can undo this change. Saved versions stay as they are.</p>
    ${budgetWarning(state.d, applyExample(ex, state.d))}
    ${actions('Try in room', 'tryExample')}`,
    'sofa-dialog',
  );
  try {
    history.replaceState(null, '', guest ? '#guest' : '#sweef');
  } catch {}
}
function tryExample() {
  const ex = offered;
  if (!ex || !dialog.open || !dialog.classList.contains('sofa-dialog')) return;
  const design = applyExample(ex, state.d);
  offered = null;
  dialog.close();
  if (!validDesign(design) || design.pieces.some((p) => conflict(p, design))) {
    say('There is not enough room in this layout. Move furniture in Floor plan and try again.', true);
    return;
  }
  commit(design);
  aimAtSofa();
  revealSofaOptions(ex.room);
}
function enterRide() {
  if (!view || state.flat) return;
  if (!onFoot()) setMode('walk');
  pickSeat('ride.saddle');
}
function revealRoomField(target) {
  if (!target) return;
  const section = target.closest('details');
  if (section) section.open = true;
  const scroll = panel.querySelector('.scroll');
  scroll.scrollTop += target.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 12;
}
function revealShelves() {
  const target =
    panel.querySelector('.furnish-view') || panel.querySelector('[data-opt="shelving"]')?.closest('.field');
  revealRoomField(target);
}
// A deep link can focus a layout and offer the missing pieces. Only the
// visitor can accept a change to an existing draft. Every offer is undoable.
let personalOffer = null;
function personalLink(hash) {
  const c = state.d.cfg,
    cycling = hash !== '#furnishings';
  const pair = cycling && !c.cycleRoom;
  const furniture =
    (!cycling || (pair && c.shelving === 1 && c.readingLight === 1)) &&
    (c.shelving !== 0 ||
      c.readingLight !== 0 ||
      !state.d.pieces.some((p) => p.id === 'books') ||
      !state.d.pieces.some((p) => p.id === 'lamp'));
  if (!cycling) revealShelves();
  if (dialog.open) return;
  if (!pair && !furniture) {
    if (hash === '#rider') enterRide();
    return;
  }
  personalOffer = { hash, pair, furniture };
  const text = pair
    ? 'Bedroom 3 gets a Zwift Ride with an iPad and a black Canyon Aeroad. Bedroom 2 becomes a shared office. '
    : '';
  const living = furniture
    ? 'Try open String-style shelves and a SINNERLIG bamboo floor lamp in the living room.'
    : '';
  modal(
    `<h2>${pair ? 'Try Ride &amp; work?' : 'Try the new furnishings?'}</h2><p>${text}${living}</p>
    <p>This changes your current layout. You can undo it. Saved versions stay as they are.</p>
    ${actions('Try layout', 'tryPersonal')}`,
    'personal-dialog',
  );
}
function tryPersonal() {
  if (!personalOffer || !dialog.open || !dialog.classList.contains('personal-dialog')) return;
  const { pair, furniture, hash } = personalOffer;
  personalOffer = null;
  dialog.close();
  let next = state.d;
  if (pair) next = changeOption(next, 'cycleRoom', 2);
  if (furniture) {
    next = changeOption(changeOption(next, 'shelving', 0), 'readingLight', 0);
    if (state.d.cfg.shelving === 1) next = changeOption(next, 'shelfWidth', 2);
  }
  if (next.pieces.some((p) => conflict(p, next))) {
    say('The new furniture would overlap a piece in this layout. Your current design is unchanged.', true);
    return;
  }
  commit(next);
  if (pair) goRoom('guest', 0, true);
  else {
    goRoom('living', 4, true);
    revealShelves();
  }
  if (hash === '#rider') enterRide();
  save();
}
// Private version links are handled separately.
function linkedRoom() {
  const slug = location.hash.slice(1);
  const ex = linkedExample(location.hash);
  if (ex) return ex.room;
  if (slug.startsWith('try-') && Object.hasOwn(checks, slug.slice(4)))
    return {
      kitchen: 'kitchen',
      wardrobes: 'bed',
      doors: 'hall',
      car: 'front',
      bike: cyclingRoom(state.d.cfg) || 'guest',
      sofa: 'living',
    }[slug.slice(4)];
  if (slug === 'cycling' || slug === 'rider') return cyclingRoom(state.d.cfg) || 'guest';
  if (slug === 'office') return officeRoom(state.d.cfg);
  if (slug === 'furnishings' || slug === 'lamps') return 'living';
  if (slug === 'sweef' || slug === 'seated' || slug === 'clearance' || slug === 'render') return 'living';
  if (slug === 'sun') return 'kitchen';
  if (slug === 'showcase') return 'front';
  const reference = studies[studyIndex(location.hash)];
  if (reference) return reference.room;
  if (slug === 'edit') return 'living';
  if (slug === 'measurements') return 'hall';
  if (slug === 'photos' || slug === 'interiors' || slug === 'overcast') return 'living';
  if (slug === 'rain' || slug === 'snow' || slug === 'facade' || slug === 'elevation') return 'front';
  if (slug === 'orchard' || slug === 'breeze' || plantingLink(location.hash)) return 'garden';
  return keys.find((k) => k === slug || rooms[k].name.toLowerCase().replace(/[^a-z0-9]+/g, '-') === slug);
}
function linkedAngle() {
  const ex = linkedExample(location.hash);
  if (location.hash === '#rain') return 1;
  if (location.hash === '#snow' || location.hash === '#facade' || location.hash === '#furnishings') return 4;
  if (location.hash === '#elevation') return 5;
  if (location.hash === '#orchard' || location.hash === '#breeze' || plantingLink(location.hash)) return 3;
  return ex ? sofaViewIndex(ex.room) : location.hash === '#sweef' ? sofaViewIndex('living') : 0;
}
function revealSofaOptions(room) {
  if (
    !room &&
    (location.hash === '#furnishings' || !linkedAngle() || !['living', 'guest'].includes(state.room))
  )
    return;
  const target = panel
    .querySelector((room || state.room) === 'guest' ? '[data-opt="guestUse"]' : '[data-opt="sofaModel"]')
    ?.closest('.field');
  revealRoomField(target);
}
function linkedTools() {
  if (!dialog.open && location.hash === '#breeze' && view) {
    view.setWind(1);
    say(
      matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'Wind is paused for reduced motion.'
        : 'Breeze on · Adjust wind in the lighting menu.',
    );
  }
  if (!dialog.open && location.hash === '#street-view') showPlace('avenue');
  if (!dialog.open && location.hash === '#sofa-privacy') {
    const seats = privacySeats(state.d, 'parking');
    seatPrivacy(
      seats.find((a) => a.id === 'sofa.centre') || seats.find((a) => a.piece === 'sofa') || seats[0],
      false,
    );
  }
  if (!dialog.open && location.hash === '#lamps' && view) {
    chooseLighting(3);
    showLamps();
  }
  if (!dialog.open && ['#privacy', '#neighbourhood'].includes(location.hash))
    showPlace(location.hash === '#privacy' ? 'parking' : 'all');
  if (location.hash === '#edit' && view && !dialog.open) setEditing(true);
  if (!dialog.open && location.hash === '#room-copies') action.roomCopies();
  if (!dialog.open && ['#catalogue', '#budget'].includes(location.hash)) action[location.hash.slice(1)]();
  const sky = weatherLink(location.hash);
  if (sky > 0 && view) {
    state.weather = sky;
    chooseLighting(sky === 2 ? 3 : 0);
  }
  const check = location.hash.startsWith('#try-') ? location.hash.slice(5) : '';
  if (Object.hasOwn(checks, check)) beginCheck(check);
  if (['#cycling', '#rider', '#furnishings'].includes(location.hash)) personalLink(location.hash);
  if (location.hash === '#measurements' && !dialog.open) {
    if (!onPlan()) setMode('plan');
    action.measurements();
  }
  if (location.hash === '#clearance') {
    if (!onPlan()) setMode('plan');
    editor.setHeat(true);
  }
  if (location.hash === '#render' && view && onFoot() && !dialog.open) studioPrint();
  const reference = studyIndex(location.hash);
  if (
    (reference >= 0 || ['#showcase', '#photos', '#interiors'].includes(location.hash)) &&
    cameraAllowed() &&
    !dialog.open
  )
    cameras.open(
      location.hash === '#photos' ? 'personal' : location.hash === '#interiors' ? 'interior' : 'reference',
      false,
      reference,
    );
  if (location.hash === '#seated' && view && onFoot()) {
    const anchors = seatViews(state.d),
      a =
        anchors.find((v) => v.id === 'sofa.centre') || anchors.find((v) => v.piece === 'sofa') || anchors[0];
    if (a) pickSeat(a.id);
  }
  if (location.hash === '#sun' && view && onFoot()) {
    const date = swedishNow().date.slice(0, 5) + '06-21';
    chooseLighting({ date, minute: 480 });
    sunMenu(top.querySelector('.day'));
  }
  const gardenDate = plantingLink(location.hash);
  if (gardenDate && view && onFoot()) {
    chooseLighting({ date: swedishNow().date.slice(0, 5) + gardenDate, minute: 578 });
    if (!state.d.cfg.tree) say('Turn on Small fruit tree to see it in this view.');
  }
  // These are one-time entry points. A reload should resume the saved
  // chair, date or path, even if it differs from the original link.
  if (
    reference >= 0 ||
    sky > 0 ||
    Object.hasOwn(checks, check) ||
    gardenDate ||
    [
      '#lamps',
      '#breeze',
      '#privacy',
      '#sofa-privacy',
      '#neighbourhood',
      '#street-view',
      '#edit',
      '#catalogue',
      '#budget',
      '#room-copies',
      '#showcase',
      '#photos',
      '#interiors',
      '#measurements',
      '#sun',
      '#seated',
      '#render',
      '#clearance',
      '#cycling',
      '#rider',
      '#furnishings',
      '#office',
    ].includes(location.hash)
  ) {
    try {
      history.replaceState(null, '', location.pathname + location.search);
    } catch {}
  }
}
window.addEventListener('hashchange', () => {
  if (
    [
      '#privacy',
      '#sofa-privacy',
      '#neighbourhood',
      '#street-view',
      '#catalogue',
      '#budget',
      '#room-copies',
    ].includes(location.hash) &&
    !dialog.open &&
    document.body.dataset.ready
  ) {
    linkedTools();
    return;
  }
  const r = linkedRoom();
  if (!r || !document.body.dataset.ready || dialog.open) return;
  if (state.compare) closeCompare();
  closeMenu();
  goRoom(r, linkedAngle(), true);
  revealSofaOptions();
  showExample();
  linkedTools();
});
async function start() {
  const entry = linkedRoom();
  if (entry) {
    state.room = entry;
    state.mode = ['#clearance', '#measurements'].includes(location.hash) ? 'plan' : 'walk';
  }
  top.inert = panel.inert = toolArea.inert = true;
  const loading = $('#loading'),
    message = loading.querySelector('span');
  const box = dimensions(lotBox, false, 0.24).join(' ');
  loading.querySelector('.loader-icon').innerHTML =
    `<svg viewBox="${box}" aria-hidden="true">${linework(lab?.design || state.d, { mini: true, highlight: state.room, plot: true })}</svg>`;
  header();
  renderPanel();
  await new Promise((r) => requestAnimationFrame(r));
  if (
    !canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    })
  ) {
    backup('3D needs WebGL 2. You can still edit and save the floor plan.');
    return;
  }
  await makeMaterials();
  view = createViewer(canvas, state.d, {
    editing: () => !!state.editing,
    selection: selected,
    choose: selectDirect,
    placed: changePiece,
    snap: () => state.snap !== false,
    rotate: rotatePiece,
    warning: (m) => say(m, true),
    lookMoved: pointOnMap,
    position: cameraChanged,
    quality: photoStatus,
    enter: currentRoom,
    jump: (r) => goRoom(r, 0, true),
    onBlocked: () => say('Choose a clear spot on the floor, or use the map.'),
  });
  cameras = cameraAlbum({
    key: store.albumKey,
    view,
    dialog,
    modal,
    design: () => state.d,
    light: () => ({ time: state.time, weather: state.weather }),
    name: photoTitle,
    enabled: cameraAllowed,
    canPin: () => !onPlan(),
    room: () => state.room,
    editing: () => state.editing,
    print: composeShot,
    say,
  });
  view.setPaused(true);
  setMode(state.mode, true);
  // V2 reset eye height on every room change. Retain the new camera
  // preferences even on a deep link, without restoring an old position.
  const legacy = state.entryView && typeof state.entryView.verticals !== 'boolean';
  if (state.entryView && !legacy)
    view.lens(
      state.entryView.seat ? { ...state.entryView, eye: state.entryView.standingEye } : state.entryView,
    );
  view.go(state.room, linkedAngle(), false);
  view.setTime(state.time, state.weather);
  if (!entry && (!legacy || state.mode !== 'walk')) view.setView(state.entryView);
  if (!onPlan()) {
    message.textContent = 'Setting the light…';
    await view.app.warm();
    view.resize();
  }
  view.setPaused(false);
  if (!onPlan()) view.draw();
  if (onPlan() && !entry && state.map) {
    editor.togglePlot(!!state.map.plot);
    editor.setHeat(!!state.map.clearance, state.map.probe);
  }
  state.map = mapOptions();
  if (!store.save(view.view())) state.local = false;
  ready();
  revealSofaOptions();
  linkedTools();
  cameras.wake();
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    backup('The 3D view was interrupted. Your design is still in the plan.');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    save();
    location.reload();
  });
  if (typeof STUDIO_DEBUG !== 'undefined' && STUDIO_DEBUG)
    window.studio = {
      app: view.app,
      go: (r, i) => goRoom(r, i, true),
      viewer: view,
      state: state,
      editor,
      store,
      selectRoom: currentRoom,
      setMode,
      setOption,
      chooseLighting,
      commit,
      capture: view.capture,
    };
}

start()
  .catch((e) => {
    console.error(e);
    backup('Could not start 3D in this browser. You can still use the floor plan.');
  })
  .then(showExample);
