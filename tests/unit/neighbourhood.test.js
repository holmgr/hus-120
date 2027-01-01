import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, changeOption, roomVersion, validDesign } from '../../src/planner/design.js';
import { cleanScene, withDesignDefaults } from '../../src/planner/storage.js';
import { southHedge } from '../../src/house/site.js';

test('A higher hedge is an independent, shareable south-side experiment', () => {
  const base = fresh(),
    tall = changeOption(base, 'southHedge', 3);
  assert.ok(validDesign(tall));
  assert.deepEqual(tall.pieces, base.pieces);
  assert.equal(cleanScene({ d: tall }).d.cfg.southHedge, 3);
  assert.equal(roomVersion(base, tall, 'side').cfg.southHedge, 3);
  assert.equal(roomVersion(base, tall, 'garden').cfg.southHedge, 0);
});
test('A blind in one room never changes a second room or resets a legacy design', () => {
  const base = fresh(),
    b = changeOption(base, 'livingBlind', 2);
  assert.equal(base.cfg.livingBlind, 0);
  assert.equal(cleanScene({ d: b }).d.cfg.livingBlind, 2);
  assert.equal(roomVersion(base, b, 'bed').cfg.livingBlind, 0);
  const old = structuredClone(base);
  delete old.cfg.livingBlind;
  assert.deepEqual(withDesignDefaults(old), base);
});
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.08, 'Expected ' + b + ', saw ' + a);
test('The three mirrored pairs, two-storey pairs and terrace rows use the scaled site drawing', async () => {
  const { homes, footprintOf, houseAt } = await import('../../src/house/neighbourhood.js');
  assert.deepEqual(
    homes.flatMap((b) => b.ids).sort((a, b) => a - b),
    Array.from({ length: 20 }, (_, i) => 101 + i),
  );
  for (const [id, x, z] of [
    [120, 4, 4],
    [119, -4, 4],
    [118, -20, 4],
    [117, -28, 4],
    [116, -44, 4],
    [115, -52, 4],
    [114, -21, 28],
    [111, -45, 27],
    [107, -43, 60],
    [110, -21, 70],
    [101, -65, 60],
    [106, -65, 26],
  ]) {
    assert.equal(houseAt(x, z), id);
  }
  for (const [x, z] of [
    [0, 31],
    [17, 39],
    [25, -18],
    [-7, 49],
    [-12.17, 6],
    [-36.21, 6],
  ])
    assert.equal(houseAt(x, z), null);
  const corners = footprintOf(homes.find((b) => b.ids.includes(114)));
  close(Math.max(...corners.map((p) => p[0])), -18.72);
  close(Math.min(...corners.map((p) => p[1])), 25.81);
  assert.ok(homes.filter((b) => b.ids[0] < 115).every((b) => b.storeys === 2));
});
test('The plotted loop stays open at both bends, with a field across the drive and 6 + 8 bays sharing an aisle', async () => {
  const { onRoad, parkingRows } = await import('../../src/house/neighbourhood.js');
  for (const p of [
    [5, 20],
    [9.9, 27],
    [15, 78],
    [-57, 35],
    [-5, 89],
    [13, 13],
    [25, 3],
    [-37, 74],
  ])
    assert.ok(onRoad(...p), String(p));
  for (const p of [
    [4, 37],
    [0.5, 65],
    [27, 56],
    [8.6, 13],
    [11, 8],
    [-46, 30],
  ])
    assert.ok(!onRoad(...p), String(p));
  assert.deepEqual(parkingRows.map((b) => b.count).sort(), [6, 8]);
  for (const row of parkingRows) for (const p of row.centres) assert.ok(onRoad(...p));
});
test('The side boundary follows the chamfer, and height affects the view at seated and standing heights', async () => {
  const { sightline, hedgeHeight } = await import('../../src/planner/sightlines.js');
  const a = fresh(),
    b = changeOption(a, 'southHedge', 3),
    c = changeOption(b, 'southHedge', 2);
  assert.equal(hedgeHeight(c.cfg), 0);
  assert.equal(sightline(a, 'parking').hit, null);
  assert.equal(sightline(b, 'parking').hit, 'Hedge');
  assert.equal(sightline(c, 'parking').hit, null);
  assert.equal(sightline(changeOption(c, 'livingBlind', 2), 'parking').hit, 'Blind');
  assert.equal(sightline(a, 'terrace').hit, 'Slatted screen');
  assert.equal(sightline(a, 'parking', 1.65, 1.12).target[1], 1.12);
  assert.deepEqual(southHedge[2], [11.86, 11.47]);
});
test('Each privacy view has reciprocal camera positions and an upper-floor origin on house 114', async () => {
  const { sightline, views, lookAt } = await import('../../src/planner/sightlines.js');
  for (const v of views) {
    const s = sightline(fresh(), v.id),
      a = lookAt(s, false),
      b = lookAt(s, true);
    assert.deepEqual(a.from, b.to);
    assert.deepEqual(a.to, b.from);
    assert.ok(s.length > 2 && s.length < 42);
    if (v.id === 'upstairs') {
      close(a.from[2], 25.53);
      assert.ok(a.from[1] > 3.6);
    }
  }
});

