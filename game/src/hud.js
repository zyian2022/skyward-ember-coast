// Skyward — instruments and screens: heading / speed / altitude tapes, an
// artificial horizon, radar, hull-fuel-weapon gauges, the title hangar with
// three aircraft, upgrade choices, and the win / loss debriefs.

import { clamp, AIRCRAFT, MISSIONS, TAU } from './config.js';

const INK = '#eaf6ff';
const DIM = 'rgba(190,220,245,0.78)';
const GOLD = '#ffd23e';
const TEAL = '#37e0d4';
const RED = '#ff5040';
const GREEN = '#51e07a';

export function panel(ctx, x, y, w, h, r = 12, alpha = 0.62) {
  ctx.fillStyle = `rgba(8,16,32,${alpha})`;
  ctx.strokeStyle = 'rgba(120,220,255,0.42)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, label, value) {
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = color;
  const fw = Math.max(h, w * clamp(frac, 0, 1));
  ctx.beginPath(); ctx.roundRect(x, y, fw, h, h / 2); ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(label, x, y - 5);
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w, y - 5);
}

function headingTape(ctx, state, W) {
  const w = 380, x = W / 2 - w / 2, y = 14;
  panel(ctx, x, y, w, 46, 10, 0.55);
  const heading = ((state.player.heading % 360) + 360) % 360;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, w - 8, 38, 8); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 5) {
    const deg = Math.round((heading + d) / 5) * 5;
    const off = (deg - heading) * 2.75;
    const px = W / 2 + off;
    const norm = ((deg % 360) + 360) % 360;
    const major = norm % 30 === 0;
    ctx.strokeStyle = major ? INK : DIM;
    ctx.lineWidth = major ? 2.2 : 1.2;
    ctx.beginPath(); ctx.moveTo(px, y + 34); ctx.lineTo(px, y + (major ? 22 : 28)); ctx.stroke();
    if (major) {
      const names = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
      ctx.fillStyle = names[norm] ? GOLD : INK;
      ctx.font = names[norm] ? '900 16px system-ui, sans-serif' : '700 12px system-ui, sans-serif';
      ctx.fillText(names[norm] ?? String(norm / 10).padStart(2, '0'), px, y + 18);
    }
  }
  ctx.restore();
  // Centre caret and digital readout: heading is always on the HUD.
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.moveTo(W / 2 - 8, y + 40); ctx.lineTo(W / 2 + 8, y + 40); ctx.lineTo(W / 2, y + 50); ctx.closePath(); ctx.fill();
  panel(ctx, W / 2 - 52, y + 52, 104, 30, 8, 0.62);
  ctx.fillStyle = INK; ctx.font = '900 19px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(Math.round(heading)).padStart(3, '0')}°`, W / 2, y + 74);
}

function tape(ctx, x, y, h, value, step, unit, label, color) {
  panel(ctx, x, y, 86, h, 10, 0.55);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, 80, h - 6, 8); ctx.clip();
  ctx.textAlign = 'center';
  const base = Math.round(value / step) * step;
  for (let i = -5; i <= 5; i++) {
    const v = base + i * step;
    if (v < 0) continue;
    const py = y + h / 2 - (v - value) / step * 34;
    ctx.strokeStyle = DIM; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x + 12, py); ctx.lineTo(x + 30, py); ctx.stroke();
    ctx.fillStyle = INK; ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(String(v), x + 56, py + 4);
  }
  ctx.restore();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + 86, y + h / 2 - 11); ctx.lineTo(x + 86, y + h / 2 + 11); ctx.lineTo(x + 74, y + h / 2);
  ctx.closePath(); ctx.fill();
  panel(ctx, x - 4, y + h + 8, 94, 44, 8, 0.68);
  ctx.fillStyle = DIM; ctx.font = '800 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(label, x + 43, y + h + 25);
  ctx.fillStyle = INK; ctx.font = '900 20px system-ui, sans-serif';
  ctx.fillText(`${Math.round(value)} ${unit}`, x + 43, y + h + 46);
}

