import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fresh,
  changeOption,
  conflict,
  shapeParts,
  validDesign,
  designChanges,
  roomVersion,
  resetRoom,
  makePiece,
  sameDesign,
  clearances,
  sofaDefaults,
} from '../../src/planner/design.js';
import {
  sleepers,
  isSleeper,
  pullNames,
  tableGap,
  beyondTable,
  extended,
  openDepth,
} from '../../src/furniture/sweef.js';
import { pullMotion } from '../../src/furniture/sofa-motion.js';
import { translate, dist, rooms } from '../../src/house/site.js';
import { navMesh } from '../../src/viewer/walk.js';
import { linework } from '../../src/planner/drawing.js';
import { pickable } from '../../src/planner/editor.js';
import { createState, importCopy } from '../../src/planner/storage.js';

const item = (d, id = 'sofa') => d.pieces.find((v) => v.id === id);
const change = (d, c) => Object.entries(c).reduce((a, [k, n]) => changeOption(a, k, n), d);
const near = (x, y) => assert.ok(Math.abs(x - y) < 0.00101, `${x} vs ${y}`);
const clean = (d) => {
  assert.ok(validDesign(d));
  for (const p of d.pieces) assert.equal(conflict(p, d), '', p.id + ' ' + JSON.stringify(d.cfg));
};
const routes = (d, r) => {
  const nav = navMesh(d),
    a = nav.station('hall');
  for (const room of [r, 'guest', 'kitchen'])
    for (let i = 0; i < rooms[room].views.length; i++) {
      const end = nav.station(room, i);
      assert.ok(nav.open(end.x, end.z));
      assert.ok(nav.route(a, end).length, `${room} ${i} ${JSON.stringify(d.cfg)}`);
    }
  return nav;
};
test('Every Sweef size and extension fits in each lounge layout with usable viewpoints', () => {
  let count = 0;
  for (let n = 0; n < 3; n++)
    for (const [size, k] of Object.keys(sleepers).entries()) {
      const m = sleepers[k],
        a = change(fresh(n), m.whole ? { sofaModel: 2 } : { sofaModel: 1, gorSize: size });
      assert.equal(item(a).k, k);
      const back = translate(item(a), 0, -m.d / 2);
      for (const i of pullNames(item(a)).keys()) {
        const d = changeOption(a, m.whole ? 'bjornPull' : 'sofaPull', i);
        const p = item(d),
          t = item(d, 'coffee');
        clean(d);
        count++;
        assert.ok(isSleeper(p) && !pickable(p));
        assert.equal(p.w, m.w);
        assert.equal(p.d, m.d);
        assert.equal(p.pull, i);
        const nav = routes(d, 'living');
        near(dist(back, translate(p, 0, -p.d / 2)), 0);
        assert.equal(shapeParts(p).length, i ? 2 : 1);
        assert.equal(openDepth(p), i ? m.open : m.d);
        near(tableGap(p, t), n === 2 ? 0.32 : 0.35);
        if (n !== 2) assert.ok(beyondTable(p, t, item(d, 'media')) > 0.38);
        for (const j of [0, 1]) {
          const v = translate(p, ((j - 0.5) * (m.w - 2 * m.arm)) / 2, m.d * 0.5 + 0.202);
          if (extended(p, j)) {
            assert.ok(!nav.open(v.x, v.z));
            assert.match(conflict(makePiece('plant', 'check', v.x, v.z, 0, 0.081, 0.081), d), /overlap/i);
          }
        }
        assert.doesNotMatch(linework(d, { editable: true }), /NaN|undefined|Infinity/);
        assert.ok(clearances(p, d).length >= 2);
        assert.equal(sameDesign(roomVersion(fresh(n), d, 'living'), d), true);
        assert.ok(sameDesign(resetRoom(d, 'living'), resetRoom(fresh(n), 'living')));
      }
    }
  assert.equal(count, 54);
});
test('Baby Gorillan leaves the desk, doorway and guest views clear, independently of the lounge', () => {
  const base = change(fresh(), { sofaModel: 1, sofaPull: 2 });
  for (const second of [0, 1])
    for (let i = 0; i <= 4; i++) {
      const d = change(base, { second, guestUse: 3, guestPull: i });
      clean(d);
      routes(d, 'guest');
      assert.equal(item(d, 'guestSofa').pull, i);
      assert.equal(item(d, 'guestSofa').w, 2.2);
      assert.deepEqual(item(d), item(base));
      assert.equal(!!item(d, 'secondDesk'), !!second);
      const next = changeOption(d, 'second', 1 - second);
      clean(next);
      assert.equal(item(next, 'guestSofa').pull, i);
    }
});
test('Manual table placement is preserved and blocks only the seat that needs that space', () => {
  const d = changeOption(fresh(), 'sofaModel', 1),
    p = item(d);
  const at = translate(p, -0.52, p.d / 2 + 0.319);
  const moved = {
    ...d,
    pieces: d.pieces.map((q) => (q.id === 'coffee' ? { ...q, ...at, w: 0.76, d: 0.48, edited: true } : q)),
  };
  clean(moved);
  const left = changeOption(moved, 'sofaPull', 1),
    right = changeOption(moved, 'sofaPull', 2);
  assert.match(conflict(item(left), left), /coffee table/);
  clean(right);
  assert.deepEqual(item(right, 'coffee'), item(moved, 'coffee'));
  const gone = { ...d, pieces: d.pieces.filter((q) => q.id !== 'coffee') };
  assert.equal(item(changeOption(gone, 'sofaPull', 3), 'coffee'), undefined);
  for (const a of [-90, 0, 90, 180]) {
    const q = { ...p, x: 6.4, z: 6.4, a, edited: true };
    const manual = { ...gone, pieces: [q] };
    const next = changeOption(manual, 'gorSize', 0),
      current = item(next);
    near(dist(translate(q, 0, -q.d / 2), translate(current, 0, -current.d / 2)), 0);
    assert.equal(current.a, a);
  }
});
test('Independent pulls reverse from the current pose and settle at the saved dimensions', () => {
  const d = changeOption(fresh(), 'sofaModel', 1);
  const a = changeOption(d, 'sofaPull', 1),
    b = changeOption(a, 'sofaPull', 2),
    bed = changeOption(d, 'sofaPull', 4);
  const run = pullMotion(d, a);
  assert.ok(run.tableMoves);
  run.tick(0.4);
  assert.ok(run.pose.seats[0] > 0 && run.pose.seats[0] < 1);
  assert.equal(run.pose.seats[1], 0);
  near(run.pose.x, item(a, 'coffee').x);
  const reverse = pullMotion(a, b, run);
  assert.deepEqual(reverse.pose, run.pose);
  assert.ok(reverse.tick(3));
  assert.deepEqual(reverse.pose.seats, [0, 1]);
  const full = pullMotion(b, bed);
  full.tick(0.714);
  assert.equal(full.pose.bed, 0);
  assert.ok(full.tick(3));
  assert.equal(full.pose.bed, 1);
  assert.deepEqual(full.pose.seats, [1, 1]);
  assert.equal(pullMotion(d, changeOption(d, 'sofaModel', 2)), null);
  const closed = pullMotion(bed, d);
  closed.tick(3);
  near(closed.pose.x, item(d, 'coffee').x);
  assert.deepEqual(closed.pose.seats, [0, 0]);
});
test('New and older shared copies retain room settings, edited pieces and saved sofa positions', () => {
  const old = fresh(1);
  for (const k of Object.keys(sofaDefaults)) delete old.cfg[k];
  item(old).edited = true;
  item(old).w = 2.46;
  const d = change(fresh(), {
    sofaModel: 1,
    gorSize: 2,
    sofaPull: 4,
    guestUse: 3,
    guestPull: 1,
    sofaWeave: 1,
  });
  const data = {
    d,
    room: 'living',
    time: 0,
    mode: 'walk',
    versions: [
      { name: 'Previous', note: '', d: old },
      { name: 'Overnight', note: '', d },
    ],
  };
  const source = '<script type="application/json" id="seed">' + JSON.stringify(data) + '</script>';
  const list = importCopy(source);
  assert.equal(list.length, 2);
  assert.deepEqual(item(list[0].d), item(old));
  assert.equal(list[0].d.cfg.sofaModel, 0);
  assert.ok(sameDesign(list[1].d, d));
  const store = createState({ getElementById: () => ({ textContent: JSON.stringify(data) }) });
  assert.equal(store.state.versions.length, 2);
  store.change(changeOption(d, 'sofaPull', 3));
  store.history(-1);
  assert.equal(item(store.state.d).pull, 4);
  assert.match(JSON.stringify(designChanges(fresh(), d)), /Gorillan/);
  const bad = structuredClone(d);
  item(bad).pull = 6;
  assert.equal(validDesign(bad), false);
  item(bad).pull = 4;
  item(bad).d = 1.2;
  assert.equal(validDesign(bad), false);
});
