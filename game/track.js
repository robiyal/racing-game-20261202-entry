// track.js — the Dermaga 7 harbour circuit.
// A closed Catmull-Rom loop through hand-placed control points, sampled into
// a centreline with arc-length, heading and curvature tables. Cars, AI and
// rendering all ask this file where the road is; nothing else owns geometry.
// World size 2600 x 1800. Written fresh for the full build.
'use strict';

// Control points of the loop, in world pixels. Shape: a cargo-hook loop —
// long dock straight, right sweeper, top hairpin, a chicane dip, a top-left
// kink and a left hairpin back to the dock. Deliberately NOT an oval: the
// hook + hairpin + chicane read from a single screenshot.
const HOOK_POINTS = [
  [420, 1420], [900, 1440], [1400, 1420], [1850, 1360],
  [2150, 1180], [2260, 900], [2140, 640], [1820, 520],
  [1500, 560], [1350, 650], [1100, 500], [760, 470],
  [540, 650], [620, 950], [480, 1180],
];

const ROAD_HALF = 85;          // half the asphalt width, in world pixels
const SAMPLES_EACH = 24;       // centreline samples per control segment

// Container stacks: harbour walls outside the corners and in the infield.
// Scenery + visual barriers, drawn under the cars.
const DOCK_CONTAINERS = [
  { x: 2320, y: 1080, w: 120, h: 40, a: 0.5, c: '#e8702a' },
  { x: 2360, y: 1160, w: 120, h: 40, a: 0.5, c: '#2a9d8f' },
  { x: 2300, y: 1240, w: 120, h: 40, a: 0.4, c: '#b23a2e' },
  { x: 2080, y: 420, w: 120, h: 40, a: -0.3, c: '#e9c46a' },
  { x: 2220, y: 470, w: 120, h: 40, a: -0.3, c: '#e8702a' },
  { x: 1350, y: 830, w: 120, h: 40, a: 0.1, c: '#2a9d8f' },
  { x: 1350, y: 890, w: 120, h: 40, a: 0.1, c: '#b23a2e' },
  { x: 1500, y: 860, w: 120, h: 40, a: 1.2, c: '#e9c46a' },
  { x: 330, y: 700, w: 120, h: 40, a: 0.9, c: '#e8702a' },
  { x: 300, y: 790, w: 120, h: 40, a: 0.9, c: '#2a9d8f' },
  { x: 950, y: 1620, w: 130, h: 42, a: 0.0, c: '#b23a2e' },
  { x: 1100, y: 1620, w: 130, h: 42, a: 0.0, c: '#e9c46a' },
  { x: 1250, y: 1620, w: 130, h: 42, a: 0.0, c: '#2a9d8f' },
  { x: 1650, y: 1600, w: 130, h: 42, a: 0.15, c: '#e8702a' },
];

// Named corners, as fractions of one lap, for HUD callouts.
const NAMED_CORNERS = [
  { name: 'T1 DERMAGA', at: 0.06 },
  { name: 'T2 SWEEPER', at: 0.22 },
  { name: 'T3 JANGKAR', at: 0.38 },
  { name: 'T4 CHICANE', at: 0.55 },
  { name: 'T5 KAIT', at: 0.72 },
  { name: 'T6 LABUH', at: 0.88 },
];

// Lap checkpoints: a lap only counts after the car has passed all three.
const LAP_CHECKPOINTS = [0.25, 0.5, 0.75];

function catmullPoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
    (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
    (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
    (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
    (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

function buildTrack() {
  const pts = HOOK_POINTS;
  const n = pts.length;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_EACH; s++) {
      raw.push(catmullPoint(p0, p1, p2, p3, s / SAMPLES_EACH));
    }
  }
  const count = raw.length;
  // Cumulative arc length. Samples are NOT evenly spaced along the road:
  // Catmull-Rom bunches them in corners and spreads them on straights,
  // so never use totalLength / count as a per-sample step.
  const dist = new Float64Array(count + 1);
  for (let i = 1; i <= count; i++) {
    const a = raw[i - 1];
    const b = raw[i % count];
    dist[i] = dist[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const totalLength = dist[count];
  // Headings in their own pass.
  const heading = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    const a = raw[(i - 1 + count) % count];
    const b = raw[(i + 1) % count];
    heading[i] = Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
  // Curvature in a SEPARATE pass after headings are filled: it reads
  // heading[i+1], and reading it before it is computed gives ~0.1
  // curvature everywhere, which makes the AI crawl through corners.
  const curvature = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    let dh = heading[(i + 1) % count] - heading[(i - 1 + count) % count];
    while (dh > Math.PI) dh -= 2 * Math.PI;
    while (dh < -Math.PI) dh += 2 * Math.PI;
    const span = Math.max(1, dist[Math.min(i + 1, count)] - dist[Math.max(i - 1, 0)]);
    curvature[i] = Math.abs(dh) / span;
  }

  const wrap = (i) => ((i % count) + count) % count;

  function pointAt(d) {
    const total = totalLength;
    const dd = ((d % total) + total) % total;
    let lo = 0;
    let hi = count;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (dist[mid] < dd) lo = mid + 1; else hi = mid;
    }
    const i = Math.max(1, lo);
    const d0 = dist[i - 1];
    const d1 = dist[i];
    const t = d1 > d0 ? (dd - d0) / (d1 - d0) : 0;
    const a = raw[i - 1];
    const b = raw[i % count];
    return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, index: i % count };
  }

  function headingAt(d) {
    return heading[pointAt(d).index];
  }

  function curveAt(d, lookAhead) {
    return curvature[pointAt(d + lookAhead).index];
  }

  // Nearest centreline sample. A full scan every call: 360 samples is
  // trivial per frame, and a windowed search around a stale hint can lock
  // onto the wrong part of the track and freeze lap progress.
  function nearest(x, y) {
    let best = 0;
    let bestD2 = Infinity;
    for (let i = 0; i < count; i++) {
      const dx = raw[i][0] - x;
      const dy = raw[i][1] - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) { bestD2 = d2; best = i; }
    }
    return { index: best, dist: Math.sqrt(bestD2), along: dist[best] };
  }

  function offTrack(x, y) {
    return nearest(x, y).dist > ROAD_HALF;
  }

  // Start/finish sits on the dock straight, at distance 0.
  function finishEnds() {
    const p = pointAt(0);
    const h = headingAt(0);
    const nx = -Math.sin(h);
    const ny = Math.cos(h);
    return {
      x1: p.x + nx * ROAD_HALF, y1: p.y + ny * ROAD_HALF,
      x2: p.x - nx * ROAD_HALF, y2: p.y - ny * ROAD_HALF,
    };
  }

  // Corner label position, clamped inside the world so the name never
  // clips off the edge of the frame (the demo lost T3 JANGKAR this way).
  function labelPos(corner) {
    const p = pointAt(totalLength * corner.at);
    return {
      x: Math.max(190, Math.min(2410, p.x)),
      y: Math.max(90, Math.min(1700, p.y - 100)),
      name: corner.name,
    };
  }

  return {
    halfWidth: ROAD_HALF,
    totalLength,
    points: raw,
    count,
    containers: DOCK_CONTAINERS,
    corners: NAMED_CORNERS,
    checkpoints: LAP_CHECKPOINTS,
    distOf(index) { return dist[wrap(index)]; },
    pointAt,
    headingAt,
    curveAt,
    nearest,
    offTrack,
    finishEnds,
    labelPos,
  };
}

const Track = buildTrack();
