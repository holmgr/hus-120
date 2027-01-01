import { escape, icon } from './icons.js';
export function comparison({ state, viewer, editor, mobile, planImage, proposal, closeCompare, begin, say }) {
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
  function compare(key) {
    const view = viewer();
    const version = proposal(key);
    if (!version) return;
    const token = ++compareToken;
    state.compare = key;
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
          if (mobile.matches) editor.fit();
          a = planImage(design);
          b = planImage(version.d);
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
      <div class="compare-controls float-bar"><button data-act="closeCompare">Keep current</button><button data-act="changes">Changes</button><button class="primary" data-act="useCompare">${key === 'view-diff' && !version.stored ? 'Apply change' : 'Use version'}</button></div>`;
      surface.querySelector('.before').src = a;
      surface.querySelector('.still').src = b;
      const slider = surface.querySelector('input');
      slider.oninput = () => surface.style.setProperty('--split', slider.value + '%');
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
