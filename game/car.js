// car.js — arcade car physics and per-car silhouette drawing.
// Each car reads apart at a glance: four body shapes, four colours.
// Written fresh for the full build; tuning values are the demo's proven ones.
'use strict';

const CAR_LENGTH = 46;
const CAR_WIDTH = 24;

// name, body colour, trim, silhouette, top speed (px/s), acceleration.
const CAR_SPECS = {
  komet:   { body: '#ffd21f', trim: '#111318', shape: 'wedge',   topSpeed: 560, accel: 430 },
  orca:    { body: '#2ec4b6', trim: '#0b2b28', shape: 'boxy',    topSpeed: 540, accel: 410 },
  pelikan: { body: '#9b5de5', trim: '#241239', shape: 'sleek',   topSpeed: 575, accel: 400 },
  tuna:    { body: '#f15a24', trim: '#3a1408', shape: 'compact', topSpeed: 525, accel: 450 },
};

function makeCar(specName, progress, lateralOffset) {
  const spec = CAR_SPECS[specName];
  const p = Track.pointAt(progress);
  const h = Track.headingAt(progress);
  const nx = -Math.sin(h);
  const ny = Math.cos(h);
  return {
    name: specName.toUpperCase(),
    specName,
    spec,
    x: p.x + nx * lateralOffset,
    y: p.y + ny * lateralOffset,
    angle: h,
    speed: 0,
    slip: 0,            // sideways angle while drifting
    drifting: false,
    offTrack: false,
    trackIndex: p.index,
    progress,           // unwrapped arc length travelled (lap counting base)
    lap: 1,
    checkpoints: 0,     // bitmask of LAP_CHECKPOINTS passed this lap
    finished: false,
    finishTime: 0,
    rumble: 0,          // visual shake while off the asphalt
  };
}

// One fixed physics step. drive = { throttle 0..1, brake 0..1, steer -1..1 }.
// boost = null, or { bonus: px/s added to top speed, steer: steering factor }.
function stepCar(car, drive, dt, effects, boost) {
  const spec = car.spec;
  const topSpeed = spec.topSpeed + (boost ? boost.bonus : 0);
  const steerFactor = boost ? boost.steer : 1;

  // Longitudinal: accelerate, brake, drag, off-track drag.
  if (drive.throttle > 0) car.speed += spec.accel * drive.throttle * dt;
  if (drive.brake > 0) car.speed -= 720 * drive.brake * dt;
  car.speed -= car.speed * 0.12 * dt;
  if (car.speed > topSpeed) car.speed = topSpeed;
  if (car.speed < 0) car.speed = Math.max(car.speed, -120);
  const near = Track.nearest(car.x, car.y);
  car.offTrack = near.dist > Track.halfWidth;
  if (car.offTrack && car.speed > 200) car.speed -= 260 * dt;

  // Steering: less bite at high speed, more at low speed. Nitro trims it
  // further (speed vs control is the nitro trade-off).
  const speedFactor = Math.min(1, Math.abs(car.speed) / 260);
  const authority = (4.6 - 2.2 * speedFactor) * steerFactor * dt;
  const steerInput = drive.steer * authority * Math.sign(car.speed || 1);
  car.angle += steerInput * (car.speed >= 0 ? 1 : -1);

  // Drift: hard steering at speed builds slip; slip bleeds a little speed
  // and throws smoke + skid marks through `effects`.
  const hardTurn = Math.abs(drive.steer) > 0.75 && Math.abs(car.speed) > 300;
  const targetSlip = hardTurn ? drive.steer * 0.38 : 0;
  car.slip += (targetSlip - car.slip) * Math.min(1, dt * (hardTurn ? 7 : 4));
  car.drifting = hardTurn && Math.abs(car.slip) > 0.12;
  if (car.drifting) {
    car.speed -= 26 * dt;
    if (effects) Effects.addDriftSmoke(effects, car);
  }

  // Move along the heading plus the slip direction.
  const moveAngle = car.angle + car.slip;
  car.x += Math.cos(moveAngle) * car.speed * dt;
  car.y += Math.sin(moveAngle) * car.speed * dt;
  car.rumble = car.offTrack && Math.abs(car.speed) > 60 ? 2.2 : 0;

  // Soft guardrail: a car that leaves the asphalt far behind is pulled back
  // toward the centreline instead of escaping into the harbour. No hard
  // walls — just enough to keep the race on the track.
  const far = Track.nearest(car.x, car.y);
  if (far.dist > Track.halfWidth + 40) {
    const cp = Track.points[far.index];
    car.x += (cp[0] - car.x) * 0.08;
    car.y += (cp[1] - car.y) * 0.08;
    if (car.speed > 260) car.speed = 260;
  }

  // Track progress. trackIndex ALWAYS follows the true nearest sample —
  // the AI steers from it, so freezing it freezes the car. Only the LAP
  // progress is clamped: a big arc jump (chord-cut corner, infield cut)
  // is ignored for lap counting, never for positioning.
  const now = Track.nearest(car.x, car.y);
  const prevBase = Track.distOf(car.trackIndex);
  car.trackIndex = now.index;
  let arcDelta = Track.distOf(now.index) - prevBase;
  const total = Track.totalLength;
  if (arcDelta > total / 2) arcDelta -= total;
  if (arcDelta < -total / 2) arcDelta += total;
  if (Math.abs(arcDelta) <= 120) car.progress += arcDelta;
}

