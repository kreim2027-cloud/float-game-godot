/* Street Float - asset loading, sound, save file, tiny i18n */
'use strict';

const IMG_FILES = [
  'tube_orange', 'tube_pink', 'tube_duck', 'tube_melon', 'tube_purple',
  'player_fall', 'player_shadow',
  'car_red', 'car_blue', 'car_white', 'car_yellow', 'car_teal',
  'minibus', 'ambulance', 'police', 'bike_boy',
  'ped_a_0', 'ped_a_1', 'ped_a_2', 'ped_a_3',
  'ped_b_0', 'ped_b_1', 'ped_b_2', 'ped_b_3',
  'ped_c_0', 'ped_c_1', 'ped_c_2', 'ped_c_3',
  'worker', 'dog', 'cat', 'cone', 'hose', 'pipe_broken', 'water_pool',
  'support_sign', 'coin', 'logo_emblem',
  'slide_s1', 'slide_s2', 'slide_s3', 'slide_s4', 'slide_s5', 'slide_wall',
  'icon_pause', 'icon_play', 'icon_restart', 'icon_home', 'icon_gear',
  'icon_speaker', 'icon_mute', 'icon_vibrate', 'icon_globe', 'icon_trophy',
  'icon_bag', 'icon_star', 'icon_check'
];

const SFX_FILES = [
  'sfx_slide', 'sfx_splash', 'sfx_horn_a', 'sfx_horn_b', 'sfx_horn_c',
  'sfx_siren', 'sfx_hit', 'sfx_fall', 'sfx_jump', 'sfx_land', 'sfx_coin',
  'sfx_button', 'sfx_zone', 'sfx_achievement'
];

const IMG = {};
const SFX = {};

function loadImage(key, src) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => { IMG[key] = im; res(true); };
    im.onerror = () => { console.warn('missing image', src); res(false); };
    im.src = src;
  });
}

async function loadAll(progress) {
  const jobs = [];
  let done = 0;
  const total = IMG_FILES.length + SFX_FILES.length;
  const tick = () => { done++; progress && progress(done / total); };
  for (const f of IMG_FILES) jobs.push(loadImage(f, 'assets/' + f + '.png').then(tick));
  for (const f of SFX_FILES) {
    SFX[f] = new Audio('assets/' + f + '.wav');
    SFX[f].preload = 'auto';
    SFX[f].addEventListener('canplaythrough', tick, { once: true });
    SFX[f].addEventListener('error', tick, { once: true });
  }
  await Promise.all(jobs);
}

/* ---------------- sound ---------------- */
const Sound = {
  sfxVol: 1, musicVol: 0.7, unlocked: false,
  _music: null, _musicName: null, _slide: null,
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    const a = new Audio('assets/sfx_button.wav');
    a.volume = 0; a.play().catch(() => {});
  },
  play(name, opts = {}) {
    if (!this.unlocked || this.sfxVol <= 0) return;
    const base = SFX[name];
    if (!base) return;
    const a = base.cloneNode();
    a.volume = Math.min(1, (opts.vol == null ? 0.9 : opts.vol) * this.sfxVol);
    if (opts.rate) a.playbackRate = opts.rate;
    if (opts.loop) a.loop = true;
    a.play().catch(() => {});
    if (opts.loop) return a;
    return null;
  },
  slide(on, rate) {
    if (!this.unlocked) return;
    if (on && !this._slide) {
      this._slide = SFX.sfx_slide.cloneNode();
      this._slide.loop = true;
      this._slide.volume = 0.18 * this.sfxVol;
      this._slide.play().catch(() => {});
    } else if (!on && this._slide) {
      this._slide.pause(); this._slide = null;
    }
    if (this._slide && rate) this._slide.playbackRate = rate;
  },
  music(name) {
    if (this._musicName === name) return;
    this._musicName = name;
    if (this._music) { this._music.pause(); this._music = null; }
    if (!name || !this.unlocked || this.musicVol <= 0) return;
    const a = new Audio('assets/' + name + '.wav');
    a.loop = true;
    a.volume = this.musicVol * 0.55;
    a.play().catch(() => {});
    this._music = a;
  },
  setMusicVol(v) {
    this.musicVol = v;
    if (this._music) {
      if (v <= 0) { this._music.pause(); this._music = null; this._musicName = null; }
      else this._music.volume = v * 0.55;
    } else if (v > 0 && this._musicName) {
      const n = this._musicName; this._musicName = null; this.music(n);
    }
  },
  setSfxVol(v) {
    this.sfxVol = v;
    if (this._slide) this._slide.volume = 0.18 * v;
  }
};

/* ---------------- save file ---------------- */
const TUBES = [
  { id: 'orange', name: 'برتقالي', nameEn: 'Orange', price: 0, img: 'tube_orange' },
  { id: 'pink', name: 'وردي', nameEn: 'Pink', price: 120, img: 'tube_pink' },
  { id: 'duck', name: 'بطة', nameEn: 'Duck', price: 260, img: 'tube_duck' },
  { id: 'melon', name: 'بطيخة', nameEn: 'Melon', price: 420, img: 'tube_melon' },
  { id: 'purple', name: 'بنفسجي', nameEn: 'Purple', price: 650, img: 'tube_purple' }
];

