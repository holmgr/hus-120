import { Vector3 } from 'three';
import { keys, rooms } from '../house/site.js';
import { units, settings, temperatures, lightScene, adjustLamp, roomLampMode } from '../planner/lighting.js';
import { roomName } from '../planner/ride-room.js';
import { icon, escape } from './icons.js';
import { panelHead, savedAlternatives } from './panels.js';

export const lightsRoom = (r) => (r === 'garden' ? 'deck' : r === 'side' ? 'front' : r);
const tint = { 2200: '#ffa457', 2700: '#ffc37a', 3000: '#ffda9d', 4000: '#fff0cc' };
const available = (d, r) =>
  units(d)
    .filter((l) => l.room === r)
    .sort((a, b) => order(a.id) - order(b.id));
const order = (id) =>
  ({ reader: -6, pendant: -5, strip: -4, hood: -3, string: -2, bathMirror: -3, wcMirror: -3 })[id] || 0;
const pins = [
  [8.008, 1.43, 1.193],
  [1.95, 1.92, 7.297],
  [1.95, 1.92, 3.456],
  [3.896, 1.93, 11.44],
  [7.888, 1.88, -0.551],
  [2.263, 1.866, -0.539],
  [9.728, 1.78, -1.64],
  [5.225, 2.24, -3.23],
  null,
  [7.838, 1.411, 2.56],
];
function position(s, slot) {
  if (slot <= 15) {
    const p = s.downAt.value[slot].clone();
    if (slot >= 13 && p.y < 2.39) p.y += slot === 13 ? 0.238 : 0.175;
    return p;
  }
  if (slot === 16) return s.pendantAt.value.clone();
  if (slot === 17) return s.readerAt.value.clone();
  if (slot <= 19) {
    const lamp = s.bedside.value[slot - 18];
    return new Vector3(lamp.x, 1.135, lamp.y);
  }
  if (slot < 30) return pins[slot - 20] ? new Vector3(...pins[slot - 20]) : null;
  for (let i = 0; i < s.accentCount.value; i++)
    if (s.socketAt.value[i] === slot) {
      const a = s.accents.value[i];
      return new Vector3(a.x, a.y, a.z);
    }
  return null;
}
function row(l, item, open, roomLabel) {
  const k = item.kelvin;
  const text = (item.auto ? 'Auto · ' : '') + (item.on ? item.level + '%' : 'Off');
  return `<section class="lamp-row ${open ? 'chosen' : ''}" style="--bulb:${tint[k]}">
    <div class="lamp-line">
      <button data-lamp-detail="${l.id}" aria-expanded="${open}"><i class="lamp-disc ${item.on ? 'bright' : ''}">${icon(l.id === 'candles' ? 'flame' : 'bulb', 18)}</i>
        <span><b>${l.name}</b><small data-lamp-level="${l.id}">${text} · ${k} K</small></span>${icon('down', 15)}</button>
      <button role="switch" aria-label="${l.name} · ${roomLabel}" aria-checked="${item.on}" data-lamp-toggle="${l.id}"><i></i></button>
    </div>
    ${
      open
        ? `<div class="lamp-adjust">
      <label>${icon('moon', 14)}<input data-dimmer="${l.id}" aria-label="Brightness of ${l.name}" type="range" min="0" max="100" step="1" value="${item.on ? item.level : 0}">${icon('sun', 17)}</label>
      <div class="temperature" role="group" aria-label="Light colour">${temperatures.map((t) => `<button data-lamp-id="${l.id}" data-lamp-k="${t}" style="--sw:${tint[t]}" aria-label="${t} kelvin" aria-pressed="${t === k}"><i></i>${t} K</button>`).join('')}</div>
      <button class="auto-lamp" data-lamp-auto="${l.id}" aria-pressed="${item.auto}">${icon(item.auto ? 'check' : 'reset', 14)}Follow daylight</button>
    </div>`
        : ''
    }</section>`;
}
export function roomSwitches(d, room, override = false) {
  const current = roomLampMode(d, room);
  return [
    ['on', 'On'],
    ['off', 'Off'],
    ['auto', 'Auto'],
  ]
    .map(
      ([key, title]) =>
        `<button data-room-lights="${key}" aria-label="${escape(roomName(room, d.cfg))} lights · ${title}" aria-pressed="${key === current}" ${override ? 'data-lit-room="' + room + '"' : ''}>${title}</button>`,
    )
    .join('');
}
export function lightingTabs(s) {
  const tab = (time, title, ic) =>
    `<button data-time="${time}" aria-pressed="${s.time === time}">${icon(ic, 15)}${title}</button>`;
  return `<div class="place-tabs light-clock">${tab(0, 'Daylight', 'sun')}${tab(3, 'Evening', 'moon')}</div>`;
}
const pick = (act, title) => `<button data-lamp-scene="${act}">${title}</button>`;
export function lightPanel({ s, panel, overlay, viewer, commit, show, refresh, visit }) {
  let room = 'living',
    focus = null,
    markers = true,
    shown = [],
    preview = null;
  const sky = () => viewer().app.shared.lamps.value;
  function chooseRoom(id) {
    room = lightsRoom(id);
    focus = available(s.d, room)[0]?.id;
  }
  function html() {
    const items = available(s.d, room);
    const options = keys
      .filter((r) => lightsRoom(r) === r)
      .map(
        (r) =>
          `<option value="${r}" ${room === r ? 'selected' : ''}>${escape(roomName(r, s.d.cfg))}</option>`,
      )
      .join('');
    const roomLights = items
      .map((l) => row(l, settings(s.d, l, sky()), focus === l.id, escape(roomName(room, s.d.cfg))))
      .join('');
    const strings =
      room !== 'deck' || s.d.cfg.lights
        ? ''
        : '<button class="wide secondary" data-opt="lights" data-val="1">Add string lights</button>';
    const floor =
      room !== 'living' || items.some((l) => l.id === 'reader')
        ? ''
        : '<button class="wide secondary" data-opt="readingLight" data-val="0">Add SINNERLIG</button>';
    const note =
      room === 'bed' && items.length === 1
        ? 'The reading lights need a headboard against a wall.'
        : room === 'bed'
          ? 'Left and right are as you face the bed.'
          : '';
    return (
      panelHead('Room lights', roomName(room, s.d.cfg), 'lampDone') +
      `<div class="scroll"><div class="light-panel">
      <div class="light-rooms"><select data-light-room aria-label="Control lamps in">${options}</select>
        <button data-act="visitLightRoom" title="Go to this room">${icon('walk', 16)}Visit</button></div>
      ${room !== s.room ? `<p>Controlling ${escape(roomName(room, s.d.cfg))} lights from ${escape(roomName(s.room, s.d.cfg))}.</p>` : ''}
      <div class="lamp-room-tools">
        ${roomSwitches(s.d, room)}
        <button data-lamp-pins aria-pressed="${markers}" title="Show light switches in 3D">${icon('pin', 15)}Switches</button>
      </div>
      <div class="lamp-list">${roomLights}</div>${strings}${floor}${note ? '<p>' + note + '</p>' : ''}
      <h3>Whole house</h3>
      <div class="lamp-scenes">${pick('cosy', 'Cosy')}${pick('bright', 'Bright')}${pick('off', 'All off')}${pick('auto', 'Auto')}</div>
      <p>Auto follows the time of day and weather. Manual settings stay with your design. The car has separate controls.</p>
      ${lightingTabs(s)}${savedAlternatives(s)}
    </div></div><div class="footer"><button class="wide secondary" data-act="lampDone">Done</button><button class="wide primary" data-act="save">${icon('save', 17)}Save version</button></div>`
    );
  }
  function rebuild() {
    const active = s.panel === 'lamps' && markers;
    overlay.hidden = !active;
    shown = [];
    if (!active) {
      overlay.replaceChildren();
      return;
    }
    const items = available(s.d, room);
    overlay.innerHTML = items
      .map((l) => {
        const state = settings(s.d, l, sky());
        return `<button hidden data-lamp-marker="${l.id}" title="${l.name} · ${escape(roomName(l.room, s.d.cfg))}" aria-label="Switch ${l.name} · ${escape(roomName(l.room, s.d.cfg))}" aria-pressed="${state.on}" style="--bulb:${tint[state.kelvin]}">${icon('bulb', 17)}</button>`;
      })
      .join('');
    shown = items.map((l, i) => [l, overlay.children[i]]);
    draw();
  }
  function draw() {
    const v = viewer();
    if (!v || overlay.hidden || s.panel !== 'lamps') return;
    const {
      app: { camera, shared },
    } = v;
    const W = overlay.clientWidth,
      H = overlay.clientHeight,
      placed = [];
    const seen =
      s.room === room ||
      (['kitchen', 'living'].includes(room) && ['kitchen', 'living'].includes(s.room)) ||
      (rooms[room].outside && rooms[s.room].outside);
    for (const [l, button] of shown) {
      const p = seen && position(shared, l.slot);
      if (!p) {
        button.hidden = true;
        continue;
      }
      p.project(camera);
      const x = Math.round(((p.x + 1) * W) / 2),
        top = Math.round(((1 - p.y) * H) / 2);
      const below = top < 103;
      const y = top + (below ? 37 : -37);
      button.classList.toggle('below', below);
      const hide =
        Math.abs(p.z) >= 1 ||
        x < 22 ||
        x > W - 22 ||
        y < 27 ||
        y > H - 25 ||
        top < 9 ||
        top > H - 10 ||
        placed.some((q) => Math.hypot(q.x - x, q.y - y) < 37);
      button.hidden = hide;
      if (!hide) {
        button.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%)';
        placed.push({ x, y });
      }
    }
  }
  function item(id) {
    return units(s.d).find((l) => l.id === id);
  }
  function change(id, value) {
    const l = item(id);
    if (!l) return;
    const { on, level, kelvin } = settings(s.d, l, sky());
    const next =
      value === 'switch'
        ? [level || 100, kelvin, !on]
        : value === 'auto'
          ? null
          : [level || 100, +value, true];
    if (value === 'switch') focus = id;
    const result = adjustLamp(s.d, id, next);
    commit(result);
    if (s.d !== result) refresh(true);
  }
  function button(b) {
    const a = b.dataset;
    if (a.roomLights && a.litRoom) {
      commit(lightScene(s.d, a.roomLights, a.litRoom));
      return true;
    }
    if (s.panel !== 'lamps') return false;
    if (a.lampMarker || a.lampToggle) change(a.lampMarker || a.lampToggle, 'switch');
    else if (a.lampDetail) {
      focus = focus === a.lampDetail ? null : a.lampDetail;
      refresh(true);
      panel.querySelector('.lamp-row.chosen')?.scrollIntoView({ block: 'nearest' });
    } else if (a.lampK) change(a.lampId, a.lampK);
    else if (a.lampAuto) change(a.lampAuto, 'auto');
    else if (a.lampScene) commit(lightScene(s.d, a.lampScene));
    else if (a.roomLights) commit(lightScene(s.d, a.roomLights, room));
    else if (a.lampPins !== undefined) {
      markers = !markers;
      refresh(true);
    } else if (a.act === 'visitLightRoom') {
      visit(room);
      show(room);
    } else return false;
    return true;
  }
  function slider(input, done) {
    if (s.panel !== 'lamps' || !input.matches('[data-dimmer]')) return;
    const id = input.dataset.dimmer,
      l = item(id);
    if (!l) return;
    const level = +input.value,
      { kelvin } = settings(s.d, l, sky());
    const next = adjustLamp(s.d, id, [level, kelvin, level > 0]);
    preview = done ? null : next;
    if (!done) {
      viewer().update(next);
      input.closest('.lamp-row').querySelector('[data-lamp-level]').textContent =
        (level ? level + '%' : 'Off') + ' · ' + kelvin + ' K';
    } else {
      const focused = document.activeElement === input;
      commit(next);
      viewer().update(s.d);
      if (focused) panel.querySelector('[data-dimmer]')?.focus({ preventScroll: true });
    }
  }
  function cancel() {
    if (!preview) return;
    preview = null;
    viewer()?.update(s.d);
  }
  return { html, button, draw, chooseRoom, rebuild, slider, cancel };
}
