/* Street Float - screens, buttons, shop, achievements, settings */
'use strict';

const $ = (id) => document.getElementById(id);

const SCREENS = ['sSplash', 'sMenu', 'sTut', 'sPause', 'sOver', 'sSettings', 'sShop', 'sAch'];

const ui = {
  show(id) {
    for (const s of SCREENS) $(s).classList.toggle('on', s === id);
  },
  hideAll() { for (const s of SCREENS) $(s).classList.remove('on'); },
  showHud(on) {
    $('hud').classList.toggle('on', !!on);
    $('btnJump').classList.toggle('live', !!(on && G.inZone));
  },
  hud(m, g) {
    $('distVal').textContent = m;
    const zi = $('zoneInfo');
    if (g.inZone) {
      zi.textContent = t('inZone');
      zi.classList.add('hot');
    } else {
      const left = Math.max(0, Math.ceil((g.nextZonePx - g.distPx) / PX_PER_M));
      zi.textContent = t('nextZone', { n: left });
      zi.classList.remove('hot');
    }
    $('btnJump').classList.toggle('live', g.inZone);
  },
  toast(msg, ms) {
    const el = $('toast');
    if (!msg) { el.classList.remove('on'); return; }
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(ui._tt);
    ui._tt = setTimeout(() => el.classList.remove('on'), ms || 1200);
  },
  pause() {
    if (G.mode !== 'play') return;
    G.mode = 'paused';
    Sound.slide(false);
    $('pDist').textContent = meters();
    ui.show('sPause');
    ui.showHud(false);
  },
  resume() {
    if (G.mode !== 'paused') return;
    G.mode = 'play';
    Sound.slide(true, 1);
    ui.hideAll();
    ui.showHud(true);
  },
  showOver(m, best, coins, isNew, g) {
    $('oDist').textContent = m;
    $('oBest').textContent = best;
    $('oCoins').textContent = coins;
    $('oNew').style.display = isNew ? 'block' : 'none';
    ui.show('sOver');
    checkAchievements(g, m);
  }
};

/* ---------------- achievements ---------------- */
function checkAchievements(g, m) {
  const got = [];
  if (m >= 100) got.push('first100');
  if (m >= 300) got.push('m300');
  if (m >= 700) got.push('m700');
  if (m >= 1200) got.push('m1200');
  if (m >= 2000) got.push('m2000');
  if (g.zonesPassed >= 5) got.push('zones5');
  if (g.jumps >= 10) got.push('jump10');
  if (S.coins >= 50) got.push('coins50');
  if (S.coins >= 200) got.push('coins200');
  for (const id of got) {
    if (unlockAch(id)) {
      Sound.play('sfx_achievement', { vol: 0.6 });
      const a = ACHIEVEMENTS.find(x => x.id === id);
      ui.toast((S.lang === 'ar' ? 'إنجاز: ' : 'Achievement: ') + (S.lang === 'ar' ? a.ar : a.en), 1600);
      break;
    }
  }
}

/* ---------------- shop ---------------- */
function buildShop() {
  const grid = $('shopGrid');
  grid.innerHTML = '';
  for (const tb of TUBES) {
    const owned = S.owned.includes(tb.id);
    const eq = S.equipped === tb.id;
    const card = document.createElement('div');
    card.className = 'card' + (eq ? ' equipped' : '');
    const label = S.lang === 'ar' ? tb.name : tb.nameEn;
    card.innerHTML = `<img src="assets/${tb.img}.png" alt=""><b style="font-size:15px">${label}</b>`;
    const btn = document.createElement('button');
    if (eq) { btn.textContent = t('equipped'); btn.disabled = true; }
    else if (owned) { btn.textContent = t('equip'); btn.className = 'ghost'; }
    else { btn.textContent = t('buy') + ' · ' + tb.price; btn.className = 'gold'; }
    btn.addEventListener('click', () => {
      Sound.play('sfx_button', { vol: 0.5 });
      if (owned) { S.equipped = tb.id; writeSave(); buildShop(); }
      else if (S.coins >= tb.price) {
        S.coins -= tb.price; S.owned.push(tb.id); S.equipped = tb.id;
        unlockAch('shop1'); writeSave(); buildShop(); refreshMenu();
        Sound.play('sfx_achievement', { vol: 0.5 });
      } else {
        ui.toast(t('noCoins'), 1200);
      }
    });
    card.appendChild(btn);
    grid.appendChild(card);
  }
}

/* ---------------- achievements list ---------------- */
function buildAch() {
  const list = $('achList');
  list.innerHTML = '';
  for (const a of ACHIEVEMENTS) {
    const done = S.ach.includes(a.id);
    const row = document.createElement('div');
    row.className = 'ach' + (done ? ' done' : '');
    row.innerHTML = `<img src="assets/${a.img}.png" alt=""><div><b>${S.lang === 'ar' ? a.ar : a.en}</b>` +
      `<span>${S.lang === 'ar' ? a.desc : a.descEn}</span></div>` +
      (done ? `<img src="assets/icon_check.png" style="opacity:1;width:22px">` : '');
    list.appendChild(row);
  }
}

/* ---------------- menu refresh ---------------- */
function refreshMenu() {
  $('mBest').textContent = S.best;
  $('mCoins').textContent = S.coins;
}

