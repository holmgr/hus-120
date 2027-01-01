import { icon, escape } from './icons.js';
import { download, stamp } from '../planner/storage.js';
import { cameraFormats, cropFactor, cleanGrade } from '../viewer/frames.js';

// This fast proof changes tone in display space. The final photo develops
// the adjustments from linear radiance before the film shoulder instead.
function proofImage(source, crop, grade) {
  if (crop.width === 1 && crop.height === 1 && !grade[0] && !grade[1]) return source.src;
  const w = source.naturalWidth,
    h = source.naturalHeight;
  const sw = crop.width * w,
    sh = crop.height * h;
  const scale = Math.min(1, 1060 / Math.max(sw, sh));
  const plate = document.createElement('canvas'),
    ctx = plate.getContext('2d', { willReadFrequently: true });
  plate.width = Math.round(sw * scale);
  plate.height = Math.round(sh * scale);
  ctx.drawImage(source, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, plate.width, plate.height);
  if (grade[0] || grade[1]) {
    const pixels = ctx.getImageData(0, 0, plate.width, plate.height),
      data = pixels.data;
    const lut = [0.262, 0, -0.342].map((balance) => {
      const multiplier = 2 ** ((grade[0] + grade[1] * balance) / 2.17);
      return Uint8ClampedArray.from(
        { length: 256 },
        (_, i) => (multiplier * i) / (1 + Math.max(0, multiplier - 1) * 0.92 * (i / 255) ** 3),
      );
    });
    for (let i = 0; i < data.length; i += 4) {
      data[i] = lut[0][data[i]];
      data[i + 1] = lut[1][data[i + 1]];
      data[i + 2] = lut[2][data[i + 2]];
    }
    ctx.putImageData(pixels, 0, 0);
  }
  return plate.toDataURL('image/jpeg', 0.942);
}

