import { launchBrowser } from './launch.mjs';
import assert from 'node:assert/strict';
const browser = await launchBrowser();
const errors = [];
const check = (ok, name) => {
  if (!ok) errors.push(name);
};
try {
  for (const width of [1280, 390, 320]) {
    const phone = width < 760;
    const p = await browser.newPage({
      viewport: { width, height: width === 320 ? 640 : 844 },
      hasTouch: phone,
      isMobile: phone,
      reducedMotion: 'reduce',
    });
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(9000);
    const el = (s) => p.locator(s).first(),
      click = (s) => (phone ? el(s).tap() : el(s).click()),
      key = (s) => el(s).press('Enter'),
      act = (k) => click('[data-act=' + k + ']:visible'),
      box = () => el('#floor').getAttribute('viewBox');
    await p.goto(new URL('../../dist/index.html#living', import.meta.url).href);
    await p.waitForSelector('body[data-ready=true]', { timeout: 85000 });
    check(
      !(await p.locator('#panel [data-act=arrange],#panel [data-act=lamps]').count()),
      'redundant actions',
    );
    if (!phone) {
      await key('#top [data-mode=doll]');
      await key('[data-act=time]');
      await key('#popup .open-lamps');
      check((await p.getAttribute('body', 'data-view')) === 'doll', 'room lights changed view');
      await key('[data-act=lampDone]');
      check(await p.isVisible('[data-act=time]:focus'), 'lighting focus');
    }
    await click('#top [data-mode=plan]');
    await p.waitForTimeout(400);
    const menu = await p.isVisible('[data-act=planMenu]');
    if (menu) await act('planMenu');
    for (const name of ['Measure distance', 'House measurements', 'Check a route'])
      check(await p.getByText(name, { exact: true }).first().isVisible(), width + ' ' + name);
    await key('[data-act=measure]:visible');
    check(
      await p.isVisible((menu ? '[data-act=planMenu]' : '[data-act=measure]') + ':focus'),
      'measurement focus',
    );
    if (!phone) {
      for (const size of [1151, 1280]) {
        await p.setViewportSize({ width: size, height: 844 });
        await p.waitForTimeout(200);
        check(
          await p.evaluate(() => {
            const tools = document.querySelector('#planTools').getBoundingClientRect();
            return (
              tools.left >= 0 &&
              tools.right < document.querySelector('.scene-right').getBoundingClientRect().left
            );
          }),
          size + ' ruler overlaps scene tools',
        );
      }
    }
    if (menu) await act('planMenu');
    check(await el('[data-act=labels]:visible').isDisabled(), 'labels while measuring');
    await act('measure');
    if (menu) await act('planMenu');
    await act('clearance');
    if (menu) await act('planMenu');
    check(await el('[data-act=labels]:visible').isDisabled(), 'labels while checking routes');
    await act('clearance');
    await p.mouse.move(165, 300);
    await p.mouse.wheel(0, -195);
    await p.waitForTimeout(350);
    const zoom = await box();
    await act('designs');
    const card = '[data-compare]:enabled';
    await key(card);
    await p.waitForSelector('[data-act=closeCompare]');
    check(
      await p.evaluate(() => {
        const rect = (s) => document.querySelector(s).getBoundingClientRect();
        return (
          rect('.still').bottom <= rect('.compare-controls').top &&
          rect('.still').top >= rect('.compare-names').bottom
        );
      }),
      width + ' image behind controls',
    );
    await key('[data-act=closeCompare]');
    check(await p.isVisible('[data-compare]:focus'), 'comparison focus');
    await act('toRoom');
    if (phone) await act('mobile');
    await p.waitForTimeout(450);
    check((await box()) === zoom, width + ' lost zoom');
    if (!phone) {
      await act('catalogue');
      await click('[data-product=bjornen]');
      await click('[data-variant="1"]');
      await click('[data-shop=place]');
      await act('catalogue');
      await click('[data-shop=budget]');
      await click('[data-line="p:sofa"] [data-status=buy]');
      await click('[data-price="p:sofa"]');
      await p.fill('[name=unit]', '13500');
      await click('[data-shop=apply]');
      await act('close');
      const swatch = '#panel [data-opt=upholstery][data-val="0"]';
      await click(swatch);
      const warning = await p.isVisible('dialog[open] .cost-reset');
      check(warning, 'no quote warning');
      if (warning) {
        assert.match(await p.innerText('.cost-reset'), /13\D?500.*Want to buy/s);
        await p.keyboard.press('Escape');
        assert.match(await p.innerText('.price-piece'), /13\D?500/);
        await click(swatch);
        await act('confirmOption');
        assert.match(await p.innerText('.price-piece'), /Undecided/);
        await act('undo');
        assert.match(await p.innerText('.price-piece'), /13\D?500/);
      }
    }
    await p.close();
  }
  assert.deepEqual(errors, []);
  console.log('Polish checks passed');
} finally {
  await browser.close();
}
