/* Street Float - the run: road, spawner, player, support zones, scoring */
'use strict';

const PX_PER_M = 40;
const ZONE_EVERY_M = 20;
const ZONE_LEN_M = 6;
const PLAYER_Y = 700;
const LEFT_LIMIT = 70;
const RIGHT_LIMIT = 470;
const JUMP_TIME = 0.7;
const AIR_FROM = 0.15, AIR_TO = 0.55;

const STAGES = [
  { id: 1, from: 0, road: 'slide_s1', obstacles: ['car', 'ped'], friction: 0.55, slope: 0.62, grade: 'خفيف' },
  { id: 2, from: 300, road: 'slide_s2', obstacles: ['car', 'car', 'minibus', 'ped'], friction: 0.55, slope: 1.0, grade: 'متوسط' },
  { id: 3, from: 700, road: 'slide_s3', obstacles: ['car', 'minibus', 'ped', 'ped'], friction: 0.5, slope: 1.55, grade: 'شديد' },
  { id: 4, from: 1200, road: 'slide_s4', obstacles: ['car', 'car', 'minibus', 'ped'], friction: 0.4, slope: 0.95, vary: 0.45, grade: 'متقطع' },
  { id: 5, from: 2000, road: 'slide_s5', obstacles: ['car', 'car', 'minibus', 'minibus', 'ped'], friction: 0.45, slope: 1.3, jumpDrop: true, grade: 'قفزة' }
];

const CAR_COLORS = ['car_red', 'car_blue', 'car_white', 'car_yellow', 'car_teal'];
const PEDS = ['ped_a', 'ped_b', 'ped_c'];

const G = {
  mode: 'boot',            // boot | menu | tut | play | paused | over
  distPx: 0, speedMul: 1, touchDir: 0, targetMul: 1,
  vx: 0, jumpT: 0, alive: true, inZone: false,
  obstacles: [], zones: [], coins: [], fx: [],
  nextObstaclePx: 600, nextZonePx: 800,
  shake: 0, t: 0, stageId: 0, roadOffset: 0, slope: 0.62, stageT: 0,
  runCoins: 0, zonesPassed: 0, jumps: 0, deadTimer: 0,
  demo: false
};

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let VIEW_W = 540, VIEW_H = 960, DPR = 1;

function resize() {
  const availW = window.innerWidth, availH = window.innerHeight;
  const scale = Math.min(availW / 540, availH / 960);
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  canvas.style.width = Math.round(540 * scale) + 'px';
  canvas.style.height = Math.round(960 * scale) + 'px';
  canvas.width = Math.round(540 * scale * DPR);
  canvas.height = Math.round(960 * scale * DPR);
  VIEW_W = 540; VIEW_H = 960;
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 120));

/* ---------------- helpers ---------------- */
function meters() { return Math.floor(G.distPx / PX_PER_M); }
/* the slide down the canyon: the grade of the stretch drives the speed */
function baseSpeed() { return Math.min(120 + meters() * 1.2, 260); }
function slopeNow() { return G.slope || 1; }
function speed() { return Math.min(baseSpeed() * slopeNow(), 400) * G.speedMul; }
function stage() {
  let s = STAGES[0];
  for (const st of STAGES) if (meters() >= st.from) s = st;
  return s;
}
function equippedImg() {
  const t = TUBES.find(x => x.id === S.equipped) || TUBES[0];
  return IMG[t.img];
}
function rand(a, b) { return a + Math.random() * (b - a); }
function pick(a) { return a[(Math.random() * a.length) | 0]; }
function overlaps(a, b) {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
}

/* ---------------- run lifecycle ---------------- */
function startRun() {
  G.mode = 'play';
  G.distPx = 0; G.speedMul = 1; G.touchDir = 0; G.targetMul = 1;
  G.vx = 0; G.jumpT = 0; G.alive = true; G.inZone = false;
  G.obstacles = []; G.zones = []; G.coins = []; G.fx = [];
  G.nextObstaclePx = 700; G.nextZonePx = 800;
  G.shake = 0; G.stageId = 1; G.roadOffset = 0; G.slope = 0.62; G.stageT = 0;
  G.runCoins = 0; G.zonesPassed = 0; G.jumps = 0; G.deadTimer = 0;
  G.playerX = 270;
  Sound.slide(true, 1);
  Sound.music('mus_play');
  ui.showHud(true);
}