test('The north lot has a five-place carport, the three open bays and the wider end bay by the shed', async () => {
  const { northParking, onRoad } = await import('../../src/house/neighbourhood.js');
  assert.deepEqual(
    northParking.map((row) => row.count),
    [3, 5, 6],
  );
  assert.ok(northParking[1].covered);
  assert.equal(northParking[2].widths.at(-1), 3.6);
  for (const row of northParking) for (const p of row.centres) assert.ok(onRoad(...p), String(p));
});
test('Pedestrian cut-through, planted boundaries and shared sheds use their own footprints', async () => {
  const { paths, contains, boundaries, stores, onRoad, houseAt } = await import(
    '../../src/house/neighbourhood.js'
  );
  for (const q of [
    [-11.94, 66.1],
    [-13.85, 35.9],
    [-46.88, 45.68],
    [-28.56, 48.72],
    [-60.85, 2.4],
  ]) {
    assert.ok(
      paths.some((run) => contains(run, ...q)),
      String(q),
    );
    assert.ok(!onRoad(...q));
  }
  for (const [x, z, X, Z] of boundaries) {
    assert.ok(!houseAt((x + X) * 0.5, (z + Z) * 0.5), 'A boundary crosses a house');
  }
  assert.ok(boundaries.length > 54);
  assert.ok(stores.some((run) => contains(run, -33.5, 37)) && stores.some((run) => contains(run, -29, 58.4)));
});
test('The swale follows the two banks beyond both parking rows and its height informs the garden view', async () => {
  const { swaleAt, bankLevel } = await import('../../src/house/terrain.js');
  const { grade, sightline } = await import('../../src/planner/sightlines.js');
  const atGate = swaleAt(11.17);
  close(atGate[0], -12.7);
  close(atGate[1], -19.18);
  close(swaleAt(-46.3)[0], -12.5);
  close(swaleAt(45.52)[1], -19.36);
  for (const x of [-76, -19, 5.51, 45, 68]) {
    const [near, far] = swaleAt(x);
    assert.ok(bankLevel(x, (near + far) / 2) < grade - 0.81);
    assert.ok(
      Math.abs(bankLevel(x, -5.81) - grade) < 0.025 && Math.abs(bankLevel(x, -22.84) - grade) < 0.025,
    );
  }
  const [x, y, z] = sightline(fresh(), 'table').source;
  assert.ok(Math.abs(y - bankLevel(x, z) - 1.65) < 0.002);
});

test('The smaller mid-terrace homes have narrower façades and share the correct party walls', async () => {
  const { homes, footprintOf, houseAt } = await import('../../src/house/neighbourhood.js');
  const b = homes[0];
  const points = footprintOf(b, 1);
  close(points[0][1], 57.5);
  close(points[1][1], 52.49);
  assert.equal(houseAt(-67, 57.66), 101);
  assert.equal(houseAt(-67, 52.4), 103);
  assert.deepEqual(footprintOf(b, 0)[1], points[0]);
});

