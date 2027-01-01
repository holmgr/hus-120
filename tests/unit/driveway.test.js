import test from 'node:test';
import assert from 'node:assert/strict';
import { onRoad } from '../../src/house/neighbourhood.js';
import {
  drivingThrough,
  travel,
  plotTravel,
  streetFade,
  motionAt,
  parkingMotion,
} from '../../src/house/driveway.js';
import { superb as car, southHedge } from '../../src/house/site.js';

const advance = (motion, seconds, hz = 100) => {
  let awake;
  for (let n = 0; n < Math.round(seconds * hz); n++) awake = motion.tick(1 / hz);
  return awake;
};
test('Steering follows the junction and the entire body clears the hedge and entry viewpoints', () => {
  const edge = southHedge[0][0];
  for (const direction of [1, 2]) {
    for (let i = 0; i < 512; i++) {
      const m = motionAt((travel * i) / 512, direction);
      assert.ok(Math.max(Math.abs(m.wheelAngle(1)), Math.abs(m.wheelAngle(-1))) < 0.62);
      const c = Math.cos(m.heading),
        s = Math.sin(m.heading);
      for (const longitudinal of [-car.length / 2, 0, car.length / 2]) {
        for (const lateral of [-car.mirrorWidth / 2, car.mirrorWidth / 2]) {
          const x = m.x + lateral * c + longitudinal * s,
            z = m.z + longitudinal * c - lateral * s;
          if (z <= 17.21) assert.ok(x < edge - 0.1 && x > 3.85);
          assert.ok(x > 2.26 + 0.2);
        }
      }
    }
  }
});
test('The camera moves out of the revised turn and keeps the safe street viewpoints', () => {
  for (const [x, z] of [
    [8.615, 20.85],
    [5.483, 22.17],
    [5.475, 14.675],
  ])
    assert.equal(drivingThrough(x, z), true);
  for (const [x, z] of [
    [2.14, 21.64],
    [2.26, 20.87],
    [10.683, 20.232],
  ])
    assert.equal(drivingThrough(x, z), false);
});
test('Driving out, returning in reverse and pressing the brake converge to the selected parking spot', () => {
  const m = parkingMotion(1, 0);
  assert.equal(m.pose.head, 0);
  m.choose(0, 0, false);
  advance(m, 0.23);
  assert.equal(m.pose.distance, 0);
  assert.ok(m.pose.head > 0.9);
  advance(m, 1.5);
  assert.ok(m.pose.speed > 0 && m.pose.roll > 0 && m.pose.reverse === 0);
  assert.equal(advance(m, 3), false);
  assert.equal(m.pose.visible, false);
  m.choose(1, 0, false);
  advance(m, 1);
  assert.ok(m.pose.speed < 0 && m.pose.reverse > 0.99);
  advance(m, 1.52);
  assert.ok(m.pose.brake > 0.75);
  assert.equal(advance(m, 3), false);
  assert.equal(m.pose.distance, 0);
  assert.equal(m.pose.x, car.x);
  assert.equal(m.pose.z, car.z);
  assert.equal(m.pose.head, 0);
  assert.equal(m.pose.brake, 0);
  assert.equal(m.pose.reverse, 0);
});
test('Nose in reverses out, rapid changes remain continuous, explicit lights override automatic mode', () => {
  const m = parkingMotion(2, 0, true);
  assert.equal(m.pose.head, 1);
  m.choose(0, 0, true);
  advance(m, 1.5);
  assert.ok(m.pose.reverse > 0.98 && m.pose.roll < 0);
  const old = m.pose;
  m.choose(2, 0, true);
  m.tick(0.01);
  assert.ok(Math.abs(old.speed - m.pose.speed) < 0.05 && m.pose.distance > old.distance);
  assert.equal(advance(m, 7), false);
  assert.equal(m.pose.facing, 2);
  assert.equal(m.pose.distance, 0);
  m.choose(1, 2, true);
  advance(m, 1);
  assert.equal(m.pose.head, 0);
  advance(m, 8);
  assert.equal(m.pose.facing, 1);
  assert.equal(m.pose.distance, 0);
  m.choose(1, 1, false);
  advance(m, 1);
  assert.equal(m.pose.head, 1);
  m.choose(0, 0, false, false);
  assert.equal(m.pose.visible, false);
  m.choose(2, 0, true, false);
  assert.equal(m.pose.distance, 0);
  assert.equal(m.pose.head, 1);
});
test('Repeated parking changes converge at slow and fast frame rates', () => {
  for (const hz of [18, 30, 60, 120]) {
    const m = parkingMotion(1, 0);
    for (const next of [0, 2, 1, 2, 0, 1, 0, 2]) {
      m.choose(next, 0, false);
      advance(m, 0.78, hz);
    }
    assert.equal(advance(m, 10, hz), false);
    assert.equal(m.pose.facing, 2);
    assert.equal(m.pose.distance, 0);
  }
});