function endRun() {
  if (!G.alive) return;
  G.alive = false;
  G.mode = 'over';
  G.deadTimer = 0.95;
  Sound.slide(false);
  Sound.play('sfx_hit', { vol: 1 });
  setTimeout(() => Sound.play('sfx_fall', { vol: 0.9 }), 120);
  G.shake = 0.35;
  for (let i = 0; i < 18; i++) {
    G.fx.push({ x: G.playerX, y: PLAYER_Y, vx: rand(-160, 160), vy: rand(-220, -40),
      life: rand(0.4, 0.9), r: rand(2, 5), col: 'rgba(220,240,255,' });
  }
  if (window.SFVib) window.SFVib(180);
}

function finishRun() {
  const m = meters();
  const isNew = m > S.best;
  if (isNew) S.best = m;
  S.coins += G.runCoins;
  writeSave();
  G.mode = 'over';
  Sound.music('mus_over');
  ui.showHud(false);
  ui.showOver(m, S.best, G.runCoins, isNew, G);
}

/* ---------------- spawning ---------------- */
function spawnObstacle() {
  const st = stage();
  const kinds = st.obstacles;
  const kind = pick(kinds);
  const y = -160;
  if (kind === 'car') {
    const lane = (Math.random() * 4) | 0;
    const x = 120 + lane * 100;
    const oncoming = lane < 2 ? Math.random() < 0.85 : Math.random() < 0.15;
    G.obstacles.push({ kind: 'car', img: pick(CAR_COLORS), x, y,
      w: 62, h: 148, vx: 0, vy: oncoming ? -140 : 70, flip: oncoming, jumpable: false });
    if (oncoming && Math.random() < 0.35) Sound.play('sfx_horn_' + pick(['a', 'b', 'c']), { vol: 0.35, rate: rand(0.9, 1.15) });
  } else if (kind === 'minibus') {
    const lane = (Math.random() * 4) | 0;
    const x = 120 + lane * 100;
    const oncoming = lane < 2 ? Math.random() < 0.7 : Math.random() < 0.3;
    G.obstacles.push({ kind: 'minibus', img: 'minibus', x, y,
      w: 74, h: 166, vx: 0, vy: oncoming ? -95 : 55, flip: oncoming, jumpable: false });
  } else if (kind === 'ambulance' || kind === 'police') {
    const lane = (Math.random() * 4) | 0;
    const x = 120 + lane * 100;
    const oncoming = lane < 2 ? Math.random() < 0.8 : Math.random() < 0.2;
    G.obstacles.push({ kind, img: kind, x, y,
      w: 70, h: 156, vx: 0, vy: oncoming ? -215 : 105, flip: oncoming, jumpable: false,
      siren: true, flash: 0 });
    Sound.play('sfx_siren', { vol: 0.3, rate: rand(0.95, 1.1) });
  } else if (kind === 'ped') {
    const fromLeft = Math.random() < 0.5;
    G.obstacles.push({ kind: 'ped', img: pick(PEDS), x: fromLeft ? 20 : 520, y: rand(-200, -120),
      w: 34, h: 34, vx: rand(38, 66) * (fromLeft ? 1 : -1), vy: 0, flip: !fromLeft,
      jumpable: false, frame: 0, anim: 0 });
  } else if (kind === 'bike') {
    const fromLeft = Math.random() < 0.5;
    G.obstacles.push({ kind: 'bike', img: 'bike_boy', x: fromLeft ? 30 : 510, y: -140,
      w: 42, h: 66, vx: rand(50, 80) * (fromLeft ? 1 : -1), vy: -30, flip: !fromLeft,
      jumpable: false });
  } else if (kind === 'dog') {
    G.obstacles.push({ kind: 'dog', img: 'dog', x: rand(90, 450), y: -120,
      w: 36, h: 44, vx: rand(-90, 90), vy: -20, flip: false, jumpable: false });
  }
}

