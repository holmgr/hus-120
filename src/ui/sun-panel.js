import { weatherIcons } from '../rendering/weather.js';
import { icon } from './icons.js';
import {
  clockText,
  swedishNow,
  daylightHours,
  isStudy,
  localMinute,
  solarPosition,
} from '../rendering/solar.js';
const plantingDates = [
  ['Apple blossom', '05-13', '#blossom'],
  ['Leaf fall', '10-15', '#leaf-fall'],
];
export const plantingLink = (hash) => plantingDates.find((d) => d[2] === hash)?.[1];
const seasonDates = [
  ['Spring', '03-20'],
  ['Summer', '06-21'],
  ['Autumn', '09-22'],
  ['Winter', '12-21'],
];
const dates = new Intl.DateTimeFormat('en-GB', { month: 'short', day: 'numeric', timeZone: 'UTC' });
export function sunButton(t, weather = 0) {
  return (
    icon(weather ? weatherIcons[weather] : solarPosition(t).elevation < -0.833 ? 'moon' : 'sun', 19) +
    '<span>' +
    dates.format(new Date(t.date)) +
    ' · ' +
    clockText(t.minute) +
    '</span>' +
    icon('down', 13)
  );
}
function display(t) {
  const events = daylightHours(t.date),
    pos = solarPosition(t);
  const preset = ([label, month]) =>
    `<button data-season="${month}" aria-pressed="${t.date.endsWith(month)}">${label}</button>`;
  const event = (id, title, ic) =>
    `<button data-event="${id}">${icon(ic, 17)}<span>${title}<strong>${clockText(events[id])}</strong></span></button>`;
  return `<section class="sun-tools" aria-label="Sun study">
    <div class="sun-title"><h3>Sun study</h3><button data-clock="now">Now</button><button class="tool" aria-label="Close sun study" data-act="dismiss">${icon('close', 17)}</button></div>
    <div class="sun-fields"><input type="date" id="sunDate" min="2000-01-01" max="2099-12-31" aria-label="Sun study date" value="${t.date}"><input type="time" id="sunTime" aria-label="Time in Sweden" value="${clockText(t.minute)}"></div>
    <div class="seasons">${seasonDates.map(preset).join('')}</div>
    <div class="seasons planting-dates" role="group" aria-label="Garden dates">${plantingDates.map(preset).join('')}</div>
    <div class="sun-chart">
      <svg viewBox="0 0 300 58" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="sunriseGradient" x2="0" y2="1"><stop stop-color="#f8cb6c"/><stop offset="1" stop-color="#fff5da"/></linearGradient></defs>
        <path id="dayShape" fill="url(#sunriseGradient)" stroke="#d09c47" stroke-width="1.2"/>
        <path d="M0 49.5H300" stroke="#bccbc2" stroke-width="1"/>
        <path id="sunPointer" stroke="#566b5d" stroke-dasharray="2 2"/>
        <circle id="sunDot" r="5.6" fill="#ed9436" stroke="#fff" stroke-width="2"/>
      </svg>
      <input id="sunRange" type="range" min="0" max="1439" step="1" value="${t.minute}" aria-label="Move the sun">
    </div>
    <div class="sun-events">${event('rise', 'Sunrise', 'sunrise')}${event('noon', 'Noon', 'sun')}${event('set', 'Sunset', 'sunset')}</div>
    <div class="sun-motion"><button class="wide secondary" data-clock="play"></button><output id="sunReadout"></output></div>
    <p>Swedish time <span id="sunZone">${pos.offset === 120 ? 'CEST' : 'CET'}</span> · Regional sun position</p>
  </section>`;
}
const playIcon = (playing) =>
  `<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor"><path d="${playing ? 'M3 2h3v12H3zM10 2h3v12h-3z' : 'M3 1l11 7-11 7z'}"/></svg>${playing ? 'Pause' : 'Play day'}`;
