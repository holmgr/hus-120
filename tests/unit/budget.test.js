import test from 'node:test';
import { budgetWarning } from '../../src/ui/shop.js';
import assert from 'node:assert/strict';
import {
  fresh,
  validDesign,
  designChanges,
  roomVersion,
  changeOption,
  sameDesign,
  withMeasurements,
} from '../../src/planner/design.js';
import { cleanScene } from '../../src/planner/storage.js';
import { products, offer, wallRun } from '../../src/furniture/products.js';
import {
  lines,
  spending,
  updateLine,
  setLimit,
  addLine,
  removeLine,
  budgetDelta,
  exportList,
  tidyBudget,
} from '../../src/planner/budget.js';

const row = (d, id) => lines(d).find((v) => v.id === id);
test('The catalogue prices both sizes of String bay with the right number of uprights and shelf packs', () => {
  const oak = offer('string58', 0),
    wide = offer('stringDouble', 0),
    walnut = offer('string78', 1);
  assert.equal(oak.price, 5065);
  assert.equal(wide.price, 9055);
  assert.deepEqual(
    wide.parts.map((p) => p.qty),
    [4, 1, 1],
  );
  assert.equal(walnut.price, 6135);
  assert.equal(offer('gorillan', 0).from, true);
  assert.equal(offer('bjornen', 1).price, 13750);
  for (const [id, p] of Object.entries(products))
    for (const [i] of p.finishes.entries()) {
      const item = offer(id, i);
      assert.ok(item.price > 0 && item.size && item.finish);
      for (const a of item.parts) assert.equal(new URL(a.url).protocol, 'https:');
    }
});
test('Panel quantities round up by strip, follow the feature wall and reuse long offcuts at half height', () => {
  const a = fresh(3);
  assert.equal(wallRun(a.cfg, 'living').qty, 6);
  assert.equal(wallRun(a.cfg, 'bed').qty, 6);
  assert.equal(row(a, 'w:living').unit, 2135);
  assert.equal(row(a, 'w:living').qty, 6);
  const b = changeOption(changeOption(a, 'seating', 1), 'slatHeight', 1);
  assert.equal(row(b, 'w:living').qty, 5);
  assert.equal(row(b, 'w:bed').qty, 3);
  assert.equal(wallRun(withMeasurements(b, { ceiling: 2780 }).cfg, 'living').height, 2.78);
  assert.equal(row(changeOption(b, 'tv', 0), 'w:living'), undefined);
  assert.equal(row(changeOption(b, 'head', 4), 'w:bed'), undefined);
});
test('Planned spend excludes the owned lamp and undecided ideas, while overrides stay local to their version', () => {
  const a = fresh(3),
    b = changeOption(a, 'sofaModel', 1);
  assert.equal(row(a, 'p:lamp').state, 'own');
  assert.equal(row(b, 'p:sofa').unit, 20500);
  assert.equal(row(b, 'p:sofa').state, 'maybe');
  const c = setLimit(updateLine(b, 'p:sofa', { state: 'buy', unit: 21700 }), 25000);
  const d = addLine(c, { id: 'm:one', room: 'deck', sku: 'palChair', variant: 0, qty: 2, state: 'buy' });
  assert.equal(spending(a).buy, 0);
  assert.equal(spending(c).buy, 21700);
  assert.equal(spending(d).buy, 30798);
  assert.equal(spending(d).left, -5798);
  assert.equal(spending(d).rooms.deck.buy, 9098);
  assert.equal(spending(d).rooms.living.own, 599);
  assert.equal(budgetDelta(c, d).total, 9098);
  assert.equal(budgetDelta(c, d).rooms.deck, 9098);
  assert.equal(spending(removeLine(d, 'm:one')).buy, 21700);
  assert.equal(row(b, 'p:sofa').unit, 20500);
  assert.equal(row(b, 'p:sofa').state, 'maybe');
  assert.equal(sameDesign(b, c), false);
  assert.ok(designChanges(b, c).some((v) => v.key === 'living'));
});
test('Replacing or removing a sofa cannot leave an invisible quote in the total', () => {
  const d = updateLine(changeOption(fresh(3), 'sofaModel', 1), 'p:sofa', { state: 'buy', unit: 22000 });
  const next = tidyBudget(changeOption(d, 'sofaModel', 2));
  assert.equal(row(next, 'p:sofa').unit, 13750);
  assert.equal(spending(next).buy, 0);
  assert.equal(spending(changeOption(next, 'sofaModel', 1)).buy, 0);
  assert.equal(spending({ ...d, pieces: d.pieces.filter((p) => p.id !== 'sofa') }).buy, 0);
  assert.equal(spending(changeOption(d, 'sofaPull', 1)).buy, 22000);
});
test('A room transfer brings its selections and quotes, keeps the other rooms and whole-house cap', () => {
  const a = setLimit(updateLine(fresh(3), 'w:living', { state: 'buy', unit: 2300 }), 50000);
  const b = setLimit(
    updateLine(updateLine(fresh(3), 'p:books', { state: 'buy' }), 'w:bed', { state: 'buy' }),
    89000,
  );
  const d = roomVersion(a, b, 'living');
  assert.equal(spending(d).buy, 9055);
  assert.equal(spending(d).left, 40945);
  assert.equal(row(d, 'w:bed').state, 'maybe');
  assert.equal(spending(a).buy, 13800);
});
test('Copy import keeps finite pricing records, rejects arbitrary fields, unsafe keys and oversized numbers', () => {
  const d = addLine(fresh(3), {
    id: 'm:q',
    room: 'kitchen',
    label: 'Install & finish',
    state: 'buy',
    unit: 3100,
    qty: 2,
  });
  const scene = cleanScene({ d });
  assert.equal(spending(scene.d).buy, 6200);
  assert.ok(sameDesign(scene.d, d));
  for (const fields of [
    { unit: NaN },
    { qty: -1 },
    { sku: '__proto__' },
    { state: 'pending' },
    { label: 'a'.repeat(90) },
    { url: 'http://untrusted.invalid' },
    { room: 'constructor' },
    { id: 'w:__proto__' },
  ]) {
    const bad = structuredClone(d);
    Object.assign(bad.cfg.budget.rows[0], fields);
    assert.ok(!validDesign(bad));
    assert.equal(cleanScene({ d: bad }), null);
  }
  assert.ok(!validDesign({ ...d, cfg: { ...d.cfg, budget: { rows: [], limit: -1 } } }));
  const duplicate = structuredClone(d);
  duplicate.cfg.budget.rows.push(duplicate.cfg.budget.rows[0]);
  assert.equal(cleanScene({ d: duplicate }), null);
});
test('Spreadsheet export uses semicolon columns, escapes quotes and prevents formulas in handwritten prices', () => {
  const d = addLine(fresh(3), {
    id: 'm:q',
    room: 'kitchen',
    label: '=TEST("a";1)',
    state: 'buy',
    unit: 3200,
    qty: 2,
  });
  const csv = exportList(d);
  assert.ok(csv.includes('"\'=TEST(""a"";1)"'));
  assert.ok(csv.includes('6400'));
  assert.ok(csv.includes('https://www.ikea.com/se/sv/p/sinnerlig-'));
  assert.ok(!csv.includes('"=TEST'));
});
test('An entered price for a generic piece tracks the piece and does not create an orphan in exported copies', () => {
  const base = fresh(3);
  const d = addLine(base, { id: 'p:coffee', state: 'buy', label: 'Our table', unit: 1520, room: 'living' });
  assert.equal(spending(d).buy, 1520);
  assert.throws(() =>
    addLine(base, { id: 'p:not_here', state: 'buy', label: 'Our table', unit: 1520, room: 'living' }),
  );
  const next = cleanScene({ d: { ...d, pieces: d.pieces.filter((p) => p.id !== 'coffee') } });
  assert.equal(spending(next.d).buy, 0);
  assert.equal(next.d.cfg.budget, undefined);
});