function spawnZone() {
  const y = -300;
  const poolX = rand(150, 390);
  G.zones.push({ y, h: ZONE_LEN_M * PX_PER_M, x: poolX, passed: false, coneY: rand(0.15, 0.7) });
  // obstacles you can jump over, only inside the support zone
  const n = 2 + ((Math.random() * 2) | 0);
  for (let i = 0; i < n; i++) {
    const jumpable = Math.random() < 0.55 ? 'cone' : 'hose';
    G.obstacles.push({ kind: jumpable, img: jumpable, x: rand(100, 440), y: y + 40 + i * rand(60, 90),
      w: jumpable === 'cone' ? 42 : 108, h: jumpable === 'cone' ? 42 : 64,
      vx: 0, vy: 0, jumpable: true, inZone: true });
  }
}

function spawnCoin(x, y) {
  G.coins.push({ x, y, taken: false, ph: Math.random() * 6 });
}

/* ---------------- update ---------------- */
function update(dt) {
  if (G.mode !== 'play' && G.mode !== 'over') return;
  G.t += dt;
  G.stageT += dt;
  if (G.mode === 'over') {
    G.deadTimer -= dt;
    if (G.deadTimer <= 0 && !G.reported) { G.reported = true; finishRun(); }
    stepFx(dt);
    return;
  }
  const sp = speed();
  G.roadOffset = (G.roadOffset + sp * dt) % 960;
  G.distPx += sp * dt;

  // stage change
  const st = stage();
  if (st.id !== G.stageId) {
    G.stageId = st.id;
    G.stageT = 0;
    ui.toast(t('stage') + ' ' + st.id, 1200);
  }

  // ---- the grade of the canyon: steeper stretch = faster descent ----
  let slopeTarget = st.slope || 1;
  if (st.vary) slopeTarget += Math.sin(G.t * 0.55) * st.vary;      // broken slopes: steep, flat, steep
  if (st.jumpDrop && G.stageT < 4) slopeTarget += 0.55 * (1 - G.stageT / 4);  // the cliff drop
  G.slope += (slopeTarget - G.slope) * Math.min(1, 1.6 * dt);       // blend, never snap
  if (G.slope > 1.25) G.shake = Math.max(G.shake, (G.slope - 1.25) * 0.25);

  // ---- player steering ----
  const steer = Math.max(-1, Math.min(1, G.touchDir + (input.left ? -1 : 0) + (input.right ? 1 : 0)));
  const accel = G.inZone ? 600 : 260;
  const drag = G.inZone ? 2.6 : (st.friction || 0.55);
  G.vx += steer * accel * dt;
  G.vx -= G.vx * drag * dt;
  if (st.wind) G.vx += Math.sin(G.t * 0.7) * st.wind * dt;
  G.playerX += G.vx * dt;
  if (G.playerX < LEFT_LIMIT) { G.playerX = LEFT_LIMIT; G.vx = Math.abs(G.vx) * 0.5; }
  if (G.playerX > RIGHT_LIMIT) { G.playerX = RIGHT_LIMIT; G.vx = -Math.abs(G.vx) * 0.5; }

  // speed up / slow down
  let target = 1;
  if (input.down || G.touchMul < 0) target = 0.6;
  else if (input.up || G.touchMul > 0) target = 1.4;
  G.speedMul += (target - G.speedMul) * Math.min(1, 3 * dt);
  Sound.slide(true, 0.85 + (sp - 120) / 260);

  // jump
  if (G.jumpT > 0) {
    G.jumpT += dt;
    if (G.jumpT >= JUMP_TIME) { G.jumpT = 0; Sound.play('sfx_land', { vol: 0.5 }); splash(6, 0.5); }
  }

  // ---- spawn ----
  if (G.distPx >= G.nextObstaclePx) {
    const nearZone = G.zones.some(z => Math.abs(z.y - (-160)) < 300);
    if (!nearZone) spawnObstacle();
    const gap = Math.max(160, 450 - meters() * 2);
    G.nextObstaclePx += gap;
    if (Math.random() < 0.45) spawnCoin(rand(95, 445), -200 - Math.random() * 120);
  }
  if (G.distPx >= G.nextZonePx - 600) {
    spawnZone();
    G.nextZonePx += ZONE_EVERY_M * PX_PER_M;
  }

  // ---- move obstacles ----
  for (const o of G.obstacles) {
    o.y += (sp - (o.vy || 0)) * dt;
    if (o.vx) o.x += o.vx * dt;
    if (o.kind === 'ped' || o.kind === 'bike') {
      o.anim = (o.anim || 0) + dt * 7;
      o.frame = ((o.anim | 0) % 4);
    }
    if (o.siren) o.flash = (o.flash + dt * 8) % 2;
  }
  G.obstacles = G.obstacles.filter(o => o.y < 1150 && o.x > -160 && o.x < 700);

  // ---- move zones / coins ----
  for (const z of G.zones) z.y += sp * dt;
  G.zones = G.zones.filter(z => z.y < 1200);
  for (const c of G.coins) { c.y += sp * dt; c.ph += dt * 4; }
  G.coins = G.coins.filter(c => c.y < 1100 && !c.taken);

  // ---- support zone state ----
  const wasIn = G.inZone;
  G.inZone = G.zones.some(z => PLAYER_Y > z.y && PLAYER_Y < z.y + z.h);
  if (G.inZone && !wasIn) {
    Sound.play('sfx_zone', { vol: 0.55 });
    ui.toast(t('inZone'), 1400);
  }
  if (!G.inZone && wasIn) {
    G.zonesPassed++;
    ui.toast('', 10);
  }
  // jumping is only allowed inside a zone
  if (!G.inZone && G.jumpT > 0) { /* let the current jump finish */ }

  // ---- collisions ----
  const pb = { x: G.playerX, y: PLAYER_Y, w: 58, h: 58 };
  const airborne = G.jumpT > AIR_FROM && G.jumpT < AIR_TO;
  for (const o of G.obstacles) {
    if (!overlaps(pb, o)) continue;
    if (o.jumpable && airborne) continue;
    endRun();
    return;
  }
  for (const c of G.coins) {
    if (Math.abs(c.x - G.playerX) < 34 && Math.abs(c.y - PLAYER_Y) < 40) {
      c.taken = true; G.runCoins++;
      Sound.play('sfx_coin', { vol: 0.5, rate: rand(0.95, 1.1) });
      for (let i = 0; i < 4; i++)
        G.fx.push({ x: c.x, y: c.y, vx: rand(-60, 60), vy: rand(-90, -10), life: 0.4, r: 2.5, col: 'rgba(255,214,90,' });
    }
  }
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt);
  stepFx(dt);
  ui.hud(meters(), G);
}