test('The car clears the cutaway before turning around and resets safely between views', () => {
  const m = parkingMotion(1, 0);
  m.choose(1, 0, false, false, true);
  m.choose(2, 0, false, true, true);
  let turned = false;
  for (let i = 0; i < 450; i++) {
    const prev = m.pose;
    m.tick(0.02);
    if (prev.facing !== m.pose.facing) {
      assert.equal(streetFade('doll', prev.distance), 1);
      assert.equal(streetFade('doll', m.pose.distance), 1);
      turned = true;
    }
  }
  assert.ok(turned);
  assert.equal(m.pose.facing, 2);
  assert.equal(m.pose.distance, 0);
  m.choose(0, 0, false, true, true);
  assert.equal(advance(m, 2.4), false);
  assert.equal(m.pose.distance, plotTravel);
  assert.equal(m.pose.visible, false);
  m.choose(0, 0, false, false, false);
  assert.equal(m.pose.distance, travel);
  assert.equal(m.pose.visible, false);
  m.choose(1, 0, false, true, false);
  assert.equal(advance(m, 6), false);
  assert.equal(m.pose.distance, 0);
});
test('Overview fades are smooth, one-way and confined to the edges of each scene', () => {
  for (const [mode, end] of [
    ['doll', plotTravel],
    ['exterior', travel],
  ]) {
    assert.equal(streetFade(mode, 0), 0);
    assert.equal(streetFade(mode, end), 1);
    let prior = 0;
    for (let i = 0; i <= 200; i++) {
      const d = (end * i) / 200,
        f = streetFade(mode, d);
      assert.ok(f >= prior && f - prior < 0.03);
      assert.equal(streetFade('walk', d), 0);
      prior = f;
    }
  }
  assert.equal(streetFade('exterior', plotTravel), 0);
});

test('The manoeuvre follows the surveyed street around the inner kerb in either direction', () => {
  for (const direction of [1, 2]) {
    for (let i = 0; i <= 480; i++) {
      const m = motionAt((travel * i) / 480, direction);
      const c = Math.cos(m.heading),
        s = Math.sin(m.heading);
      for (const longitudinal of [-car.length / 2, 0, car.length / 2]) {
        for (const lateral of [-car.width / 2, car.width / 2]) {
          const x = m.x + lateral * c + longitudinal * s,
            z = m.z + longitudinal * c - lateral * s;
          if (z > 17.23)
            assert.ok(onRoad(x, z), 'Leaves the road near ' + x.toFixed(2) + ', ' + z.toFixed(2));
          else assert.ok(x < 7.04 && x > 3.9);
        }
      }
    }
    const last = motionAt(travel, direction);
    assert.ok(last.z > 26.7 && last.x > 9.6 && last.x < 11.3);
    assert.ok(Math.abs(Math.sin(last.heading)) < 0.085);
  }
});
