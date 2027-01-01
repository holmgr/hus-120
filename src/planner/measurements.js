import { measurements, measureByKey, surveyKey, measurement, endpoints, planFor } from '../house/survey.js';
import { withMeasurements, conflict, kindName } from './design.js';
import { linework } from './drawing.js';
import { icon, escape } from '../ui/icons.js';
import { superb, parking } from '../house/site.js';

const sections = ['Rooms', 'Door openings', 'Driveway'];
const cm = (n) => String(n / 10);
const initialKey = {
  living: 'guest',
  kitchen: 'ceiling',
  hall: 'hall',
  study: 'study',
  guest: 'guest',
  bed: 'bed',
  bath: 'bathDoor',
  wc: 'wcDoor',
  closet: 'closetDoor',
  deck: 'terraceDoor',
  front: 'bayWidth',
  garden: 'bayLength',
  side: 'bayWidth',
};

function section(d, k) {
  const cfg = d.cfg,
    value = measurement(cfg, k);
  if (k === 'ceiling') {
    const height = 2.92 - value;
    return `<svg viewBox="0 0 5 3.2" role="img" aria-label="Floor to ceiling, ${cm(Math.round(value * 1000))} cm">
      <path d="M.41 2.92V${height}H4.59V2.92Z" stroke="#616c61" stroke-width=".08" fill="#faf7ef"/>
      <rect x="2.67" y=".81" width=".92" height="2.07" stroke="#a9a69a" stroke-width=".044" fill="#ede7d9"/>
      <circle cx="3.42" cy="1.94" r=".037" fill="#756851"/>
      <path d="M1.3 ${height}V2.92m-.18 0h.36M1.12 ${height}h.36" stroke="#156448" stroke-width=".045"/>
      <rect x=".61" y="${2.72 - value / 2}" width="1.38" height=".4" rx=".15" fill="#184e3e"/>
      <text x="1.3" y="${2.974 - value / 2}" fill="white" text-anchor="middle" font-size=".18" font-weight="680">${cm(Math.round(value * 1000))} cm</text></svg>`;
  }
  const front = k.startsWith('bay'),
    door = k.endsWith('Door');
  const [a, b, A, B] = endpoints(cfg, k);
  const x = -b,
    y = a,
    X = -B,
    Y = A,
    mx = (x + X) / 2,
    my = (y + Y) / 2;
  const [left, top, w, h] = front
    ? [-17.85, 1.35, 7.44, 6.664]
    : door
      ? [mx - 3.5, my - 2.66, 7, 5.32]
      : [-11.59, -0.41, 12.41, 9.245];
  const unit = w / 12,
    cx = Math.max(left + 1.6 * unit, Math.min(left + w - 1.6 * unit, mx)),
    cy = my + (y === Y ? -0.82 : 0) * unit;
  // Use exactly the same geometry and furniture symbols as the floor plan.
  const scene = linework(d, { mini: true, plot: front });
  return `<svg viewBox="${left} ${top} ${w} ${h}" role="img" aria-label="${measureByKey[k].title}, ${cm(Math.round(value * 1000))} cm">
    ${scene}<g stroke="white" fill="#17654b" stroke-width="${unit * 0.062}">
    <path d="M${x} ${y}L${X} ${Y}" stroke-width="${unit * 0.173}"/>
    <path d="M${x} ${y}L${X} ${Y}" stroke="#17654b" stroke-width="${unit * 0.088}"/>
    <circle cx="${x}" cy="${y}" r="${unit * 0.15}"/><circle cx="${X}" cy="${Y}" r="${unit * 0.15}"/></g>
    <g transform="translate(${cx} ${cy}) scale(${unit})">
      <rect x="-1.37" y="-.408" width="2.74" height=".816" rx=".286" fill="#184e3e" stroke="white" stroke-width=".036"/>
      <text y=".145" fill="white" text-anchor="middle" font-size=".428" font-weight="720">${cm(Math.round(value * 1000))} cm</text>
    </g></svg>`;
}
export function parkingLabel(c) {
  const bay = planFor(c).parking;
  const width = cm(Math.round((bay.X - bay.x) * 1000));
  const length = cm(Math.round((bay.Z - bay.z) * 1000));
  const { bayWidth, bayLength } = c.survey || {};
  let source = 'Plan';
  if (bayWidth && bayLength) source = 'Measured';
  else if (bayWidth) source = 'Width measured';
  else if (bayLength) source = 'Length measured';
  return `Parking bay · ${width} × ${length} cm · ${source}`;
}
export function parkingNote(c) {
  const width = measurement(c, 'bayWidth'),
    length = measurement(c, 'bayLength');
  const near = length - (parking.Z - superb.z + superb.length / 2);
  const left = width - (parking.X - superb.x + superb.mirrorWidth / 2);
  const gap = (n) => (Math.abs(n) * 100).toFixed(1) + ' cm';
  const space = (n, where) =>
    n < 0 ? gap(n) + ' beyond the ' + where + ' edge' : gap(n) + ' inside the ' + where + ' edge';
  return `The car stays parked. The bumper is ${space(near, 'house-side')}. The mirror is ${space(left, 'path-side')}.`;
}
function parse(raw, f) {
  const clean = raw.trim().replace(',', '.');
  if (!clean) return null;
  if (!/^\d{1,4}(?:\.\d?)?$/.test(clean)) return NaN;
  const n = Math.round(Number(clean) * 10);
  return n >= f.min && n <= f.max ? n : NaN;
}
export function editMeasurements({ s, dialog, modal, apply }) {
  let key = initialKey[s.room] || 'hall';
  const start = s.d,
    raw = Object.fromEntries(
      measurements.map((f) => [f.key, start.cfg.survey?.[f.key] ? cm(start.cfg.survey[f.key]) : '']),
    );
  modal(
    `<form id="surveyForm" novalidate>
    <h2>House measurements</h2><p>Enter centimetres. Leave a field blank to use the plan.</p>
    <div class="survey-nav" role="group" aria-label="Measurement groups">${sections.map((g, i) => `<button type="button" data-category="${i}">${g}<span></span></button>`).join('')}</div>
    <div class="survey-body"><section class="survey-preview"><div id="surveySketch"></div><div id="surveyText"></div></section>
    <div class="survey-data"></div></div>
    <div id="surveyStatus" role="status"></div>
    <div class="survey-actions">
      <button type="button" data-clear-measures>${icon('reset', 16)}Reset all</button>
      <button class="wide primary" type="submit">Apply measurements</button>
    </div></form>`,
    'survey',
  );
  const form = dialog.querySelector('#surveyForm'),
    inputs = form.querySelector('.survey-data');
  const sketch = form.querySelector('#surveySketch'),
    info = form.querySelector('#surveyText'),
    status = form.querySelector('#surveyStatus');
  const buttons = Array.from(form.querySelectorAll('[data-category]'));
  const all = () => measurements.filter((f) => f.group === measureByKey[key].group);
  let draft;
  function refresh() {
    const next = {},
      invalid = [];
    for (const f of measurements) {
      const value = parse(raw[f.key], f);
      if (Number.isNaN(value)) invalid.push(f);
      else if (value !== null) next[f.key] = value;
    }
    draft = withMeasurements(start, next);
    const def = measureByKey[key],
      count = Object.keys(next).length;
    const collision = draft.pieces.find((p) => conflict(p, draft));
    const problem = invalid.find((f) => f.key === key) || invalid[0];
    const changed = surveyKey(start.cfg) !== surveyKey(draft.cfg);
    for (const btn of buttons) {
      const name = sections[+btn.dataset.category],
        group = measurements.filter((f) => f.group === name);
      btn.setAttribute('aria-pressed', String(name === def.group));
      btn.querySelector('span').textContent = invalid.some((f) => f.group === name)
        ? '!'
        : group.filter((f) => next[f.key]).length || '';
    }
    for (const input of inputs.querySelectorAll('input')) {
      const row = input.closest('label'),
        id = input.name;
      row.classList.toggle('is-measured', !!next[id]);
      row.classList.toggle('is-active', id === key);
      input.setAttribute('aria-invalid', String(invalid.includes(measureByKey[id])));
      row.nextElementSibling.disabled = !raw[id];
    }
    sketch.innerHTML = section(draft, key);
    info.innerHTML = `<strong>${def.title}${def.group === 'Door openings' ? ' opening' : ''}</strong>
      <p>${def.hint}</p><small>Plan ${cm(def.base)} cm · Range ${cm(def.min)}–${cm(def.max)} cm</small>`;
    status.classList.toggle('warning', !!problem || !!collision);
    status.textContent = problem
      ? problem.title + ' must be ' + cm(problem.min) + '–' + cm(problem.max) + ' cm, with up to one decimal.'
      : collision
        ? kindName(collision) +
          ' · ' +
          conflict(collision, draft) +
          '. Adjust the value or move the piece in Floor plan first.'
        : def.group === 'Driveway'
          ? parkingNote(draft.cfg)
          : count + ' of ' + measurements.length + ' measured. Save a version to share these measurements.';
    form.querySelector('[data-clear-measures]').disabled = !count && !problem;
    form.querySelector('[type=submit]').disabled = !changed || !!problem || !!collision;
  }
  function show() {
    inputs.innerHTML = all()
      .map(
        (f) => `<div><label>
      <span>${f.title}</span><input type="text" name="${f.key}" value="${escape(raw[f.key])}" placeholder="${cm(f.base)}" maxlength="7" autocomplete="off" inputmode="decimal" aria-label="${f.title} in centimetres" aria-describedby="surveyText"><small>cm</small>
    </label><button type="button" data-restore="${f.key}" title="Use plan value" aria-label="Restore ${f.title} to plan value">${icon('reset', 15)}</button></div>`,
      )
      .join('');
    inputs.scrollTop = 0;
    refresh();
  }
  inputs.addEventListener('focusin', (e) => {
    if (e.target.name) {
      key = e.target.name;
      refresh();
    }
  });
  inputs.addEventListener('input', (e) => {
    key = e.target.name;
    raw[key] = e.target.value;
    refresh();
  });
  form.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const { category, restore, clearMeasures } = b.dataset;
    if (category != null) {
      key = measurements.find((f) => f.group === sections[+category]).key;
      show();
    }
    if (restore) {
      key = restore;
      raw[key] = '';
      form.elements.namedItem(key).value = '';
      refresh();
    }
    if (clearMeasures != null) {
      for (const k in raw) raw[k] = '';
      show();
    }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (form.querySelector('[type=submit]').disabled) return;
    dialog.close();
    apply(draft);
  });
  show();
}