function stepFx(dt) {
  for (const p of G.fx) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; p.life -= dt;
  }
  G.fx = G.fx.filter(p => p.life > 0);
}

function splash(n, scale) {
  for (let i = 0; i < n; i++)
    G.fx.push({ x: G.playerX + rand(-16, 16), y: PLAYER_Y + 24, vx: rand(-120, 120) * scale,
      vy: rand(-170, -30) * scale, life: rand(0.3, 0.7), r: rand(1.5, 4), col: 'rgba(210,236,255,' });
}

function tryJump() {
  if (G.mode !== 'play' || !G.alive) return;
  if (!G.inZone) { ui.toast('النط في الدعم بس', 900); return; }
  if (G.jumpT > 0) return;
  G.jumpT = 0.001;
  G.jumps++;
  Sound.play('sfx_jump', { vol: 0.6 });
  splash(5, 0.7);
}

/* ---------------- the slide walls ---------------- */
/* The slide itself does not scroll: the walls are built once and stay still while
   the water and the obstacles move down past the tube. */
let WALLS = null;
function buildWalls() {
  const wall = IMG.slide_wall;
  if (!wall) return null;
  const c = document.createElement('canvas');
  c.width = 540; c.height = 960;
  const g = c.getContext('2d');
  const m = document.createElement('canvas');
  m.width = wall.width; m.height = wall.height;
  const mg = m.getContext('2d');
  mg.translate(m.width, 0); mg.scale(-1, 1);
  mg.drawImage(wall, 0, 0);
  for (let y = 0; y < 960; y++) {
    const t = y / 959;
    const w = 52 + 34 * t;          // the channel narrows towards the top: the slide runs away downhill
    g.drawImage(wall, 0, y, wall.width, 1, 0, y, w, 1);
    g.drawImage(m, 0, y, m.width, 1, 540 - w, y, w, 1);
  }
  g.fillStyle = 'rgba(232,252,255,.4)';
  for (let y = 0; y < 960; y++) {
    const w = 52 + 34 * (y / 959);
    g.fillRect(w - 2, y, 2, 1);
    g.fillRect(540 - w, y, 2, 1);
  }
  return c;
}
function drawWalls() {
  if (!WALLS) WALLS = buildWalls();
  if (WALLS) ctx.drawImage(WALLS, 0, 0, 540, 960);
}

