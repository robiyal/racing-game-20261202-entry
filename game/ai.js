// ai.js — rival drivers, the screenshot autopilot and the time-trial ghost.
// Every driver follows the centreline with a look-ahead point and brakes
// early for corners; each has its own pace and racing-line offset so the
// field stays close instead of spreading into a parade.
// Written fresh for the full build; tuning values are the demo's proven ones.
'use strict';

// Target speed from the sharpest curvature ahead: brake BEFORE the corner,
// not in it. 900 px/s^2 is the lateral grip budget.
function cornerSpeed(curvature, topSpeed) {
  if (curvature < 0.0004) return topSpeed;
  return Math.min(topSpeed, Math.sqrt(900 / curvature));
}

// Drive input for a car chasing a point `lookAhead` px down the track.
// Look-ahead grows with speed so the car turns early and does not overshoot.
// NOTE: the base distance is the car's TRUE nearest-sample position
// (Track.distOf of trackIndex), NOT its lap progress: cutting a corner
// chord makes lap progress lag the car, and steering from the lagging
// value aims at a point behind the car and spins it around.
function steerToward(car, lookAhead, lateralOffset, aggression) {
  const base = Track.distOf(car.trackIndex);
  const aheadDist = lookAhead + Math.abs(car.speed) * 0.35;
  const ahead = Track.pointAt(base + aheadDist);
  const h = Track.headingAt(base + aheadDist);
  const nx = -Math.sin(h);
  const ny = Math.cos(h);
  const tx = ahead.x + nx * lateralOffset;
  const ty = ahead.y + ny * lateralOffset;
  const dx = tx - car.x;
  const dy = ty - car.y;
  let want = Math.atan2(dy, dx) - car.angle;
  while (want > Math.PI) want -= 2 * Math.PI;
  while (want < -Math.PI) want += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, want * 1.4));

  // Look further ahead for the braking point.
  const curv = Math.max(
    Track.curveAt(base, 180),
    Track.curveAt(base, 320),
    Track.curveAt(base, 500)
  );
  let target = cornerSpeed(curv, car.spec.topSpeed) * aggression;
  if (Math.abs(want) > 1.9) target = Math.min(target, 180);
  const throttle = car.speed < target ? 1 : 0;
  const brake = car.speed > target + 40 ? 1 : 0;
  return { throttle, brake, steer };
}

const RIVAL_PROFILES = [
  { spec: 'orca',    offset: -34, aggression: 0.96 },
  { spec: 'pelikan', offset: 30,  aggression: 1.00 },
  { spec: 'tuna',    offset: 0,   aggression: 0.94 },
];

function makeRivals() {
  const total = Track.totalLength;
  return RIVAL_PROFILES.map((p, i) => {
    const car = makeCar(p.spec, total - 150 - i * 46, p.offset);
    car.profile = p;
    return car;
  });
}

function stepRival(rival, dt, effects, playerProgress) {
  // Light rubber-banding: a rival far behind the player gains a little
  // pace, one far ahead loses a little, so the field stays close.
  let aggression = rival.profile.aggression;
  const gap = playerProgress - rival.progress;
  if (gap > 700) aggression += 0.05;
  if (gap < -700) aggression -= 0.04;
  // T6 LABUH is the tightest hairpin: rivals ease off there instead of
  // cutting the chord and going off-track for a frame or two.
  const nearT6 = Math.abs(((Track.distOf(rival.trackIndex) / Track.totalLength) % 1) - 0.88) < 0.04;
  if (nearT6) aggression *= 0.9;
  const drive = steerToward(rival, 230, rival.profile.offset, aggression);
  stepCar(rival, drive, dt, effects, null);
}

// The autopilot drives the player car the same way, harder, so screenshots
// show the car at racing speed mid-corner without input.
function autopilotDrive(player) {
  return steerToward(player, 230, -12, 1.02);
}

// ---- time-trial ghost ----
// A ghost is a recorded lap: car positions sampled 10 times a second, with
// the lap time it set. In time trial the ghost replays alongside the player.
function makeGhostRecorder() {
  return { samples: [], t: 0 };
}

function ghostRecord(recorder, car, dt) {
  recorder.t += dt;
  if (recorder.t >= 0.1) {
    // Keep the remainder, don't zero it: with dt = 1/60, six steps sum
    // to 0.099999... < 0.1, so zeroing sampled every 7th step (8.6 Hz)
    // and the ghost replayed ~15% fast. Subtracting keeps true 10 Hz.
    recorder.t -= 0.1;
    recorder.samples.push({ x: car.x, y: car.y, a: car.angle, slip: car.slip });
  }
}

function ghostAt(ghost, raceTime) {
  if (!ghost || ghost.samples.length === 0) return null;
  const i = Math.min(ghost.samples.length - 1, Math.floor(raceTime / 0.1));
  return ghost.samples[i];
}

function drawGhost(ctx, sample, spec) {
  if (!sample) return;
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.translate(sample.x, sample.y);
  ctx.rotate(sample.a + (sample.slip || 0));
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = spec.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(23, 0);
  ctx.lineTo(13, -12);
  ctx.lineTo(-17, -12);
  ctx.lineTo(-23, -8);
  ctx.lineTo(-23, 8);
  ctx.lineTo(-17, 12);
  ctx.lineTo(13, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