test('The street tour stays on roads or the pond path and a saved privacy view keeps direction and lens without arbitrary positions', async () => {
  const { stops, initialPlace, normalPlace } = await import('../../src/viewer/viewpoints.js');
  const { onRoad, contains, paths } = await import('../../src/house/neighbourhood.js');
  const { validSpot } = await import('../../src/planner/storage.js');
  assert.ok(stops.length >= 7);
  for (const s of stops) {
    const [x, , z] = s.from;
    if (s.id === 'pool') assert.ok(paths.some((p) => contains(p, x, z)));
    else assert.ok(onRoad(x, z), s.name + ' should be on the street');
  }
  const place = {
    ...initialPlace(),
    id: 'upstairs',
    reverse: true,
    eye: 1.22,
    level: 1.64,
    yaw: -2.47,
    pitch: 0.16,
    fov: 36,
  };
  const orbit = { x: 4, y: 1, z: 5, heading: 1, tilt: 0.5, scale: 1 };
  const spot = {
    room: 'living',
    mode: 'walk',
    time: 2,
    place,
    view: { orbit, eye: 1.5, fov: 57, body: { x: 5.5, z: 6, yaw: 3, pitch: 0.13 } },
  };
  assert.ok(validSpot(spot));
  const extra = { ...place, label: 'ignore', to: [1, 2], x: 20, z: 47 };
  assert.deepEqual(normalPlace(extra), place);
  assert.deepEqual(cleanScene({ d: fresh(), spot: { ...spot, place: extra } }).spot.place, place);
  for (const invalid of [
    { id: '__proto__' },
    { id: 'missing' },
    { eye: -1 },
    { pitch: 3 },
    { fov: 120 },
    { yaw: Infinity },
    { reverse: 'yes' },
  ]) {
    assert.equal(validSpot({ ...spot, place: { ...place, ...invalid } }), false);
  }
  assert.equal(validSpot({ ...spot, mode: 'doll' }), false);
  const a = { ...initialPlace(), x: -26, z: 51, distance: 93, yaw: 0.4, pitch: 0.99 };
  assert.deepEqual(normalPlace(a), a);
  assert.equal(normalPlace({ ...a, x: 2e6 }), null);
});

test('Side elevations use the same obstruction spans, glazing and terrain as the reciprocal views', async () => {
  const { sightline, views, blindBottom } = await import('../../src/planner/sightlines.js');
  const { grade } = await import('../../src/house/terrain.js');
  const d = changeOption(changeOption(fresh(), 'southHedge', 3), 'livingBlind', 2);
  const a = sightline(d, 'parking'),
    h = a.spans.find((o) => o.name === 'Hedge');
  close(h.start * a.length, 18.17 - 11.86);
  close(h.end * a.length, 18.17 - 11.07);
  close(h.top, grade + 1.8);
  assert.ok(a.glazing.blind > a.glazing.start && a.glazing.end > a.glazing.blind);
  close(a.glazing.sill, 0.6);
  assert.equal(a.glazing.drop, blindBottom[2]);
  assert.equal(a.hit, 'Hedge');
  assert.equal(a.reverseHit, 'Blind');
  assert.ok(a.fraction < a.reverseFraction);
  const no = changeOption(changeOption(d, 'livingBlind', 0), 'southHedge', 2);
  assert.ok(!sightline(no, 'parking').spans.some((o) => o.name === 'Hedge'));
  const b = sightline(no, 'table');
  assert.ok(b.spans.some((o) => o.name === 'Shrubs'));
  assert.ok(b.terrain.some(([t, y]) => t > 0 && t < 0.5 && y < grade - 0.7));
  for (const v of views) {
    const l = sightline(no, v.id);
    assert.ok(l.deck ? !l.glazing : l.glazing.start > 0 && l.glazing.end < 1);
    for (const span of l.spans) assert.ok(span.start < span.end && span.start >= 0 && span.end <= 1);
  }
});

test('The street map selects the nearest pin in plan coordinates and ignores empty fields', async () => {
  const { stops, nearStop } = await import('../../src/viewer/viewpoints.js');
  for (const stop of stops) {
    const [south, , west] = stop.from;
    assert.equal(nearStop(-west, south).id, stop.id);
    assert.equal(nearStop(-west + 1.5, south - 2.32).id, stop.id);
  }
  assert.equal(nearStop(-9, 41), null);
  assert.equal(nearStop(-50, 0), null);
});