/* ---------------- draw ---------------- */
/* Chase camera is the game view; ?view=top keeps the old top-down renderer
   available for comparison. */
const VIEW = new URLSearchParams(location.search).get('view') || 'chase';
function draw() {
  if (VIEW === 'top') { drawTop(); return; }
  const w = canvas.width, h = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.setTransform(w / 540, 0, 0, h / 960, 0, 0);
  ctx.imageSmoothingEnabled = true;
  if (G.shake > 0) {
    const a = G.shake * 9;
    ctx.translate(Math.sin(G.t * 47) * a, Math.cos(G.t * 39) * a * 0.6);
  }
  chStepWake();
  drawChase(ctx);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function drawTop() {
  const w = canvas.width, h = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const sx = w / 540, sy = h / 960;
  ctx.setTransform(sx, 0, 0, sy, 0, 0);
  ctx.imageSmoothingEnabled = true;

  const st = stage();
  // camera shake on the steep stretches
  if (G.shake > 0) {
    const a = G.shake * 9;
    ctx.translate(Math.sin(G.t * 47) * a, Math.cos(G.t * 39) * a * 0.6);
  }
  // the canyon floor: two stacked tiles, water rushing down the channel.
  // The steeper the stretch, the more the water is stretched down the frame.
  const road = IMG[st.road];
  if (road) {
    const off = G.roadOffset;
    const st2 = 1 + Math.max(0, slopeNow() - 0.7) * 0.16;
    const hh = 960 * st2;
    ctx.drawImage(road, 0, off - hh, 540, hh);
    ctx.drawImage(road, 0, off, 540, hh);
  }
  // the slide itself never moves: the walls are drawn once, still
  drawWalls();
  // speed lines streaming down both canyon walls
  {
    const sp = speed();
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.28 * Math.min(1.2, slopeNow() * 0.9);
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side > 0 ? 540 - (58 + (i * 37) % 54) : 58 + (i * 37) % 54;
      const len = 22 + sp * 0.3;
      const y = ((i * 137 + G.roadOffset * 2.2) % (980 + len)) - len;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + len); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // support zones
  for (const z of G.zones) {
    const pool = IMG.water_pool;
    if (pool) ctx.drawImage(pool, z.x - pool.width / 2, z.y + 20, pool.width, pool.height);
    const sign = IMG.support_sign;
    if (sign) ctx.drawImage(sign, z.x - 26, z.y - 4, 52, 52);
  }
  // coins
  for (const c of G.coins) {
    const s = 1 + Math.sin(c.ph) * 0.08;
    ctx.drawImage(IMG.coin, c.x - 16 * s, c.y - 16 * s, 32 * s, 32 * s);
  }
  // obstacles
  for (const o of G.obstacles) {
    let img = IMG[o.img];
    if (o.kind === 'ped') img = IMG[o.img + '_' + (o.frame || 0)];
    if (!img) continue;
    const ww = o.kind === 'cone' || o.kind === 'hose' ? img.width : o.w + 26;
    const hh = img.height * (ww / img.width);
    ctx.save();
    ctx.translate(o.x, o.y);
    if (o.kind === 'ped' || o.kind === 'cone' || o.kind === 'hose') {
      if (o.flip) ctx.scale(-1, 1);   // walkers face their direction of travel
    } else if (o.vy > 0) {
      ctx.rotate(Math.PI);            // same-way traffic: nose down the screen
    }
    ctx.drawImage(img, -ww / 2, -hh / 2, ww, hh);
    ctx.restore();
    if (o.siren) {
      const on = o.flash < 1;
      ctx.fillStyle = on ? 'rgba(255,70,70,.45)' : 'rgba(70,130,255,.45)';
      ctx.beginPath(); ctx.arc(o.x, o.y - hh / 2 + 6, 26, 0, 7); ctx.fill();
    }
  }
  // player
  const bob = Math.sin(G.t * 9) * 1.2;
  const jumpH = G.jumpT > 0 ? Math.sin(Math.PI * G.jumpT / JUMP_TIME) : 0;
  const px = G.playerX, py = PLAYER_Y - jumpH * 40 + bob;
  const sh = IMG.player_shadow;
  if (sh) {
    ctx.globalAlpha = 0.55 * (1 - jumpH * 0.5);
    const sw = 76 * (1 - jumpH * 0.22);
    ctx.drawImage(sh, px - sw / 2, PLAYER_Y + 18, sw, sw * 0.42);
    ctx.globalAlpha = 1;
  }
  const tube = G.alive ? equippedImg() : IMG.player_fall;
  if (tube) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.max(-0.5, Math.min(0.5, G.vx / 380)) + (G.alive ? 0 : 0.5));
    const s2 = 1 + jumpH * 0.16;
    ctx.drawImage(tube, -48 * s2, -48 * s2, 96 * s2, 96 * s2);
    ctx.restore();
  }
  // wake: foam and ripples trailing behind the tube
  if (G.alive) {
    const sp = speed();
    const wakeLen = 60 + sp * 0.55;
    for (let i = 0; i < 7; i++) {
      const k = i / 7;
      const yy = py + 26 + k * wakeLen;
      const ww2 = 34 + k * 46 + Math.sin(G.t * 6 + i) * 3;
      ctx.globalAlpha = 0.34 * (1 - k) * (0.6 + sp / 400);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(px - G.vx * 0.06 * k, yy, ww2 * 0.5, ww2 * 0.26, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // spray kicked out sideways behind the tube
    for (let i = 0; i < 5; i++) {
      const ph = (G.t * 2.4 + i * 0.37) % 1;
      const side = i % 2 ? 1 : -1;
      const sx = px + side * (26 + ph * 34);
      const sy = py + 18 + ph * 44;
      ctx.globalAlpha = 0.5 * (1 - ph);
      ctx.fillStyle = '#eafcff';
      ctx.beginPath();
      ctx.arc(sx, sy, 4 + ph * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // fx
  for (const p of G.fx) {
    ctx.fillStyle = p.col + Math.max(0, Math.min(1, p.life * 2)) + ')';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  // weather
  if (st.rain) {
    ctx.strokeStyle = 'rgba(180,210,235,.35)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 60; i++) {
      const x = ((i * 97 + G.t * 420) % 560) - 10;
      const y = (i * 173 + G.t * 900) % 980;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 18); ctx.stroke();
    }
  }
  if (st.night) {
    const g = ctx.createRadialGradient(px, py, 60, px, py, 460);
    g.addColorStop(0, 'rgba(6,10,22,0)');
    g.addColorStop(1, 'rgba(4,8,18,.78)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 540, 960);
  }
  if (G.shake > 0) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
}

/* ---------------- input ---------------- */
const input = { left: false, right: false, up: false, down: false };
let pointerId = null, startY = 0, startX = 0;

function bindInput() {
  const el = document.getElementById('stage');
  el.addEventListener('pointerdown', (e) => {
    if (G.mode !== 'play') return;
    pointerId = e.pointerId; startY = e.clientY; startX = e.clientX;
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    G.touchDir = (x < 0.5 ? -1 : 1) * (S.sens || 1);
    G.touchMul = 0;
  });
  el.addEventListener('pointermove', (e) => {
    if (G.mode !== 'play' || e.pointerId !== pointerId) return;
    const dy = e.clientY - startY;
    G.touchMul = dy < -40 ? 1 : dy > 40 ? -1 : 0;
  });
  const up = (e) => {
    if (e.pointerId !== pointerId) return;
    pointerId = null; G.touchDir = 0; G.touchMul = 0;
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);

  document.getElementById('btnJump').addEventListener('pointerdown', (e) => {
    e.stopPropagation(); e.preventDefault(); tryJump();
  });
  document.getElementById('btnJump').addEventListener('click', (e) => e.stopPropagation());

  window.addEventListener('keydown', (e) => {
    if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') input.left = true;
    if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') input.right = true;
    if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') input.up = true;
    if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') input.down = true;
    if (e.key === ' ') { e.preventDefault(); tryJump(); }
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (G.mode === 'play') ui.pause(); else if (G.mode === 'paused') ui.resume();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') input.left = false;
    if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') input.right = false;
    if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') input.up = false;
    if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') input.down = false;
  });
}

/* ---------------- loop ---------------- */
let last = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
  last = ts;
  if (G.mode === 'play' || G.mode === 'over') update(dt);
  draw();
  requestAnimationFrame(frame);
}

/* ---------------- test harness (headless screenshots) ---------------- */
const Q = new URLSearchParams(location.search);
function runDemo() {
  const adv = parseFloat(Q.get('adv') || '0');
  const scene = Q.get('demo');
  if (!scene) return false;
  G.demo = true;
  startRun();
  if (scene === 'zone') {
    G.zones.push({ y: PLAYER_Y - 100, h: 240, x: 270, passed: false });
    G.obstacles.push({ kind: 'cone', img: 'cone', x: 180, y: PLAYER_Y - 40, w: 34, h: 34, vx: 0, vy: 0, jumpable: true });
    G.obstacles.push({ kind: 'hose', img: 'hose', x: 360, y: PLAYER_Y + 10, w: 70, h: 46, vx: 0, vy: 0, jumpable: true });
  }
  for (let i = 0; i < adv * 60; i++) {
    G.touchDir = Math.sin(i / 60) * 0.4;
    if (G.inZone && G.jumpT === 0 && Math.random() < 0.02) tryJump();
    update(1 / 60);
  }
  if (scene === 'jump') { G.zones.push({ y: PLAYER_Y - 100, h: 240, x: 270 }); G.jumpT = 0.3; }
  if (scene === 'play' || scene === 'jump' || scene === 'zone') {
    G.obstacles.push({ kind: 'car', img: 'car_red', x: 120, y: 210, w: 62, h: 148, vx: 0, vy: -140, flip: true });
    G.obstacles.push({ kind: 'car', img: 'car_blue', x: 320, y: 330, w: 62, h: 148, vx: 0, vy: 70, flip: false });
    G.obstacles.push({ kind: 'ped', img: 'ped_a', x: 400, y: 470, w: 34, h: 34, vx: -50, vy: 0, frame: 1, flip: true });
    G.obstacles.push({ kind: 'ped', img: 'ped_b', x: 200, y: 520, w: 34, h: 34, vx: 44, vy: 0, frame: 2, flip: false });
    G.coins.push({ x: 240, y: 420, taken: false, ph: 1 });
    G.coins.push({ x: 268, y: 396, taken: false, ph: 2 });
    G.playerX = 270; G.vx = 0;
  }
  if (scene === 'over') { endRun(); update(1.1); }
  draw();
  return true;
}

window.SF = {
  G, S, startRun, endRun, tryJump, update, draw,
  setMode(m) { G.mode = m; },
  forceZone() { G.zones.push({ y: PLAYER_Y - 100, h: 240, x: 270 }); G.inZone = true; },
  state() { return { mode: G.mode, m: meters(), alive: G.alive, inZone: G.inZone, obs: G.obstacles.length, coins: G.runCoins }; }
};
