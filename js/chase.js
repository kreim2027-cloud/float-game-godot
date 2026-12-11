/* Chase camera - the tube seen from behind, the canyon receding to a vanishing point.
   Pure rendering: it reads G/IMG and never touches gameplay state. */
'use strict';

const CH = {
  F: 360,          // focal length, screen px per world px at depth 1
  HC: 395,         // camera height above the water, world px
  ZP: 340,         // depth of the player's tube in front of the camera
  HZ: 326,         // horizon line on a 960 tall screen
  CX: 270,
  CHAN: 470,       // channel width in world px (same as the top-down play field)
  RIM: 540,        // canyon rim height above the water
  WALLX: 150,      // how far the rock face leans back from the water edge
  ZN: 150, ZF: 60000,
  camX: 270,
  wake: [],
  t: 0
};

/* ---- projection ---- */
function chZof(y) { return (PLAYER_Y - y) + CH.ZP; }              // world y -> depth from the camera
function chGround(X, Z) {                                        // world point on the water -> screen
  const z = Math.max(40, Z);
  return { x: CH.CX + CH.F * (X - CH.camX) / z, y: CH.HZ + CH.F * CH.HC / z, s: CH.F / z };
}
function chHalfW(Z) { return CH.F * (CH.CHAN / 2) / Math.max(40, Z); }

/* ---- palette sampled from the equipped tube art ---- */
let TUBE_COL = { base: '#ff7a1a', dark: '#b8480a', light: '#ffd08a' };
function tubePalette() {
  const im = equippedImg();
  if (!im || !im.width) return TUBE_COL;
  if (TUBE_COL.src === im.src) return TUBE_COL;
  const c = document.createElement('canvas');
  c.width = 48; c.height = 48;
  const g = c.getContext('2d');
  g.drawImage(im, 0, 0, 48, 48);
  let r = 0, gg = 0, b = 0, n = 0;
  try {
    const d = g.getImageData(0, 0, 48, 48).data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 200) continue;
      const lum = (d[i] + d[i + 1] + d[i + 2]) / 3;
      if (lum > 235 || lum < 30) continue;
      r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++;
    }
  } catch (e) { return TUBE_COL; }
  if (n > 40) {
    r = (r / n) | 0; gg = (gg / n) | 0; b = (b / n) | 0;
    TUBE_COL = {
      base: `rgb(${r},${gg},${b})`,
      dark: `rgb(${(r * 0.55) | 0},${(gg * 0.5) | 0},${(b * 0.5) | 0})`,
      light: `rgb(${Math.min(255, (r * 1.35) | 0)},${Math.min(255, (gg * 1.3) | 0)},${Math.min(255, (b * 1.25) | 0)})`,
      src: im.src
    };
  }
  return TUBE_COL;
}

/* ---- helpers ---- */
function chTrap(ctx, z0, z1, inset) {
  const hw0 = chHalfW(z0) - (inset || 0), hw1 = chHalfW(z1) - (inset || 0);
  const y0 = CH.HZ + CH.F * CH.HC / z0, y1 = CH.HZ + CH.F * CH.HC / z1;
  ctx.beginPath();
  ctx.moveTo(CH.CX - hw0, y0);
  ctx.lineTo(CH.CX + hw0, y0);
  ctx.lineTo(CH.CX + hw1, y1);
  ctx.lineTo(CH.CX - hw1, y1);
  ctx.closePath();
  return { y0, y1, hw0, hw1 };
}

