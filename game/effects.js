// effects.js — juice: drift smoke, skid marks, speed lines, screen shake,
// nitro exhaust flames and dock-edge water sparkle. All procedural, no
// images. Written fresh for the full build.
'use strict';

function createEffects() {
  return {
    smoke: [],      // {x,y,vx,vy,life,maxLife,size}
    skidMarks: [],  // {x1,y1,x2,y2,life}
    flames: [],     // {x,y,vx,vy,life,maxLife,size}
    shake: 0,
    prevRear: new Map(), // car name -> last rear axle point
  };
}

function addDriftSmoke(effects, car) {
  // Smoke from the rear axle, opposite the drift direction.
  const backX = car.x - Math.cos(car.angle) * 18;
  const backY = car.y - Math.sin(car.angle) * 18;
  effects.smoke.push({
    x: backX + (Math.random() - 0.5) * 14,
    y: backY + (Math.random() - 0.5) * 14,
    vx: (Math.random() - 0.5) * 30 - Math.cos(car.angle) * 40,
    vy: (Math.random() - 0.5) * 30 - Math.sin(car.angle) * 40,
    life: 0.7, maxLife: 0.7, size: 6 + Math.random() * 6,
  });
  // Skid mark segment from the last rear position.
  const prev = effects.prevRear.get(car.name);
  if (prev) {
    effects.skidMarks.push({ x1: prev.x, y1: prev.y, x2: backX, y2: backY, life: 1.4 });
    if (effects.skidMarks.length > 220) effects.skidMarks.shift();
  }
  effects.prevRear.set(car.name, { x: backX, y: backY });
}

function addNitroFlame(effects, car) {
  const backX = car.x - Math.cos(car.angle) * 24;
  const backY = car.y - Math.sin(car.angle) * 24;
  effects.flames.push({
    x: backX + (Math.random() - 0.5) * 8,
    y: backY + (Math.random() - 0.5) * 8,
    vx: -Math.cos(car.angle) * 220 + (Math.random() - 0.5) * 40,
    vy: -Math.sin(car.angle) * 220 + (Math.random() - 0.5) * 40,
    life: 0.28, maxLife: 0.28, size: 7 + Math.random() * 5,
  });
}

function updateEffects(effects, dt, playerSpeed) {
  for (let i = effects.smoke.length - 1; i >= 0; i--) {
    const s = effects.smoke[i];
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.size += 26 * dt;
    if (s.life <= 0) effects.smoke.splice(i, 1);
  }
  for (let i = effects.flames.length - 1; i >= 0; i--) {
    const f = effects.flames[i];
    f.life -= dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.size += 30 * dt;
    if (f.life <= 0) effects.flames.splice(i, 1);
  }
  for (let i = effects.skidMarks.length - 1; i >= 0; i--) {
    effects.skidMarks[i].life -= dt;
    if (effects.skidMarks[i].life <= 0) effects.skidMarks.splice(i, 1);
  }
  // Shake grows with speed and off-track rumble, decays every frame.
  const target = Math.min(5, Math.abs(playerSpeed) / 160);
  effects.shake = Math.max(0, effects.shake - dt * 14);
  effects.shake = Math.max(effects.shake, target * 0.35);
}

function drawSkidMarks(ctx, effects) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const m of effects.skidMarks) {
    ctx.strokeStyle = 'rgba(8,8,10,' + Math.min(0.55, m.life * 0.25) + ')';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSmoke(ctx, effects) {
  ctx.save();
  for (const s of effects.smoke) {
    const a = Math.max(0, (s.life / s.maxLife) * 0.32);
    ctx.fillStyle = 'rgba(210,215,225,' + a.toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const f of effects.flames) {
    const a = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = 'rgba(255,' + Math.round(140 + 60 * a) + ',40,' + a.toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Speed streaks at the screen edges, only when the car is really moving.
function drawSpeedLines(ctx, width, height, speedKmhValue) {
  if (speedKmhValue < 150) return;
  const strength = Math.min(1, (speedKmhValue - 150) / 130);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 * strength).toFixed(3) + ')';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const edge = i % 2 === 0 ? 0 : 1;
    const y = ((i * 137 + 53) % height);
    const len = 40 + ((i * 61) % 70);
    const x = edge === 0 ? 8 + (i % 3) * 22 : width - 8 - (i % 3) * 22;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (edge === 0 ? len : -len), y + len * 0.12);
    ctx.stroke();
  }
  ctx.restore();
}

// Water sparkle near the dock edge: fixed glints that shimmer with time.
function drawWaterSparkle(ctx, time) {
  ctx.save();
  for (let i = 0; i < 24; i++) {
    const x = 260 + ((i * 173) % 2100);
    const y = 1640 + ((i * 61) % 120);
    const tw = 0.5 + 0.5 * Math.sin(time * 2.2 + i * 1.7);
    ctx.fillStyle = 'rgba(140,210,235,' + (0.10 + 0.22 * tw).toFixed(3) + ')';
    ctx.fillRect(x, y, 26, 3);
  }
  ctx.restore();
}

const Effects = {
  create: createEffects,
  addDriftSmoke,
  addNitroFlame,
  update: updateEffects,
  drawSkidMarks,
  drawSmoke,
  drawSpeedLines,
  drawWaterSparkle,
};