function radar(ctx, state, x, y, r) {
  panel(ctx, x - r - 8, y - r - 26, r * 2 + 16, r * 2 + 36, 12, 0.55);
  ctx.fillStyle = DIM; ctx.font = '800 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('RADAR', x, y - r - 10);
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
  ctx.fillStyle = 'rgba(6,30,26,0.9)'; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.strokeStyle = 'rgba(81,224,122,0.4)'; ctx.lineWidth = 1;
  for (const rr of [r * 0.36, r * 0.68, r]) {
    ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke();
  const sweep = state.t * 1.7 % TAU;
  const grad = ctx.createConicGradient ? ctx.createConicGradient(sweep, x, y) : null;
  if (grad) {
    grad.addColorStop(0, 'rgba(81,224,122,0.5)');
    grad.addColorStop(0.14, 'rgba(81,224,122,0)');
    grad.addColorStop(1, 'rgba(81,224,122,0)');
    ctx.fillStyle = grad; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (const obj of state.objects) {
    if (obj.z < 0 || obj.z > 2600) continue;
    const bx = x + clamp((obj.x - state.player.x) / 700, -1, 1) * r * 0.92;
    const by = y - clamp(obj.z / 2600, 0, 1) * r * 0.92;
    if (obj.kind === 'ring' && obj.state === 'open') { ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(bx, by, 4, 0, TAU); ctx.fill(); }
    if (obj.kind === 'drone' && obj.state === 'alive') { ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(bx, by, 3.6, 0, TAU); ctx.fill(); }
    if (obj.kind === 'pickup' && obj.state === 'waiting') { ctx.fillStyle = GREEN; ctx.fillRect(bx - 2.6, by - 2.6, 5.2, 5.2); }
  }
  if (state.runway && state.runway.z < 2600 && state.runway.z > -400) {
    const bx = x + clamp((state.runway.x - state.player.x) / 700, -1, 1) * r * 0.92;
    const by = y - clamp(state.runway.z / 2600, 0, 1) * r * 0.92;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(bx - 3, by - 8, 6, 16);
  }
  ctx.restore();
  // Own ship marker.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(x, y + r * 0.82 - 8); ctx.lineTo(x - 6, y + r * 0.82 + 6); ctx.lineTo(x + 6, y + r * 0.82 + 6); ctx.closePath(); ctx.fill();
}

function reticle(ctx, state, W, H) {
  const cx = W / 2, cy = H * 0.46;
  // Pitch ladder, rolling with the bank.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-state.player.bank * 0.55);
  ctx.strokeStyle = 'rgba(160,255,190,0.85)';
  ctx.fillStyle = 'rgba(160,255,190,0.95)';
  ctx.lineWidth = 2.2; ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center';
  for (const deg of [-20, -10, 10, 20]) {
    const y = (deg - state.player.pitch * 26) * 3.4;
    const wHalf = deg > 0 ? 86 : 64;
    ctx.beginPath();
    ctx.moveTo(-wHalf, y); ctx.lineTo(-34, y); ctx.lineTo(-34, y + (deg > 0 ? 9 : -9));
    ctx.moveTo(wHalf, y); ctx.lineTo(34, y); ctx.lineTo(34, y + (deg > 0 ? 9 : -9));
    ctx.stroke();
    ctx.fillText(String(Math.abs(deg)), -wHalf - 18, y + 4);
    ctx.fillText(String(Math.abs(deg)), wHalf + 18, y + 4);
  }
  // Horizon line.
  const hy = -state.player.pitch * 88;
  ctx.strokeStyle = 'rgba(160,255,190,0.55)';
  ctx.beginPath(); ctx.moveTo(-190, hy); ctx.lineTo(-52, hy); ctx.moveTo(52, hy); ctx.lineTo(190, hy); ctx.stroke();
  ctx.restore();
  // Flight-path marker + gun reticle.
  const fx = cx + state.player.bank * 60, fy = cy - state.player.pitch * 70;
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(fx, fy, 13, 0, TAU); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(fx - 30, fy); ctx.lineTo(fx - 13, fy);
  ctx.moveTo(fx + 13, fy); ctx.lineTo(fx + 30, fy);
  ctx.moveTo(fx, fy - 13); ctx.lineTo(fx, fy - 24);
  ctx.stroke();
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(fx, fy, 2.6, 0, TAU); ctx.fill();
  // Fixed boresight.
  ctx.strokeStyle = 'rgba(234,246,255,0.9)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 30, 0, TAU); ctx.stroke();
  ctx.beginPath();
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    ctx.moveTo(cx + dx * 30, cy + dy * 30);
    ctx.lineTo(cx + dx * 44, cy + dy * 44);
  }
  ctx.stroke();
}

export function drawHUD(ctx, state, W, H) {
  const mission = MISSIONS[state.level - 1];
  // Mission / score block, top-left.
  panel(ctx, 16, 14, 308, 118, 12, 0.62);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD; ctx.font = '900 13px system-ui, sans-serif';
  ctx.fillText(`MISSION ${state.level} / ${MISSIONS.length}`, 32, 40);
  ctx.fillStyle = INK; ctx.font = '900 21px system-ui, sans-serif';
  ctx.fillText(mission.name, 32, 66);
  ctx.fillStyle = DIM; ctx.font = '700 13px system-ui, sans-serif';
  const objective = state.phase === 'landing'
    ? 'OBJECTIVE: LAND ON RUNWAY 27'
    : `OBJECTIVE: RINGS ${state.ringsGot} / ${state.ringsNeeded}`;
  ctx.fillText(objective, 32, 90);
  // Ring pips.
  for (let i = 0; i < state.ringsNeeded; i++) {
    ctx.beginPath(); ctx.arc(40 + i * 21, 112, 7, 0, TAU);
    ctx.fillStyle = i < state.ringsGot ? GOLD : 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6; ctx.stroke();
  }
  ctx.fillStyle = INK; ctx.font = '900 17px system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(state.score.toLocaleString('en-US'), 308, 40);
  ctx.fillStyle = DIM; ctx.font = '800 11px system-ui, sans-serif';
  ctx.fillText('SCORE', 308, 56);
  if (state.combo > 1) {
    ctx.fillStyle = GOLD; ctx.font = '900 17px system-ui, sans-serif';
    ctx.fillText(`COMBO ×${state.combo}`, 308, 82);
  }
  // Clock.
  const t = Math.max(0, Math.ceil(state.timeLeft));
  panel(ctx, 16, 142, 150, 44, 10, 0.6);
  ctx.fillStyle = t <= 15 ? RED : INK;
  ctx.font = '900 24px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`⏱ ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, 30, 173);
  ctx.fillStyle = DIM; ctx.font = '800 11px system-ui, sans-serif';
  ctx.fillText(`DRONES DOWN ${state.dronesDown}`, 176, 168);

  headingTape(ctx, state, W);
  radar(ctx, state, W - 92, 104, 66);
  tape(ctx, 22, H * 0.34, 230, state.player.speed, 50, 'KT', 'AIRSPEED', TEAL);
  tape(ctx, W - 108, H * 0.34, 230, state.player.alt * 3.281, 500, 'FT', 'ALTITUDE', GOLD);
  reticle(ctx, state, W, H);

  // Hull / fuel / throttle, bottom-left.
  panel(ctx, 16, H - 132, 300, 116, 12, 0.62);
  const hullFrac = state.hull / state.maxHull;
  bar(ctx, 32, H - 92, 268, 15, hullFrac, hullFrac > 0.45 ? GREEN : hullFrac > 0.22 ? GOLD : RED,
    'HULL', `${Math.ceil(state.hull)} / ${state.maxHull}`);
  const fuelFrac = state.fuel / state.maxFuel;
  bar(ctx, 32, H - 56, 268, 15, fuelFrac, fuelFrac > 0.3 ? '#ffb02e' : RED,
    'FUEL', `${Math.round(fuelFrac * 100)}%`);
  bar(ctx, 32, H - 24, 268, 11, state.player.throttle, TEAL,
    'THROTTLE', `${Math.round(state.player.throttle * 100)}%`);

  // Weapons, bottom-right.
  panel(ctx, W - 316, H - 132, 300, 116, 12, 0.62);
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM; ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText('CANNON  [SPACE]', W - 300, H - 104);
  bar(ctx, W - 300, H - 92, 268, 12, 1 - state.heat, state.heat > 0.8 ? RED : TEAL, '', '');
  ctx.fillStyle = DIM; ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText('MISSILES  [F = LOCK + FIRE]', W - 300, H - 58);
  for (let i = 0; i < state.maxMissiles; i++) {
    const x = W - 292 + i * 27, y = H - 42;
    ctx.fillStyle = i < state.missiles ? '#f2f5fa' : 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.roundRect(x, y, 10, 26, 5); ctx.fill();
    ctx.fillStyle = i < state.missiles ? RED : 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.moveTo(x, y + 3); ctx.lineTo(x + 5, y - 7); ctx.lineTo(x + 10, y + 3); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = state.lockReady ? RED : state.lockId ? GOLD : DIM;
  ctx.font = '900 14px system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(state.lockReady ? '● LOCKED' : state.lockId ? '◐ LOCKING' : '○ NO LOCK', W - 32, H - 104);

  // Centre warnings.
  const warnings = [];
  if (state.player.alt < 85 && state.phase !== 'landing') warnings.push('⚠ PULL UP — TERRAIN');
  if (state.fuel / state.maxFuel < 0.18) warnings.push('⚠ LOW FUEL');
  if (state.hull / state.maxHull < 0.25) warnings.push('⚠ HULL CRITICAL');
  if (state.player.speed < 150) warnings.push('⚠ STALL — ADD THROTTLE');
  if (warnings.length && state.mode === 'playing') {
    ctx.textAlign = 'center';
    ctx.font = '900 21px system-ui, sans-serif';
    warnings.forEach((w, i) => {
      const y = H * 0.24 + i * 30;
      const width = ctx.measureText(w).width + 36;
      panel(ctx, W / 2 - width / 2, y - 24, width, 34, 9, 0.66);
      ctx.fillStyle = (state.t * 2 + i) % 1 < 0.72 ? RED : '#ffb3ab';
      ctx.fillText(w, W / 2, y);
    });
  }

  // Transient centre message (ring cleared, drone down, go-around…).
  if (state.message && state.t < state.message.until) {
    const a = clamp((state.message.until - state.t) / 0.5, 0, 1);
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.fillStyle = GOLD;
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 10;
    ctx.fillText(state.message.text, W / 2, H * 0.205);
    if (state.message.sub) {
      ctx.fillStyle = INK; ctx.font = '800 17px system-ui, sans-serif';
      ctx.fillText(state.message.sub, W / 2, H * 0.205 + 30);
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  // Controls strip.
  ctx.fillStyle = 'rgba(8,16,32,0.5)';
  ctx.beginPath(); ctx.roundRect(W / 2 - 330, H - 34, 660, 24, 8); ctx.fill();
  ctx.fillStyle = DIM; ctx.font = '700 12.5px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('Mouse / ←→↑↓ steer · Shift/Ctrl throttle · Space cannon · F missile · P pause · M mute', W / 2, H - 18);
}

function statBar(ctx, x, y, w, label, frac, color) {
  ctx.fillStyle = DIM; ctx.font = '800 11px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 4);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x + 62, y - 6, w - 62, 10, 5); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x + 62, y - 6, Math.max(10, (w - 62) * clamp(frac, 0, 1)), 10, 5); ctx.fill();
}

export function drawTitle(ctx, state, W, H) {
  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, 'rgba(8,14,34,0.55)');
  shade.addColorStop(0.45, 'rgba(8,14,34,0.08)');
  shade.addColorStop(1, 'rgba(8,14,34,0.72)');
  ctx.fillStyle = shade; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD; ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText('✦  EMBER COAST PATROL  ✦', W / 2, 58);
  ctx.font = '900 96px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(255,140,50,0.75)'; ctx.shadowBlur = 34;
  const titleGrad = ctx.createLinearGradient(0, 60, 0, 160);
  titleGrad.addColorStop(0, '#ffffff'); titleGrad.addColorStop(0.55, '#ffe2ae'); titleGrad.addColorStop(1, '#ff9a4d');
  ctx.fillStyle = titleGrad;
  ctx.fillText('SKYWARD', W / 2, 152);
  ctx.shadowBlur = 0;
  ctx.fillStyle = INK; ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText('Thread the rings. Down the drones. Land before dusk.', W / 2, 186);
  // Mission ladder, right side.
  panel(ctx, W - 318, 212, 292, 196, 12, 0.6);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD; ctx.font = '900 13px system-ui, sans-serif';
  ctx.fillText('FIVE MISSIONS TO DUSK', W - 296, 240);
  MISSIONS.forEach((m, i) => {
    ctx.fillStyle = INK; ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${m.name}`, W - 296, 270 + i * 27);
    ctx.fillStyle = DIM; ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(`${m.rings} rings`, W - 48, 270 + i * 27);
    ctx.textAlign = 'left';
  });
  // How to play, left side.
  panel(ctx, 26, 212, 292, 196, 12, 0.6);
  ctx.fillStyle = GOLD; ctx.font = '900 13px system-ui, sans-serif';
  ctx.fillText('HOW TO FLY', 48, 240);
  const lines = [
    '🖱  Mouse or ← → ↑ ↓ — steer',
    '⇧ / Ctrl — throttle up / down',
    '␣  Space — cannon (watch the heat)',
    'F — lock a drone, then fire a missile',
    '◎  Gold ring next · centre = perfect',
    '🛬 Slow + low + centred to land',
  ];
  ctx.font = '700 14.5px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillStyle = INK;
    ctx.fillText(line, 48, 270 + i * 24);
  });
  // Aircraft cards.
  const cardW = Math.min(350, W / 3 - 36), cardH = 196;
  const startX = W / 2 - (cardW * 3 + 36) / 2, cardY = H - cardH - 74;
  AIRCRAFT.forEach((ac, i) => {
    const x = startX + i * (cardW + 18);
    const selected = i === state.aircraftIndex;
    panel(ctx, x, cardY, cardW, cardH, 14, selected ? 0.84 : 0.62);
    if (selected) {
      ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(x, cardY, cardW, cardH, 14); ctx.stroke();
    }
    // Mini jet silhouette in the aircraft's colours.
    ctx.save(); ctx.translate(x + cardW / 2, cardY + 52); ctx.scale(0.34, 0.34);
    ctx.fillStyle = ac.wing;
    ctx.beginPath(); ctx.moveTo(-215, 40); ctx.lineTo(-26, -26); ctx.lineTo(26, -26); ctx.lineTo(215, 40); ctx.lineTo(205, 58); ctx.lineTo(60, 52); ctx.lineTo(-60, 52); ctx.lineTo(-205, 58); ctx.closePath(); ctx.fill();
    ctx.fillStyle = ac.body;
    ctx.beginPath(); ctx.ellipse(0, -2, 34, 88, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = ac.accent; ctx.fillRect(-7, -84, 14, 118);
    ctx.fillStyle = ac.canopy;
    ctx.beginPath(); ctx.ellipse(0, -50, 16, 36, 0, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = selected ? GOLD : INK; ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(`${i + 1} · ${ac.name}`, x + cardW / 2, cardY + 104);
    ctx.fillStyle = DIM; ctx.font = '700 12.5px system-ui, sans-serif';
    ctx.fillText(ac.role, x + cardW / 2, cardY + 124);
    statBar(ctx, x + 26, cardY + 146, cardW - 52, 'SPEED', ac.speed / 1.25, TEAL);
    statBar(ctx, x + 26, cardY + 166, cardW - 52, 'AGILITY', ac.agility / 1.4, GOLD);
    statBar(ctx, x + 26, cardY + 186, cardW - 52, 'ARMOUR', ac.armor / 160, GREEN);
  });
  const pulse = 0.72 + Math.sin(state.t * 4) * 0.28;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff'; ctx.font = '900 25px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('PRESS ENTER OR CLICK TO TAKE OFF', W / 2, H - 34);
  ctx.globalAlpha = 1;
  if (state.best > 0) {
    ctx.fillStyle = DIM; ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText(`BEST SCORE ${state.best.toLocaleString('en-US')}`, W / 2, 214);
  }
}

export function drawUpgrade(ctx, state, W, H) {
  ctx.fillStyle = 'rgba(6,10,24,0.62)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = GREEN; ctx.font = '900 20px system-ui, sans-serif';
  ctx.fillText('✓ TOUCHDOWN — MISSION COMPLETE', W / 2, H * 0.2);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText('Choose an upgrade', W / 2, H * 0.2 + 58);
  ctx.fillStyle = DIM; ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(`Score ${state.score.toLocaleString('en-US')} · Next: ${MISSIONS[state.level]?.name ?? 'Dusk'} — press 1, 2 or 3`, W / 2, H * 0.2 + 92);
  const cardW = 330, cardH = 230, startX = W / 2 - (cardW * 3 + 40) / 2, y = H * 0.42;
  state.upgradeChoices.forEach((up, i) => {
    const x = startX + i * (cardW + 20);
    panel(ctx, x, y, cardW, cardH, 16, 0.86);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x, y, cardW, cardH, 16); ctx.stroke();
    ctx.fillStyle = GOLD; ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillText(up.icon, x + cardW / 2, y + 86);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText(up.name, x + cardW / 2, y + 132);
    ctx.fillStyle = DIM; ctx.font = '700 16px system-ui, sans-serif';
    const words = up.text.split(' ');
    let line = '', ly = y + 162;
    for (const word of words) {
      if ((line + word).length > 30) { ctx.fillText(line.trim(), x + cardW / 2, ly); ly += 22; line = ''; }
      line += word + ' ';
    }
    ctx.fillText(line.trim(), x + cardW / 2, ly);
    ctx.fillStyle = TEAL; ctx.font = '900 18px system-ui, sans-serif';
    ctx.fillText(`PRESS ${i + 1}`, x + cardW / 2, y + cardH - 22);
  });
}

export function drawEnd(ctx, state, W, H) {
  const won = state.mode === 'win';
  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, won ? 'rgba(10,26,20,0.42)' : 'rgba(34,8,10,0.5)');
  shade.addColorStop(1, 'rgba(6,10,24,0.78)');
  ctx.fillStyle = shade; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? GOLD : RED;
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.fillText(won ? '✦ ALL FIVE MISSIONS FLOWN ✦' : '✦ AIRCRAFT DOWN ✦', W / 2, H * 0.16);
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.shadowColor = won ? 'rgba(255,190,60,0.8)' : 'rgba(255,70,50,0.8)';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(won ? 'DUSK PATROL COMPLETE' : 'MISSION FAILED', W / 2, H * 0.16 + 82);
  ctx.shadowBlur = 0;
  ctx.fillStyle = INK; ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(won
    ? 'The Ember Coast sleeps safe tonight. Beautiful flying, pilot.'
    : state.lossReason || 'The coast will need another pilot tomorrow.', W / 2, H * 0.16 + 120);
  // Debrief panel.
  const pw = 640, px = W / 2 - pw / 2, py = H * 0.44;
  panel(ctx, px, py, pw, 252, 16, 0.82);
  const accuracy = state.shots > 0 ? Math.round(state.hits / state.shots * 100) : 0;
  const rows = [
    ['FINAL SCORE', state.score.toLocaleString('en-US')],
    ['MISSIONS FLOWN', `${won ? MISSIONS.length : state.level - 1} / ${MISSIONS.length}`],
    ['RINGS THREADED', `${state.totalRings}  (${state.perfectRings} perfect)`],
    ['DRONES DOWN', String(state.dronesDown)],
    ['CANNON ACCURACY', `${accuracy}%`],
    ['BEST COMBO', `×${state.bestCombo}`],
  ];
  rows.forEach(([label, value], i) => {
    const y = py + 46 + i * 36;
    ctx.fillStyle = DIM; ctx.font = '800 15px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(label, px + 44, y);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 21px system-ui, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(value, px + pw - 130, y);
  });
  // Grade medallion.
  const grade = !won ? '—' : state.score >= 26000 ? 'S' : state.score >= 20000 ? 'A' : state.score >= 15000 ? 'B' : 'C';
  ctx.beginPath(); ctx.arc(px + pw - 62, py + 126, 46, 0, TAU);
  ctx.fillStyle = won ? GOLD : 'rgba(255,255,255,0.16)'; ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = won ? '#4a2c00' : DIM;
  ctx.font = '900 52px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(grade, px + pw - 62, py + 144);
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  ctx.fillText('GRADE', px + pw - 62, py + 196);
  const pulse = 0.72 + Math.sin(state.t * 4) * 0.28;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff'; ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER TO FLY AGAIN', W / 2, H - 42);
  ctx.globalAlpha = 1;
}

export function drawPaused(ctx, state, W, H) {
  ctx.fillStyle = 'rgba(6,10,24,0.55)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff'; ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('PAUSED', W / 2, H / 2 - 8);
  ctx.fillStyle = DIM; ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText('P or Esc to resume · M to mute · R to restart mission', W / 2, H / 2 + 34);
}
