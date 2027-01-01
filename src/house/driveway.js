import { PI, clamp, superb as car } from './site.js';

// The road turns south beyond the driveway. Integrate the tangent of
// the rear axle, easing into and out of each arc so that steering is
// continuous and the body swings clear of the hedge before the bend.
const axle = car.wheelbase - car.frontAxle;
function makeTrack(start, peak, first, last, ramp) {
  const n = 288,
    span = first + last,
    step = span / n,
    track = [[0, 0]];
  function turn(d) {
    const rising = d < first,
      half = rising ? first : last,
      r = half * ramp;
    const u = rising ? d : span - d,
      v = half - u,
      k = peak / (half - r);
    const angle = k * (u < r ? (u * u) / (2 * r) : v < r ? half - r - (v * v) / (2 * r) : u - r * 0.5);
    return [angle, k * Math.min(1, u / r, v / r) * (rising ? 1 : -1)];
  }
  for (let i = 0; i < n; i++) {
    const [a] = turn((i + 0.5) * step),
      [x, z] = track[i];
    track.push([x + step * Math.sin(a), z + step * Math.cos(a)]);
  }
  return (distance) => {
    const d = clamp(distance - start, 0, span),
      i = Math.min(n - 1, Math.floor(d / step));
    const f = d / step - i,
      [x, z] = track[i],
      [X, Z] = track[i + 1];
    const [angle, bend] = turn(d);
    return { x: x + (X - x) * f, z: z + (Z - z) * f - d, angle, bend };
  };
}
// In reverse, start a gentler arc earlier to keep the front bumper off
// the footpath while the rear wheels clear the inside kerb.
const out = makeTrack(2.07, 0.931, 5.575, 5.575, 0.086);
const backing = makeTrack(0.03, 0.744, 9.69, 4.36, 0.039);
// The cutaway stops at the property line, before the street camera.
export const travel = 14.45,
  plotTravel = 4.42;
export function streetFade(mode, distance) {
  if (mode === 'walk') return 0;
  const [begin, end] = mode === 'doll' ? [0.22, plotTravel - 0.1] : [6.39, travel - 0.1];
  const t = clamp((distance - begin) / (end - begin), 0, 1);
  return t * t * (3 - 2 * t);
}
export function motionAt(distance, facing) {
  const reverse = facing === 2,
    dir = reverse ? -1 : 1;
  const { x, z, angle, bend } = (reverse ? backing : out)(distance),
    heading = angle + (reverse ? PI : 0);
  const rearX = car.x + x,
    rearZ = car.z + distance - dir * axle + z;
  const curvature = dir * bend;
  const wheelAngle = (side) =>
    Math.atan2(car.wheelbase * curvature, 1 - side * 0.5 * car.frontTrack * curvature);
  return {
    x: rearX + Math.sin(heading) * axle,
    z: rearZ + Math.cos(heading) * axle,
    heading,
    curvature,
    wheelAngle,
    stretch: 1,
  };
}
export function drivingThrough(x, z) {
  for (const facing of [1, 2])
    for (let i = 0; i <= 52; i++) {
      const p = motionAt((travel * i) / 52, facing),
        s = Math.sin(p.heading),
        c = Math.cos(p.heading);
      const u = x - p.x,
        v = z - p.z;
      if (
        Math.abs(u * c - v * s) < car.mirrorWidth * 0.5 + 0.28 &&
        Math.abs(u * s + v * c) < car.length * 0.5 + 0.32
      )
        return true;
    }
  return false;
}
const fade = (old, value, dt, rate) => {
  const change = value - old;
  return Math.abs(change) < 0.004 ? value : old + change * (1 - Math.exp(-dt * rate));
};
export function parkingMotion(park, lights, evening = false) {
  let limit = travel;
  let facing = park || 1,
    distance = park ? 0 : limit,
    speed = 0,
    roll = 0,
    delay = 0,
    hold = 0,
    dip = 0;
  let head = 0,
    running = 0,
    red = 0,
    brake = 0,
    reverse = 0;
  const outside = () => !park || park !== facing;
  function reset() {
    facing = park || facing;
    distance = park ? 0 : limit;
    speed = delay = hold = dip = roll = 0;
    shine(0, true);
  }
  function shine(dt, now = false) {
    const moving = (distance > 0 && distance < limit) || (outside() && distance < limit) || hold > 0;
    const on = !!(lights === 1 || (lights === 0 && (moving || evening)));
    const backwards = (facing === 2 ? -1 : 1) * (Math.abs(speed) > 0.05 ? speed : outside() ? 1 : -1) < 0;
    const decel = (speed < -0.03 && distance < 4.48) || speed * (outside() ? 1 : -1) < -0.04;
    const target = [
      +on,
      +on,
      +on,
      +((decel || hold > 0.28 || delay > 0.01) && lights !== 2),
      +(moving && backwards && lights !== 2 && hold <= 0),
    ];
    [head, running, red, brake, reverse] = target.map((v, i) =>
      now ? v : fade([head, running, red, brake, reverse][i], v, dt, [12, 21, 15, 23, 20][i]),
    );
    return [head, running, red, brake, reverse].some((v, i) => v !== target[i]);
  }
  function choose(next, light, dark, animate = true, cutaway = false) {
    const end = cutaway ? plotTravel : travel;
    if (limit !== end) {
      limit = end;
      animate = false;
    }
    if (animate && next !== park) {
      if (!park && next && distance === limit) {
        facing = next;
        speed = -(facing === 1 ? 4.65 : 4.9);
      }
      if (park && distance === 0 && next !== facing) delay = 0.32;
      hold = 0;
    }
    park = next;
    lights = light;
    evening = dark;
    if (!animate) reset();
  }
  function tick(dt) {
    if (distance === limit && !park) return false;
    delay = Math.max(0, delay - dt);
    hold = Math.max(0, hold - dt);
    let accel = 0;
    if (delay <= 0 && (outside() || distance > 0)) {
      // Continuous velocity when the driver changes a choice mid-manoeuvre.
      const target = outside()
        ? facing === 1
          ? 4.7
          : 3.88
        : -Math.min(facing === 1 ? 4.65 : 4.9, Math.sqrt(5.1 * distance));
      const a = speed * target < 0 ? 4.0 : outside() ? 2.82 : 2.67;
      const before = speed,
        prior = distance;
      speed += clamp(target - speed, -a * dt, a * dt);
      distance = clamp(distance + 0.5 * dt * (before + speed), 0, limit);
      accel = (speed - before) / dt;
      roll +=
        ((distance - prior) * (facing === 1 ? 1 : -1) * motionAt((prior + distance) * 0.5, facing).stretch) /
        0.332;
      if (distance >= limit) {
        // Change direction only when the vehicle is out of sight.
        speed = 0;
        if (park) {
          facing = park;
          speed = -(facing === 1 ? 4.65 : 4.9);
        }
      } else if (distance === 0) {
        if (!outside()) hold = 0.76;
        speed = 0;
      }
    }
    dip = fade(dip, (facing === 1 ? -1 : 1) * accel * 0.0026, dt, 11);
    const fading = shine(dt);
    return distance < limit
      ? distance > 0 || delay > 0 || outside() || hold > 0 || fading || dip !== 0
      : !!park;
  }
  reset();
  return {
    choose,
    tick,
    reset,
    get pose() {
      return {
        ...motionAt(distance, facing),
        roll,
        speed,
        distance,
        dip,
        head,
        running,
        red,
        brake,
        reverse,
        park,
        facing,
        visible: distance < limit,
      };
    },
  };
}
