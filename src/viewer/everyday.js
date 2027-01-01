import { icon, escape } from '../ui/icons.js';
import { sameDesign } from '../planner/design.js';
import { motionRig, openingReport, corners } from '../planner/movement.js';
import { cyclingRoom, roomName } from '../planner/ride-room.js';
import { carCheck } from './car-test.js';
import { bikeCheck } from './bike-test.js';
import { sofaCheck } from '../planner/passage.js';

export const checks = {
  sofa: ['Sofa clearance', 'Walk past the sofa', 'walk'],
  kitchen: ['Kitchen', 'Open drawers & cupboards', 'cabinet'],
  wardrobes: ['Wardrobes', 'Slide the wardrobe doors', 'cabinet'],
  bike: ['Canyon Aeroad', 'Take the Aeroad out', 'bike'],
  car: ['Škoda Superb', 'Try the doors & boot', 'car'],
  doors: ['Room doors', 'Check the door swing', 'swing'],
};
export function checkFor(room, d) {
  if (room === 'living') return 'sofa';
  if (room === 'front') return 'car';
  if (room === (cyclingRoom(d.cfg) || 'guest')) return 'bike';
  if (room === 'kitchen') return 'kitchen';
  if (room === 'bed' || room === 'hall') return 'wardrobes';
  return 'doors';
}
export function checkEntry(s) {
  if (s.flat) return '';
  const [, title, glyph] = checks[checkFor(s.room, s.d)];
  return `<div class="check-entry"><button data-act="everyday">${icon(glyph, 17)}${title}</button>
    <button data-act="checks" aria-controls="popup" aria-expanded="false">Checks ${icon('down', 14)}</button></div>`;
}
const doorCameras = {
  front: ['front', 2.032, 13.83, 3.019, 11.132, 1.04, 1.537, 65],
  terrace: ['deck', 8.39, -1.709, 7.043, -0.102, 1.075, 1.477, 72],
  bed: ['hall', 3.097, 4.876, 3.347, 3.084, 1.11, 1.428, 78],
  guest: ['hall', 5.146, 7.28, 5.059, 8.747, 1.044, 1.433, 79],
  study: ['hall', 3.776, 8.142, 2.301, 8.178, 1.049, 1.423, 79],
  closet: ['bed', 0.781, 1.885, 0.878, 3.233, 1.099, 1.336, 77],
  wc: ['hall', 3.191, 5.216, 2.61, 3.864, 0.994, 1.518, 78],
  bath: ['hall', 3.254, 4.976, 2.559, 6.51, 0.94, 1.49, 76],
};
function kitchenCamera(spec) {
  const z = (spec.x1 + spec.x2) * 0.5;
  if (spec.axis === 'slide') {
    return [
      'kitchen',
      6.756,
      z < 1.38 ? 2.104 : z < 2.1 ? 2.873 : z + 0.825,
      7.503,
      z,
      Math.max(0.422, spec.top - 0.15),
      1.441,
      63,
    ];
  }
  if (spec.id === 'dish') return ['kitchen', 6.787, 1.352, 7.49, 0.451, 0.475, 1.327, 69];
  if (spec.id === 'oven') return ['kitchen', 6.622, 3.204, 7.545, 2.585, 0.424, 1.168, 63];
  if (spec.id === 'fridge' || spec.id === 'freezer')
    return ['kitchen', 6.066, spec.left ? 4.128 : 3.433, 7.91, z, 1.133, 1.444, 72];
  const high = spec.y > 2;
  return [
    'kitchen',
    high ? 6.62 : 6.93,
    Math.max(0.349, Math.min(4.29, z + (spec.left ? 0.288 : -0.264))),
    7.959,
    z,
    (spec.y + spec.top) * 0.5,
    high ? 1.686 : 1.591,
    63,
  ];
}
function inspectAt(rig, id) {
  const { spec } = rig.get(id);
  if (rig.kind === 'doors') return doorCameras[id];
  if (rig.kind === 'kitchen') return kitchenCamera(spec);
  if (rig.kind === 'wardrobes') {
    const z = (spec.x1 + spec.x2) / 2,
      bed = spec.room === 'bed';
    return [
      spec.room,
      bed ? 2.843 : 2.735,
      bed ? Math.min(2.69, Math.max(0.932, z)) : Math.min(7.25, Math.max(4.923, z)),
      3.981,
      z,
      1.233,
      1.394,
      88,
    ];
  }
  return spec.camera;
}
const commonView = {
  Drawers: ['kitchen', 6.32, 3.593, 7.84, 1.783, 0.782, 1.415, 76],
  Cupboards: ['kitchen', 6.248, 3.343, 7.931, 1.853, 1.795, 1.501, 77],
  Appliances: ['kitchen', 5.462, 3.447, 7.912, 2.177, 1.095, 1.48, 80],
  Bedroom: ['bed', 2.507, 1.444, 3.914, 1.553, 1.254, 1.412, 91],
  Hall: ['hall', 2.72, 4.939, 3.885, 5.953, 1.112, 1.439, 86],
};
const tag = (b, fill, stroke, attr = '') =>
  `<polygon points="${corners(b)
    .map((p) => p.x.toFixed(3) + ',' + p.z.toFixed(3))
    .join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width=".014" ${attr}/>`;