test('A manually quoted dining group can move, but its price cannot migrate to a different table', () => {
  const base = changeOption(fresh(3), 'dining', 0);
  const a = addLine(base, {
    id: 'p:dinner',
    state: 'buy',
    label: 'Round table',
    unit: 9800,
    room: 'kitchen',
  });
  assert.equal(spending(cleanScene({ d: a }).d).buy, 9800);
  const b = tidyBudget(changeOption(a, 'dining', 1));
  assert.equal(spending(b).buy, 0);
  assert.equal(b.cfg.budget, undefined);
  assert.equal(spending(a).buy, 9800);
});
test('The spreadsheet follows the actual office assignment when the two rooms swap', () => {
  const a = changeOption(fresh(3), 'cycleRoom', 1);
  const quoted = addLine(a, {
    id: 'p:mainDesk',
    room: 'guest',
    unit: 2900,
    label: 'Office desk',
    state: 'buy',
  });
  assert.ok(exportList(quoted).includes('"Office";"";"Office desk"'));
});
test('Review shows the product name for a SKU change even when its footprint is identical', () => {
  const a = fresh(3),
    b = structuredClone(a);
  for (const d of [a, b])
    Object.assign(
      d.pieces.find((v) => v.id === 'coffee'),
      { w: 0.97, d: 0.97, edited: true },
    );
  b.pieces.find((v) => v.id === 'coffee').sku = 'stockholm';
  assert.ok(validDesign(b));
  assert.equal(sameDesign(a, b), false);
  assert.match(JSON.stringify(designChanges(a, b)), /STOCKHOLM/);
});