export function printRoom({
  dialog,
  modal,
  view,
  title,
  detail,
  shot = null,
  image = null,
  openAlbum,
  saveAngle,
}) {
  const original = shot?.ratio || view.app.size.width / view.app.size.height;
  let plan = view.app.outputPlan(false, false, false, original),
    format = 0,
    grade = shot?.grade || [0, 0],
    quality = 'standard';
  const preview = image || view.capture();
  const labels = { standard: 'Standard', ultra: 'Ultra', trace: 'Ray trace', studio: 'Studio' };
  const level = (key) =>
    `<button data-quality="${key}" aria-pressed="${key === 'standard'}">${labels[key]}</button>`;
  modal(
    `<section class="print-panel">
    <h2>${shot ? escape(title) : 'Render a photo'}</h2>
    <div class="print-header"><p class="print-meta"></p>
      <div class="print-nav">
        ${saveAngle ? ' <button data-print="pin">' + icon('bookmark', 16) + 'Save angle</button>' : ''}
        ${openAlbum ? ' <button data-print="album">' + icon(shot ? 'back' : 'stack', 16) + 'Saved angles</button>' : ''}
      </div>
    </div>
    <div class="proof">
      <button type="button" class="focus-target" aria-label="Pick a point in the photo to focus on"><img alt="Preview of the current view" draggable="false"><i hidden></i></button>
    </div>
    <div class="print-options">
      <div class="options segment" role="group" aria-label="Render quality">
        ${level('standard')}${level('ultra')}${view.app.canTrace ? level('trace') : ''}${level('studio')}
      </div>
      <div class="options segment" role="group" aria-label="Photo focus">
        <button data-lens="room" aria-pressed="true">All in focus</button>
        <button data-lens="detail" aria-pressed="false">Focus on a detail</button>
      </div>
      <details class="camera-grade">
        <summary>${icon('adjust', 17)}Frame &amp; light <span></span>${icon('down', 15)}</summary>
        <div class="grade-settings">
          <label>Format<select id="photo-format">${cameraFormats.map(([label, n]) => `<option value="${n}">${label}</option>`).join('')}</select></label>
          <label>Exposure <output></output><input id="photo-ev" aria-label="Exposure" type="range" min="-1.5" max="1.5" value="0" step=".1"></label>
          <label>Warmth <output></output><input id="photo-heat" aria-label="Warmth" type="range" min="-100" max="100" value="0" step="5"></label>
          <button type="button" class="tool" data-print="neutral" aria-label="Reset crop and light">${icon('reset', 18)}</button>
        </div>
      </details>
      <p class="print-hint" aria-live="polite"></p>
    </div>
    <div class="print-progress" hidden>
      <progress aria-label="Rendering" max="1" value="0"></progress>
      <p role="status">Rendering…</p>
    </div>
    <div class="dialog-actions">
      <button class="wide secondary" data-print="reset" hidden>Adjust</button>
      <button class="wide secondary" data-print="cancel">Cancel</button>
      <button class="wide primary" data-print="make">${icon('aperture', 17)}Render</button>
      <button class="wide primary" data-print="save" hidden>${icon('download', 17)}Save PNG</button>
    </div>
  </section>`,
    'studio-shot',
  );
  const panel = dialog.querySelector('.print-panel');
  const node = (selector) => panel.querySelector(selector);
  const proof = node('.focus-target'),
    img = node('img'),
    marker = node('.focus-target i');
  const info = node('.print-hint'),
    options = node('.print-options'),
    bar = node('.print-progress');
  const progress = node('progress'),
    status = node('[role=status]');
  const make = node('[data-print=make]'),
    save = node('[data-print=save]'),
    reset = node('[data-print=reset]'),
    cancel = node('[data-print=cancel]');
  const formatField = node('#photo-format'),
    ev = node('#photo-ev'),
    heat = node('#photo-heat'),
    source = new Image();
  let finished = null,
    running = false,
    focus = shot?.target?.[0] ?? null,
    paint = 0;
  let fx = shot?.target?.[1] ?? 0.5,
    fy = shot?.target?.[2] ?? 0.5;
  ev.value = grade[0];
  heat.value = Math.round(100 * grade[1]);
  source.src = preview;
  const simplify = () => {
    const large = quality === 'studio';
    plan = view.app.outputPlan(
      quality !== 'standard',
      quality === 'trace' || large,
      large,
      format || original,
    );
    plan.grade = grade;
    plan.crop = cropFactor(original, format);
    plan.shot = shot;
    node('.print-meta').textContent =
      (shot ? '' : title + ' · ') + detail + ' · ' + plan.width + ' × ' + plan.height + ' px';
    for (const n of options.querySelectorAll('[data-quality]'))
      n.setAttribute('aria-pressed', String(n.dataset.quality === quality));
    for (const n of options.querySelectorAll('[data-lens]'))
      n.setAttribute('aria-pressed', String((n.dataset.lens === 'room') === !focus));
    marker.hidden = !focus;
    marker.style.left = fx * 100 + '%';
    marker.style.top = fy * 100 + '%';
    const lens = focus ? 'Focus at ' + focus.toFixed(2) + ' m.' : 'Tap the photo to set the focus.';
    const hint = large
      ? 'Studio refines detail and bounced light' +
        (plan.trace ? ' with local ray tracing' : '') +
        '. Allow extra time.'
      : plan.trace
        ? 'Ray tracing adds contact shadows and reflected colour.'
        : plan.ultra
          ? 'Ultra refines shadows and reflections.'
          : 'Standard renders faster.';
    info.textContent = lens + ' ' + hint;
    const sign = (n) => (n > 0 ? '+' : '');
    const balance = sign(+heat.value) + heat.value;
    const exposure = sign(+ev.value) + Number(ev.value).toFixed(1) + ' EV';
    ev.previousElementSibling.textContent = exposure;
    heat.previousElementSibling.textContent = balance;
    node('summary span').textContent = [
      format ? formatField.selectedOptions[0].textContent : '',
      +ev.value ? exposure : '',
      +heat.value ? 'Warmth ' + balance : '',
    ]
      .filter(Boolean)
      .join(' · ');
  };
  function choose(x, y) {
    if (finished || running) return;
    const crop = plan.crop;
    const distance = view.subjectDistance((x - 0.5) * crop.width + 0.5, (y - 0.5) * crop.height + 0.5, shot);
    if (!distance) {
      info.textContent = 'Pick a surface in the scene to focus on.';
      return;
    }
    focus = distance;
    fx = x;
    fy = y;
    simplify();
  }
  function show() {
    proof.disabled = running || !!finished;
    panel.classList.toggle('ready', !!finished);
    make.hidden = running || !!finished;
    options.hidden = make.hidden;
    save.hidden = reset.hidden = !finished;
    cancel.hidden = !!finished;
    cancel.textContent = running ? 'Stop rendering' : 'Cancel';
    marker.hidden = !focus || !!finished || running;
    bar.hidden = !running;
    node('.print-nav').hidden = running;
  }
  function develop() {
    if (finished || running) return;
    if (format !== +formatField.value) focus = null;
    format = +formatField.value;
    grade = cleanGrade(ev.value, heat.value);
    simplify();
    cancelAnimationFrame(paint);
    paint = requestAnimationFrame(() => {
      if (!finished && !running && source.naturalWidth) img.src = proofImage(source, plan.crop, grade);
    });
  }
  options.addEventListener('input', develop);
  formatField.addEventListener('change', develop);
  async function render() {
    if (running) return;
    running = true;
    show();
    progress.value = 0;
    status.textContent = plan.trace ? 'Preparing surfaces…' : 'Rendering…';
    try {
      const data = await view.photoFile({ ...plan, focus }, (value) => {
        progress.value = value;
        status.textContent =
          (quality === 'studio' ? 'Studio · ' : plan.trace ? 'Ray tracing · ' : 'Rendering · ') +
          Math.round(value * 100) +
          '%';
      });
      if (!dialog.open || !panel.isConnected) return;
      finished = data;
      img.src = finished;
      img.alt = labels[quality] + ' render of ' + title;
    } catch (error) {
      info.textContent =
        error.message === 'interrupted'
          ? 'Render stopped. You can try again.'
          : plan.trace
            ? 'The device could not finish this render. Try Ultra or Standard.'
            : 'This browser could not finish the photo. Try the quick download in the viewer.';
    } finally {
      running = false;
      show();
    }
  }
  panel.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button === proof) {
      const r = img.getBoundingClientRect();
      choose(
        e.detail ? (e.clientX - r.left) / r.width : 0.5,
        e.detail ? (e.clientY - r.top) / r.height : 0.5,
      );
    }
    if (button.dataset.quality && !running) {
      quality = button.dataset.quality;
      simplify();
    }
    if (button.dataset.lens === 'room') {
      focus = null;
      simplify();
    }
    if (button.dataset.lens === 'detail') choose(0.5, 0.5);
    if (button === make) render();
    if (button === save && finished)
      download(finished, 'Hus 120 – ' + title + ' – ' + stamp() + '.png', 'image/png');
    if (button === reset) {
      img.src = preview;
      img.alt = 'Preview of the current view';
      finished = null;
      develop();
      show();
    }
    if (button.dataset.print === 'neutral') {
      ev.value = heat.value = formatField.value = '0';
      develop();
    }
    if (button.dataset.print === 'album' && !running) {
      cleanup();
      openAlbum();
    }
    if (button.dataset.print === 'pin' && !running)
      saveAngle(shot, format, grade, cleanup, focus ? [focus, fx, fy] : null);
    if (button === cancel) {
      if (running) view.abortPrint();
      else dialog.close();
    }
  });
  function cleanup() {
    cancelAnimationFrame(paint);
    dialog.removeEventListener('close', release);
    if (running) view.abortPrint();
    img.removeAttribute('src');
    finished = null;
    panel.remove();
  }
  function release() {
    if (dialog.open && panel.isConnected) return;
    cleanup();
  }
  dialog.addEventListener('close', release);
  img.src = preview;
  simplify();
  show();
  if (grade[0] || grade[1])
    source
      .decode()
      .then(() => {
        if (panel.isConnected) develop();
      })
      .catch(() => {});
}