export function motionDiagram(rig, id) {
  const { spec, target } = rig.get(id);
  if (spec.drawing) return spec.drawing(rig, id);
  if (spec.axis === 'rail') {
    const l = rig.all.filter((p) => p.spec.group === spec.group);
    const step = l[0].spec.x2 - l[0].spec.x1;
    return `<svg aria-label="Sliding panels seen from above" role="img" viewBox="-.06 -.04 ${step * 4 + 0.12} .53">
      <rect x="0" y="0" width="${step * 4}" height=".258" rx=".024" fill="#f3efe6" stroke="#ded7c9" stroke-width=".012"/>
      ${l
        .map(
          (
            p,
            j,
          ) => `<path d="M${step * j} 0v.255" stroke="#c3bcab" stroke-width=".02"/><text x="${(j + 0.5) * step}" y=".19" text-anchor="middle" fill="#506154" font-size=".15">${j + 1}</text>
      <rect x="${step * j + 0.012 + p.spec.travel * p.target * p.spec.sign}" y="${j % 2 ? 0.282 : 0.379}" width="${step - 0.024}" height=".073" rx=".019" fill="${p.spec.id === id ? '#1f5847' : '#9ca99e'}"/>`,
        )
        .join('')}</svg>`;
  }
  const kitchen = rig.kind === 'kitchen';
  const x = kitchen ? 7.04 : spec.midX,
    z = kitchen ? (spec.x1 + spec.x2) / 2 : spec.midZ;
  const w = kitchen ? 3.5 : 3.18,
    h = kitchen ? 1.63 : 1.74;
  const inView = (b) =>
    Math.abs(b.x - x) < w / 2 + (b.w + b.d) / 2 && Math.abs(b.z - z) < h / 2 + (b.w + b.d) / 2;
  const obs = rig.obstacles
    .filter(inView)
    .map((b) => tag(b, b.fixed ? '#cfd6cb' : '#dfd4c2', '#c0c6b8'))
    .join('');
  const frames = Array.from({ length: 26 }, (_, j) => spec.pose(j / 25)[0]);
  const active = spec.pose(target),
    stop = rig.get(id).limit < 1;
  return `<svg viewBox="${x - w / 2} ${z - h / 2} ${w} ${h}" aria-label="Opening viewed from above" role="img">
    ${obs}
    ${kitchen ? '<rect x="7.682" y="0" width=".6" height="4.564" fill="#cfd6cb"/>' : ''}
    ${frames.map((b) => tag(b, stop ? '#ca8740' : '#8ab59d', 'none', 'opacity=".102"')).join('')}
    ${tag(frames[25], 'none', '#588570', 'stroke-dasharray=".048 .04"')}
    ${active.map((b) => tag(b, '#295b49', '#184331')).join('')}
  </svg>`;
}
export function createChecks({ s, view, panel, render, notify, expand }) {
  let key = '',
    rig = null,
    id = '',
    category = '',
    origin = null,
    focus = false,
    demo = null;
  function show(where) {
    if (!where) return;
    view.inspect(...where);
    s.room = where[0];
    notify();
  }
  function focusPart() {
    show(inspectAt(rig, id));
    focus = true;
  }
  function release() {
    if (rig) view.installTrial(null);
    if (demo) {
      view.stop();
      demo.close?.();
      demo = null;
      view.update(s.d);
    }
    rig = null;
  }
  function start(next = checkFor(s.room, s.d)) {
    if (!Object.hasOwn(checks, next)) return;
    if (!origin) origin = { room: s.room, view: view.view() };
    const previous = s.room;
    release();
    key = next;
    s.panel = 'trial';
    s.selected = null;
    focus = false;
    const preview = { sofa: sofaCheck, bike: bikeCheck, car: carCheck }[key];
    if (preview) {
      demo = preview({ s, view, panel, show, notify, render, expand });
      demo.start();
      return;
    }
    rig = motionRig(key, s.d);
    if (key === 'doors') for (const d of ['guest', 'study']) rig.get(d).spec.title = roomName(d, s.d.cfg);
    rig.pick = selectDirect;
    if (key === 'wardrobes') {
      category = previous === 'bed' ? 'Bedroom' : 'Hall';
      id = category === 'Bedroom' ? 'bedBay1' : 'hallBay1';
    } else {
      id =
        key === 'doors'
          ? previous === 'deck' || previous === 'garden'
            ? 'terrace'
            : rig.get(previous)
              ? previous
              : previous === 'hall'
                ? 'bath'
                : 'front'
          : rig.all[0].spec.id;
      category = rig.get(id).spec.group;
    }
    view.installTrial(rig);
    show(commonView[category] || inspectAt(rig, id));
    render();
  }
  function close(restore = true) {
    if (!origin) return;
    const saved = origin;
    origin = null;
    release();
    key = '';
    if (restore) {
      s.room = saved.room;
      view.go(saved.room, 0, false);
      view.setView(saved.view);
    }
    if (s.panel === 'trial') s.panel = 'room';
    notify();
  }
  function selectDirect(next) {
    pick(next, false);
  }
  function pick(next, move = true) {
    if (!rig?.get(next)) return;
    const same = next === id;
    const group = rig.get(next).spec.group;
    const changed = category !== group;
    id = next;
    category = group;
    if (move && (!same || !focus)) focusPart();
    view.driveTrial(id);
    if (changed) render();
    else refresh();
  }
  function refresh() {
    const result = panel.querySelector('.check-body [data-detail]');
    if (result) panel.querySelector('.test-result').prepend(result);
    if (demo) return demo.refresh();
    if (!rig) return;
    const active = rig.get(id),
      o = openingReport(rig, id);
    for (const n of panel.querySelectorAll('[data-part]')) {
      const p = rig.get(n.dataset.part);
      n.setAttribute('aria-pressed', String(p.target > 0));
      n.classList.toggle('selected', p === active);
      n.querySelector('i').innerHTML = p.target > 0 ? icon('check', 13) : '';
    }
    const slide = panel.querySelector('[data-travel]');
    if (!slide) return;
    slide.value = String(Math.round(active.target * 1000));
    slide.setAttribute('aria-label', o.title + ' opening');
    slide.setAttribute('aria-valuetext', o.amount);
    const title = panel.querySelector('[data-readout]');
    title.innerHTML = `<b>${escape(o.title)}</b><output>${escape(o.amount)}</output>`;
    const detail = panel.querySelector('[data-detail]');
    detail.textContent = (o.stop ? 'Stops at ' + o.stop + '. ' : '') + o.detail;
    detail.classList.toggle('tight', !!o.stop || o.gap < 0.6);
    panel.querySelector('[data-sketch]').innerHTML = motionDiagram(rig, id);
    const toggle = panel.querySelector('[data-toggle-part]');
    toggle.textContent = active.target > 0 ? 'Close' : 'Open';
    panel.querySelector('[data-focus-part]').textContent =
      focus && commonView[category] ? 'Overview' : 'Show me';
  }
  function html() {
    const label = checks[key][0];
    const offer = demo?.design && !sameDesign(demo.design, s.d);
    return `<div class="room-head check-heading">

      <div><small>Temporary test</small><label>${escape(label)}${icon('down', 17)}
        <select data-experiment aria-label="Choose an everyday check">${Object.entries(checks)
          .map(
            ([k, [name]]) => `<option value="${k}" ${k === key ? 'selected' : ''}>${escape(name)}</option>`,
          )
          .join('')}</select>
      </label></div>
      <button data-reset-check class="circle" aria-label="Reset test" title="Reset test">${icon('reset', 17)}</button>
      <button class="mobileToggle" data-act="mobile" aria-label="Toggle options">${icon('up')}</button>
      </div>
      <div class="scroll"><div class="check-body">${demo ? demo.html() : partControls()}
      </div></div>
      <div class="test-result"><div>
      <button class="secondary" data-act="endCheck">Return without applying</button>
      ${offer ? '<button data-act="reviewCheck" class="primary">Review changes</button>' : ''}</div></div>`;
  }
  function partControls() {
    const tabs = [...new Set(rig.all.map((p) => p.spec.group))];
    const tabButtons =
      tabs.length < 2
        ? ''
        : `<div class="options segment categories" role="group" aria-label="Choose a group">${tabs.map((n) => `<button data-category="${n}" aria-pressed="${category === n}">${n}</button>`).join('')}</div>`;
    const parts = rig.all
      .filter((p) => p.spec.group === category)
      .map(
        ({ spec }) =>
          `<button data-part="${spec.id}" aria-pressed="false"><span>${escape(spec.title)}</span><i></i></button>`,
      )
      .join('');
    return `${tabButtons}
      <section class="motion-control">
        <div data-readout></div>
        <input data-travel type="range" min="0" max="1000" step="1" value="0">
        <div class="check-actions"><button class="wide secondary" data-focus-part>Show me</button>
        <button data-toggle-part class="wide primary">Open</button></div>
        <p data-detail role="status"></p>
      </section>
      <div class="parts" role="group" aria-label="${category}">${parts}</div>
      <figure class="sweep"><div data-sketch></div><figcaption>${key === 'wardrobes' ? 'Door tracks' : 'Opening from above'} · approximate</figcaption></figure>
      <p class="fine check-note">Tap a front in the scene or pick one above. Walk around to check the fit. Openings reset when you leave.</p>`;
  }
  function input(n) {
    if (demo) return demo.input(n);
    if (!rig || !n.hasAttribute('data-travel')) return;
    view.driveTrial(id, +n.value / 1000, true);
    refresh();
  }
  function button(n) {
    if (demo) return demo.button(n);
    if (!rig) return false;
    const a = n.dataset;
    if (a.part) pick(a.part);
    else if (a.category) {
      category = a.category;
      id = rig.all.find((p) => p.spec.group === category).spec.id;
      focus = false;
      show(commonView[category]);
      render();
    } else if ('togglePart' in a) pick(id, false);
    else if ('focusPart' in a) {
      if (focus && commonView[category]) {
        show(commonView[category]);
        focus = false;
      } else focusPart();
      refresh();
      expand(false);
    } else if ('resetCheck' in a) {
      view.driveTrial();
      refresh();
    } else return false;
    return true;
  }
  return {
    start,
    close,
    html,
    refresh,
    input,
    button,
    get active() {
      return !!origin;
    },
    get kind() {
      return key;
    },
    get design() {
      return demo?.design || s.d;
    },
  };
}