test('The pond bank starts at the plotted edge and descends toward water behind the path', async () => {
  const { pond, contains, paths } = await import('../../src/house/neighbourhood.js');
  const { basin } = await import('../../src/house/terrain.js');
  const { stopAt } = await import('../../src/viewer/viewpoints.js');
  const { from, to } = stopAt('pool');
  assert.ok(paths.some((p) => contains(p, from[0], from[2])) && contains(pond, to[0], to[2]));
  const { rim, water } = basin(pond);
  assert.ok(rim.length > 70);
  for (const [x, z] of pond) {
    assert.ok(rim.some((run) => Math.hypot(run[0][0] - x, run[0][2] - z) < 0.001));
  }
  for (const run of rim) {
    assert.ok(run[0][1] > water + 0.2 && run.at(-1)[1] < water - 0.1);
    for (const [x, , z] of run.slice(1)) assert.ok(contains(pond, x, z));
    for (let i = 1; i < run.length; i++) assert.ok(run[i - 1][1] >= run[i][1]);
  }
});

test('The approach reaches the loop, follows the outer route and leaves the future phases open', async () => {
  const { onRoad, perimeterPaths, contains, existing } = await import('../../src/house/neighbourhood.js');
  const { normalPlace, initialPlace, overhead } = await import('../../src/viewer/viewpoints.js');
  const access = overhead.approach;
  const place = { ...initialPlace(), id: 'approach', ...access };
  assert.ok(normalPlace(place));
  for (const p of [
    [-111, 80.39],
    [-75, 94.47],
    [-23, 120],
    [7.28, 126],
    [7.2, 131.83],
    [39.24, 148.4],
  ]) {
    assert.ok(onRoad(...p), 'Missing approach at ' + p);
  }
  for (const p of [
    [-144.29, 27],
    [-126.34, 67.82],
    [-70.62, 92.9],
    [23.74, 137.51],
  ]) {
    assert.ok(
      perimeterPaths.some((shape) => contains(shape, ...p)),
      'Missing path at ' + p,
    );
    assert.ok(!onRoad(...p));
  }
  for (const p of [
    [-37, 90],
    [1, 51],
    [26, 77],
  ])
    assert.ok(!onRoad(...p));
  for (const [x, z] of existing) assert.ok(!onRoad(x, z));
  assert.ok(existing.some(([x, z]) => Math.abs(x + 124.35) < 0.1 && Math.abs(z - 104.15) < 0.1));
});

test('The privacy slider compares a single reversible change in the room being observed', async () => {
  const { privacyOptions } = await import('../../src/planner/privacy-options.js');
  const { lightScene } = await import('../../src/planner/lighting.js');
  const original = fresh();
  const a = privacyOptions(original, 'parking', 1.17);
  assert.equal(a.hedge.d.cfg.southHedge, 3);
  assert.equal(a.blind.d.cfg.livingBlind, 2);
  assert.equal(a.lights.name, 'Lights off');
  assert.equal(a.lights.d.cfg.lighting.reader[2], false);
  assert.equal(a.lights.d.cfg.lighting.porch, undefined);
  assert.equal(a.hedge.d.pieces, original.pieces);
  assert.deepEqual(original, fresh());
  const lit = privacyOptions(lightScene(original, 'off', 'living'), 'parking', 1.17);
  assert.equal(lit.lights.name, 'Lights on');
  assert.equal(privacyOptions(a.hedge.d, 'parking').hedge.d.cfg.southHedge, 0);
  assert.equal(privacyOptions(a.blind.d, 'parking').blind.d.cfg.livingBlind, 0);
  const c = privacyOptions(original, 'drive', 0);
  assert.equal(c.blind.d.cfg.guestBlind, 2);
  assert.ok(!c.hedge);
  assert.equal(privacyOptions(original, 'upstairs').blind.d.cfg.studyBlind, 2);
  assert.ok(!privacyOptions(original, 'terrace').blind);
  assert.deepEqual(privacyOptions(original, 'pair'), {});
  for (const key of Object.keys(a)) assert.ok(validDesign(a[key].d));
});

