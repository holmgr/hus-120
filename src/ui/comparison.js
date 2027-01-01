import { roomSet } from '../planner/design.js';
import { roomName } from '../planner/ride-room.js';
import { money, spending } from '../planner/budget.js';
import { escape, icon } from './icons.js';
export function comparison({ state, viewer, editor, planImage, proposal, closeCompare, begin, say }) {
  let compareToken = 0;
  const onPlan = () => state.mode === 'plan';
  const surface = document.querySelector('#compareLayer');
  async function refineComparison(surface, version, token) {
    const view = viewer();
    const current = () => token === compareToken && !!state.compare;
    const line = document.createElement('div');
    line.className = 'compare-progress';
    line.setAttribute('role', 'progressbar');
    line.setAttribute('aria-label', 'Refining both views');
    const advance = (value) => {
      line.setAttribute('aria-valuenow', String(Math.round(value * 100)));
      line.style.setProperty('--ready', value * 100 + '%');
    };
    advance(0);
    surface.appendChild(line);
    surface.dataset.quality = 'refining';
    try {
      const before = await view.compareStill(current, (x) => advance(x * 0.5));
      if (!current() || !before) return;
      view.update(version.d, { keep: true });
      const after = await view.compareStill(current, (x) => advance(0.5 + x * 0.5));
      if (!current() || !after) return;
      // Decode before committing either side. Keep the range and its
      // keyboard focus, pointer capture and current position untouched.
      before.alt = 'Current layout';
      before.className = 'still before';
      after.alt = 'Saved layout';
      after.className = 'still';
      surface.querySelector('.before').replaceWith(before);
      surface.querySelector('.still:not(.before)').replaceWith(after);
      surface.dataset.quality = 'photo';
    } catch (error) {
      if (current()) {
        console.warn('Using quick comparison', error);
        surface.dataset.quality = 'quick';
      }
    } finally {
      line.remove();
      if (current()) {
        view.update(state.d, { keep: true });
        view.draw();
      }
    }
  }
  function compare(key, revisit = false) {
    const view = viewer();
    const version = proposal(key);
    if (!version) return;
    const token = ++compareToken;
    state.compare = key;
    state.revisit = revisit;
    const roomOnly = key === 'room-copy' || (key !== 'view-diff' && state.roomOnly);
    const area =
      key === 'view-diff' && !version.stored
        ? 'Preview change'
        : roomOnly
          ? roomSet(state.room).length === 2
            ? 'Bedrooms 2 & 3'
            : roomName(state.room, state.d.cfg)
          : 'Whole design';
    const apply =
      key === 'view-diff' && !version.stored
        ? 'Apply change'
        : roomOnly
          ? 'Apply room layout'
          : revisit
            ? 'Apply design and viewpoint'
            : 'Apply whole design';
    const scope = revisit
      ? area + ' + saved viewpoint · ' + roomName(version.spot.room, version.d.cfg)
      : area;
    begin();
    document.body.classList.add('comparing');
    view?.setPaused(true);

    surface.hidden = false;
    surface.dataset.quality = 'preparing';
    surface.innerHTML = `<div class="compare-controls float-bar"><button>Preparing both versions…</button></div>`;
    surface.style.setProperty('--split', '50%');
    requestAnimationFrame(() => {
      if (token !== compareToken) return;
      const design = state.d;
      let a, b;
      try {
        if (onPlan()) {
          a = planImage(design, editor.comparisonLayers(design));
          b = planImage(version.d, editor.comparisonLayers(version.d));
        } else {
          view.resize();
          a = view.capture();
          try {
            view.update(version.d, { keep: true });
            b = view.capture();
          } finally {
            view.update(design, { keep: true });
            view.draw();
          }
        }
      } catch (error) {
        console.error(error);
        closeCompare();
        say('Could not compare these views.', true);
        return;
      }
      surface.innerHTML = `<img class="still" alt="Saved layout"><img class="still before" alt="Current layout"><input aria-label="Show more of current version" type="range" min="0" max="100" step="0.2" value="50">
      <div class="divider"><span>${icon('prev', 16)}${icon('next', 16)}</span></div>
      <div class="compare-names"><span>Current</span><span>${escape(version.name)}</span></div>
      <div class="compare-controls float-bar">
        <p>${escape(scope)} · ${money(spending(design).buy)} → ${money(spending(version.d).buy)} planned</p>
        <div class="options segment" role="group" aria-label="Comparison view">
          <button data-split="current">Current</button><button data-split="compare">Compare</button><button data-split="alternative">Alternative</button>
        </div>
        <div class="compare-actions"><button data-act="closeCompare">Keep current</button><button data-act="changes">Review changes</button><button class="primary" data-act="useCompare">${apply}</button></div></div>`;
      if (onPlan()) {
        const names = surface.querySelector('.compare-names');
        const controls = surface.querySelector('.compare-controls');
        const top = names.offsetTop + names.offsetHeight + 6;
        for (const image of surface.querySelectorAll('.still')) {
          image.style.top = top + 'px';
          image.style.height = Math.max(0, controls.offsetTop - top - 6) + 'px';
        }
      }
      surface.querySelector('.before').src = a;
      surface.querySelector('.still').src = b;
      const slider = surface.querySelector('input');
      const positions = { current: 100, compare: 50, alternative: 0 };
      const choices = surface.querySelectorAll('[data-split]');
      const update = () => {
        const value = Number(slider.value);
        surface.style.setProperty('--split', value + '%');
        surface.querySelector('.divider').hidden = value === 0 || value === 100;
        surface.querySelector('.compare-names span:first-child').style.visibility =
          value === 0 ? 'hidden' : 'visible';
        surface.querySelector('.compare-names span:last-child').style.visibility =
          value === 100 ? 'hidden' : 'visible';
        for (const button of choices)
          button.setAttribute('aria-pressed', String(positions[button.dataset.split] === value));
      };
      slider.oninput = update;
      for (const button of choices)
        button.onclick = () => {
          slider.value = positions[button.dataset.split];
          update();
        };
      update();
      slider.focus({ preventScroll: true });
      surface.dataset.quality = onPlan() ? 'plan' : 'quick';
      if (!onPlan() && view?.photo) refineComparison(surface, version, token);
    });
  }
  return {
    compare,
    cancel() {
      ++compareToken;
      surface.replaceChildren();
      surface.hidden = true;
    },
  };
}
