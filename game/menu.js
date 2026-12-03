// menu.js — menu, how-to and results screens on the same 1280x720 canvas.
// Buttons are canvas hit-boxes plus keyboard (1/2/3, Enter, R to restart).
// Written fresh for the full build.
'use strict';

const MENU_BUTTONS = [
  { id: 'race', label: 'RACE — 3 LAPS', sub: '4 cars, nitro, checkpoints', key: '1' },
  { id: 'trial', label: 'TIME TRIAL', sub: 'solo + ghost of your best lap', key: '2' },
  { id: 'howto', label: 'HOW TO PLAY', sub: 'controls and nitro rules', key: '3' },
];

function menuButtons() {
  return MENU_BUTTONS.map((b, i) => ({
    id: b.id,
    label: b.label,
    sub: b.sub,
    key: b.key,
    x: 1280 / 2 - 260,
    y: 300 + i * 96,
    w: 520,
    h: 78,
  }));
}

function drawMenu(ctx) {
  ctx.save();
  ctx.fillStyle = '#2b3049'; // dusk water, matches the V2 race palette
  ctx.fillRect(0, 0, 1280, 720);
  // Harbour glow band.
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, 'rgba(255,190,80,0.10)');
  g.addColorStop(0.5, 'rgba(255,190,80,0)');
  g.addColorStop(1, 'rgba(42,157,143,0.12)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd21f';
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.fillText('DERMAGA NITRO', 1280 / 2, 110);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 28px system-ui, sans-serif';
  ctx.fillText('NIGHT DOCK RUSH — Dermaga 7', 1280 / 2, 168);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '400 18px system-ui, sans-serif';
  ctx.fillText('3 laps around the cargo-hook dock. Brake early, drift to earn nitro, spend it wisely.', 1280 / 2, 208);
  for (const b of menuButtons()) {
    ctx.fillStyle = 'rgba(6,12,20,0.85)';
    ctx.strokeStyle = '#ffd21f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd21f';
    ctx.font = '900 28px system-ui, sans-serif';
    ctx.fillText(b.label, 1280 / 2, b.y + 30);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '400 16px system-ui, sans-serif';
    ctx.fillText(b.sub + '  [ ' + b.key + ' ]', 1280 / 2, b.y + 58);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '400 16px system-ui, sans-serif';
  ctx.fillText('Arrows / WASD drive  •  Space nitro  •  M mute  •  Click or press 1 / 2 / 3', 1280 / 2, 620);
  ctx.restore();
}

function drawHowTo(ctx) {
  ctx.save();
  ctx.fillStyle = '#2b3049'; // dusk water, matches the V2 race palette
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd21f';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText('HOW TO PLAY', 1280 / 2, 100);
  const lines = [
    ['GOAL', 'Finish 3 laps first. A lap only counts after you pass the 25%, 50% and 75% checkpoints.'],
    ['DRIVE', 'Arrows or WASD: up accelerates, down brakes, left/right steer.'],
    ['DRIFT', 'Steer hard at speed to drift. Drifting fills the nitro meter — and leaves skid marks.'],
    ['NITRO', 'Space spends one charge for a 1.6 s boost. You start with 3; drifting earns more.'],
    ['OFF-TRACK', 'Leaving the asphalt drags you down and the guardrail pulls you back.'],
    ['TIME TRIAL', 'Solo run against the ghost of your best lap. Beat it to set a new ghost.'],
  ];
  ctx.textAlign = 'left';
  let y = 180;
  for (const [head, body] of lines) {
    ctx.fillStyle = '#ffd21f';
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillText(head, 220, y);
    ctx.fillStyle = '#ffffff';
    ctx.font = '400 20px system-ui, sans-serif';
    ctx.fillText(body, 380, y);
    y += 56;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '400 18px system-ui, sans-serif';
  ctx.fillText('Press 1 for RACE, 2 for TIME TRIAL, or click anywhere to go back.', 1280 / 2, 600);
  ctx.restore();
}

function drawResults(ctx, result) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,8,14,0.82)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd21f';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText(result.title, 1280 / 2, 180);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText(result.lines[0] || '', 1280 / 2, 260);
  ctx.font = '400 24px system-ui, sans-serif';
  for (let i = 1; i < result.lines.length; i++) {
    ctx.fillText(result.lines[i], 1280 / 2, 260 + i * 44);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '400 18px system-ui, sans-serif';
  ctx.fillText('Press R or Enter to race again — 1 for RACE, 2 for TIME TRIAL', 1280 / 2, 560);
  ctx.restore();
}

// Returns the button id under (x, y), or null.
function menuHit(x, y) {
  for (const b of menuButtons()) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}

const Menu = {
  drawMenu,
  drawHowTo,
  drawResults,
  menuHit,
};
