// Skyward — the 3D-ish chase view: golden-hour sky, layered mountains, a
// patchwork coast with sea, river and roads, target rings, rogue drones,
// towers, pickups, the runway, and your aircraft large in frame with
// afterburners lit. Pure canvas paths; no image assets.

import { clamp, lerp, cellHash, FIELD_COLORS, SEA_COLORS, TAU } from './config.js';

export const FOCAL = 640;

export function horizonY(state, H) {
  return H * 0.44 - state.player.pitch * H * 0.16;
}

// Course coordinates -> screen. x right, y altitude, z metres ahead.
export function project(state, W, H, x, y, z) {
  const zz = Math.max(18, z);
  const scale = FOCAL / zz;
  return {
    sx: W / 2 + (x - state.player.x) * scale,
    sy: horizonY(state, H) + (state.player.alt - y) * scale * 0.92,
    scale,
  };
}

function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawSky(ctx, state, W, H) {
  const hy = horizonY(state, H);
  const sky = ctx.createLinearGradient(0, -H * 0.3, 0, hy + 40);
  sky.addColorStop(0, '#1c2f5e');
  sky.addColorStop(0.38, '#3d5a96');
  sky.addColorStop(0.68, '#c96f4a');
  sky.addColorStop(0.9, '#f2a65a');
  sky.addColorStop(1, '#ffd98a');
  ctx.fillStyle = sky;
  ctx.fillRect(-W * 0.25, -H * 0.35, W * 1.5, hy + H * 0.35 + 60);
  // Sun low over the sea, with a halo and god rays.
  const sunX = W * 0.685 - state.player.x * 0.12, sunY = hy - H * 0.185;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, H * 0.42);
  halo.addColorStop(0, 'rgba(255,236,180,0.95)');
  halo.addColorStop(0.18, 'rgba(255,190,110,0.55)');
  halo.addColorStop(1, 'rgba(255,160,90,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - H * 0.45, sunY - H * 0.45, H * 0.9, H * 0.9);
  ctx.save();
  ctx.translate(sunX, sunY);
  ctx.fillStyle = 'rgba(255,214,150,0.16)';
  for (let i = 0; i < 7; i++) {
    ctx.rotate(TAU / 7 + state.t * 0.004);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(H * 0.55, -14); ctx.lineTo(H * 0.55, 14); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, TAU); ctx.fillStyle = '#fff3cf'; ctx.fill();
  ctx.beginPath(); ctx.arc(sunX, sunY, 27, 0, TAU); ctx.fillStyle = '#ffe9a8'; ctx.fill();
  // High cirrus bands and a few birds.
  ctx.fillStyle = 'rgba(255,220,190,0.35)';
  for (let i = 0; i < 6; i++) {
    const y = H * (0.06 + i * 0.055);
    const off = ((state.dist * (0.008 + i * 0.004) + i * 340) % (W * 1.4)) - W * 0.2;
    ctx.beginPath(); ctx.ellipse(W - off, y, 190 - i * 14, 7 + i * 1.6, 0, 0, TAU); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(30,35,60,0.75)'; ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const bx = W * 0.16 + i * 46 + Math.sin(state.t * 0.7 + i) * 9;
    const by = H * 0.17 + (i % 3) * 17 + Math.cos(state.t * 1.3 + i * 2) * 4;
    const flap = Math.sin(state.t * 7 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by - flap); ctx.quadraticCurveTo(bx - 4, by + 3, bx, by);
    ctx.quadraticCurveTo(bx + 4, by + 3, bx + 11, by - flap);
    ctx.stroke();
  }
}

function drawMountains(ctx, state, W, H) {
  const hy = horizonY(state, H);
  const layers = [
    { base: hy + 6, height: H * 0.20, color: '#5b5f8f', snow: 'rgba(240,240,255,0.85)', speed: 0.012, seed: 11 },
    { base: hy + 14, height: H * 0.145, color: '#3e4a6b', snow: 'rgba(230,235,250,0.7)', speed: 0.03, seed: 47 },
  ];
  for (const layer of layers) {
    const step = 150;
    const shift = (state.dist * layer.speed + state.player.heading * 2.2) % step;
    const first = Math.floor((state.dist * layer.speed + state.player.heading * 2.2) / step);
    ctx.beginPath();
    ctx.moveTo(-W * 0.25, layer.base);
    const peaks = [];
    for (let i = -3; i < W / step + 4; i++) {
      const idx = first + i;
      const px = i * step - shift;
      const peakH = layer.height * (0.35 + cellHash(idx, layer.seed) * 0.85);
      const py = layer.base - peakH;
      peaks.push([px, py]);
      ctx.lineTo(px - step * 0.5, layer.base - peakH * 0.32);
      ctx.lineTo(px, py);
      ctx.lineTo(px + step * 0.5, layer.base - peakH * 0.3);
    }
    ctx.lineTo(W * 1.25, layer.base);
    ctx.closePath();
    ctx.fillStyle = layer.color; ctx.fill();
    // Snow caps.
    ctx.fillStyle = layer.snow;
    for (const [px, py] of peaks) {
      const s = 15 + cellHash(px | 0, layer.seed + 3) * 12;
      poly(ctx, [[px - s, py + s * 1.15], [px, py], [px + s, py + s * 1.15], [px + s * 0.35, py + s * 0.8], [px, py + s * 1.05], [px - s * 0.4, py + s * 0.75]], layer.snow);
    }
  }
}

