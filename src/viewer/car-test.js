import { accessRig, carPreview, parkingReport, vehicleView } from '../planner/car-path.js';
import { superb as car } from '../house/site.js';
import { corners } from '../planner/movement.js';
import { parkingLabel } from '../planner/measurements.js';
import { icon, escape } from '../ui/icons.js';
const polygon = (b, fill, alpha = 1) =>
  `<polygon points="${corners(b)
    .map((p) => p.z.toFixed(3) + ',' + p.x.toFixed(3))
    .join(' ')}" fill="${fill}" opacity="${alpha}"/>`;
function diagram(rig, id) {
  const { parking } = rig;
  const { spec, limit } = rig.get(id),
    reverse = rig.park === 2;
  const obstacles = rig.obstacles
    .filter((b) => !b.zone || b.x < 8.531)
    .map((b) => polygon(b, b.zone ? '#97b09a' : b.id === 'frontBay' ? '#75a17b' : '#d9d4c8'))
    .join('');
  const frames = Array.from({ length: 27 }, (_, j) => {
    const t = j / 26;
    return spec
      .pose(t)
      .map((b) => polygon(b, t > limit ? '#bf572b' : '#508362', 0.091))
      .join('');
  }).join('');
  const open = rig.all
    .filter((p) => p.target > 0 || p.spec.id === id)
    .map((p) =>
      p.spec
        .pose(p.target)
        .map((b) => polygon(b, p.spec.id === id ? '#194e3f' : '#729784'))
        .join(''),
    )
    .join('');
  return `<svg role="img" aria-label="Car and door swing in the parking bay" viewBox="11.19 3.04 6.638 4.93">
    <rect x="11.216" y="3.04" width="6.024" height="4.93" fill="#e1eadc"/>
    <rect x="11.216" y="3.04" width="6.024" height="${parking.x - 3.04}" fill="#f3efe6"/>
    <rect x="11.216" y="${parking.x}" width="${parking.z - 11.216}" height="${parking.X - parking.x}" fill="#e9e5db"/>
    <rect x="17.21" y="3.04" width=".638" height="4.93" fill="#d2d7d2"/>
    <rect x="${parking.z}" y="${parking.x}" width="${parking.Z - parking.z}" height="${parking.X - parking.x}" fill="#d0d6d1"/>
    ${obstacles}
    <g transform="translate(${car.z} ${car.x}) rotate(${reverse ? 180 : 0})">
    <rect x="-2.451" y="-.9245" width="4.902" height="1.849" rx=".38" stroke="#708276" stroke-width=".023" fill="white"/>
    <path d="M-1.812-.705H1.063L1.253-.491V.491L1.063.705H-1.812L-2.19.5V-.5Z" fill="#98a5a1"/>
    <rect x="-1.757" y="-.599" width="2.141" height="1.198" rx=".106" fill="white"/>
    <path d="M1.626-.216l.22.216-.22.216" stroke="#6b8576" stroke-width=".062" fill="none" stroke-linecap="round"/>
    </g>
    ${frames}${open}
    <rect x="${parking.z}" y="${parking.x}" width="${parking.Z - parking.z}" height="${parking.X - parking.x}" fill="none" stroke="#486858" stroke-dasharray=".099 .067" stroke-width=".022"/>
    <g fill="#4a6054" font-size=".203" font-weight="680" text-anchor="middle">
      <text x="14.693" y="3.386">Entrance path</text><text x="14.337" y="7.823">Garden</text>
      <text transform="translate(17.632 5.503) rotate(90)">Street</text>
    </g></svg>`;
}
export function carCheck({ s, view, panel, show, render, expand }) {
  let rig, d, id, shift, detail;
  function see() {
    show(vehicleView(rig, id, detail));
  }
  function set(park = s.d.cfg.park || 1, adjust = false, keep = false) {
    const previous = keep ? rig.all.filter((p) => p.target > 0) : [];
    if (rig) view.installTrial(null);
    shift = adjust;
    if (!keep) {
      id = 'driver';
      detail = false;
    }
    d = carPreview(s.d, park, shift);
    view.update(d);
    rig = accessRig(d);
    rig.pick = (next) => pick(next, false);
    view.installTrial(rig);
    see();
    if (previous.length) {
      for (const p of previous.slice(1)) rig.request(p.spec.id, p.target === p.limit ? 1 : p.target);
      const p = previous[0];
      view.driveTrial(p.spec.id, p.target === p.limit ? 1 : p.target);
    }
    render();
  }
  function start() {
    set();
  }
  function close() {
    view.installTrial(null);
  }
  function pick(next, move = true) {
    if (!rig.get(next)) return;
    if (move && (next !== id || !detail)) {
      id = next;
      detail = true;
      see();
    } else id = next;
    view.driveTrial(id);
    refresh();
  }
  function refresh() {
    const report = parkingReport(rig, id),
      active = rig.get(id);
    const slide = panel.querySelector('[data-travel]');
    if (!slide) return;
    for (const n of panel.querySelectorAll('[data-part]')) {
      const p = rig.get(n.dataset.part);
      n.setAttribute('aria-pressed', String(p.target > 0));
      n.classList.toggle('selected', p === active);
      n.querySelector('i').innerHTML = p.target > 0 ? icon('check', 13) : '';
    }
    slide.value = String(Math.round(active.target * 1000));
    slide.setAttribute('aria-label', active.spec.title + ' opening');
    slide.setAttribute('aria-valuetext', report.amount);
    panel.querySelector('[data-readout]').innerHTML =
      `<b>${escape(active.spec.title)}</b><output>${report.amount}</output>`;
    panel.querySelector('[data-detail]').textContent = report.detail;
    panel.querySelector('[data-detail]').classList.toggle('tight', report.warning);
    panel.querySelector('[data-toggle-part]').textContent = active.target > 0 ? 'Close' : 'Open';
    panel.querySelector('[data-focus-part]').textContent = detail ? 'Overview' : 'Show me';
    panel.querySelector('[data-envelope]').textContent = report.hint;
    panel.querySelector('[data-sketch]').innerHTML = diagram(rig, id);
  }
  function html() {
    const parts = rig.all
      .map(
        ({ spec }) =>
          `<button data-part="${spec.id}" aria-pressed="false"><span>${spec.title}</span><i></i></button>`,
      )
      .join('');
    const tree = s.d.pieces.some(
      (p) => p.id === 'frontBay' && (Math.abs(p.x - 6.893) > 0.001 || Math.abs(p.z - 11.721) > 0.001),
    );
    return `<div class="options segment categories" role="group" aria-label="Parking direction">${['Nose out', 'Nose in'].map((l, i) => `<button data-parking="${i + 1}" aria-pressed="${rig.park === i + 1}">${l}</button>`).join('')}</div>
    <section class="motion-control">
      <div data-readout></div>
      <input data-travel type="range" min="0" max="1000" step="1" value="0">
      <div class="check-actions"><button class="wide secondary" data-focus-part>Show me</button>
      <button class="wide primary" data-toggle-part>Open</button></div>
      <p data-detail role="status"></p>
    </section>
    <div class="parts" role="group" aria-label="Doors and boot">
      ${parts}${tree ? `<button data-planter aria-pressed="${shift}">${shift ? 'Reset planter' : 'Move planter'}</button>` : ''}
    </div>
    <figure class="sweep"><div data-sketch></div><figcaption>${parkingLabel(d.cfg)}</figcaption></figure>
    <p data-envelope></p>
    <p class="fine check-note">Tap the car doors or boot to try them. Hinge positions, travel and planting are estimates. Changes reset on exit.</p>`;
  }
  function input(n) {
    if (n.hasAttribute('data-travel')) {
      view.driveTrial(id, +n.value / 1000, true);
      refresh();
    }
  }
  function button(n) {
    const a = n.dataset;
    if (a.part) pick(a.part);
    else if (a.parking) set(+a.parking, shift, true);
    else if ('focusPart' in a) {
      detail = !detail;
      see();
      refresh();
      expand(false);
    } else if ('planter' in a) set(rig.park, !shift, true);
    else if ('togglePart' in a) pick(id, false);
    else if ('resetCheck' in a) start();
    else return false;
    return true;
  }
  return {
    start,
    close,
    html,
    input,
    button,
    refresh,
    get design() {
      return d;
    },
  };
}