test('An optional comparison includes undecided purchases and always excludes owned items', () => {
  const base = fresh(3),
    chosen = updateLine(base, 'p:books', { state: 'own' });
  const expected = spending(base).maybe;
  const delta = budgetDelta(base, chosen, true);
  assert.equal(delta.current, expected);
  assert.equal(delta.selected, expected - 9055);
  assert.equal(delta.total, -9055);
  assert.equal(delta.rooms.living, -9055);
  assert.equal(budgetDelta(base, chosen).total, 0);
});

test('A custom sofa colour is labelled as a visual estimate and never inherits an exact fabric quote', () => {
  const base = changeOption(fresh(3), 'sofaModel', 1);
  const a = updateLine(base, 'p:sofa', { state: 'buy', unit: 23200 });
  const b = tidyBudget(changeOption(a, 'upholstery', 1));
  assert.equal(spending(b).buy, 0);
  assert.match(exportList(b), /Mist grey · corduroy · visual estimate/);
  assert.ok(!exportList(b).includes('Lincoln Kräm'));
  const quoted = updateLine(b, 'p:sofa', { state: 'buy', unit: 26600 });
  assert.equal(spending(cleanScene({ d: quoted }).d).buy, 26600);
  assert.equal(spending(changeOption(quoted, 'sofaPull', 3)).buy, 26600);
  assert.equal(spending(changeOption(quoted, 'sofaWeave', 1)).buy, 0);
  assert.match(exportList(quoted), /26600/);
  assert.match(exportList(a), /Lincoln Kräm/);
});

test('Shared finishes warn about every affected quote and leave other decisions alone', () => {
  const d = fresh(3);
  const shelf = d.pieces.find((p) => p.id === 'books');
  const extra = { ...shelf, id: 'other', r: 'study', added: true };
  const two = { ...d, pieces: [...d.pieces, extra] };
  const a = updateLine(two, 'p:books', { state: 'buy', unit: 2345 });
  const b = updateLine(a, 'p:other', { state: 'own', unit: 3210 });
  const quoted = updateLine(b, 'p:lamp', { state: 'buy', unit: 500 });
  const warning = budgetWarning(quoted, changeOption(quoted, 'shelfFinish', 1 - quoted.cfg.shelfFinish));
  assert.match(warning, /2\D345 kr · Want to buy/);
  assert.match(warning, /3\D210 kr · Already owned/);
  assert.match(warning, /2\D845 kr → 500 kr/);
  assert.doesNotMatch(warning, /SINNERLIG/i);
  assert.equal(budgetWarning(quoted, changeOption(quoted, 'upholstery', 1)), '');
});