// The graph and date live in the floating light panel. Keep its actual
// controls mounted while scrubbing so pointer capture and focus survive.
export function studyPanel(popup, update) {
  let t,
    playing = false,
    frame = 0,
    lastPaint = 0,
    resume = false,
    scrub = null;
  const query = (k) => popup.querySelector(k);
  const X = (m) => Math.max(6, Math.min(294, (m * 300) / 1440));
  const Y = (h) => 49 - Math.max(-3, Math.min(56, h)) * 0.783;
  function refreshDate() {
    const events = daylightHours(t.date);
    const path = ['M' + X(events.rise) + ',49'];
    for (let i = 0; i <= 72; i++) {
      const m = events.rise + ((events.set - events.rise) * i) / 72;
      path.push(
        'L' + X(m).toFixed(2) + ',' + Y(solarPosition({ date: t.date, minute: m }).elevation).toFixed(2),
      );
    }
    query('#dayShape').setAttribute('d', path.join('') + 'V49Z');
    if (query('#sunDate').value !== t.date) query('#sunDate').value = t.date;
    for (const n of popup.querySelectorAll('[data-season]'))
      n.setAttribute('aria-pressed', String(t.date.endsWith(n.dataset.season)));
    for (const n of popup.querySelectorAll('[data-event]'))
      n.querySelector('strong').textContent = clockText(events[n.dataset.event]);
  }
  function refresh() {
    const p = solarPosition(t),
      x = X(t.minute),
      y = Y(p.elevation);
    const dot = query('#sunDot'),
      range = query('#sunRange');
    dot.setAttribute('cx', x);
    dot.setAttribute('cy', y);
    dot.setAttribute('fill', p.elevation < -0.83 ? '#546986' : '#ee972c');
    query('#sunPointer').setAttribute('d', 'M' + x + ',' + y + 'V58');
    range.value = t.minute;
    range.setAttribute('aria-valuetext', clockText(t.minute));
    if (query('#sunTime').value !== clockText(t.minute)) query('#sunTime').value = clockText(t.minute);
    query('#sunReadout').textContent =
      p.elevation < -0.833
        ? 'Below horizon'
        : (Math.round(p.bearing) % 360) +
          '° ' +
          p.cardinal +
          ' · ' +
          Math.max(0, Math.round(p.elevation)) +
          '° high';
    query('#sunZone').textContent = p.offset === 120 ? 'CEST' : 'CET';
  }
  function show(next, fromPlay = false) {
    if (!fromPlay) resume = false;
    const changed = next.date !== t.date;
    t = localMinute(next);
    if (changed) refreshDate();
    refresh();
    update(t);
  }
  function stop() {
    cancelAnimationFrame(frame);
    playing = false;
    const play = query('[data-clock="play"]');
    if (play) play.innerHTML = playIcon(false);
  }
  function animate(now) {
    if (!playing || popup.hidden || !query('#sunRange')) {
      stop();
      return;
    }
    const { rise, set } = daylightHours(t.date),
      end = Math.min(1439, set + 34);
    if (!lastPaint) lastPaint = now;
    const delta = Math.min(now - lastPaint, 240);
    if (delta >= 57) {
      const step = Math.round(((set - rise + 68) * delta) / 17200);
      show({ ...t, minute: Math.min(end, t.minute + Math.max(1, step)) }, true);
      lastPaint = now;
      if (t.minute === end) {
        stop();
        resume = false;
        return;
      }
    }
    frame = requestAnimationFrame(animate);
  }
  function toggle() {
    if (playing) {
      stop();
      resume = true;
      return;
    }
    const { rise, set } = daylightHours(t.date);
    if (!resume || t.minute >= set + 34 || t.minute < rise - 34)
      show({ ...t, minute: Math.max(0, rise - 34) });
    playing = true;
    lastPaint = 0;
    query('[data-clock="play"]').innerHTML = playIcon(true);
    frame = requestAnimationFrame(animate);
  }
  function create(value, presets) {
    t = value;
    return display(t) + '<div class="sun-presets">' + presets + '</div>';
  }
  function start() {
    resume = false;
    stop();
    refreshDate();
    refresh();
  }
  function position(e) {
    const rect = query('.sun-chart svg').getBoundingClientRect();
    const minute = Math.max(0, Math.min(1439, Math.round(((e.clientX - rect.left) * 1440) / rect.width)));
    show({ ...t, minute });
  }
  popup.addEventListener('pointerdown', (e) => {
    const graph = e.target.closest('.sun-chart svg');
    if (!graph) return;
    stop();
    scrub = e.pointerId;
    graph.setPointerCapture(scrub);
    position(e);
  });
  popup.addEventListener('pointermove', (e) => {
    if (scrub === e.pointerId) position(e);
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
    popup.addEventListener(name, () => {
      scrub = null;
    });
  popup.addEventListener('click', (e) => {
    const node = e.target.closest('button');
    if (!node || !node.closest('.sun-tools') || node.dataset.act) return;
    const { event, season, clock } = node.dataset;
    e.stopPropagation();
    if (clock === 'play') {
      toggle();
      return;
    }
    stop();
    if (clock === 'now') show(swedishNow());
    if (event) show({ ...t, minute: daylightHours(t.date)[event] });
    if (season) show({ ...t, date: t.date.slice(0, 5) + season });
  });
  popup.addEventListener('input', (e) => {
    const n = e.target;
    if (!n.closest('.sun-tools')) return;
    stop();
    if (n.id === 'sunRange') show({ ...t, minute: +n.value });
    if (n.id === 'sunDate' && isStudy({ ...t, date: n.value })) show({ ...t, date: n.value });
    if (n.id === 'sunTime' && n.value) {
      const [h, m] = n.value.split(':').map(Number);
      show({ ...t, minute: h * 60 + m });
    }
  });
  popup.addEventListener('focusout', (e) => {
    const n = e.target;
    if (n.id === 'sunDate') n.value = t.date;
    if (n.id === 'sunTime') n.value = clockText(t.minute);
  });
  return { create, start, stop };
}
