// nitro.js — the second interlocking system: NITRO.
// Three charges per race. The meter refills ONLY by drifting, so the
// fastest line through a corner is also the way to earn the next boost —
// and spending a charge costs steering control at the exact moment the
// car is quickest. Speed vs control is the trade-off in every decision.
// Written fresh for the full build.
'use strict';

const NITRO_MAX_CHARGES = 3;
const NITRO_BOOST_SECONDS = 1.6;
const NITRO_TOP_SPEED_BONUS = 180; // px/s added while boosting
const NITRO_STEER_FACTOR = 0.75;   // steering authority while boosting
const NITRO_METER_PER_SECOND = 22; // meter gained per second of drifting

function makeNitro() {
  return {
    charges: NITRO_MAX_CHARGES,
    meter: 0,          // 0..100; full meter banks one charge
    boostLeft: 0,      // seconds of boost remaining
    active: false,
  };
}

// Drifting feeds the meter. A full meter banks one charge (max 3 stored).
function nitroDrift(nitro, dt) {
  nitro.meter += NITRO_METER_PER_SECOND * dt;
  if (nitro.meter >= 100) {
    nitro.meter -= 100;
    if (nitro.charges < NITRO_MAX_CHARGES) nitro.charges++;
  }
}

// Space, with a charge left and the car already moving. Returns true when
// the boost fires. Boost: +180 px/s for 1.6 s, FOV kick (camera zoom
// 1.9 -> 1.72 briefly), steering authority -25% during boost.
function nitroActivate(nitro, car) {
  if (nitro.charges <= 0) return false;
  if (nitro.boostLeft > 0) return false;
  if (Math.abs(car.speed) < 150) return false;
  nitro.charges--;
  nitro.boostLeft = NITRO_BOOST_SECONDS;
  nitro.active = true;
  return true;
}

// Per-frame update. Returns the boost object car physics needs, or null.
function nitroStep(nitro, dt, effects, car) {
  if (nitro.boostLeft > 0) {
    nitro.boostLeft -= dt;
    if (effects && car) Effects.addNitroFlame(effects, car);
    if (nitro.boostLeft <= 0) nitro.active = false;
  }
  if (!nitro.active) return null;
  return { bonus: NITRO_TOP_SPEED_BONUS, steer: NITRO_STEER_FACTOR };
}

// Nitro meter + charge pips, bottom-left of the screen.
function drawNitroMeter(ctx, nitro) {
  ctx.save();
  // Panel — V2: 8 px taller so the label clears the charge pips (the
  // 14 px label bottom used to sit 5 px inside the first pip's top).
  ctx.fillStyle = 'rgba(6,12,20,0.78)';
  ctx.strokeStyle = 'rgba(255,210,31,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(18, 720 - 96, 240, 84, 10);
  ctx.fill();
  ctx.stroke();
  // Charge pips.
  for (let i = 0; i < NITRO_MAX_CHARGES; i++) {
    ctx.beginPath();
    ctx.arc(48 + i * 36, 720 - 62, 11, 0, Math.PI * 2);
    ctx.fillStyle = i < nitro.charges ? '#ff9f1c' : '#3a2024';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // Meter bar.
  ctx.fillStyle = '#1d2836';
  ctx.fillRect(36, 720 - 38, 204, 12);
  ctx.fillStyle = nitro.meter >= 99 ? '#37e05a' : '#ff9f1c';
  ctx.fillRect(36, 720 - 38, Math.round(204 * nitro.meter / 100), 12);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('NITRO — drift to refill', 36, 720 - 90);
  ctx.restore();
}