test('The southern sightline can reach a specific sofa cushion, independently of the generic eye-level setting', async () => {
  const { sightline, lookAt } = await import('../../src/planner/sightlines.js');
  const { seatViews } = await import('../../src/planner/seats.js');
  const { sectionArt } = await import('../../src/ui/privacy-section.js');
  const d = fresh();
  for (const a of seatViews(d).filter((s) => s.piece === 'sofa')) {
    const line = sightline(d, 'parking', 1.65, 1.64, a.id);
    assert.deepEqual(line.target, [a.x, a.eye, a.z]);
    assert.deepEqual(lookAt(line, true).from, line.target);
    assert.equal(line.seat, a.id);
    if (a.id === 'sofa.right') {
      assert.equal(line.hit, 'Exterior wall');
      assert.match(sectionArt(line, false), /data-obstacle="Exterior wall"/);
    } else assert.equal(line.hit, null);
  }
  const shade = changeOption(d, 'livingBlind', 2);
  assert.equal(sightline(shade, 'parking', 1.65, 1.18, 'sofa.left').hit, 'Blind');
  assert.equal(sightline(shade, 'parking', 1.65, 1.18, 'sofa.right').reverseHit, 'Exterior wall');
  const raised = changeOption(d, 'southHedge', 3);
  assert.equal(sightline(raised, 'parking', 1.65, 1.18, 'sofa.left').hit, 'Hedge');
  const changed = changeOption(d, 'seating', 1);
  assert.notDeepEqual(
    sightline(changed, 'parking', 1.65, 1.18, 'sofa.left').target,
    sightline(d, 'parking', 1.65, 1.18, 'sofa.left').target,
  );
});

test('Observer positions follow the office, Zwift, daybed, extended Sweef and terrace seats in each layout', async () => {
  const { sightline, views, privacySeats } = await import('../../src/planner/sightlines.js');
  const { seatViews } = await import('../../src/planner/seats.js');
  const base = fresh();
  const extended = changeOption(changeOption(base, 'sofaModel', 1), 'sofaPull', 3);
  for (const d of [base, changeOption(base, 'cycleRoom', 1), changeOption(base, 'cycleRoom', 2), extended]) {
    for (const v of views) {
      const inRoom = seatViews(d).filter((a) => a.room === v.room);
      assert.deepEqual(
        privacySeats(d, v.id).map((a) => a.id),
        inRoom.map((a) => a.id),
      );
      for (const a of inRoom) {
        const l = sightline(d, v.id, 1.22, 1.18, a.id);
        close(l.target[0], a.x);
        close(l.target[1], a.eye - (v.deck ? 0.044 : 0));
        close(l.target[2], a.z);
        assert.ok(l.deck || (l.glazing.start > 0 && l.glazing.end < 1));
      }
    }
  }
  assert.deepEqual(privacySeats(base, 'avenue'), []);
  const gone = { ...base, pieces: base.pieces.filter((p) => p.id !== 'sofa') };
  assert.deepEqual(
    sightline(gone, 'parking', 1.65, 1.18, 'sofa.left').target,
    sightline(gone, 'parking').target,
  );
});

test('A saved privacy target can reference only a real seat in the observed room', async () => {
  const { validSpot } = await import('../../src/planner/storage.js');
  const { initialPlace, normalPlace } = await import('../../src/viewer/viewpoints.js');
  const d = fresh(),
    place = {
      ...initialPlace(),
      id: 'parking',
      reverse: true,
      seat: 'sofa.left',
      yaw: 1,
      pitch: 0.1,
      fov: 44,
    };
  const orbit = { x: 4, y: 1, z: 5, heading: 1, tilt: 0.5, scale: 1 };
  const spot = {
    room: 'living',
    mode: 'walk',
    time: 2,
    place,
    view: { orbit, eye: 1.5, fov: 57, body: { x: 5.5, z: 6, yaw: 3, pitch: 0.13 } },
  };
  assert.ok(validSpot(spot));
  assert.deepEqual(normalPlace({ ...place, target: [0, 0, 0] }), place);
  assert.deepEqual(cleanScene({ d, spot }).spot.place, place);
  for (const seat of ['mainDesk.desk0', 'sofa.unknown', '<fake>', null, {}, '']) {
    assert.equal(cleanScene({ d, spot: { ...spot, place: { ...place, seat } } }), null);
  }
  assert.equal(normalPlace({ ...place, id: 'pair' }), null);
  assert.equal(normalPlace({ ...place, id: 'all', distance: 55, x: 1, z: 8, pitch: 1 }), null);
});