const ACHIEVEMENTS = [
  { id: 'first100', ar: 'أول ١٠٠ متر', en: 'First 100 m', desc: 'وصلت ١٠٠ متر', descEn: 'Reach 100 m', img: 'icon_star' },
  { id: 'm300', ar: 'الشارع التجاري', en: 'Shopping street', desc: 'وصلت ٣٠٠ متر', descEn: 'Reach 300 m', img: 'icon_bag' },
  { id: 'm700', ar: 'الكورنيش', en: 'Corniche', desc: 'وصلت ٧٠٠ متر', descEn: 'Reach 700 m', img: 'icon_globe' },
  { id: 'm1200', ar: 'يوم مطر', en: 'Rainy day', desc: 'وصلت ١٢٠٠ متر', descEn: 'Reach 1200 m', img: 'icon_speaker' },
  { id: 'm2000', ar: 'ليل المدينة', en: 'City night', desc: 'وصلت ٢٠٠٠ متر', descEn: 'Reach 2000 m', img: 'icon_vibrate' },
  { id: 'zones5', ar: '٥ دعم من غير خبطة', en: '5 zones clean', desc: 'عدّيت ٥ مناطق دعم في جولة واحدة', descEn: 'Pass 5 support zones in one run', img: 'icon_check' },
  { id: 'jump10', ar: '١٠ نطات', en: '10 jumps', desc: 'نطيت ١٠ مرات في جولة واحدة', descEn: 'Jump 10 times in one run', img: 'icon_play' },
  { id: 'coins50', ar: '٥٠ عملة', en: '50 coins', desc: 'جمعت ٥٠ عملة', descEn: 'Collect 50 coins', img: 'icon_star' },
  { id: 'coins200', ar: '٢٠٠ عملة', en: '200 coins', desc: 'جمعت ٢٠٠ عملة', descEn: 'Collect 200 coins', img: 'icon_trophy' },
  { id: 'shop1', ar: 'أول عوامة جديدة', en: 'First new tube', desc: 'اشتريت عوامة من المتجر', descEn: 'Buy a tube in the shop', img: 'icon_bag' }
];

const DEFAULT_SAVE = {
  best: 0, coins: 0, owned: ['orange'], equipped: 'orange',
  sfx: 1, music: 0.7, vib: true, sens: 1, lang: 'ar',
  tutSeen: false, ach: []
};

let S = Object.assign({}, DEFAULT_SAVE);

function loadSave() {
  try {
    const raw = localStorage.getItem('streetfloat.save');
    if (raw) S = Object.assign({}, DEFAULT_SAVE, JSON.parse(raw));
  } catch (e) { /* first run */ }
  if (!Array.isArray(S.owned) || !S.owned.length) S.owned = ['orange'];
  if (!Array.isArray(S.ach)) S.ach = [];
}
function writeSave() {
  try { localStorage.setItem('streetfloat.save', JSON.stringify(S)); } catch (e) {}
}
function unlockAch(id) {
  if (S.ach.includes(id)) return false;
  S.ach.push(id); writeSave(); return true;
}

/* ---------------- text ---------------- */
const T = {
  ar: {
    play: 'العب', shop: 'المتجر', ach: 'الإنجازات', settings: 'الإعدادات',
    back: 'رجوع', resume: 'كمّل', restart: 'أعد من الأول', home: 'القائمة الرئيسية',
    again: 'تاني', jump: 'نط', metre: 'متر', best: 'أفضل مسافة', coins: 'عملات',
    nextZone: 'الدعم بعد {n} م', inZone: 'منطقة دعم! تحكم أحسن + تقدر تنط',
    paused: 'وقفة', over: 'وقعت من العوامة', yourDist: 'مسافتك',
    newBest: 'رقم قياسي جديد!', buy: 'اشتري', equip: 'البس', equipped: 'مربوطة',
    sfx: 'صوت المؤثرات', music: 'الموسيقى', vib: 'الاهتزاز', sens: 'حساسية اللمس',
    lang: 'اللغة', stage: 'المرحلة', zone: 'دعم', tapStart: 'المس الشاشة تبدأ',
    noCoins: 'العملات مش كفاية'
  },
  en: {
    play: 'Play', shop: 'Shop', ach: 'Achievements', settings: 'Settings',
    back: 'Back', resume: 'Resume', restart: 'Restart', home: 'Main menu',
    again: 'Again', jump: 'Jump', metre: 'm', best: 'Best', coins: 'Coins',
    nextZone: 'Support in {n} m', inZone: 'Support zone! Better control + you can jump',
    paused: 'Paused', over: 'You fell off the tube', yourDist: 'Distance',
    newBest: 'New record!', buy: 'Buy', equip: 'Wear', equipped: 'On',
    sfx: 'Sound effects', music: 'Music', vib: 'Vibration', sens: 'Touch sensitivity',
    lang: 'Language', stage: 'Stage', zone: 'Support', tapStart: 'Tap to start',
    noCoins: 'Not enough coins'
  }
};
function t(key, vars) {
  let s = (T[S.lang] && T[S.lang][key]) || T.ar[key] || key;
  if (vars) for (const k in vars) s = s.replace('{' + k + '}', vars[k]);
  return s;
}

/* Vibration is only allowed after a real touch/click; calling it earlier logs a
   Chrome console error and does nothing. */
(function () {
  let gestured = false;
  const mark = () => { gestured = true; };
  document.addEventListener('pointerdown', mark, { once: true, capture: true });
  document.addEventListener('touchstart', mark, { once: true, capture: true });
  document.addEventListener('keydown', mark, { once: true, capture: true });
  window.SFVib = function (ms) {
    if (!gestured || !S.vib) return;
    try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {}
  };
})();