/* ---------------- language ---------------- */
function applyLang() {
  document.documentElement.lang = S.lang;
  document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
  const ar = S.lang === 'ar';
  $('distUnit').textContent = t('metre');
  $('btnJump').textContent = t('jump');
  $('btnPlay').textContent = t('play');
  $('btnShop').textContent = t('shop');
  $('btnAch').textContent = t('ach');
  $('btnSettings').textContent = t('settings');
  $('btnResume').textContent = t('resume');
  $('btnRestart').textContent = t('restart');
  $('btnPauseHome').textContent = t('home');
  $('btnAgain').textContent = t('again');
  $('btnOverHome').textContent = t('home');
  $('btnSetBack').textContent = t('back');
  $('btnShopBack').textContent = t('back');
  $('btnAchBack').textContent = t('back');
  $('setLang').textContent = ar ? 'English' : 'العربية';
  $('btnStart').textContent = ar ? 'ابدأ' : 'Start';
  $('btnTutOk').textContent = ar ? 'فهمت، يلا' : 'Got it';
  $('btnTutSkip').textContent = ar ? 'تخطي' : 'Skip';
  document.querySelector('#sOver h2').textContent = t('over');
  document.querySelector('#sPause h2').textContent = t('paused');
  document.querySelector('#sShop h2').textContent = t('shop');
  document.querySelector('#sAch h2').textContent = t('ach');
  document.querySelector('#sSettings h2').textContent = t('settings');
  document.querySelector('#sTut h2').textContent = ar ? 'إزاي تلعب' : 'How to play';
  document.querySelectorAll('#sSettings .set span').forEach((el, i) => {
    el.textContent = [t('sfx'), t('music'), t('vib'), t('sens'), t('lang')][i] || el.textContent;
  });
  refreshMenu();
  buildShop();
  buildAch();
}

/* ---------------- wiring ---------------- */
function bindUi() {
  const tap = (id, fn) => $(id).addEventListener('click', (e) => {
    e.preventDefault();
    Sound.unlock();
    Sound.play('sfx_button', { vol: 0.45 });
    fn();
  });

  tap('btnStart', () => {
    if (!S.tutSeen) ui.show('sTut');
    else { ui.show('sMenu'); Sound.music('mus_menu'); }
  });
  tap('btnTutOk', () => { S.tutSeen = true; writeSave(); ui.show('sMenu'); Sound.music('mus_menu'); });
  tap('btnTutSkip', () => { S.tutSeen = true; writeSave(); ui.show('sMenu'); Sound.music('mus_menu'); });
  tap('btnPlay', () => { ui.hideAll(); startRun(); });
  tap('btnShop', () => { buildShop(); ui.show('sShop'); });
  tap('btnAch', () => { buildAch(); ui.show('sAch'); });
  tap('btnSettings', () => ui.show('sSettings'));
  tap('btnSetBack', () => { ui.show('sMenu'); refreshMenu(); });
  tap('btnShopBack', () => { ui.show('sMenu'); refreshMenu(); });
  tap('btnAchBack', () => ui.show('sMenu'));
  tap('btnResume', () => ui.resume());
  tap('btnRestart', () => { ui.hideAll(); startRun(); });
  tap('btnPauseHome', () => { G.mode = 'menu'; ui.showHud(false); ui.show('sMenu'); Sound.music('mus_menu'); refreshMenu(); });
  tap('btnAgain', () => { ui.hideAll(); startRun(); });
  tap('btnOverHome', () => { G.mode = 'menu'; ui.showHud(false); ui.show('sMenu'); Sound.music('mus_menu'); refreshMenu(); });
  $('btnPause').addEventListener('click', (e) => { e.preventDefault(); ui.pause(); });

  const setSfx = $('setSfx'), setMusic = $('setMusic'), setSens = $('setSens'), setVib = $('setVib');
  setSfx.value = Math.round(S.sfx * 100);
  setMusic.value = Math.round(S.music * 100);
  setSens.value = Math.round((S.sens || 1) * 100);
  setVib.classList.toggle('on', !!S.vib);

  setSfx.addEventListener('input', () => {
    S.sfx = setSfx.value / 100; Sound.setSfxVol(S.sfx); writeSave();
  });
  setMusic.addEventListener('input', () => {
    S.music = setMusic.value / 100; Sound.setMusicVol(S.music); writeSave();
  });
  setSens.addEventListener('input', () => { S.sens = setSens.value / 100; writeSave(); });
  setVib.addEventListener('click', () => {
    S.vib = !S.vib; setVib.classList.toggle('on', S.vib); writeSave();
    if (window.SFVib) window.SFVib(30);
  });
  $('setLang').addEventListener('click', () => {
    S.lang = S.lang === 'ar' ? 'en' : 'ar';
    writeSave(); applyLang();
  });
}

/* ---------------- boot ---------------- */
async function boot() {
  loadSave();
  resize();
  bindInput();
  bindUi();
  applyLang();
  const bar = $('loadBar');
  await loadAll((p) => { bar.style.width = Math.round(p * 100) + '%'; });
  Sound.setSfxVol(S.sfx);
  Sound.setMusicVol(S.music);
  $('load').style.display = 'none';
  ui.show('sSplash');
  G.mode = 'menu';
  last = performance.now();
  requestAnimationFrame(frame);

  // open a specific screen for screenshots
  const scr = Q.get('screen');
  if (scr) {
    const map = { menu: 'sMenu', tut: 'sTut', shop: 'sShop', settings: 'sSettings',
                  ach: 'sAch', pause: 'sPause', over: 'sOver', splash: 'sSplash' };
    if (map[scr]) { ui.hideAll(); ui.show(map[scr]); }
    if (scr === 'over') ui.showOver(214, 305, 12, false, { zonesPassed: 4, jumps: 6 });
  }

  // headless screenshot scenes
  if (Q.get('demo')) {
    const scene = Q.get('demo');
    runDemo();
    if (scene !== 'over') { G.mode = 'frozen'; ui.hideAll(); ui.showHud(true); ui.hud(meters(), G); }
    draw();
  }
}

document.addEventListener('pointerdown', () => Sound.unlock(), { once: true });
boot();