function speedKmh(car) {
  return Math.round(Math.abs(car.speed) * 0.52);
}

// Draw one car at world position. Silhouette differs per spec:
// wedge = pointed nose + spoiler, boxy = flat van nose, sleek = long nose,
// compact = short round body. Windshield + headlights read as a car, not a
// blob, at 300 px.
function drawCar(ctx, car, scale) {
  const spec = car.spec;
  ctx.save();
  const jx = car.rumble ? (Math.random() - 0.5) * car.rumble : 0;
  const jy = car.rumble ? (Math.random() - 0.5) * car.rumble : 0;
  ctx.translate(car.x + jx, car.y + jy);
  ctx.rotate(car.angle + car.slip);
  // Overview shots (camera zoom < 0.5) draw cars 2.0x: at zoom 0.4 a
  // 46 px car is a 12 px dot — 2.0x makes it a readable car shape
  // without moving the track. Normal play (zoom 0.92–1.0) is untouched.
  if (scale && scale !== 1) ctx.scale(scale, scale);
  // Soft shadow under the car.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(2, 4, CAR_LENGTH * 0.55, CAR_WIDTH * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  ctx.fillStyle = spec.body;
  ctx.strokeStyle = spec.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (spec.shape === 'wedge') {
    ctx.moveTo(CAR_LENGTH / 2, 0);
    ctx.lineTo(CAR_LENGTH * 0.28, -CAR_WIDTH / 2);
    ctx.lineTo(-CAR_LENGTH * 0.38, -CAR_WIDTH / 2);
    ctx.lineTo(-CAR_LENGTH / 2, -CAR_WIDTH * 0.32);
    ctx.lineTo(-CAR_LENGTH / 2, CAR_WIDTH * 0.32);
    ctx.lineTo(-CAR_LENGTH * 0.38, CAR_WIDTH / 2);
    ctx.lineTo(CAR_LENGTH * 0.28, CAR_WIDTH / 2);
  } else if (spec.shape === 'boxy') {
    ctx.rect(-CAR_LENGTH / 2, -CAR_WIDTH / 2, CAR_LENGTH, CAR_WIDTH);
  } else if (spec.shape === 'sleek') {
    ctx.moveTo(CAR_LENGTH / 2, 0);
    ctx.quadraticCurveTo(CAR_LENGTH * 0.2, -CAR_WIDTH * 0.62, -CAR_LENGTH * 0.3, -CAR_WIDTH * 0.42);
    ctx.lineTo(-CAR_LENGTH / 2, -CAR_WIDTH * 0.3);
    ctx.lineTo(-CAR_LENGTH / 2, CAR_WIDTH * 0.3);
    ctx.lineTo(-CAR_LENGTH * 0.3, CAR_WIDTH * 0.42);
    ctx.quadraticCurveTo(CAR_LENGTH * 0.2, CAR_WIDTH * 0.62, CAR_LENGTH / 2, 0);
  } else { // compact
    ctx.moveTo(CAR_LENGTH * 0.42, 0);
    ctx.quadraticCurveTo(CAR_LENGTH * 0.1, -CAR_WIDTH * 0.58, -CAR_LENGTH * 0.32, -CAR_WIDTH * 0.4);
    ctx.quadraticCurveTo(-CAR_LENGTH * 0.48, 0, -CAR_LENGTH * 0.32, CAR_WIDTH * 0.4);
    ctx.quadraticCurveTo(CAR_LENGTH * 0.1, CAR_WIDTH * 0.58, CAR_LENGTH * 0.42, 0);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Windshield + roof stripe.
  ctx.fillStyle = 'rgba(10,18,28,0.85)';
  if (spec.shape === 'wedge') {
    ctx.beginPath();
    ctx.moveTo(CAR_LENGTH * 0.3, -7);
    ctx.lineTo(CAR_LENGTH * 0.05, -8);
    ctx.lineTo(-CAR_LENGTH * 0.05, -8);
    ctx.lineTo(-CAR_LENGTH * 0.12, -7);
    ctx.lineTo(-CAR_LENGTH * 0.12, 7);
    ctx.lineTo(-CAR_LENGTH * 0.05, 8);
    ctx.lineTo(CAR_LENGTH * 0.05, 8);
    ctx.lineTo(CAR_LENGTH * 0.3, 7);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillRect(-CAR_LENGTH * 0.08, -CAR_WIDTH * 0.36, CAR_LENGTH * 0.3, CAR_WIDTH * 0.72);
  }
  // Headlights.
  ctx.fillStyle = '#fff6c9';
  ctx.fillRect(CAR_LENGTH / 2 - 3, -CAR_WIDTH / 2 + 3, 3, 5);
  ctx.fillRect(CAR_LENGTH / 2 - 3, CAR_WIDTH / 2 - 8, 3, 5);
  // Spoiler for the wedge, roof rack for the boxy van.
  if (spec.shape === 'wedge') {
    ctx.fillStyle = spec.trim;
    ctx.fillRect(-CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2 - 2, 4, CAR_WIDTH + 4);
  } else if (spec.shape === 'boxy') {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(-CAR_LENGTH * 0.3, -CAR_WIDTH * 0.3, CAR_LENGTH * 0.45, 3);
  }
  ctx.restore();
}