function drawTerrain(ctx, state, W, H) {
  const hy = horizonY(state, H);
  const base = ctx.createLinearGradient(0, hy, 0, H * 1.2);
  base.addColorStop(0, '#c99a5e'); base.addColorStop(0.25, '#6d8148'); base.addColorStop(1, '#33512e');
  ctx.fillStyle = base;
  ctx.fillRect(-W * 0.25, hy, W * 1.5, H * 0.85);
  const rowLen = 72, colW = 92;
  const row0 = Math.floor(state.dist / rowLen);
  // Far rows first so nearer fields paint over them.
  for (let k = 36; k >= 0; k--) {
    const row = row0 + k;
    const z1 = row * rowLen - state.dist + 46;
    const z2 = z1 + rowLen;
    if (z2 < 30) continue;
    const coastX = -330 + Math.sin(row * 0.32) * 110;
    const fog = clamp(z1 / 2600, 0, 0.82);
    for (let c = -13; c <= 13; c++) {
      const x1 = c * colW - colW / 2, x2 = x1 + colW;
      const a = project(state, W, H, x1, 0, z1), b = project(state, W, H, x2, 0, z1);
      const d = project(state, W, H, x2, 0, z2), e = project(state, W, H, x1, 0, z2);
      if (b.sx < -80 || a.sx > W + 80) continue;
      const cx = (x1 + x2) / 2;
      const h = cellHash(row, c * 7 + 3);
      let color;
      if (cx < coastX) color = SEA_COLORS[Math.floor(h * SEA_COLORS.length)];
      else color = FIELD_COLORS[Math.floor(h * FIELD_COLORS.length)];
      ctx.globalAlpha = 1 - fog * 0.72;
      poly(ctx, [[a.sx, a.sy], [b.sx, b.sy], [d.sx, d.sy], [e.sx, e.sy]], color);
      ctx.globalAlpha = 1;
      // Sun glitter on the sea.
      if (cx < coastX && h > 0.72) {
        ctx.fillStyle = 'rgba(255,220,150,0.5)';
        ctx.fillRect((a.sx + b.sx) / 2 - 8 * a.scale, (a.sy + e.sy) / 2, 16 * a.scale, Math.max(1, 2.4 * a.scale));
      }
      // Hedgerows / field edges near the aircraft.
      if (z1 < 900 && cx >= coastX) {
        ctx.strokeStyle = 'rgba(24,44,24,0.35)'; ctx.lineWidth = Math.max(1, 2.2 * a.scale);
        ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
      }
    }
    // River winding down to the sea.
    const riverX = -120 + Math.sin(row * 0.22) * 130;
    const r1 = project(state, W, H, riverX - 17, 0, z1), r2 = project(state, W, H, riverX + 17, 0, z1);
    const r3 = project(state, W, H, riverX + 17 + Math.sin((row + 1) * 0.22) * 8, 0, z2);
    const r4 = project(state, W, H, riverX - 17 + Math.sin((row + 1) * 0.22) * 8, 0, z2);
    ctx.globalAlpha = 1 - fog * 0.6;
    poly(ctx, [[r1.sx, r1.sy], [r2.sx, r2.sy], [r3.sx, r3.sy], [r4.sx, r4.sy]], '#2e7fa3');
    ctx.globalAlpha = 1;
    // Coast road with a centreline.
    const roadX = coastX + 95;
    const q1 = project(state, W, H, roadX - 9, 0, z1), q2 = project(state, W, H, roadX + 9, 0, z1);
    const q3 = project(state, W, H, roadX + 9, 0, z2), q4 = project(state, W, H, roadX - 9, 0, z2);
    ctx.globalAlpha = 1 - fog * 0.6;
    poly(ctx, [[q1.sx, q1.sy], [q2.sx, q2.sy], [q3.sx, q3.sy], [q4.sx, q4.sy]], '#4a4a52');
    if (row % 2 === 0) {
      const m1 = project(state, W, H, roadX, 0, z1 + 8), m2 = project(state, W, H, roadX, 0, z1 + 52);
      ctx.strokeStyle = '#f5e9c8'; ctx.lineWidth = Math.max(1, 2.6 * m1.scale);
      ctx.beginPath(); ctx.moveTo(m1.sx, m1.sy); ctx.lineTo(m2.sx, m2.sy); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Village rooftops sprinkled inland.
    if (cellHash(row, 99) > 0.62 && z1 < 1600) {
      const vx = 190 + cellHash(row, 7) * 260;
      for (let i = 0; i < 4; i++) {
        const hx = vx + (cellHash(row, i) - 0.5) * 90;
        const p = project(state, W, H, hx, 0, z1 + i * 22);
        const s = Math.max(2, 15 * p.scale);
        ctx.fillStyle = '#e8dcc4'; ctx.fillRect(p.sx - s / 2, p.sy - s * 0.55, s, s * 0.55);
        poly(ctx, [[p.sx - s * 0.62, p.sy - s * 0.55], [p.sx, p.sy - s * 1.05], [p.sx + s * 0.62, p.sy - s * 0.55]], '#a84a38');
      }
    }
  }
}

function drawRunway(ctx, state, W, H) {
  const rw = state.runway;
  if (!rw || rw.z > 3400 || rw.z + rw.length < 10) return;
  const zNear = Math.max(24, rw.z), zFar = rw.z + rw.length;
  const corners = [
    project(state, W, H, rw.x - rw.width / 2, 0, zNear),
    project(state, W, H, rw.x + rw.width / 2, 0, zNear),
    project(state, W, H, rw.x + rw.width / 2, 0, zFar),
    project(state, W, H, rw.x - rw.width / 2, 0, zFar),
  ];
  poly(ctx, corners.map(p => [p.sx, p.sy]), '#33363f');
  // Edge stripes and threshold piano keys.
  for (const side of [-1, 1]) {
    const a = project(state, W, H, rw.x + side * (rw.width / 2 - 2), 0, zNear);
    const b = project(state, W, H, rw.x + side * (rw.width / 2 - 2), 0, zFar);
    ctx.strokeStyle = '#f2f2ea'; ctx.lineWidth = Math.max(1.4, 2.4 * a.scale);
    ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
  }
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const a = project(state, W, H, rw.x + i * 6.4, 0, rw.z + 26);
    const b = project(state, W, H, rw.x + i * 6.4, 0, rw.z + 92);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.6, 3.6 * a.scale);
    ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
  }
  // Centreline dashes.
  for (let dz = 130; dz < rw.length - 60; dz += 92) {
    const a = project(state, W, H, rw.x, 0, rw.z + dz);
    const b = project(state, W, H, rw.x, 0, rw.z + dz + 46);
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = Math.max(1.2, 2.8 * a.scale);
    ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
  }
  // Runway number and edge / PAPI lights.
  const num = project(state, W, H, rw.x, 0, rw.z + 150);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = `700 ${Math.max(9, 30 * num.scale)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('27', num.sx, num.sy);
  for (let dz = 0; dz <= rw.length; dz += 106) {
    for (const side of [-1, 1]) {
      const p = project(state, W, H, rw.x + side * (rw.width / 2 + 3), 2, rw.z + dz);
      const r = clamp(3.2 * p.scale, 1.2, 5);
      const glow = ctx.createRadialGradient(p.sx, p.sy, 0, p.sx, p.sy, r * 4);
      glow.addColorStop(0, 'rgba(255,240,190,0.95)'); glow.addColorStop(1, 'rgba(255,240,190,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.sx, p.sy, r * 4, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(p.sx, p.sy, r, 0, TAU); ctx.fill();
    }
  }
  for (let i = 0; i < 4; i++) {
    const p = project(state, W, H, rw.x - rw.width / 2 - 14 - i * 7, 3, rw.z + 210);
    ctx.fillStyle = i < 2 ? '#ff5040' : '#ffffff';
    ctx.beginPath(); ctx.arc(p.sx, p.sy, clamp(3.6 * p.scale, 1.4, 6), 0, TAU); ctx.fill();
  }
  // Approach chevrons floating on the glide slope.
  if (state.phase === 'landing' || state.shot === 'cover') {
    for (let i = 0; i < 4; i++) {
      const z = rw.z - 130 - i * 170;
      if (z < 60) continue;
      const p = project(state, W, H, rw.x, 46 + i * 34, z);
      const s = clamp(26 * p.scale, 5, 30);
      ctx.strokeStyle = 'rgba(120,255,190,0.9)'; ctx.lineWidth = Math.max(2, s * 0.16);
      ctx.beginPath();
      ctx.moveTo(p.sx - s, p.sy - s * 0.5); ctx.lineTo(p.sx, p.sy + s * 0.4); ctx.lineTo(p.sx + s, p.sy - s * 0.5);
      ctx.stroke();
    }
  }
}

function drawRing(ctx, state, W, H, obj, isNext) {
  const p = project(state, W, H, obj.x, obj.y, obj.z);
  const rx = obj.r * p.scale, ry = rx * 0.94;
  if (rx < 3 || p.sx < -rx * 2 || p.sx > W + rx * 2) return;
  const done = obj.state === 'passed', missed = obj.state === 'missed';
  const color = done ? '#51e07a' : missed ? 'rgba(160,160,170,0.55)' : isNext ? '#ffd23e' : '#37e0d4';
  // Beacon pillar so the next ring reads from far away.
  if (isNext && !done) {
    const g = ctx.createLinearGradient(0, p.sy - ry * 3.2, 0, p.sy + ry * 3.2);
    g.addColorStop(0, 'rgba(255,210,62,0)');
    g.addColorStop(0.5, 'rgba(255,210,62,0.20)');
    g.addColorStop(1, 'rgba(255,210,62,0)');
    ctx.fillStyle = g;
    ctx.fillRect(p.sx - rx * 0.32, p.sy - ry * 3.2, rx * 0.64, ry * 6.4);
  }
  ctx.save();
  ctx.shadowColor = color; ctx.shadowBlur = isNext ? 26 : 14;
  ctx.strokeStyle = color;
  ctx.lineWidth = clamp(rx * 0.085, 2.4, 13);
  ctx.beginPath(); ctx.ellipse(p.sx, p.sy, rx, ry, 0, 0, TAU); ctx.stroke();
  ctx.shadowBlur = 0;
  // Rotating segment dashes + inward chevrons.
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = clamp(rx * 0.045, 1.4, 6);
  for (let i = 0; i < 8; i++) {
    const a0 = obj.spin + state.t * 0.7 + i * TAU / 8;
    ctx.beginPath(); ctx.ellipse(p.sx, p.sy, rx, ry, 0, a0, a0 + 0.34); ctx.stroke();
  }
  ctx.fillStyle = color;
  for (let i = 0; i < 4; i++) {
    const a = i * TAU / 4 + Math.PI / 4;
    const cx = p.sx + Math.cos(a) * rx * 0.82, cy = p.sy + Math.sin(a) * ry * 0.82;
    const s = clamp(rx * 0.14, 3, 17);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(a + Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(-s, -s * 0.6); ctx.lineTo(0, s * 0.7); ctx.lineTo(s, -s * 0.6); ctx.lineTo(0, -s * 0.05); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  if (isNext && obj.z > 680) {
    ctx.fillStyle = 'rgba(10,16,30,0.72)';
    const label = `RING ${Math.round(obj.z)} m`;
    ctx.font = '700 13px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 16;
    ctx.beginPath(); ctx.roundRect(p.sx - w / 2, p.sy - ry - 34, w, 21, 6); ctx.fill();
    ctx.fillStyle = '#ffd23e'; ctx.textAlign = 'center';
    ctx.fillText(label, p.sx, p.sy - ry - 19);
  }
}

function drawDrone(ctx, state, W, H, obj) {
  const p = project(state, W, H, obj.x, obj.y + Math.sin(state.t * 2.4 + obj.phase) * 7, obj.z);
  const s = clamp(30 * p.scale, 2, 120);
  if (s < 3 || p.sx < -140 || p.sx > W + 140) return;
  ctx.save(); ctx.translate(p.sx, p.sy);
  // Rotor arms and spinning discs.
  ctx.strokeStyle = '#2b2f3a'; ctx.lineWidth = Math.max(1.4, s * 0.09);
  for (const [dx, dy] of [[-1, -0.42], [1, -0.42], [-1, 0.42], [1, 0.42]]) {
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(dx * s * 0.95, dy * s); ctx.stroke();
    ctx.fillStyle = 'rgba(200,215,235,0.4)';
    ctx.beginPath(); ctx.ellipse(dx * s * 0.95, dy * s, s * 0.42, s * 0.13, state.t * 22 + dx, 0, TAU); ctx.fill();
    ctx.fillStyle = '#454b5c';
    ctx.beginPath(); ctx.arc(dx * s * 0.95, dy * s, s * 0.13, 0, TAU); ctx.fill();
  }
  // Armoured body with a glowing red eye.
  const body = ctx.createLinearGradient(0, -s * 0.55, 0, s * 0.55);
  body.addColorStop(0, '#6b7286'); body.addColorStop(0.5, '#3a3f4f'); body.addColorStop(1, '#22262f');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.72, s * 0.5, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#14171f'; ctx.lineWidth = Math.max(1, s * 0.05); ctx.stroke();
  ctx.fillStyle = '#ff3b30';
  ctx.shadowColor = '#ff3b30'; ctx.shadowBlur = s * 0.5;
  ctx.beginPath(); ctx.arc(0, -s * 0.05, s * 0.19, 0, TAU); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd9d4';
  ctx.beginPath(); ctx.arc(-s * 0.06, -s * 0.12, s * 0.07, 0, TAU); ctx.fill();
  // Warning stripes and hp pips.
  ctx.fillStyle = '#ffb02e';
  ctx.fillRect(-s * 0.55, s * 0.3, s * 1.1, s * 0.13);
  for (let i = 0; i < obj.hp; i++) {
    ctx.fillStyle = '#ff5040';
    ctx.fillRect(-s * 0.3 + i * s * 0.32, -s * 0.95, s * 0.24, s * 0.12);
  }
  ctx.restore();
  if (state.lockId === obj.id) {
    const r = s * 1.75 + Math.sin(state.t * 9) * 3;
    ctx.strokeStyle = state.lockReady ? '#ff4040' : '#ffd23e';
    ctx.lineWidth = 3;
    for (const [cx, cy, dx, dy] of [[-1, -1, 1, 1], [1, -1, -1, 1], [1, 1, -1, -1], [-1, 1, 1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(p.sx + cx * r, p.sy + cy * r - dy * r * 0.42);
      ctx.lineTo(p.sx + cx * r, p.sy + cy * r);
      ctx.lineTo(p.sx + cx * r - dx * r * 0.42, p.sy + cy * r);
      ctx.stroke();
    }
    ctx.fillStyle = state.lockReady ? '#ff4040' : '#ffd23e';
    ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(state.lockReady ? 'LOCK — F TO FIRE' : 'LOCKING…', p.sx, p.sy - r - 9);
  }
}

function drawTower(ctx, state, W, H, obj) {
  const base = project(state, W, H, obj.x, 0, obj.z);
  const top = project(state, W, H, obj.x, obj.h, obj.z);
  if (base.sx < -160 || base.sx > W + 160) return;
  const w = clamp(17 * base.scale, 2, 46);
  const kind = obj.id % 3;
  if (kind === 0) {
    // Lighthouse.
    for (let i = 0; i < 5; i++) {
      const y1 = lerp(base.sy, top.sy, i / 5), y2 = lerp(base.sy, top.sy, (i + 1) / 5);
      const w1 = w * (1 - i * 0.09), w2 = w * (1 - (i + 1) * 0.09);
      poly(ctx, [[base.sx - w1, y1], [base.sx + w1, y1], [base.sx + w2, y2], [base.sx - w2, y2]], i % 2 ? '#e8e2d4' : '#c8433a');
    }
    ctx.fillStyle = '#2b2f3a'; ctx.fillRect(top.sx - w * 0.62, top.sy - w * 0.8, w * 1.24, w * 0.8);
    const blink = (state.t % 1.6) < 0.85;
    if (blink) {
      const g = ctx.createRadialGradient(top.sx, top.sy - w * 0.4, 0, top.sx, top.sy - w * 0.4, w * 4.4);
      g.addColorStop(0, 'rgba(255,244,190,0.95)'); g.addColorStop(1, 'rgba(255,244,190,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(top.sx, top.sy - w * 0.4, w * 4.4, 0, TAU); ctx.fill();
    }
  } else if (kind === 1) {
    // Wind turbine.
    ctx.strokeStyle = '#e6ebf2'; ctx.lineWidth = Math.max(2, w * 0.34);
    ctx.beginPath(); ctx.moveTo(base.sx, base.sy); ctx.lineTo(top.sx, top.sy); ctx.stroke();
    ctx.save(); ctx.translate(top.sx, top.sy); ctx.rotate(state.t * 1.5 + obj.id);
    ctx.fillStyle = '#f2f5f9';
    for (let i = 0; i < 3; i++) {
      ctx.rotate(TAU / 3);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * 0.22, -w * 2.5); ctx.lineTo(-w * 0.1, -w * 2.5); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#cfd8e4'; ctx.beginPath(); ctx.arc(top.sx, top.sy, w * 0.3, 0, TAU); ctx.fill();
  } else {
    // Lattice mast with guy wires and a blinking beacon.
    ctx.strokeStyle = '#39404f'; ctx.lineWidth = Math.max(1.2, w * 0.13);
    ctx.beginPath();
    ctx.moveTo(base.sx - w, base.sy); ctx.lineTo(top.sx, top.sy);
    ctx.moveTo(base.sx + w, base.sy); ctx.lineTo(top.sx, top.sy);
    for (let i = 1; i < 6; i++) {
      const y = lerp(base.sy, top.sy, i / 6), ww = w * (1 - i / 6);
      ctx.moveTo(base.sx - ww, y); ctx.lineTo(base.sx + ww, y);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(40,46,60,0.45)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(top.sx, top.sy); ctx.lineTo(base.sx - w * 3.4, base.sy);
    ctx.moveTo(top.sx, top.sy); ctx.lineTo(base.sx + w * 3.4, base.sy);
    ctx.stroke();
    if ((state.t + obj.id) % 1.2 < 0.6) {
      ctx.fillStyle = '#ff4040'; ctx.shadowColor = '#ff4040'; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(top.sx, top.sy, clamp(w * 0.24, 2, 6), 0, TAU); ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
}

function drawPickup(ctx, state, W, H, obj) {
  const bob = Math.sin(state.t * 2.6 + obj.spin) * 9;
  const p = project(state, W, H, obj.x, obj.y + bob, obj.z);
  const s = clamp(27 * p.scale, 3, 74);
  if (s < 4 || p.sx < -100 || p.sx > W + 100) return;
  const styles = {
    fuel: ['#ff9f2e', 'F', 'FUEL'], repair: ['#51e07a', '+', 'REPAIR'], missiles: ['#ff5040', 'M', 'MISSILES'],
  };
  const [color, letter, label] = styles[obj.pickup];
  ctx.save(); ctx.translate(p.sx, p.sy);
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, s * 0.09);
  ctx.shadowColor = color; ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.arc(0, 0, s * (1.05 + Math.sin(state.t * 4 + obj.spin) * 0.07), 0, TAU); ctx.stroke();
  ctx.shadowBlur = 0;
  const g = ctx.createLinearGradient(0, -s * 0.7, 0, s * 0.7);
  g.addColorStop(0, '#3d465c'); g.addColorStop(1, '#1d2333');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(-s * 0.68, -s * 0.68, s * 1.36, s * 1.36, s * 0.22); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.6, s * 0.07); ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = `900 ${s * 0.95}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(letter, 0, s * 0.04);
  ctx.font = `800 ${Math.max(9, s * 0.34)}px system-ui, sans-serif`;
  ctx.fillText(label, 0, s * 1.32);
  ctx.restore();
}

