import { bikeRig, bikePreview, bikeCamera } from '../planner/bike-path.js';
import { escape } from '../ui/icons.js';
import { cmText } from '../planner/movement.js';

const settings = [
  ['bikeStorage', 'Storage', ['Floor stand', 'Upright rack']],
  ['cycleRoom', 'Cycling room', ['Bedroom 2', 'Bedroom 3']],
  ['rideLayout', 'Zwift Ride', ['Along wall', 'Face window']],
];
const options = (cfg, [key, label, values]) =>
  `<div role="group" class="options segment categories" aria-label="${label}">${values
    .map((name, j) => {
      const value = key === 'cycleRoom' ? j + 1 : j;
      return `<button data-bike-test="${key}" data-index="${value}" aria-pressed="${cfg[key] === value}">${name}</button>`;
    })
    .join('')}</div>`;
function bikeMap(journey) {
  const guest = journey.room === 'guest',
    x = guest ? 2.16 : -0.31,
    z = 7.198,
    w = guest ? 6.565 : 4.896;
  return `<svg role="img" aria-label="Path from the bedroom to the entrance hall" viewBox="${x} ${z} ${w} 4.216">
    ${journey.obstacles.map((b) => `<rect x="${b.x - b.w * 0.5}" y="${b.z - b.d * 0.5}" width="${b.w}" height="${b.d}" rx=".014" fill="${b.id === 'ride' ? '#9caea1' : b.fixed || b.leaf ? '#cdd5c9' : '#cfb998'}" transform="rotate(${-b.a} ${b.x} ${b.z})"/>`).join('')}
    <polyline stroke="#37765b" fill="none" stroke-width=".046" stroke-linecap="round" stroke-dasharray=".092 .088" points="${[journey.origin, ...journey.legs.map((l) => l.end)].map((p) => p.x + ',' + p.z).join(' ')}"/>
    <g data-bikemarker><rect x="-.03" y="-.34" width=".06" height=".68" rx=".025" fill="#204e40"/>
      <path d="M0 0V.99" fill="none" stroke="#204e40" stroke-width=".056"/>
      <rect x="-.03" y="-.34" width=".06" height=".68" rx=".025" fill="#204e40"/>
      <path d="M-.22 0H.22" stroke="#204e40" stroke-width=".067"/>
      <circle r=".095" fill="#163e31" stroke="#fff" stroke-width=".037"/>
    </g>
    <circle cx="${journey.pose(journey.margin.at).x}" cy="${journey.pose(journey.margin.at).z}" r=".14" fill="none" stroke="#ac652a" stroke-width=".041"/>
  </svg>`;
}
export function bikeCheck({ s, view, panel, show, notify, render, expand }) {
  let rig,
    d,
    custom,
    following = true,
    forward = true,
    journey;
  function set(key, value) {
    if (rig) view.installTrial(null);
    if (key) custom[key] = value;
    d = bikePreview(s.d, custom);
    view.update(d);
    rig = bikeRig(d);
    journey = rig.journey;
    following = forward = true;
    rig.pick = toggle;
    rig.onStep = step;
    rig.detach = () => {
      if (following) {
        following = false;
        refresh();
      }
    };
    view.installTrial(rig);
    show(bikeCamera(journey, 0));
    render();
  }
  function start() {
    custom = {};
    set();
  }
  function close() {
    view.installTrial(null);
  }
  function step() {
    if (following) {
      const where = bikeCamera(journey, rig.get('road').value);
      view.inspect(...where, true);
      if (where[0] !== s.room) {
        s.room = where[0];
        notify();
      }
    }
    refresh();
  }
  function toggle() {
    const t = rig.get('road').value;
    if (rig.moving) view.driveTrial('road', t, true);
    else {
      if (t <= 0) forward = true;
      if (t >= 1) forward = false;
      view.driveTrial('road', forward ? 1 : 0);
    }
    refresh();
  }
  function html() {
    const { margin, reason } = journey,
      items = options.bind(null, d.cfg);
    const warn = reason
      ? 'Route incomplete near ' + escape(reason) + '. Try another storage position.'
      : 'Closest to ' +
        escape(margin.name === 'Zwift Ride' ? margin.name : margin.name.toLowerCase()) +
        ' · ' +
        (margin.min < 0.015 ? 'under 2 cm' : cmText(margin.min)) +
        '.';
    return `${items(settings[0])}
      <section class="motion-control">
      <div data-readout><b></b><output></output></div>
      <input data-progress type="range" min="0" max="1000" step="1" value="0" aria-label="Aeroad journey">
      <div class="check-actions">
        <button data-follow-bike aria-pressed="true" class="wide secondary">Follow bike</button>
        <button data-play-bike class="wide primary" ${journey.total ? '' : 'disabled'}>Take out</button>
      </div>
      <p data-detail class="${reason || margin.min < 0.05 ? 'tight' : ''}" role="status">${warn}
        <button data-tight-bike ${journey.total ? '' : 'disabled'}>Show gap</button>
      </p>
      </section>
      <div class="test-options">
        <h3>${d === s.d ? 'Your cycling room' : 'Preview setup'}</h3>
        ${items(settings[1])}${items(settings[2])}
      </div>
      <figure class="sweep"><div data-sketch>${bikeMap(journey)}</div><figcaption>Rear axle path · orange marks the tightest turn</figcaption></figure>
      <p class="fine check-note">The test lifts the bike about ${cmText(journey.lift)} and turns it upright. It estimates clearance for the bike alone, excluding the person carrying it. Drag the view to look around. Changes reset on exit.</p>`;
  }
  function refresh() {
    const slide = panel.querySelector('[data-progress]');
    if (!slide) return;
    const t = rig.get('road').value;
    const label = journey.label(t),
      value = Math.round(t * 100) + '%';
    slide.value = String(Math.round(t * 1000));
    slide.setAttribute('aria-valuetext', label + ' · ' + value);
    panel.querySelector('[data-readout] b').textContent = label;
    panel.querySelector('[data-readout] output').textContent = value;
    panel.querySelector('[data-play-bike]').textContent = rig.moving
      ? 'Pause'
      : t <= 0
        ? 'Take out'
        : t >= 1
          ? 'Put back'
          : forward
            ? 'Continue'
            : 'Return';
    panel.querySelector('[data-follow-bike]').setAttribute('aria-pressed', String(following));
    const marker = panel.querySelector('[data-bikemarker]');
    const p = journey.pose(t),
      c = Math.cos((p.tilt * Math.PI) / 180),
      s = Math.sin((p.tilt * Math.PI) / 180);
    marker.setAttribute('transform', `translate(${p.x} ${p.z}) rotate(${-p.a})`);
    marker.children[1].setAttribute('d', `M0 0V${c * 0.99}`);
    marker.children[2].setAttribute('y', String(c * 0.99 - 0.34));
    marker.children[3].setAttribute('d', `M-.22 ${c * 0.946 - s * 0.488}h.44`);
  }
  function input(n) {
    if (!n.hasAttribute('data-progress')) return;
    forward = true;
    view.driveTrial('road', +n.value / 1000, true);
  }
  function button(n) {
    const a = n.dataset;
    if (a.bikeTest) set(a.bikeTest, +a.index);
    else if ('playBike' in a) {
      toggle();
      expand(false);
    } else if ('followBike' in a) {
      following = !following;
      if (following) step();
      else refresh();
    } else if ('tightBike' in a) {
      following = forward = true;
      view.driveTrial('road', journey.margin.at, true);
      expand(false);
    } else if ('resetCheck' in a) start();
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