/* ---- the canyon floor and walls ---- */
function chDrawWalls(ctx, slope) {
  const HZ = CH.HZ;
  const g = ctx.createLinearGradient(0, HZ - 10, 0, 960);
  g.addColorStop(0, '#3f3a33');
  g.addColorStop(0.30, '#524a40');
  g.addColorStop(0.70, '#5f564a');
  g.addColorStop(1, '#6c6253');
  ctx.fillStyle = g;
  ctx.fillRect(0, HZ - 10, 540, 960 - HZ + 10);

  // boulders scattered on the banks
  for (let i = 0; i < 150; i++) {
    const t = (i * 53 % 100) / 100;
    const z = 1 / (1 / CH.ZF + (1 / CH.ZN - 1 / CH.ZF) * t);
    const side = i % 2 ? 1 : -1;
    const off = 14 + ((i * 17) % 240);
    const x = CH.CX + side * (chHalfW(z) + CH.F * off / z);
    const y = HZ + CH.F * CH.HC / z + ((i * 29) % 46) - 23;
    const r = Math.max(1.2, 26 * CH.F / z * (0.4 + ((i * 7) % 10) / 12));
    ctx.fillStyle = 'rgba(28,26,23,.35)';
    ctx.beginPath(); ctx.ellipse(x + r * 0.3, y + r * 0.4, r * 1.5, r * 0.9, i, 0, 7); ctx.fill();
    ctx.fillStyle = i % 3 ? '#6e675b' : '#7d7568';
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.4, r * 0.85, i, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(190,184,168,.25)';
    ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.25, r * 0.8, r * 0.4, i, 0, 7); ctx.fill();
  }

  for (let k = 1; k <= 5; k++) {
    const off0 = k * 46, off1 = off0 + 26 + k * 4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      const edge = (o, i) => {
        const t = i / 36;
        const z = 1 / (1 / CH.ZF + (1 / CH.ZN - 1 / CH.ZF) * t);
        return [CH.CX + side * (chHalfW(z) + CH.F * o / z), HZ + CH.F * CH.HC / z];
      };
      let p0 = edge(off0, 0);
      ctx.moveTo(p0[0], p0[1]);
      for (let i = 1; i <= 36; i++) { const p = edge(off0, i); ctx.lineTo(p[0], p[1]); }
      for (let i = 36; i >= 0; i--) { const p = edge(off1, i); ctx.lineTo(p[0], p[1]); }
      ctx.closePath();
      ctx.fillStyle = k % 2 ? 'rgba(24,22,18,.22)' : 'rgba(198,190,170,.10)';
      ctx.fill();
    }
  }

  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const z = 1 / (1 / CH.ZF + (1 / CH.ZN - 1 / CH.ZF) * (i / 40));
      const x = CH.CX + side * chHalfW(z);
      const y = HZ + CH.F * CH.HC / z;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(14,22,20,.45)';
    ctx.lineWidth = 10;
    ctx.stroke();
  }

  // canyon walls rising on both sides, converging on the vanishing point
  for (const side of [-1, 1]) {
    const inner = [], top = [];
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      const z = 1 / (1 / CH.ZF + (1 / CH.ZN - 1 / CH.ZF) * t);
      const xi = CH.CX + side * (chHalfW(z) + CH.F * 230 / z);
      inner.push([xi, HZ + CH.F * CH.HC / z]);
      top.push([xi, HZ + CH.F * (CH.HC - 330) / z + Math.sin(t * 14 + side) * CH.F * 26 / z]);
    }
    ctx.beginPath();
    ctx.moveTo(inner[0][0], inner[0][1]);
    for (const q of inner) ctx.lineTo(q[0], q[1]);
    for (let i = top.length - 1; i >= 0; i--) ctx.lineTo(top[i][0], top[i][1]);
    ctx.closePath();
    const wg = ctx.createLinearGradient(0, HZ - 200, 0, 960);
    wg.addColorStop(0, '#2a241d');
    wg.addColorStop(0.5, '#40372c');
    wg.addColorStop(1, '#57493a');
    ctx.fillStyle = wg;
    ctx.fill();

    ctx.save();
    ctx.clip();
    for (let k = 1; k <= 4; k++) {
      const f = k / 5;
      ctx.beginPath();
      for (let i = 0; i <= 30; i++) {
        const t = i / 30;
        const z = 1 / (1 / CH.ZF + (1 / CH.ZN - 1 / CH.ZF) * t);
        const xi = CH.CX + side * (chHalfW(z) + CH.F * 230 / z);
        const yi = HZ + CH.F * CH.HC / z;
        const yt = HZ + CH.F * (CH.HC - 330) / z + Math.sin(t * 14 + side) * CH.F * 26 / z;
        const y = yi + (yt - yi) * f;
        if (i === 0) ctx.moveTo(xi, y); else ctx.lineTo(xi, y);
      }
      ctx.strokeStyle = k % 2 ? 'rgba(16,12,8,.22)' : 'rgba(196,176,146,.07)';
      ctx.lineWidth = 3 + k;
      ctx.stroke();
    }
    ctx.restore();
  }

  // haze where the bank meets the sky
  const hz2 = ctx.createLinearGradient(0, HZ - 8, 0, HZ + 80);
  hz2.addColorStop(0, 'rgba(58,100,114,.9)');
  hz2.addColorStop(1, 'rgba(58,100,114,0)');
  ctx.fillStyle = hz2;
  ctx.fillRect(0, HZ - 8, 540, 88);

  for (const side of [-1, 1]) {
    for (let i = 0; i < 46; i++) {
      const t = (i * 37 % 100) / 100;
      const z = 1 / (1 / CH.ZF + (1 / CH.ZN - 1 / CH.ZF) * t);
      const off = 10 + (i % 5) * 22;
      const x = CH.CX + side * (chHalfW(z) + CH.F * off / z);
      const y = HZ + CH.F * CH.HC / z + Math.sin(i) * 6;
      const r = Math.max(1.5, 30 * CH.F / z * (0.35 + (i % 4) * 0.25));
      ctx.fillStyle = i % 3 ? 'rgba(92,120,58,.45)' : 'rgba(70,96,48,.4)';
      ctx.beginPath(); ctx.ellipse(x, y, r * 1.7, r, 0, 0, 7); ctx.fill();
    }
  }
}