function drawCloud(ctx, state, W, H, obj) {
  const p = project(state, W, H, obj.x, obj.y, obj.z);
  const s = obj.size * p.scale * 0.62;
  if (s < 6 || p.sx < -s * 2 || p.sx > W + s * 2 || p.sy < -s || p.sy > H + s) return;
  const near = clamp(1 - obj.z / 2600, 0.08, 0.52);
  ctx.save(); ctx.translate(p.sx, p.sy);
  const puffs = [[0, 0, 1], [-0.75, 0.14, 0.68], [0.78, 0.12, 0.72], [-0.36, -0.3, 0.62], [0.4, -0.34, 0.66], [0, 0.24, 0.8]];
  for (const [dx, dy, r] of puffs) {
    const g = ctx.createRadialGradient(dx * s, dy * s - r * s * 0.3, r * s * 0.1, dx * s, dy * s, r * s);
    g.addColorStop(0, `rgba(255,240,224,${0.88 * near})`);
    g.addColorStop(0.65, `rgba(246,205,190,${0.55 * near})`);
    g.addColorStop(1, 'rgba(230,180,190,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(dx * s, dy * s, r * s, r * s * 0.52, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// The player's jet, chase view, banked with the turn. Big and detailed:
// swept wings, twin tails, lit canopy, glowing twin afterburners.
export function drawPlane(ctx, state, W, H) {
  const ac = state.aircraft;
  const cx = W / 2 + state.player.bank * 52;
  const cy = H * 0.735 - state.player.pitch * 34;
  const s = Math.min(W, H) / 800 * 1.06;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.player.bank * 0.52);
  ctx.scale(s, s);
  // Contrails streaming from the wingtips.
  if (state.player.speed > 300) {
    for (const side of [-1, 1]) {
      const g = ctx.createLinearGradient(side * 205, 26, side * 250, 190);
      g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(side * 198, 20); ctx.lineTo(side * 214, 30); ctx.lineTo(side * 268, 205); ctx.lineTo(side * 224, 205);
      ctx.closePath(); ctx.fill();
    }
  }
  // Afterburner flames (behind the airframe).
  const burn = 0.45 + state.player.throttle * 0.95 + Math.sin(state.t * 47) * 0.1;
  for (const side of [-1, 1]) {
    const ex = side * 30, ey = 74;
    const flame = ctx.createLinearGradient(0, ey, 0, ey + 118 * burn);
    flame.addColorStop(0, 'rgba(255,255,240,0.98)');
    flame.addColorStop(0.25, 'rgba(255,196,80,0.95)');
    flame.addColorStop(0.6, 'rgba(255,110,40,0.75)');
    flame.addColorStop(1, 'rgba(255,70,30,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(ex - 13, ey); ctx.quadraticCurveTo(ex, ey + 128 * burn, ex + 13, ey);
    ctx.quadraticCurveTo(ex, ey + 34 * burn, ex - 13, ey);
    ctx.fill();
    const core = ctx.createRadialGradient(ex, ey + 6, 1, ex, ey + 6, 26 * burn);
    core.addColorStop(0, 'rgba(190,230,255,0.95)'); core.addColorStop(1, 'rgba(120,190,255,0)');
    ctx.fillStyle = core;
    ctx.beginPath(); ctx.arc(ex, ey + 6, 26 * burn, 0, TAU); ctx.fill();
  }
  // Main swept wings.
  for (const side of [-1, 1]) {
    const wingGrad = ctx.createLinearGradient(0, -30, side * 215, 60);
    wingGrad.addColorStop(0, ac.body); wingGrad.addColorStop(1, ac.wing);
    poly(ctx, [
      [side * 26, -34], [side * 208, 34], [side * 216, 52], [side * 120, 58], [side * 34, 66],
    ], wingGrad);
    ctx.strokeStyle = 'rgba(20,28,44,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(side * 26, -34); ctx.lineTo(side * 208, 34); ctx.lineTo(side * 216, 52); ctx.stroke();
    // Wing accent stripe, roundel and navigation light.
    poly(ctx, [[side * 150, 22], [side * 208, 40], [side * 212, 50], [side * 152, 40]], ac.accent);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(side * 118, 30, 15, 0, TAU); ctx.fill();
    ctx.fillStyle = ac.accent;
    ctx.beginPath(); ctx.arc(side * 118, 30, 10, 0, TAU); ctx.fill();
    ctx.fillStyle = '#20304d';
    ctx.beginPath(); ctx.arc(side * 118, 30, 5, 0, TAU); ctx.fill();
    ctx.fillStyle = side < 0 ? '#ff4040' : '#3dff7a';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(side * 212, 46, 5, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    // Underwing missile rails with two missiles each.
    for (const mx of [86, 150]) {
      ctx.fillStyle = '#e9edf4';
      ctx.beginPath(); ctx.roundRect(side * mx - 6, 44, 12, 44, 6); ctx.fill();
      ctx.fillStyle = ac.accent;
      ctx.beginPath(); ctx.moveTo(side * mx - 6, 50); ctx.lineTo(side * mx, 34); ctx.lineTo(side * mx + 6, 50); ctx.closePath(); ctx.fill();
      poly(ctx, [[side * mx - 13, 84], [side * mx - 5, 72], [side * mx - 5, 88]], '#39445c');
      poly(ctx, [[side * mx + 13, 84], [side * mx + 5, 72], [side * mx + 5, 88]], '#39445c');
    }
  }
  // Twin canted tails.
  for (const side of [-1, 1]) {
    const tailGrad = ctx.createLinearGradient(0, -6, 0, 78);
    tailGrad.addColorStop(0, ac.wing); tailGrad.addColorStop(1, ac.body);
    poly(ctx, [[side * 34, 66], [side * 58, -8], [side * 82, -2], [side * 74, 70]], tailGrad);
    poly(ctx, [[side * 58, -8], [side * 82, -2], [side * 80, 16], [side * 60, 12]], ac.accent);
    ctx.fillStyle = 'rgba(20,28,44,0.8)';
    ctx.font = '900 17px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.save(); ctx.translate(side * 66, 44); ctx.rotate(side * 0.1);
    ctx.fillText(ac.id === 'dart' ? '03' : ac.id === 'bulwark' ? '09' : '07', 0, 0);
    ctx.restore();
  }
  // Horizontal stabilisers.
  for (const side of [-1, 1]) {
    poly(ctx, [[side * 22, 52], [side * 104, 84], [side * 108, 96], [side * 28, 82]], ac.wing);
  }
  // Fuselage spine running away from the camera.
  const fuse = ctx.createLinearGradient(-46, 0, 46, 0);
  fuse.addColorStop(0, ac.wing); fuse.addColorStop(0.32, ac.body);
  fuse.addColorStop(0.52, '#ffffff'); fuse.addColorStop(0.72, ac.body); fuse.addColorStop(1, ac.wing);
  ctx.fillStyle = fuse;
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.bezierCurveTo(24, -92, 40, -38, 44, 22);
  ctx.bezierCurveTo(46, 56, 40, 76, 30, 84);
  ctx.lineTo(-30, 84);
  ctx.bezierCurveTo(-40, 76, -46, 56, -44, 22);
  ctx.bezierCurveTo(-40, -38, -24, -92, 0, -118);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,28,44,0.45)'; ctx.lineWidth = 2; ctx.stroke();
  // Spine stripe and panel lines.
  ctx.fillStyle = ac.accent;
  ctx.beginPath();
  ctx.moveTo(0, -112); ctx.quadraticCurveTo(9, -50, 10, 30); ctx.lineTo(-10, 30); ctx.quadraticCurveTo(-9, -50, 0, -112);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,42,66,0.35)'; ctx.lineWidth = 1.6;
  for (const y of [-58, -18, 24, 58]) {
    ctx.beginPath(); ctx.moveTo(-40 + Math.abs(y) * 0.12, y); ctx.quadraticCurveTo(0, y + 9, 40 - Math.abs(y) * 0.12, y); ctx.stroke();
  }
  // Lit canopy with the pilot's helmet inside.
  const canopy = ctx.createLinearGradient(0, -104, 0, -34);
  canopy.addColorStop(0, '#cfeaff'); canopy.addColorStop(0.45, '#5fa8cf'); canopy.addColorStop(1, '#1d4e73');
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.moveTo(0, -106);
  ctx.bezierCurveTo(19, -92, 25, -58, 21, -36);
  ctx.quadraticCurveTo(0, -26, -21, -36);
  ctx.bezierCurveTo(-25, -58, -19, -92, 0, -106);
  ctx.fill();
  ctx.strokeStyle = 'rgba(16,30,50,0.75)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = 'rgba(244,246,250,0.9)';
  ctx.beginPath(); ctx.arc(0, -64, 8.5, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(34,49,77,0.85)';
  ctx.beginPath(); ctx.ellipse(0, -66, 7, 4.6, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.ellipse(-8, -84, 5, 13, 0.5, 0, TAU); ctx.fill();
  // Engine nozzles.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#232936';
    ctx.beginPath(); ctx.ellipse(side * 30, 80, 16, 11, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#0c0f16';
    ctx.beginPath(); ctx.ellipse(side * 30, 80, 11, 7.4, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#8b96a9'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(side * 30, 80, 16, 11, 0, 0, TAU); ctx.stroke();
  }
  // Damage smoke when the hull is hurt.
  if (state.hull < state.maxHull * 0.45 && state.mode === 'playing') {
    ctx.fillStyle = 'rgba(40,40,46,0.5)';
    for (let i = 0; i < 5; i++) {
      const yy = 84 + i * 26 + (state.t * 130 + i * 31) % 26;
      ctx.beginPath(); ctx.arc(Math.sin(state.t * 6 + i * 2) * 9, yy, 9 + i * 4.5, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

export function drawScene(ctx, state, W, H) {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake * 22, (Math.random() - 0.5) * state.shake * 16);
  }
  // The whole world rolls a little against the bank; the HUD stays level.
  ctx.translate(W / 2, H * 0.52);
  ctx.rotate(-state.player.bank * 0.26);
  ctx.translate(-W / 2, -H * 0.52);
  drawSky(ctx, state, W, H);
  drawMountains(ctx, state, W, H);
  drawTerrain(ctx, state, W, H);
  drawRunway(ctx, state, W, H);
  const nextRing = state.objects.find(o => o.kind === 'ring' && o.state === 'open');
  const sorted = [...state.objects].sort((a, b) => b.z - a.z);
  for (const obj of sorted) {
    if (obj.z < 14 || obj.z > 3400) continue;
    if (obj.kind === 'cloud') drawCloud(ctx, state, W, H, obj);
    else if (obj.kind === 'tower') drawTower(ctx, state, W, H, obj);
    else if (obj.kind === 'ring') drawRing(ctx, state, W, H, obj, obj === nextRing);
    else if (obj.kind === 'pickup' && obj.state === 'waiting') drawPickup(ctx, state, W, H, obj);
    else if (obj.kind === 'drone' && obj.state === 'alive') drawDrone(ctx, state, W, H, obj);
  }
  // Missiles in flight with smoke trails.
  for (const m of state.missilesInFlight) {
    const p = project(state, W, H, m.x, m.y, m.z);
    const s = clamp(16 * p.scale, 2, 30);
    ctx.save(); ctx.translate(p.sx, p.sy); ctx.rotate(Math.atan2(m.vy, m.vx) * 0.24);
    ctx.fillStyle = '#f2f5fa';
    ctx.beginPath(); ctx.roundRect(-s * 0.28, -s * 1.5, s * 0.56, s * 2.4, s * 0.28); ctx.fill();
    ctx.fillStyle = '#ff5040';
    ctx.beginPath(); ctx.moveTo(-s * 0.28, -s * 1.4); ctx.lineTo(0, -s * 2.1); ctx.lineTo(s * 0.28, -s * 1.4); ctx.closePath(); ctx.fill();
    const flame = ctx.createRadialGradient(0, s * 1.1, 0, 0, s * 1.1, s * 1.7);
    flame.addColorStop(0, 'rgba(255,230,170,0.98)'); flame.addColorStop(1, 'rgba(255,110,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath(); ctx.arc(0, s * 1.15, s * 1.7, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // Cannon tracers.
  for (const tr of state.tracers) {
    ctx.strokeStyle = tr.enemy ? 'rgba(255,90,70,0.95)' : 'rgba(255,230,140,0.98)';
    ctx.lineWidth = 3;
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 9;
    ctx.beginPath(); ctx.moveTo(tr.x1, tr.y1); ctx.lineTo(tr.x2, tr.y2); ctx.stroke();
    ctx.shadowBlur = 0;
  }
  ctx.restore();
  // Particles live in screen space, over the world.
  for (const pt of state.particles) {
    const a = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * (1.6 - a * 0.6), 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawPlane(ctx, state, W, H);
  // Speed lines at high throttle.
  if (state.player.speed > 430 && state.mode === 'playing') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU + state.t * 0.6;
      const r1 = Math.min(W, H) * (0.42 + ((state.t * 2.2 + i * 0.37) % 0.3));
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1);
      ctx.lineTo(W / 2 + Math.cos(a) * (r1 + 56), H / 2 + Math.sin(a) * (r1 + 56));
      ctx.stroke();
    }
  }
  // Warm vignette.
  const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.78);
  vig.addColorStop(0, 'rgba(20,10,30,0)');
  vig.addColorStop(1, 'rgba(20,10,34,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255,120,70,${state.flash * 0.34})`;
    ctx.fillRect(0, 0, W, H);
  }
}
