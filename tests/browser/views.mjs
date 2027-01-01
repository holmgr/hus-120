import { revealOption } from './room-section.mjs';
// Run against the standalone release. No test hooks or data are exposed
// in the site. Each entry point gets an independent browser context.
import { launchBrowser } from './launch.mjs';
import assert from 'node:assert/strict';

const compact = process.argv.includes('--touch'),
  safari = process.argv.includes('--webkit');
const base = new URL('../../dist/index.html', import.meta.url);
const browser = await launchBrowser();
const problems = [];
async function settled(p) {
  // Let a just-dispatched click invalidate the previous finished frame.
  await p.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
  await p.waitForFunction(
    () => document.querySelector('#quality')?.style.getPropertyValue('--ready') === '100%',
    null,
    { timeout: 45000 },
  );
  const result = await p.evaluate(() => {
    const scene = document.querySelector('#scene'),
      gl = scene.getContext('webgl2');
    const copy = document.createElement('canvas');
    copy.width = 64;
    copy.height = 48;
    const c = copy.getContext('2d', { willReadFrequently: true });
    c.drawImage(scene, 0, 0, 64, 48);
    const raw = c.getImageData(0, 0, 64, 48).data;
    let low = 0,
      high = 0;
    for (let i = 0; i < raw.length; i += 4) {
      const light = (raw[i] + raw[i + 1] + raw[i + 2]) / 3;
      if (light < 122) low++;
      if (light > 90) high++;
    }
    return { error: gl.getError(), low, high, rgb: Array.from(raw) };
  });
  assert.equal(result.error, 0, 'WebGL reported a drawing error');
  assert.ok(result.low > 65 && result.high > 65, 'The view should contain the model as well as a background');
  return result.rgb;
}
function compare(a, b, threshold = 1) {
  const delta = a.reduce((sum, c, i) => sum + Math.abs(c - b[i]), 0) / a.length;
  assert.ok(delta < threshold, `Returning to the same design changed the render by ${delta.toFixed(2)}`);
}
async function check(slug, room) {
  const context = await browser.newContext({
    hasTouch: compact,
    isMobile: compact,
    deviceScaleFactor: 1,
    viewport: compact ? { width: 390, height: 844 } : { width: 1380, height: 875 },
  });
  await context.route(/^https?:/, (route) => {
    problems.push('Unexpected request');
    return route.abort();
  });
  try {
    const p = await context.newPage();
    p.on('pageerror', (err) => problems.push(err.message));
    p.on('console', (message) => {
      if (
        message.type() === 'error' ||
        /GL_INVALID_|INVALID_OPERATION|WebGL: too many errors/.test(message.text())
      )
        problems.push(message.text());
    });
    const click = async (selector) => {
      if (selector.startsWith('[data-opt')) await revealOption(p, selector);
      await p.locator(selector).first().click({ timeout: 6000 });
    };
    const action = (name) => click('[data-act="' + name + '"]');
    const mode = (name) => click('[data-mode="' + name + '"]:is(button)');
    const time = async (i) => {
      await action('time');
      await click('[data-time="' + i + '"]');
    };
    await p.goto(new URL('#' + slug, base).href, { timeout: 45000 });
    await p.waitForSelector('body[data-ready=true]', { state: 'attached', timeout: 45000 });
    assert.equal(await p.locator('#viewer').getAttribute('data-mode'), 'walk');
    assert.equal(await p.locator('#quality').getAttribute('data-refining'), 'true');
    const current = await p.evaluate(
      () => JSON.parse(localStorage.getItem('hus120.demo.planner.v1.main')).room,
    );
    assert.equal(current, room);
    const day = await settled(p);
    if (slug === 'sweef') {
      assert.equal(await p.locator('#angleLabel').innerText(), 'Sofa view');
      const set = (key, i) => click('[data-opt="' + key + '"][data-val="' + i + '"]');
      await set('sofaModel', 1);
      const closed = await settled(p);
      await set('sofaPull', 3);
      const deep = await settled(p);
      assert.ok(
        deep.some((c, i) => Math.abs(closed[i] - c) > 55),
        'Both seats must move',
      );
      await set('sofaPull', 4);
      const bed = await settled(p);
      assert.ok(
        bed.some((c, i) => Math.abs(deep[i] - c) > 55),
        'Bed needs bed linen',
      );
      // Regenerate the same scene through ordinary batches after an animated pull.
      await set('sofaWeave', 1);
      await set('sofaWeave', 0);
      compare(bed, await settled(p));
      await set('sofaPull', 0);
      compare(closed, await settled(p));
      await set('sofaModel', 0);
      compare(day, await settled(p));
    }
    if (room === 'front') {
      await mode('doll');
      await action('wholePlot');
      const plot = await settled(p);
      await time(3);
      const night = await settled(p);
      assert.ok(
        night.some((c, i) => Math.abs(plot[i] - c) > 75),
        'Dollhouse should respect evening lighting',
      );
      await mode('exterior');
      await settled(p);
      await mode('walk');
      await settled(p);
      await action('time');
      assert.equal(await p.locator('[data-time="3"]').getAttribute('aria-pressed'), 'true');
      await click('[data-time="0"]');
      compare(day, await settled(p));
    }
    if (room === 'deck') {
      await time(3);
      const toggle = () => click('[data-opt="lights"][aria-checked]');
      if (compact) await action('mobile');
      const on = await settled(p);
      await toggle();
      const off = await settled(p);
      assert.ok(
        on.some((c, i) => Math.abs(c - off[i]) > 15),
        'The terrace lamps must affect the scene',
      );
      await toggle();
      compare(on, await settled(p));
      if (compact) await action('mobile');
      await time(0);
      compare(day, await settled(p));
    }
    assert.deepEqual(problems, []);
    console.log(slug, 'passed');
  } finally {
    await context.close();
  }
}
try {
  for (const [hash, id] of [
    ['driveway', 'front'],
    ['garden', 'garden'],
    ['terrace', 'deck'],
    ['south-gable', 'side'],
    ['living', 'living'],
    ['sweef', 'living'],
    ['kitchen', 'kitchen'],
    ['main-bedroom', 'bed'],
  ])
    await check(hash, id);
} finally {
  await browser.close();
}
