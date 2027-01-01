import test from 'node:test';
import assert from 'node:assert/strict';
import {
  keys,
  rooms,
  doors,
  fixed,
  windows,
  deck,
  shed,
  parking,
  superb,
  parkedFootprint,
  roomAt,
  onPlot,
  dist,
  W,
  H,
  D,
  translate,
  footprint,
} from '../../src/house/site.js';
import {
  defaults,
  fresh,
  changeOption,
  resetRoom,
  validDesign,
  groups,
  labels,
  presets,
  catalog,
  makePiece,
  conflict,
  shapeParts,
  layoutKeys,
  roomVersion,
  sameDesign,
  clearances,
  designChanges,
} from '../../src/planner/design.js';
import { cameraAngles, framing, walkingFraming, uprightPitch, walkEye } from '../../src/rendering/lens.js';
import { navMesh } from '../../src/viewer/walk.js';
import { findRoomFor, sizeLimits, pickable } from '../../src/planner/editor.js';
import { createState, importCopy, validSpot } from '../../src/planner/storage.js';
import { linework, lotBox, houseBox, dimensions } from '../../src/planner/drawing.js';

const item = (d, id) => d.pieces.find((p) => p.id === id);
const near = (x, y, t = 0.01) => assert.ok(Math.abs(x - y) < t, `${x} not close to ${y}`);
const clean = (d, name = 'design') => {
  assert.ok(validDesign(d), name);
  assert.equal(new Set(d.pieces.map((p) => p.id)).size, d.pieces.length, 'IDs must be unique');
  for (const p of d.pieces) {
    assert.equal(conflict(p, d), '', name + ' ' + p.id);
    if (pickable(p)) {
      const [a, b, c, e] = sizeLimits(p);
      assert.ok(
        p.w * 100 >= a - 0.1 && p.w * 100 <= b + 0.1 && p.d * 100 >= c - 0.1 && p.d * 100 <= e + 0.1,
        'Bad number input limits for ' + p.id,
      );
    }
  }
  assert.equal(d.cfg.desks === 2, d.cfg.second === 1, 'Split desk state');
};
function accessible(d, context) {
  const nav = navMesh(d),
    s = nav.station('hall');
  for (const [k, r] of Object.entries(rooms))
    for (let angle = 0; angle < r.views.length; angle++) {
      const end = nav.station(k, angle),
        label = context + ' → ' + k + ' / ' + angle;
      assert.ok(nav.open(end.x, end.z) && Number.isFinite(end.pitch) && Number.isFinite(end.yaw), label);
      const route = nav.route(s, end);
      assert.ok(route.length, label + ' not reachable');
      let p = s;
      for (const next of route) {
        assert.ok(nav.direct(p, next), label + ' blocked segment');
        p = next;
      }
      near(dist(end, p), 0);
    }
}
test('House 120 keeps the brochure geometry, three bedrooms, both wet rooms and the terrace', () => {
  near(H, 2.7);
  near(W * D, 90, 0.5);
  assert.equal(windows.length, 5);
  assert.equal(doors.filter((o) => o.exterior).length, 2);
  near(doors.find((o) => o.id === 'guest').width, 0.905, 0.001);
  assert.equal(fixed.filter((o) => o.kind === 'toilet').length, 2);
  assert.equal(fixed.filter((o) => o.kind === 'shower').length, 1);
  assert.equal(fixed.filter((o) => o.kind === 'wardrobe').length, 2);
  assert.equal(fixed.filter((o) => o.kind === 'kitchen').length, 1);
  near(deck.X - deck.x, 10, 0.05);
  near(deck.Z - deck.z, 3);
  near(shed.X - shed.x, 1.94);
  near(shed.Z - shed.z, 3.84);
  near(parking.X - parking.x, 3.25);
  near(parking.Z - parking.z, 5.07);
  for (const [x, z, r] of [
    [4, -2, 'deck'],
    [5, -4, 'garden'],
    [6, 14, 'front'],
    [9, 7, 'side'],
    [5.5, 9.3, 'guest'],
    [1, 8.5, 'study'],
    [0.82, 1.8, 'bed'],
    [1, 4, 'closet'],
    [1, 6, 'bath'],
    [2, 4, 'wc'],
    [7, 1, 'kitchen'],
    [7, 6, 'living'],
  ])
    assert.equal(roomAt(x, z), r);
});
test('Every furnished starting point has a route from the hall to every camera', () => {
  assert.deepEqual(Object.keys(groups).sort(), [...keys].sort());
  assert.deepEqual(Object.keys(defaults).sort(), Object.keys(labels).sort());
  presets.forEach(({ name }, i) => {
    const d = fresh(i);
    clean(d, name);
    accessible(d, name);
  });
});
test('Each design control works from all starting points and leaves the original intact', () => {
  for (let i = 0; i < presets.length; i++) {
    const a = fresh(i),
      original = structuredClone(a);
    for (const [key, def] of Object.entries(labels)) {
      def.items.forEach((value, j) => {
        const id = `${presets[i].name} ${key} ${value}`;
        const d = changeOption(a, key, j);
        assert.equal(d.cfg[key], j);
        clean(d, id);
        if (key in layoutKeys || ['park', 'tree', 'hedge', 'sideBed', 'southHedge'].includes(key))
          accessible(d, id);
      });
    }
    assert.deepEqual(a, original);
  }
});
test('Independent choices combine without overlaps, including the movable second desk', () => {
  function exercise(d, options, id = '') {
    const [key, ...rest] = options;
    if (!key) {
      clean(d, id);
      accessible(d, id);
      return;
    }
    labels[key].items.forEach((n, j) => exercise(changeOption(d, key, j), rest, id + ' ' + key + ' ' + n));
  }
  exercise(fresh(), ['chaise', 'seating', 'dining']);
  exercise(fresh(), ['desks', 'guestUse']);
  exercise(fresh(), ['bedWall', 'bedWidth', 'bedRug']);
  exercise(fresh(), ['growth', 'outdoor', 'herb', 'tree']);
  exercise(fresh(), ['hedge', 'park', 'welcome']);
  const a = changeOption(fresh(), 'desks', 2);
  assert.ok(item(a, 'secondDesk'));
  assert.equal(item(a, 'mainDesk').k, 'desk');
  const b = resetRoom(a, 'study');
  assert.equal(b.cfg.second, 0);
  assert.equal(item(b, 'secondDesk'), undefined);
  assert.equal(item(b, 'mainDesk').k, 'pair');
  clean(b);
});
test('Clearances protect the walls, door thresholds, glazing and other pieces, but allow a rug underneath', () => {
  const d = fresh(),
    sofa = item(d, 'sofa');
  assert.equal(shapeParts(sofa).length, 2);
  assert.equal(shapeParts(item(d, 'loungeMat')).length, 0);
  assert.match(conflict(makePiece('plant', 'z', 2.99, 11.02), d), /door/);
  assert.match(conflict(makePiece('plant', 'z', 8.49, 6.12), d), /wall/);
  assert.match(conflict(makePiece('pouf', 'z', sofa.x, sofa.z), d), /sofa/);
  assert.match(conflict(makePiece('pouf', 'z', -5, 1.2), d), /Outside/);
  const c = translate(sofa, sofa.ch * sofa.w * 0.313, sofa.d * 0.835);
  assert.match(conflict(makePiece('plant', 'z', c.x, c.z), d), /sofa/);
  assert.equal(conflict(makePiece('rug', 'z', sofa.x, sofa.z, 0, 0.7, 0.7), d), '');
  const nav = navMesh(d);
  assert.ok(!nav.open(sofa.x, sofa.z));
  const move = nav.step({ x: 2.9, z: 5.35 }, -1, 0);
  assert.ok(move.x > 2.6 && nav.open(move.x, move.z), 'Walking through the bathroom wall');
  const box = footprint(sofa);
  near(box.Z - box.z, sofa.w);
  near(box.X - box.x, sofa.d);
});
test('Changing the chaise or fabric preserves manual position and size, and a removed table stays removed', () => {
  const d = fresh();
  const custom = {
    ...d,
    pieces: d.pieces
      .filter((p) => p.id !== 'coffee')
      .map((p) => (p.id === 'sofa' ? { ...p, w: 2.38, x: p.x + 0.02, edited: true } : p)),
  };
  clean(custom);
  const b = changeOption(changeOption(custom, 'chaise', 2), 'upholstery', 1);
  assert.deepEqual(item(b, 'sofa'), { ...item(custom, 'sofa'), ch: 1 });
  assert.ok(!item(b, 'coffee'));
  clean(b);
});
test('Plan additions survive changes of preset furniture in the same room', () => {
  const d = fresh(),
    p = findRoomFor(d, 'plant', 'living');
  assert.ok(p?.added);
  assert.equal(conflict(p, d), '');
  const edited = { ...d, pieces: [...d.pieces, p] };
  const a = changeOption(edited, 'seating', 1);
  assert.deepEqual(item(a, p.id), p);
  const b = changeOption(edited, 'tv', 2);
  assert.deepEqual(b.pieces, edited.pieces);
  assert.ok(!validDesign({ ...d, pieces: d.pieces.concat(d.pieces[0]) }));
});
test('Plan symbols use the same metre positions and contain no invalid coordinates', () => {
  for (const i of [0, 1, 2]) {
    const d = fresh(i);
    for (const vertical of [false, true])
      for (const plot of [false, true]) {
        const [x, z, w, h] = dimensions(plot ? lotBox : houseBox, vertical, 0.1);
        assert.ok(w > 0 && h > 0 && Number.isFinite(x + z));
        const svg = linework(d, { labels: true, editable: true, plot, vertical });
        assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
        assert.match(svg, /data-piece="sofa"/);
        assert.match(svg, /data-piece="mainDesk"/);
      }
  }
});
test('Portable copies preserve notes, camera and versions, with undo independent of saved layouts', () => {
  const doc = (seed) => ({ getElementById: () => ({ textContent: seed }) });
  const data = new Map();
  globalThis.localStorage = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) };
  const state = createState(doc('null')),
    now = state.state;
  const note = 'Wood & linen </script> — ÅÄÖ';
  now.versions.push({ name: 'At home', note, d: now.d });
  state.change(fresh(1));
  assert.equal(state.history(-1), true);
  assert.deepEqual(now.d, now.versions[0].d);
  assert.equal(state.history(1), true);
  assert.equal(now.d.cfg.dining, 1);
  const view = { eye: 1.72 },
    base = '<html><script type="application/json" id="seed">null</script></html>';
  const shared = state.portable(base, view);
  assert.deepEqual(
    importCopy(shared).map((v) => v.note),
    [''],
  );
  assert.ok(!shared.includes('At home'));
  const copy = state.portable(base, view, { backup: true });
  assert.equal(copy.match(/<\/script>/g).length, 1);
  assert.ok(state.save(view));
  const parsed = doc(copy.match(/id="seed">(.+?)<\/script>/)[1]);
  const imported = createState(parsed);
  assert.deepEqual(imported.state.d, now.d);
  assert.equal(imported.state.versions[0].note, note);
  assert.deepEqual(imported.state.entryView, view);
  imported.change(fresh(2));
  imported.save();
  assert.equal(createState(doc('null')).state.d.cfg.desks, 1);
  assert.equal(createState(parsed).state.d.cfg.desks, 2);
  delete globalThis.localStorage;
  assert.equal(createState(doc('null')).save(), false);
});
test('A single-room comparison leaves unrelated finishes and furniture in place', () => {
  const base = fresh(1),
    alt = fresh(2);
  const a = roomVersion(base, alt, 'living');
  assert.equal(a.cfg.seating, alt.cfg.seating);
  assert.equal(a.cfg.dining, base.cfg.dining);
  assert.deepEqual(item(a, 'dinner'), item(base, 'dinner'));
  assert.ok(!sameDesign(a, base));
  assert.ok(sameDesign(roomVersion(a, base, 'living'), base));
  clean(a);
  for (const key of keys) {
    const partial = roomVersion(base, alt, key);
    clean(partial, key);
    if (key === 'study' || key === 'guest') {
      assert.ok(item(partial, 'secondDesk'));
      assert.equal(item(partial, 'mainDesk').k, 'desk');
    } else assert.equal(item(partial, 'mainDesk').k, 'pair');
  }
});
test('Import reads only exported design data, keeps new versions and ignores duplicates', () => {
  const state = createState({ getElementById: () => ({ textContent: 'null' }) });
  const spot = {
    room: 'living',
    mode: 'walk',
    time: 2,
    view: {
      body: { x: 4, z: 6, yaw: 1, pitch: -0.5 },
      eye: 1.72,
      fov: 60,
      orbit: { x: 5, z: 5, y: 0.03, heading: 1.2, tilt: 0.82, scale: 1 },
    },
  };
  assert.ok(validSpot(spot));
  assert.equal(validSpot({ ...spot, time: 4 }), false);
  const v = { name: 'Favourite', note: 'Keep café chairs? </script>', d: fresh(1), spot };
  state.state.versions = [v];
  const base =
    '<html><script type="application/json" id="seed">null</script><script>unexpected()</script></html>';
  const copy = state.portable(base, spot.view, { backup: true });
  const imported = importCopy(copy);
  assert.equal(imported.length, 2);
  assert.deepEqual(imported[1], v);
  const extra = copy.replace('"spot":{', '"spot":{"frames":["unrelated"],');
  assert.deepEqual(importCopy(extra)[1], v);
  assert.deepEqual(importCopy(copy, imported), []);
  assert.throws(() => importCopy(base), /Share or back up/);
  assert.throws(() => importCopy(copy.replace('"sofa"', '"invalid id!"')), /Share or back up/);
});
test('Live gap guides include the chaise and ignore rugs', () => {
  const d = fresh();
  const guides = clearances(item(d, 'sofa'), d);
  assert.equal(guides.length, 4);
  near(guides.find((x) => x.axis === 'X').size, 0.189);
  near(guides.find((x) => x.axis === 'x').size, 0.575);
  near(guides.find((x) => x.axis === 'Z').size, 0.113);
  assert.deepEqual(clearances(item(d, 'loungeMat'), d), []);
  assert.deepEqual(clearances(item(d, 'sofa'), changeOption(d, 'rug', 4)), guides);
});
test('The estate fits the scaled bay in both directions and keeps safe walkable routes', () => {
  const d = fresh();
  assert.equal(d.cfg.park, 1);
  for (const direction of [1, 2]) {
    const [body, mirrors] = parkedFootprint(direction);
    near(body.X - body.x, 1.849, 0.00001);
    near(body.Z - body.z, 4.902, 0.00001);
    near(body.z - parking.z, 0.084, 0.00001);
    near(parking.Z - body.Z, 0.084, 0.00001);
    near(body.x - parking.x, 0.7005, 0.00001);
    near(parking.X - body.X, 0.7005, 0.00001);
    assert.ok(mirrors.x < body.x && mirrors.X > body.X);
    assert.equal(mirrors.z > superb.z, direction === 1);
    const design = changeOption(d, 'park', direction);
    const nav = navMesh(design);
    assert.equal(nav.open(superb.x, superb.z), false);
    assert.ok(!nav.open(mirrors.x - 0.11, (mirrors.z + mirrors.Z) / 2));
    const a = { x: 4.23, z: 14.5 },
      b = { x: 6.86, z: 14.5 };
    assert.ok(nav.open(a.x, a.z) && nav.open(b.x, b.z));
    assert.ok(!nav.direct(a, b));
    assert.ok(nav.route(a, b).length >= 2);
    const p = {
      ...item(d, 'ficus'),
      id: 'drive-pot',
      k: 'pot',
      x: 6.14,
      z: 12.15,
      w: 0.26,
      d: 0.26,
      r: 'front',
      a: 0,
      added: true,
    };
    assert.match(conflict(p, design), /fixed/);
    assert.equal(conflict(p, changeOption(design, 'park', 0)), '');
  }
  assert.equal(navMesh(changeOption(d, 'park', 0)).open(superb.x, superb.z), true);
  assert.deepEqual(parkedFootprint(0), []);
});
test('Upgrade an empty bay once and preserve stored versions, a deliberate empty bay and a blocked bay', () => {
  const doc = { getElementById: () => ({ textContent: 'null' }) };
  const d = changeOption(fresh(1), 'park', 0);
  const old = { d, room: 'bed', versions: [{ name: 'Plan one', note: '', d }] };
  const storage = globalThis.localStorage;
  let json = JSON.stringify(old);
  globalThis.localStorage = {
    getItem: () => json,
    setItem: (key, v) => {
      json = v;
    },
  };
  try {
    const store = createState(doc);
    assert.equal(store.state.d.cfg.park, 1);
    assert.equal(store.state.room, 'bed');
    assert.equal(store.state.d.cfg.dining, 1);
    assert.equal(store.state.versions[0].d.cfg.park, 0);
    store.change(d);
    store.save();
    assert.equal(createState(doc).state.d.cfg.park, 0);
    old.d.pieces.push({
      id: 'extra',
      r: 'front',
      k: 'pot',
      a: 0,
      x: 6.1,
      z: 14.1,
      w: 0.45,
      d: 0.45,
      added: true,
    });
    json = JSON.stringify(old);
    const obstructed = createState(doc);
    assert.equal(obstructed.state.d.cfg.park, 0);
    assert.equal(obstructed.state.d.pieces.at(-1).id, 'extra');
  } finally {
    globalThis.localStorage = storage;
  }
});
test('Review lists decisions by room, including manual moves and parking direction', () => {
  const a = fresh(),
    b = changeOption(changeOption(a, 'upholstery', 1), 'park', 2);
  b.pieces = b.pieces.map((p) => (p.id === 'coffee' ? { ...p, x: p.x + 0.05, edited: true } : p));
  const review = designChanges(a, b);
  assert.deepEqual(
    review.map((r) => r.key),
    ['living', 'front'],
  );
  assert.ok(review[0].changes.find(([k, v]) => k === 'Sofa fabric' && v.includes('Mist grey')));
  assert.ok(review[0].changes.find(([k, v]) => k === 'Coffee table' && v === 'Moved 5 cm'));
  assert.ok(review[1].changes.find(([k, v]) => k === 'Škoda Superb Combi' && v === 'Nose out → Nose in'));
  assert.deepEqual(designChanges(a, roomVersion(a, b, 'kitchen')), []);
  assert.deepEqual(designChanges(a, roomVersion(a, b, 'front')), [review[1]]);
});
test('The site boundary, diagonal hedge and optional border agree with the walk mesh', () => {
  const d = fresh(),
    nav = navMesh(d);
  near(11.07 - 8.624, 2.446, 0.001);
  assert.equal(onPlot(9.91, 16.3), false);
  assert.equal(onPlot(9.91, 13.3), true);
  assert.ok(nav.open(10.72, 5.6));
  assert.ok(!nav.open(11.35, 5.6));
  assert.ok(!nav.open(9.59, 14.01));
  assert.ok(nav.open(8.756, 13.24));
  assert.ok(!nav.open(11.35, -4.1));
  assert.equal(navMesh(changeOption(d, 'sideBed', 1)).open(10.72, 5.6), false);
  const open = changeOption(d, 'southHedge', 2);
  assert.ok(navMesh(open).open(9.59, 14.01));
  assert.equal(navMesh(changeOption(d, 'hedge', 0)).open(9.59, 14.01), false);
  assert.match(conflict({ ...item(d, 'frontTree'), x: 10, z: 16.5 }, open), /Outside/);
});
test('Walk field adapts to phone and desktop and keeps the selected ray centred', () => {
  near(walkEye, 1.42);
  assert.ok(framing('front', 1) < framing('front', 0));
  assert.ok(walkingFraming('front') > framing('front', 0));
  assert.equal(walkingFraming('hall'), framing('hall'));
  for (const a of [0.48, 0.67, 1, 1.37, 1.72, 2.4]) {
    const { horizontal, vertical } = cameraAngles(framing('hall'), a);
    assert.ok(horizontal > 64 && horizontal <= 108.01 && vertical <= 106.01);
    for (const angle of [-1.22, -0.48, -0.205, 0, 0.135, 0.75, 1.16]) {
      const out = uprightPitch(angle, vertical);
      near(out.pitch + Math.atan(out.shift * Math.tan((vertical * Math.PI) / 360)), angle, 1e-6);
      if (Math.abs(angle) < 0.22) near(out.pitch, 0, 1e-6);
      assert.deepEqual(uprightPitch(angle, vertical, false), { pitch: angle, shift: 0 });
    }
  }
  near(fixed.find((p) => p.kind === 'wardrobe' && p.z > 4).x - 2.498, 1.295, 0.0001);
});
test('Importing pre-boundary layouts retains versions and stepping stone choices', () => {
  const d = fresh();
  d.cfg.path = 1;
  delete d.cfg.southHedge;
  delete d.cfg.sideBed;
  const seed = { d, versions: [{ name: 'Previous', note: 'Remember this', d }] };
  const page = '<script type="application/json" id="seed">' + JSON.stringify(seed) + '</script>';
  const [v] = importCopy(page);
  assert.ok(validDesign(v.d));
  assert.equal(v.name, 'Previous');
  assert.equal(v.note, 'Remember this');
  assert.equal(v.d.cfg.southHedge, 0);
  assert.equal(v.d.cfg.path, 1);
});