test('The terrace screen uses the drawn boards, their gaps and the posts in both directions', async () => {
  const { sightline } = await import('../../src/planner/sightlines.js');
  const { terraceScreen } = await import('../../src/house/site.js');
  const d = fresh();
  const through = sightline(d, 'terrace', 1.22, 1.64);
  assert.equal(through.hit, null);
  assert.equal(through.reverseHit, null);
  assert.equal(through.screenGap, true);
  assert.equal(terraceScreen.length, 27);
  const blocked = sightline(d, 'terrace', 1.65, 1.18);
  assert.equal(blocked.hit, 'Slatted screen');
  assert.equal(blocked.reverseHit, 'Slatted screen');
  assert.equal(blocked.screenGap, false);
  const boards = blocked.spans.filter((s) => s.name === 'Slatted screen' && s.top - s.bottom < 0.07);
  assert.equal(boards.length, 24);
  assert.ok(boards.some((b) => Math.abs(b.top - 1.39) < 0.001));
  assert.equal(sightline(d, 'terrace', 1.65, 1.18, 'outSeat.left').screenGap, true);
  // Align a patio chair with the middle post. A ray in the gap between
  // boards still meets the solid timber, in both directions.
  const chair = d.pieces.find((p) => p.id === 'gardenSeat');
  const now = sightline(d, 'terrace', 1.65, 1.18, 'gardenSeat.centre');
  assert.ok(now.screenGap);
  chair.z += -2.16 + (0.34 * (chair.x + 2.67)) / 2.654 - now.target[2];
  const post = sightline(d, 'terrace', 1.65, 1.18, 'gardenSeat.centre');
  assert.equal(post.hit, 'Slatted screen');
  assert.equal(post.screenGap, false);
  assert.equal(post.reverseHit, 'Slatted screen');
});

test('The fixed living window leaves a clear angle to the reading chair while the frame catches the dining chair', async () => {
  const { sightline } = await import('../../src/planner/sightlines.js');
  const { windowFrame } = await import('../../src/ui/profile.js');
  const { sectionArt } = await import('../../src/ui/privacy-section.js');
  const chair = sightline(changeOption(fresh(), 'seating', 2), 'parking', 1.65, 1.18, 'chair.centre');
  assert.equal(chair.hit, null);
  assert.equal(chair.reverseHit, null);
  close(windowFrame('living').width, 0.064);
  close(windowFrame('bed').width, 0.083);
  assert.ok(windowFrame('living').fixed && !windowFrame('guest').fixed);
  const clipped = sightline(fresh(), 'table', 1.65, 1.18, 'dinner.chair0');
  assert.equal(clipped.hit, 'Window reveal');
  assert.equal(clipped.reverseHit, 'Window reveal');
  assert.match(sectionArt(clipped, false), /data-obstacle="Window reveal"/);
  assert.equal(sightline(fresh(), 'table', 1.65, 1.18, 'dinner.chair3').hit, null);
});

test('Curtain crossings are ordered behind the window and can differ from the first barrier outside', async () => {
  const { sightline } = await import('../../src/planner/sightlines.js');
  const { sectionArt } = await import('../../src/ui/privacy-section.js');
  const d = changeOption(fresh(), 'cycleRoom', 1);
  const a = sightline(d, 'drive', 1.65, 1.18, 'mainDesk.desk1');
  assert.equal(a.hit, null);
  const drapes = (room, source, target) => {
    assert.equal(room, 'guest');
    assert.deepEqual(source, a.source);
    assert.deepEqual(target, a.target);
    return [0.95, 0.934];
  };
  const b = sightline(d, 'drive', 1.65, 1.18, 'mainDesk.desk1', drapes);
  assert.equal(b.hit, 'Curtain');
  assert.equal(b.reverseHit, 'Curtain');
  close(b.fraction, 0.934);
  close(b.reverseFraction, 0.95);
  assert.match(sectionArt(b, false), /data-obstacle="Curtain"/);
  const c = sightline(changeOption(d, 'guestBlind', 2), 'drive', 1.65, 1.18, 'mainDesk.desk1', drapes);
  assert.equal(c.hit, 'Blind');
  assert.equal(c.reverseHit, 'Curtain');
});