/* ---- the water ---- */
function chDrawWater(ctx, slope, sp) {
  // base funnel
  const zTop = CH.ZF, zBot = CH.ZN;
  const band = chTrap(ctx, zTop, zBot, 0);
  const g = ctx.createLinearGradient(0, band.y0, 0, band.y1);
  g.addColorStop(0, '#123f52');
  g.addColorStop(0.25, '#1d6380');
  g.addColorStop(0.6, '#2a7f9d');
  g.addColorStop(1, '#3796b4');
  ctx.fillStyle = g;
  ctx.fill();

  // the slide texture, sampled row by row so the water flows smoothly to the horizon
  const tile = IMG[stage().road];
  if (tile) {
    ctx.save();
    chTrap(ctx, zTop, zBot, 0);
    ctx.clip();
    const yStart = Math.max(CH.HZ + 2, CH.HZ + CH.F * CH.HC / zTop);
    for (let y = Math.floor(yStart); y < 960; y += 2) {
      const z = CH.F * CH.HC / Math.max(0.5, (y - CH.HZ));
      const hw = chHalfW(z);
      if (hw < 0.5) continue;
      const v = ((z * 0.85 + G.distPx * 1.15) % (tile.height - 3));
      ctx.globalAlpha = 0.34 + 0.34 * (1 - Math.min(1, (y - CH.HZ) / 520));
      // sample only the clean middle of the slide tile: its edges carry the
      // old road lane markings, which have no place on a canyon river
      const sx0 = tile.width * 0.34, sw = Math.max(4, tile.width * 0.32);
      ctx.drawImage(tile, sx0, v, sw, 2, CH.CX - hw, y, hw * 2, 2.6);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // foam breaking against the rock: patches, not a painted line
  for (const side of [-1, 1]) {
    for (let i = 0; i < 44; i++) {
      const t = (i * 41 % 100) / 100;
      const z = 1 / (1 / zTop + (1 / zBot - 1 / zTop) * t);
      const hw = chHalfW(z);
      const y = CH.HZ + CH.F * CH.HC / z;
      const x = CH.CX + side * (hw - 2 - ((i * 13) % 26));
      const r = Math.max(0.6, 3.4 * CH.F / z * (0.5 + (i % 5) / 6));
      ctx.fillStyle = `rgba(238,252,255,${0.05 + (i % 4) * 0.028})`;
      ctx.beginPath(); ctx.ellipse(x, y, r * 1.6, r * 0.5, side * 0.35, 0, 7); ctx.fill();
    }
  }

  // the banks reflected in the water near each edge
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= 30; i++) {
      const z = 1 / (1 / zTop + (1 / zBot - 1 / zTop) * (i / 30));
      const x = CH.CX + side * chHalfW(z);
      const y = CH.HZ + CH.F * CH.HC / z;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let i = 30; i >= 0; i--) {
      const z = 1 / (1 / zTop + (1 / zBot - 1 / zTop) * (i / 30));
      const x = CH.CX + side * (chHalfW(z) - CH.F * 60 / z);
      const y = CH.HZ + CH.F * CH.HC / z;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(10,34,44,.35)';
    ctx.fill();
  }

  // streaks running towards the camera: fixed world spots, so they accelerate as they near
  ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const seed = (i * 73 % 100) / 100;
    const X = CH.CX + (seed - 0.5) * CH.CHAN * 0.92 + Math.sin(i * 2.1 + CH.t * 0.6) * 12;
    const zA = 1 / (1 / CH.ZF + (1 / CH.ZN - 1 / CH.ZF) * ((seed * 3.1 + G.distPx / 900) % 1));
    const len = 10 + 34 * (1 - zA / CH.ZF);
    const a = chGround(X, zA), b = chGround(X, Math.max(CH.ZN * 0.9, zA - len));
    ctx.strokeStyle = `rgba(226,248,255,${0.04 + 0.11 * (1 - zA / CH.ZF)})`;
    ctx.lineWidth = Math.max(0.8, 2.2 * (1 - zA / CH.ZF) + 0.8);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
}

/* ---- the tube from behind ---- */
function chDrawTube(ctx) {
  const jumpH = G.jumpT > 0 ? Math.sin(Math.PI * G.jumpT / JUMP_TIME) : 0;
  const bob = Math.sin(G.t * 9) * 2.2;
  const p = chGround(G.playerX, CH.ZP);
  const k = p.s;                                   // screen px per world px at the tube
  const x = p.x, y = p.y - bob - jumpH * 46 * k;
  const lean = Math.max(-0.35, Math.min(0.35, G.vx / 900)) * (G.alive ? 1 : 0);
  const col = tubePalette();
  const HERO = 1.45;
  const rx = 46 * k * HERO * (1 + jumpH * 0.08), ry = 19 * k * HERO * (1 + jumpH * 0.08);

  // shadow on the water
  ctx.save();
  ctx.globalAlpha = 0.35 * (1 - jumpH * 0.6);
  ctx.fillStyle = '#08222c';
  ctx.beginPath(); ctx.ellipse(x, p.y + 6 * k, rx * 1.05, ry * 0.55, 0, 0, 7); ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);

  if (!G.alive) {
    // tumbled: the ring on its side with the rider gone
    ctx.rotate(0.9);
    ctx.globalAlpha = 0.9;
  }

  // the ring itself: outer body, then the hole, then the lit rear face
  const grd = ctx.createLinearGradient(0, -ry, 0, ry);
  grd.addColorStop(0, col.light);
  grd.addColorStop(0.45, col.base);
  grd.addColorStop(1, col.dark);
  ctx.fillStyle = grd;
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 7); ctx.fill();

  ctx.fillStyle = 'rgba(10,32,40,.92)';
  ctx.beginPath(); ctx.ellipse(0, -ry * 0.22, rx * 0.56, ry * 0.5, 0, 0, 7); ctx.fill();

  // inner wall of the ring catching the light
  ctx.strokeStyle = 'rgba(255,255,255,.35)';
  ctx.lineWidth = Math.max(1.5, 2.2 * k);
  ctx.beginPath(); ctx.ellipse(0, -ry * 0.22, rx * 0.56, ry * 0.5, 0, 0.15, Math.PI - 0.15); ctx.stroke();

  // rider seen from behind
  if (G.alive) {
    const skin = '#c98b57';
    ctx.fillStyle = '#1d4f7a';                       // shirt
    ctx.beginPath(); ctx.ellipse(0, -ry * 0.75, rx * 0.42, ry * 0.62, 0, 0, 7); ctx.fill();
    ctx.fillStyle = skin;                            // head
    ctx.beginPath(); ctx.arc(0, -ry * 1.25, rx * 0.2, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(20,26,34,.85)';            // hair
    ctx.beginPath(); ctx.arc(0, -ry * 1.33, rx * 0.2, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
    ctx.strokeStyle = skin;                          // arms out to the ring
    ctx.lineWidth = Math.max(2, 5 * k);
    ctx.beginPath();
    ctx.moveTo(-rx * 0.30, -ry * 0.85); ctx.lineTo(-rx * 0.86, -ry * 0.18);
    ctx.moveTo(rx * 0.30, -ry * 0.85); ctx.lineTo(rx * 0.86, -ry * 0.18);
    ctx.stroke();
  }
  ctx.restore();
}

/* ---- wake: foam left behind, growing as it comes at the camera ---- */
function chStepWake() {
  const sp = speed();
  if (!CH.wake.length) {                       // first frame: seed a trail behind the tube
    for (let i = 0; i < 16; i++) {
      CH.wake.push({ x: G.playerX + rand(-16, 16), z: CH.ZP - 10 - i * 9,
        life: 1 - i / 18, r: 9 + i * 1.6 });
    }
  }
  for (const p of CH.wake) { p.z -= sp * 0.016 * 1.15; p.life -= 0.016; p.r += 0.05; }
  CH.wake = CH.wake.filter(p => p.life > 0 && p.z > CH.ZN * 0.8);
  if (Math.random() < 0.55) {
    CH.wake.push({
      x: G.playerX + rand(-18, 18), z: CH.ZP - 6 - Math.random() * 10,
      life: 1, r: 8 + Math.random() * 8
    });
  }
}
function chDrawWake(ctx) {
  for (const p of CH.wake) {
    const g = chGround(p.x, p.z);
    const a = Math.max(0, Math.min(1, p.life)) * 0.22;
    const rx = p.r * g.s * 1.1, ry = p.r * g.s * 0.34;
    ctx.strokeStyle = `rgba(255,255,255,${a})`;
    ctx.lineWidth = Math.max(1, 3 * g.s);
    ctx.beginPath(); ctx.ellipse(g.x, g.y, rx, ry, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = `rgba(226,248,255,${a * 0.35})`;
    ctx.beginPath(); ctx.ellipse(g.x, g.y, rx * 0.7, ry * 0.7, 0, 0, 7); ctx.fill();
  }
}

/* ---- everything on the water, drawn far to near ---- */
function chDrawActors(ctx) {
  const items = [];
  for (const o of G.obstacles) items.push({ z: chZof(o.y), kind: 'obs', o });
  for (const c of G.coins) items.push({ z: chZof(c.y), kind: 'coin', o: c });
  for (const z of G.zones) items.push({ z: chZof(z.y), kind: 'zone', o: z });
  items.sort((a, b) => b.z - a.z);

  for (const it of items) {
    if (it.kind === 'zone') {
      const z0 = it.z, z1 = it.z - it.o.h;
      if (z1 < CH.ZN * 0.7) continue;
      const band = chTrap(ctx, Math.max(CH.ZN * 0.7, z0), Math.max(CH.ZN * 0.75, z1), 0);
      const pool = IMG.water_pool;
      if (pool) {
        ctx.save(); ctx.globalAlpha = 0.75; ctx.clip();
        const hw = chHalfW(Math.max(CH.ZN * 0.75, z1));
        ctx.drawImage(pool, CH.CX - hw, band.y1, hw * 2, Math.max(2, band.y0 - band.y1));
        ctx.restore();
      }
      const sign = IMG.support_sign;
      if (sign) {
        const g = chGround(it.o.x, Math.max(CH.ZN * 0.8, z0));
        const s = g.s * 74;
        ctx.globalAlpha = 0.95;
        ctx.drawImage(sign, g.x - s / 2, g.y - s, s, s);
        ctx.globalAlpha = 1;
      }
      continue;
    }
    const g = chGround(it.o.x, it.z);
    if (g.y < CH.HZ - 40 || g.y > 1180) continue;
    if (it.kind === 'coin') {
      const s = 32 * g.s * (1 + Math.sin(it.o.ph) * 0.08);
      const img = IMG.coin;
      if (img) ctx.drawImage(img, g.x - s / 2, g.y - s, s, s);
      continue;
    }
    const o = it.o;
    let img = IMG[o.img];
    if (o.kind === 'ped') img = IMG[o.img + '_' + (o.frame || 0)];
    if (!img) continue;
    const ww = o.w * g.s;
    const hh = (img.height * ww / img.width) * 0.62;      // top-down art, foreshortened on the ground plane
    ctx.save();
    ctx.globalAlpha = Math.min(0.5, Math.max(0.08, (it.z - CH.ZN * 0.7) / 200));
    ctx.fillStyle = '#06202a';
    ctx.beginPath(); ctx.ellipse(g.x, g.y, ww * 0.52, ww * 0.2, 0, 0, 7); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(g.x, g.y);
    if (o.kind === 'ped' || o.kind === 'cone' || o.kind === 'hose') {
      if (o.flip) ctx.scale(-1, 1);
    } else if (o.vy > 0) {
      ctx.rotate(Math.PI);
    }
    ctx.globalAlpha = Math.min(1, Math.max(0.15, (it.z - CH.ZN * 0.7) / 120));
    ctx.drawImage(img, -ww / 2, -hh, ww, hh);
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

/* ---- spray and sparkles, in the same world ---- */
function chDrawFx(ctx) {
  for (const p of G.fx) {
    const g = chGround(p.x, chZof(p.y));
    const a = Math.max(0, Math.min(1, p.life * 2));
    ctx.fillStyle = p.col + a + ')';
    ctx.beginPath(); ctx.arc(g.x, g.y - 6, Math.max(1, p.r * g.s), 0, 7); ctx.fill();
  }
}

/* ---- the sky above the rim ---- */
function chDrawBackdrop(ctx, slope) {
  const hz = CH.HZ;
  const g = ctx.createLinearGradient(0, 0, 0, hz + 20);
  g.addColorStop(0, '#0d1b24');
  g.addColorStop(0.55, '#20404d');
  g.addColorStop(1, '#3a6472');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 540, hz + 30);

  // distant ridges
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.moveTo(-40, hz + 10);
    for (let i = 0; i <= 12; i++) {
      const x = -40 + i * 52;
      const y = hz - 40 - k * 26 + Math.sin(i * 1.7 + k * 2.3) * (26 - k * 6);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(580, hz + 10);
    ctx.closePath();
    ctx.fillStyle = ['rgba(52,84,92,.85)', 'rgba(40,68,76,.9)', 'rgba(28,50,58,.95)'][k];
    ctx.fill();
  }
  // haze at the horizon
  const h = ctx.createLinearGradient(0, hz - 60, 0, hz + 40);
  h.addColorStop(0, 'rgba(120,180,196,0)');
  h.addColorStop(1, 'rgba(150,206,220,.45)');
  ctx.fillStyle = h;
  ctx.fillRect(0, hz - 60, 540, 100);
}

/* ---- the frame ---- */
function drawChase(ctx) {
  CH.t = G.t;
  // camera lags the tube a little so the channel shifts as he steers
  CH.camX += (G.playerX - CH.camX) * 0.18;
  const slope = slopeNow();
  // steeper stretches: the horizon lifts and the view stretches a little
  CH.HZ = 326 - (slope - 1) * 52;
  CH.F = 360 * (1 + (slope - 1) * 0.05);
  const sp = speed();

  chDrawBackdrop(ctx, slope);
  chDrawWalls(ctx, slope);
  chDrawWater(ctx, slope, sp);
  chDrawWake(ctx);
  chDrawActors(ctx);
  chDrawTube(ctx);
  chDrawFx(ctx);

  // spray thrown off the tube, in screen space
  if (G.alive) {
    for (let i = 0; i < 6; i++) {
      const ph = (G.t * 2.6 + i * 0.31) % 1;
      const side = i % 2 ? 1 : -1;
      const p = chGround(G.playerX, CH.ZP);
      const x = p.x + side * (20 + ph * 70) * p.s;
      const y = p.y + 6 + ph * 60 * p.s;
      ctx.globalAlpha = 0.45 * (1 - ph);
      ctx.fillStyle = '#eafcff';
      ctx.beginPath(); ctx.arc(x, y, (3 + ph * 7) * p.s, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // speed lines at the edges when the grade is steep
  const k = Math.max(0, Math.min(1, (slope - 0.9) * 1.2));
  if (k > 0.02) {
    ctx.save();
    chTrap(ctx, CH.ZF, CH.ZN, 0);
    ctx.clip();
    ctx.strokeStyle = `rgba(255,255,255,${0.16 * k})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const side = i % 2 ? 1 : -1;
      const y = ((i * 131 + G.roadOffset * 2.4) % 1000) - 20;
      const x0 = CH.CX + side * (200 + (i * 29) % 60);
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + side * 26 * k, y + 70 + sp * 0.12); ctx.stroke();
    }
    ctx.restore();
  }

  // vignette
  const v = ctx.createRadialGradient(CH.CX, 520, 240, CH.CX, 520, 700);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(2,8,12,.42)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, 540, 960);
}
