import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {
  fresh,
  conflict,
  changeOption,
  validDesign,
  roomVersion,
  withMeasurements,
} from '../../src/planner/design.js';
import { withDesignDefaults, cleanScene } from '../../src/planner/storage.js';
import { offerMove, turnFrom, pieceFinishes, wallAt } from '../../src/planner/arrange.js';
import { tagPart, partAt, previewPiece } from '../../src/viewer/pick-geometry.js';

const plan = () => ({ ...fresh(3), pieces: [] });
const chair = { id: 'a', k: 'chair', r: 'study', w: 0.8, d: 0.8, x: 0.487, z: 8.55, a: 0 };
test('Snapping respects wall faces and a measured partition, leaving room for the skirting', () => {
  const d = plan(),
    p = offerMove(chair, d, true);
  assert.equal(p.piece.x, 0.435);
  assert.ok(p.guides.some((g) => g.kind === 'wall' && g.axis === 'x'));
  assert.equal(p.piece.z, 8.55);
  assert.equal(offerMove(chair, d, false).piece.x, 0.487);
  const measured = withMeasurements(d, { study: 2320 });
  assert.equal(offerMove({ ...chair, x: 1.877, z: 9.33 }, measured, true).piece.x, 1.885);
  const side = offerMove({ ...chair, x: 0.54, w: 1, d: 0.95, a: 90 }, d, true);
  assert.equal(side.piece.x, 0.51);
});
test('Alignment uses nearby centres and edges, preserves space between objects and never snaps into an obstacle', () => {
  const d = plan();
  d.pieces.push({ ...chair, id: 'b', x: 1.23, z: 8.38 });
  const centre = offerMove({ ...chair, x: 1.265, z: 9.45 }, d, true);
  assert.equal(centre.piece.x, 1.23);
  assert.equal(centre.guides[0].kind, 'centre');
  const edge = offerMove({ ...chair, x: 1.061, z: 9.54, w: 0.42 }, d, true);
  assert.equal(edge.piece.x, 1.04);
  assert.equal(edge.guides[0].kind, 'edge');
  const joined = offerMove({ ...chair, x: 1.252, z: 9.17 }, d, true);
  assert.equal(joined.piece.z, 9.215);
  assert.equal(conflict(joined.piece, d), '');
  const blocked = offerMove({ ...chair, x: 1.23, z: 8.4 }, d, true);
  assert.ok(blocked.reason);
  const door = offerMove({ ...chair, x: 2.315, z: 8.15 }, d, true);
  assert.ok(door.reason);
});
test('Rotation can cross north, snap in 15 degree increments or turn freely', () => {
  assert.equal(turnFrom(355, 0.216, true), 0);
  assert.equal(turnFrom(355, 0.216, false), 7);
  assert.equal(turnFrom(0, -Math.PI / 2, true), 270);
  assert.equal(turnFrom(270, 2 * Math.PI - 0.03, true), 270);
});
test('Feature-wall picking follows the active layout, including painted walls and changed dimensions', () => {
  const a = fresh(3);
  assert.equal(wallAt(a.cfg, { x: 4.599, z: 6.25, y: 1.43 }), 'tv');
  const b = withMeasurements(changeOption(changeOption(a, 'seating', 1), 'tv', 0), { guest: 2260 });
  assert.equal(wallAt(b.cfg, { x: 4.599, z: 6.25, y: 1.43 }), null);
  assert.equal(wallAt(b.cfg, { x: 6.34, z: 8.547, y: 1.44 }), 'tv');
  assert.equal(wallAt(b.cfg, { x: 6.34, z: 8.646, y: 1.45 }), 'guestPanel');
  assert.equal(wallAt(b.cfg, { x: 0, z: 1.55, y: 1.1 }), 'head');
  assert.equal(wallAt(b.cfg, { x: 0, z: 9, y: 1.8 }), 'studyWall');
  assert.equal(wallAt(b.cfg, { x: 4.49, z: 9.3, y: 1.24 }), 'hallPanel');
  assert.equal(wallAt(b.cfg, { x: 3, z: 2, y: 0 }), null);
  assert.deepEqual(
    pieceFinishes(
      a.pieces.find((v) => v.id === 'sofa'),
      a.cfg,
    ).slice(0, 2),
    ['upholstery', 'accents'],
  );
  assert.ok(
    pieceFinishes(
      a.pieces.find((v) => v.id === 'books'),
      a.cfg,
    ).includes('shelfFinish'),
  );
});
test('A whole-house floor tone survives shared saves but stays put when borrowing a single room', () => {
  const a = fresh(3);
  delete a.cfg.floorTone;
  assert.equal(withDesignDefaults(a).cfg.floorTone, 0);
  const b = changeOption(fresh(3), 'floorTone', 2);
  assert.equal(cleanScene({ d: b }).d.cfg.floorTone, 2);
  assert.equal(roomVersion(b, fresh(3), 'living').cfg.floorTone, 2);
  assert.equal(validDesign(changeOption(b, 'floorTone', 100)), false);
});
test('Batched picking identifies real triangles and moving a preview affects only one piece, then restores every buffer', () => {
  const g = new T.BufferGeometry();
  const positions = new Float32Array([
    0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 2, 0, 1, 2, 0, 0, 2, 1,
  ]);
  g.setAttribute('position', new T.BufferAttribute(positions.slice(), 3));
  g.setAttribute(
    'normal',
    new T.BufferAttribute(
      new Float32Array([1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 1, 0, 0]),
      3,
    ),
  );
  g.setIndex([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  const root = new T.Group(),
    mesh = new T.Mesh(g, new T.MeshBasicMaterial());
  root.add(mesh);
  const b = new T.Group();
  b.userData.pick = 'p:b';
  const a = new T.Group();
  a.userData.pick = 'p:a';
  tagPart(g, a, 0, 3, 0, 3);
  tagPart(g, b, 3, 6, 3, 6);
  tagPart(g, a, 6, 9, 6, 9);
  assert.equal(partAt({ object: mesh, faceIndex: 0 }), 'p:a');
  assert.equal(partAt({ object: mesh, faceIndex: 1 }), 'p:b');
  assert.equal(partAt({ object: mesh, faceIndex: 2 }), 'p:a');
  const before = { id: 'b', x: 0, z: 0, a: 0 },
    preview = previewPiece(root, before);
  preview.move({ ...before, x: 3, z: 4, a: 90 });
  assert.deepEqual([...g.attributes.position.array.slice(9, 18)], [3, 1, 4, 3, 1, 3, 4, 1, 4]);
  assert.deepEqual([...g.attributes.position.array.slice(18)], [...positions.slice(18)]);
  assert.equal(g.attributes.normal.getX(3), 1);
  preview.move({ ...before, x: 2, z: 1, a: 180 });
  assert.equal(g.attributes.position.getX(4), 1);
  preview.restore();
  assert.deepEqual(g.attributes.position.array, positions);
  assert.equal(g.attributes.normal.getZ(3), 1);
  assert.equal(mesh.frustumCulled, true);
});
