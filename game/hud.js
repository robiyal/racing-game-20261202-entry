// hud.js — every on-screen readout: lap counter, speed, position,
// nitro meter, start lights, minimap and race banners.
// Layout rule: panels sit at the screen edges and never cover the road
// ahead of the player. The position badge lives at the BOTTOM-CENTRE — the
// demo had it top-centre, where it covered a rival in one shot.
// Written fresh for the full build.
'use strict';

const TOTAL_LAPS = 3;

function drawPanel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,12,20,0.78)';
  ctx.strokeStyle = 'rgba(255,210,31,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function formatRaceTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}

function drawLapCounter(ctx, lap, totalLaps) {
  drawPanel(ctx, 18, 16, 218, 92);
  ctx.save();
  ctx.fillStyle = '#ffd21f';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText('LAP ' + Math.min(lap, totalLaps) + '/' + totalLaps, 34, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('DERMAGA 7 — NIGHT DOCK', 34, 80);
  ctx.restore();
}

function drawSpeedReadout(ctx, kmh, drifting, offTrack, boosting) {
  drawPanel(ctx, 1280 - 238, 16, 220, 92);
  ctx.save();
  ctx.textBaseline = 'top';
  ctx.fillStyle = boosting ? '#ff9f1c' : '#ffffff';
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(kmh), 1280 - 86, 22);
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffd21f';
  ctx.fillText('km/h', 1280 - 36, 44);
  ctx.textAlign = 'left';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillStyle = boosting ? '#ff9f1c' : (drifting ? '#ff9f1c' : (offTrack ? '#ff5a5a' : '#9fe870'));
  ctx.fillText(boosting ? 'NITRO!' : (drifting ? 'DRIFT!' : (offTrack ? 'OFF TRACK' : 'GRIP')), 1280 - 222, 80);
  ctx.restore();
}

// Position + race time, BOTTOM-CENTRE: the road ahead of the car is the
// upper two thirds of the frame in follow cam, so the bottom strip is the
// safe place for a badge that must never hide a rival.
function drawPositionBadge(ctx, position, totalCars, raceTime) {
  drawPanel(ctx, 1280 / 2 - 110, 720 - 76, 220, 58);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#ffd21f';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('P' + position + ' / ' + totalCars, 1280 / 2, 720 - 72);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(formatRaceTime(raceTime), 1280 / 2, 720 - 40);
  ctx.restore();
}

// 3-2-1-GO lights, centred, big enough to read at 300 px.
function drawStartLights(ctx, countdownSeconds) {
  const cx = 1280 / 2;
  const cy = 250;
  ctx.save();
  drawPanel(ctx, cx - 190, cy - 70, 380, 140);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(countdownSeconds > 0 ? 'GET READY' : 'GO!', cx, cy - 52);
  for (let i = 0; i < 3; i++) {
    const lit = countdownSeconds <= 3 - i && countdownSeconds > 0;
    const go = countdownSeconds <= 0;
    ctx.beginPath();
    ctx.arc(cx - 90 + i * 90, cy + 22, 30, 0, Math.PI * 2);
    ctx.fillStyle = go ? '#37e05a' : (lit ? '#ff3b30' : '#3a2024');
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
}

function drawLapFlash(ctx, text, alpha) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd21f';
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 18;
  // High on the frame, baseline y=150: clears the START / FINISH pill
  // (top ~185) and the T1 corner label below it — the flash used to print
  // straight over the pill's right end. Top HUD boxes end at y=108 and
  // sit at the screen edges, so the centred flash never touches them.
  ctx.fillText(text, 1280 / 2, 150);
  ctx.restore();
}

function drawFinishBanner(ctx, position, raceTime, bestLap) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd21f';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 14;
  // Title ABOVE the times pill with a clear gap — it used to print
  // across the panel's top edge.
  ctx.fillText('FINISH — P' + position, 1280 / 2, 208);
  ctx.shadowBlur = 0;
  // Times on ONE compact pill in the empty water band (y 232–272)
  // between the title and the road: the old 130-tall panel (y 430–560)
  // sat on top of the container row and hid it behind 0.78-alpha fill.
  // The pill covers nothing but dark water — containers, car, road,
  // restart hint and badges all stay fully visible.
  drawPanel(ctx, 1280 / 2 - 240, 232, 480, 40);
  const t1 = 'TIME ' + formatRaceTime(raceTime);
  const t2 = bestLap ? '   •   BEST LAP ' + formatRaceTime(bestLap) : '';
  ctx.font = '700 20px system-ui, sans-serif';
  const w1 = ctx.measureText(t1).width;
  const w2 = ctx.measureText(t2).width;
  const x0 = 1280 / 2 - (w1 + w2) / 2;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(t1, x0, 253);
  ctx.fillStyle = '#ffd21f';
  ctx.fillText(t2, x0 + w1, 253);
  ctx.restore();
}

// V2: bigger, brighter minimap — the V1 one read as a dark empty box at
// 300 px. Lighter panel, thicker track line, bigger car dots.
function drawMinimap(ctx, cars) {
  const mw = 210;
  const mh = 146;
  const x0 = 1280 - mw - 18;
  const y0 = 720 - mh - 18;
  const scale = Math.min(mw / 2600, mh / 1800);
  ctx.save();
  ctx.fillStyle = 'rgba(30,42,64,0.92)';
  ctx.strokeStyle = 'rgba(255,210,31,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x0 - 8, y0 - 8, mw + 16, mh + 16, 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(x0, y0);
  ctx.scale(scale, scale);
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 22;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  Track.points.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of cars) {
    ctx.fillStyle = car.spec.body;
    ctx.beginPath();
    ctx.arc(car.x, car.y, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 8;
    ctx.stroke();
  }
  ctx.restore();
}

// Start/finish gantry label drawn in world space, above the line.
// Skipped when it would be half off the edge of the camera view — it
// used to print cut at the left edge of the finish shot.
function drawFinishLabel(ctx, view) {
  const f = Track.finishEnds();
  const mx = (f.x1 + f.x2) / 2;
  const my = (f.y1 + f.y2) / 2;
  if (view && (mx < view.x0 + 170 || mx > view.x1 - 170 ||
      my - 130 < view.y0 + 40 || my - 130 > view.y1 - 40)) return;
  ctx.save();
  ctx.translate(mx, my - 130);
  // V2: constant screen size — at follow zoom 1.9x the world-size label
  // would print 540 px wide and dominate the frame; zoomed out (cover)
  // it keeps its world size and shrinks with the overview, as before.
  const zoom = view ? 1280 / (view.x1 - view.x0) : 1;
  const s = zoom > 1 ? 1 / zoom : 1;
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(6,12,20,0.85)';
  ctx.fillRect(-150, -26, 300, 44);
  ctx.strokeStyle = '#ffd21f';
  ctx.lineWidth = 3;
  ctx.strokeRect(-150, -26, 300, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('START / FINISH', 0, -3);
  ctx.restore();
}

const Hud = {
  totalLaps: TOTAL_LAPS,
  drawLapCounter,
  drawSpeedReadout,
  drawPositionBadge,
  drawStartLights,
  drawLapFlash,
  drawFinishBanner,
  drawMinimap,
  drawFinishLabel,
  formatRaceTime,
};
