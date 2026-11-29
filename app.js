// ADVENT ARCADE — Sofiya, Lorenz, Oleg, Max · December 2026
// ---------- settings you can edit ----------
const FIREBASE = {
  apiKey: "AIzaSyDoqNunCttfLLbY3FvWxMiWYsVr9X5qYtI",
  authDomain: "advent-calendar-ed551.firebaseapp.com",
  projectId: "advent-calendar-ed551",
  storageBucket: "advent-calendar-ed551.firebasestorage.app",
  messagingSenderId: "424451476758",
  appId: "1:424451476758:web:20d71d2dc1cc7e64209437"
};
const PLAYERS = ['Sofiya', 'Lorenz', 'Oleg', 'Max'];
// Day 1 Wordle: who writes the word for whom (writer: recipient)
const GIVES = { Sofiya: 'Max', Max: 'Lorenz', Lorenz: 'Oleg', Oleg: 'Sofiya' };
const START_MONEY = 100000;
const PAY = [10000, 6000, 3000, 1000];   // daily placing
const STREAK = 1000;                      // +€1k × streak length, per day played
const DAYS = { 1: 'Avatar + Wordle', 2: 'Guess Who Sent It', 3: 'Sledding Run', 4: 'Connections', 5: 'Flappy Bird', 6: 'Gartic Phone', 7: 'Krillion', 8: 'Higher or Lower', 9: 'Stack the Presents', 10: 'Would You Rather', 11: 'Lie Detector', 12: 'Escape the School', 13: 'Casino Night #1', 14: 'Snowball Dodge', 15: 'Survive the USSR', 16: 'Design Your Dictator', 17: 'War Day', 18: 'Which Goat Are You', 19: 'Shark Tank', 20: 'Casino Night #2', 21: 'Design Your Car', 22: "Arthur's Revenge", 23: 'Banana Bread', 24: 'Grand Finale' };
const BUILT = [1, 2, 3];
// --------------------------------------------

const app = document.getElementById('app');
const $ = s => app.querySelector(s);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = { get(k) { try { return JSON.parse(localStorage.getItem(k)) } catch (e) { return null } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } } };
const eur = n => '€' + Math.round(n).toLocaleString('de-AT');
const hash = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) } return h >>> 0 };
const toast = m => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.append(t); setTimeout(() => t.remove(), 2200) };
const DEV = !!ls.get('adv_dev');
const P = DEV ? 'test_' : '';

// ---------- dates (Vienna) ----------
const vDate = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const todayNum = () => { const t = vDate(); if (t < '2026-12-01') return 0; if (t > '2026-12-31') return 99; return +t.slice(8) };
const unlocked = d => DEV || todayNum() >= d;
const played = (d, p) => S.scores.some(s => s.day === d && s.player === p);
const dayDone = d => PLAYERS.every(p => played(d, p)) || todayNum() > d;

// ---------- database (Firebase, or local mock with ?mock) ----------
const S = { players: {}, scores: [], words: {} };
let DB, live = null;
const localDB = {
  data: ls.get('adv_mock') || {}, subs: {},
  async get(c, id) { return this.data[c]?.[id] ?? null },
  async set(c, id, v) { this.data[c] = this.data[c] || {}; this.data[c][id] = { ...(this.data[c][id] || {}), ...v }; ls.set('adv_mock', this.data); (this.subs[c] || []).forEach(f => f(this.list(c))) },
  list(c) { return Object.entries(this.data[c] || {}).map(([id, v]) => ({ id, ...v })) },
  watch(c, cb) { (this.subs[c] = this.subs[c] || []).push(cb); cb(this.list(c)) }
};
async function initDB() {
  if (new URLSearchParams(location.search).has('mock')) return localDB;
  const V = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const { initializeApp } = await import(V + 'firebase-app.js');
  const F = await import(V + 'firebase-firestore.js');
  const db = F.getFirestore(initializeApp(FIREBASE));
  return {
    async get(c, id) { const s = await F.getDoc(F.doc(db, P + c, id)); return s.exists() ? s.data() : null },
    async set(c, id, v) { await F.setDoc(F.doc(db, P + c, id), v, { merge: true }) },
    watch(c, cb) { F.onSnapshot(F.collection(db, P + c), s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))), e => toast('Sync error: ' + e.code)) }
  };
}

// ---------- tarot ----------
const CARDS = [
  { n: 'THE STAR', i: '★', t: "Today's placing pays ×1.5.", f: x => x * 1.5 },
  { n: 'THE SUN', i: '☀', t: '+€2,000 on top of today\'s placing.', f: x => x + 2000 },
  { n: 'THE MOON', i: '☾', t: 'Nothing happens. Something is watching you.', f: x => x },
  { n: 'THE TOWER', i: '▲', t: "Today's placing pays half. Brace yourself.", f: x => x * .5 },
  { n: 'WHEEL OF FORTUNE', i: '✪', t: 'Random: +€5,000 or −€5,000.', f: (x, h) => x + (h % 2 ? 5000 : -5000) },
  { n: 'THE FOOL', i: '?', t: 'Saved for casino nights: your bets would pay double.', f: x => x },
  { n: 'THE LOVERS', i: '♥', t: '+€1,000. Someone thinks about you.', f: x => x + 1000 },
  { n: 'DEATH', i: '☠', t: 'Whatever you place, you only get €1,000.', f: () => 1000 },
  { n: 'ARTHUR', i: '⚑', t: 'Arthur will betray you. No effect. Yet.', f: x => x }
];
const tarot = (p, d) => { const h = hash(p + '|' + d + '|advent'); return { ...CARDS[h % CARDS.length], h } };

// ---------- economy ----------
function economy() {
  const E = {}; PLAYERS.forEach(p => E[p] = { money: START_MONEY, streak: 0, log: [] });
  for (let d = 1; d <= 24; d++) {
    const sc = S.scores.filter(s => s.day === d);
    PLAYERS.forEach(p => { if (played(d, p)) { E[p].streak++; E[p].money += STREAK * E[p].streak; E[p].log.push({ d, t: 'streak', v: STREAK * E[p].streak }) } else if (d < todayNum()) E[p].streak = 0 });
    if (!sc.length || !dayDone(d)) continue;
    sc.forEach(s => { const rank = sc.filter(o => o.score > s.score).length; const card = tarot(s.player, d); const v = Math.round(card.f(PAY[rank], card.h)); E[s.player].money += v; E[s.player].log.push({ d, t: 'place', rank: rank + 1, v, card: card.n }) });
  }
  return E;
}

// ---------- pixel avatars (32×32 bust, layered so tops/prints can be swapped) ----------
const SKIN = [['#fde3cf', '#f0c4a8'], ['#f3c6a0', '#dea47c'], ['#d69c6b', '#b97f51'], ['#a56a42', '#875332'], ['#6e4429', '#55331d']];
const HAIRC = ['#232027', '#5b3a24', '#9a5e2c', '#e7c66f', '#c8512f', '#d9d9de', '#8a5ad6', '#f07db5', '#3e7be6'];
const EYEC = ['#5b3a24', '#3d7fd6', '#3f9a57', '#9a7a3a', '#7d8590'];
const TOPC = ['#ff5a6e', '#3cc46b', '#4f7ff0', '#2b2b35', '#ffd84d', '#ff9fcf', '#fff7ee', '#9b6cf0', '#f39a3c', '#7a5236'];
const PRINTS = {
  heart: { c: { X: '#ff5a6e' }, m: ['.XX..XX.', 'XXXXXXXX', 'XXXXXXXX', '.XXXXXX.', '..XXXX..', '...XX...'] },
  smiley: { c: { Y: '#ffd84d', D: '#2b2b35' }, m: ['..YYYY..', '.YYYYYY.', 'YYDYYDYY', 'YYYYYYYY', 'YDYYYYDY', '.YDDDDY.', '..YYYY..'] },
  star: { c: { X: '#ffd84d' }, m: ['...XX...', '...XX...', 'XXXXXXXX', '.XXXXXX.', '..XXXX..', '.XX..XX.', 'XX....XX'] },
  pigeon: { c: { G: '#8f97a8', D: '#2b2b35', O: '#f39a3c', P: '#7fd1b0' }, m: ['....GG..', '...GGDG.', '...GPGGO', 'GGGGGG..', 'GGGGGGG.', '.GGGGG..', '..O..O..'] },
  flame: { c: { R: '#ff5a6e', Y: '#ffd84d' }, m: ['...R....', '..RR.R..', '..RRRR..', '.RRYRRR.', '.RYYYRR.', '.RYYYR..', '..RRR...'] }
};
const PRINT_KEYS = ['none', ...Object.keys(PRINTS)];
const TRAITS = [
  ['s', 'SKIN', SKIN.map((_, i) => 'Tone ' + (i + 1))],
  ['h', 'HAIR', ['Short', 'Long', 'Bangs', 'Curly', 'Bun', 'Ponytail', 'Buzz', 'Bald']],
  ['hc', 'HAIR COLOUR', ['Black', 'Brown', 'Auburn', 'Blonde', 'Ginger', 'Silver', 'Purple', 'Pink', 'Blue']],
  ['e', 'EYES', ['Normal', 'Lashes', 'Sleepy', 'Wink', 'Big']],
  ['ec', 'EYE COLOUR', ['Brown', 'Blue', 'Green', 'Hazel', 'Grey']],
  ['m', 'MOUTH', ['Smile', 'Flat', 'Laugh', 'Smirk', 'Pout']],
  ['o', 'TOP', ['T-shirt', 'Hoodie', 'Xmas jumper', 'Suit', 'Shirt', 'Turtleneck']],
  ['oc', 'TOP COLOUR', ['Red', 'Green', 'Blue', 'Black', 'Yellow', 'Pink', 'White', 'Purple', 'Orange', 'Brown']],
  ['pr', 'T-SHIRT PRINT', ['None', 'Heart', 'Smiley', 'Star', 'Pigeon', 'Flame']],
  ['a', 'EXTRA', ['None', 'Santa hat', 'Beanie', 'Cap', 'Glasses', 'Shades', 'Earrings', 'Gold chain']]
];
const DEFAULT_AV = { s: 1, h: 0, hc: 1, e: 0, ec: 0, m: 0, o: 0, oc: 0, pr: 1, a: 1 };
const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, n >> 8 & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * f)))); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('') };
function avatar(cfg, cls = 'av') {
  const c = { ...DEFAULT_AV, ...(cfg || {}) };
  TRAITS.forEach(([k, , o]) => c[k] = ((+c[k] || 0) % o.length + o.length) % o.length);
  const R = [], px = (x, y, f, w = 1, h = 1) => R.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`), sp = (y, a, b, f) => px(a, y, f, b - a + 1);
  const [sk, sk2] = SKIN[c.s], hc = HAIRC[c.hc], hc2 = shade(hc, .72), hc3 = shade(hc, 1.25), oc = TOPC[c.oc], oc2 = shade(oc, .78), oc3 = shade(oc, .6), dk = '#231f24', wh = '#fff7ee';
  px(0, 0, '#263070', 32, 32); px(0, 26, '#1f285c', 32, 6);
  // long hair behind shoulders
  if (c.h === 1) { px(6, 8, hc2, 4, 20); px(22, 8, hc2, 4, 20) }
  if (c.h === 5) { px(23, 7, hc, 3, 6); px(24, 13, hc, 3, 6); px(25, 19, hc2, 2, 4) }
  // neck + body silhouette
  px(13, 18, sk, 6, 6); px(13, 19, sk2, 6, 2);
  sp(22, 8, 23, oc); sp(23, 6, 25, oc); sp(24, 5, 26, oc); px(4, 25, oc, 24, 7);
  px(7, 25, oc2, 1, 7); px(24, 25, oc2, 1, 7); px(4, 31, oc2, 24, 1);
  if (c.o === 0) { // t-shirt
    sp(22, 13, 18, sk); sp(23, 14, 17, sk); sp(22, 12, 12, oc2); sp(22, 19, 19, oc2); sp(24, 14, 17, oc2);
    px(4, 28, oc2, 3, 1); px(25, 28, oc2, 3, 1); px(4, 29, sk, 3, 3); px(25, 29, sk, 3, 3); px(4, 29, sk2, 1, 3); px(27, 29, sk2, 1, 3);
    const p = PRINTS[PRINT_KEYS[c.pr]]; if (p) p.m.forEach((row, y) => [...row].forEach((ch, x) => { if (p.c[ch]) px(12 + x, 24 + y, p.c[ch]) }));
  }
  if (c.o === 1) { // hoodie
    sp(21, 10, 21, oc2); sp(22, 13, 18, oc3); sp(23, 14, 17, sk); px(13, 24, wh, 1, 4); px(18, 24, wh, 1, 4);
    sp(29, 10, 21, oc2); px(10, 30, oc2, 1, 2); px(21, 30, oc2, 1, 2);
  }
  if (c.o === 2) { // xmas jumper
    sp(22, 13, 18, oc3); sp(23, 13, 18, oc3); sp(22, 14, 17, sk);
    for (let x = 5; x <= 26; x += 2) { px(x, 25, wh); px(x + 1, 30, wh) }
    px(15, 26, '#3cc46b', 2, 1); px(14, 27, '#3cc46b', 4, 1); px(13, 28, '#3cc46b', 6, 1); px(15, 29, '#7a5236', 2, 1); px(15, 26, '#ffd84d')
  }
  if (c.o === 3) { // suit
    const tie = c.oc === 0 ? '#ffd84d' : '#ff5a6e';
    sp(22, 12, 19, wh); sp(23, 12, 19, wh); sp(24, 13, 18, wh); sp(25, 14, 17, wh); px(15, 26, wh, 2, 3);
    px(15, 23, tie, 2, 1); px(15, 24, shade(tie, .8), 2, 6); px(12, 24, oc3); px(19, 24, oc3); px(13, 25, oc3); px(18, 25, oc3); px(14, 27, oc3); px(17, 27, oc3)
  }
  if (c.o === 4) { // button shirt
    sp(22, 14, 17, sk); px(12, 22, wh, 2, 1); px(13, 23, wh); px(18, 22, wh, 2, 1); px(18, 23, wh); px(15, 24, oc3, 1, 8); [25, 28].forEach(y => px(16, y, wh))
  }
  if (c.o === 5) { px(13, 20, oc2, 6, 4); for (let y = 20; y < 24; y += 2) px(13, y, oc3, 6, 1) } // turtleneck
  // head
  sp(5, 11, 20, sk); sp(6, 10, 21, sk); px(9, 7, sk, 14, 10); sp(17, 10, 21, sk); sp(18, 11, 20, sk); sp(19, 12, 19, sk);
  px(22, 8, sk2, 1, 9); sp(18, 19, 20, sk2); sp(19, 17, 19, sk2);
  px(8, 11, sk, 1, 4); px(23, 11, sk, 1, 4); px(8, 12, sk2, 1, 2); px(23, 12, sk2, 1, 2);
  // brows + eyes
  if (c.h !== 7 || true) { sp(10, 11, 13, hc2); sp(10, 18, 20, hc2) }
  const iris = EYEC[c.ec];
  const eye = (x, flip) => { if (c.e === 2) { sp(13, x, x + 1, dk); return } if (c.e === 3 && flip) { sp(13, x, x + 1, dk); px(flip ? x + 1 : x, 12, dk); return }
    if (c.e === 4) { sp(11, x, x + 1, dk); px(x, 12, wh, 2, 2); px(flip ? x : x + 1, 12, iris, 1, 2); px(flip ? x : x + 1, 12, dk) ; return }
    sp(12, x, x + 1, dk); px(flip ? x + 1 : x, 13, wh); px(flip ? x : x + 1, 13, iris); if (c.e === 1) px(flip ? x + 2 : x - 1, 11, dk) };
  eye(12, false); eye(18, true);
  if (c.e === 4) { sp(11, 12, 13, dk); sp(11, 18, 19, dk) }
  // nose, blush, mouth
  px(16, 14, sk2); sp(15, 15, 16, sk2); px(11, 15, '#ff8a9a77', 2, 1); px(19, 15, '#ff8a9a77', 2, 1);
  const lip = '#b8485a';
  if (c.m === 0) { px(13, 16, lip); px(18, 16, lip); sp(17, 14, 17, lip) }
  if (c.m === 1) sp(17, 14, 17, lip);
  if (c.m === 2) { sp(16, 13, 18, dk); sp(17, 14, 17, dk); sp(16, 14, 17, wh); sp(17, 15, 16, '#e0607a') }
  if (c.m === 3) { sp(17, 14, 17, lip); px(18, 16, lip) }
  if (c.m === 4) { sp(16, 15, 16, lip); sp(17, 14, 17, '#d06a7c') }
  // hair
  const cap = () => { sp(2, 12, 19, hc); sp(3, 10, 21, hc); sp(4, 9, 22, hc); px(8, 5, hc, 16, 2); sp(3, 12, 14, hc3) };
  if (c.h === 0) { cap(); sp(7, 8, 13, hc); sp(7, 19, 23, hc); sp(8, 8, 10, hc); sp(8, 21, 23, hc); px(8, 9, hc2, 1, 2); px(23, 9, hc2, 1, 2); sp(7, 14, 15, hc2) }
  if (c.h === 1) { cap(); sp(7, 8, 14, hc); sp(7, 18, 23, hc); px(8, 8, hc, 2, 12); px(22, 8, hc, 2, 12); px(8, 20, hc2, 2, 2); px(22, 20, hc2, 2, 2) }
  if (c.h === 2) { cap(); px(8, 7, hc, 16, 2); for (let x = 9; x < 23; x += 2) px(x, 9, hc); px(8, 9, hc, 1, 7); px(23, 9, hc, 1, 7); px(8, 15, hc2, 1, 2); px(23, 15, hc2, 1, 2) }
  if (c.h === 3) { sp(0, 11, 20, hc); sp(1, 8, 23, hc); px(6, 2, hc, 20, 6); sp(8, 6, 10, hc); sp(8, 21, 25, hc); px(6, 9, hc, 3, 6); px(23, 9, hc, 3, 6); for (let y = 1; y < 14; y += 2) for (let x = 7 + (y % 4 ? 1 : 0); x < 25; x += 4) if (y < 7 || x < 9 || x > 22) px(x, y, hc2); px(7, 0, hc, 1, 1); px(24, 0, hc, 1, 1); sp(2, 11, 13, hc3) }
  if (c.h === 4) { cap(); sp(7, 8, 12, hc); sp(7, 19, 23, hc); sp(8, 8, 9, hc); sp(8, 22, 23, hc); sp(0, 14, 17, hc); sp(1, 13, 18, hc); px(14, 1, hc3, 2, 1) }
  if (c.h === 5) { cap(); sp(7, 8, 13, hc); sp(7, 19, 23, hc); sp(8, 8, 10, hc); sp(8, 21, 23, hc); px(22, 6, hc2, 2, 2) }
  if (c.h === 6) { sp(4, 11, 20, hc + 'aa'); px(9, 5, hc + 'aa', 14, 2) }
  if (c.h === 7) { px(12, 6, '#ffffff55', 3, 1) }
  // extras
  if (c.a === 1) { sp(6, 8, 23, wh); sp(7, 8, 23, '#e9e2d6'); sp(5, 9, 22, '#ff5a6e'); sp(4, 10, 22, '#ff5a6e'); sp(3, 11, 23, '#ff5a6e'); sp(2, 13, 24, '#e04256'); sp(1, 17, 25, '#e04256'); px(25, 2, '#e04256', 1, 2); px(25, 3, wh, 3, 3); px(26, 2, wh) }
  if (c.a === 2) { sp(1, 12, 19, '#4f7ff0'); sp(2, 10, 21, '#4f7ff0'); px(9, 3, '#4f7ff0', 14, 3); px(8, 6, '#3a62c4', 16, 2); for (let x = 9; x < 23; x += 2) px(x, 6, '#2e4fa0', 1, 2); px(14, 0, wh, 4, 1) }
  if (c.a === 3) { sp(2, 12, 19, '#ff5a6e'); sp(3, 10, 21, '#ff5a6e'); px(9, 4, '#ff5a6e', 14, 3); sp(7, 5, 17, '#c83e51'); sp(8, 4, 13, '#c83e51'); px(15, 2, '#ffd84d', 2, 1) }
  if (c.a === 4) { [11, 17].forEach(x => { sp(11, x, x + 3, dk); sp(14, x, x + 3, dk); px(x, 11, dk, 1, 4); px(x + 3, 11, dk, 1, 4) }); sp(12, 15, 16, dk) }
  if (c.a === 5) { [11, 17].forEach(x => px(x, 11, dk, 4, 3)); sp(11, 15, 16, dk); px(12, 11, '#ffffff66'); px(18, 11, '#ffffff66') }
  if (c.a === 6) { px(8, 15, '#ffd84d', 1, 2); px(23, 15, '#ffd84d', 1, 2) }
  if (c.a === 7) { [[11, 23], [12, 24], [13, 25], [14, 25], [15, 26], [16, 26], [17, 25], [18, 25], [19, 24], [20, 23]].forEach(([x, y]) => px(x, y, '#ffd84d')); px(15, 27, '#ffd84d', 2, 2) }
  return `<svg class="${cls}" viewBox="0 0 32 32" shape-rendering="crispEdges">${R.join('')}</svg>`;
}

// ---------- screens ----------
let me = ls.get('adv_me');
const hud = (extra = '') => { const E = economy(); return `<div class="pf hud"><span>P1 <b>${esc(me.toUpperCase())}</b></span>${extra}<span><b>${eur(E[me].money)}</b></span></div>` };
const back = `<button class="link" data-go="home">◀ BACK TO CALENDAR</button>`;
function bindNav() { app.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go)) }
function go(where) {
  live = null; if (window.__kd) removeEventListener('keydown', window.__kd); window.scrollTo(0, 0);
  if (!me || !S.players[me]?.pin) return login();
  if (where === 'home') return home();
  if (where === 'board') return board();
  const d = +where.replace('day', '');
  if (d === 1) return day1();
  if (d === 2) return day2();
  if (d === 3) return day3();
  home();
}

function login() {
  let sel = null;
  const draw = () => {
    const known = sel && S.players[sel]?.pin;
    app.innerHTML = `<h1>ADVENT ARCADE</h1><p class="sub">24 days, 4 players, one leaderboard.</p>
    <div class="lbl">WHO ARE YOU?</div>
    <div class="grid2">${PLAYERS.map(p => `<button data-p="${p}" class="${p === sel ? 'sel' : ''}">${p.toUpperCase()}</button>`).join('')}</div>
    ${sel ? `<div class="lbl">${known ? 'ENTER YOUR PIN' : 'CHOOSE A 4-DIGIT PIN'}</div>
    <input id="pin" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="••••">
    <div class="err" id="err"></div><button class="go" id="ok">${known ? '▶ LOG IN' : '▶ SAVE PIN'}</button>
    ${known ? '' : '<p class="sub" style="margin-top:12px">Remember it: you need it on other devices, and it stops the others playing as you.</p>'}` : ''}`;
    app.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { sel = b.dataset.p; draw(); $('#pin').focus() });
    if (!sel) return;
    $('#ok').onclick = async () => {
      const pin = $('#pin').value.trim();
      if (!/^\d{4}$/.test(pin)) return $('#err').textContent = 'PIN must be 4 digits.';
      const h = String(hash(sel + ':' + pin));
      const cur = await DB.get('players', sel);
      if (cur?.pin && cur.pin !== h) return $('#err').textContent = 'Wrong PIN.';
      if (!cur?.pin) await DB.set('players', sel, { pin: h, joined: Date.now() });
      me = sel; ls.set('adv_me', me); S.players[me] = { ...(S.players[me] || {}), pin: h }; go('home');
    };
  };
  draw();
}

function home() {
  const t = DEV ? Math.max(1, todayNum()) : todayNum(), E = economy(), tc = tarot(me, Math.max(1, Math.min(24, t || 1)));
  const flipped = ls.get('adv_tarot_' + vDate() + me);
  const ranked = PLAYERS.slice().sort((a, b) => E[b].money - E[a].money);
  app.innerHTML = `${DEV ? '<p class="tag" style="color:var(--pink)">TEST MODE · data goes to test_ collections</p>' : ''}
  <h1 id="title">ADVENT ARCADE</h1>${hud()}
  <h2>TODAY'S TAROT</h2>
  <div class="pf tarot">${t < 1 || t > 24 ? `<div class="tcard back"></div><div>The deck opens on 1 December.</div>`
      : flipped ? `<div class="tcard">${tc.i}</div><div><b class="tag">${tc.n}</b><br>${tc.t}</div>`
        : `<div class="tcard back" id="flip"></div><div>Tap the card to draw today's fate.</div>`}</div>
  <h2>CALENDAR</h2>
  <div class="doors">${Array.from({ length: 24 }, (_, i) => i + 1).map(d => {
        const open = unlocked(d), done = played(d, me), ready = BUILT.includes(d);
        return `<button class="door ${!open ? 'locked' : done ? 'done' : d === t ? 'today' : ''}" data-d="${d}" ${open ? '' : 'disabled'}>${d}<small>${!open ? '🔒' : done ? '✓' : ready ? 'PLAY' : 'soon'}</small></button>`
      }).join('')}</div>
  <h2>LEADERBOARD</h2>
  <div class="pf">${ranked.map((p, i) => `<div class="prow">${avatar(S.players[p]?.avatar)}<div><span class="rank">#${i + 1}</span> ${esc(p)}<br><small style="color:var(--mute)">🔥 ${E[p].streak}-day streak</small></div><span class="money">${eur(E[p].money)}</span></div>`).join('')}</div>
  <div style="margin-top:14px"><button class="go gold" data-go="board">FULL STATS</button></div>
  <p style="text-align:center;margin-top:20px"><button class="link" id="out">switch player</button></p>`;
  bindNav();
  app.querySelectorAll('[data-d]').forEach(b => b.onclick = () => BUILT.includes(+b.dataset.d) ? go('day' + b.dataset.d) : toast(DAYS[b.dataset.d] + ': coming soon'));
  const f = $('#flip'); if (f) f.onclick = () => { ls.set('adv_tarot_' + vDate() + me, 1); home() };
  $('#out').onclick = () => { ls.set('adv_me', null); me = null; login() };
  let taps = 0; $('#title').onclick = () => { if (++taps >= 7) { ls.set('adv_dev', DEV ? null : 1); location.reload() } };
  live = home;
}

function board() {
  const E = economy();
  app.innerHTML = `<h1>STATS</h1>${hud()}${back}
  ${PLAYERS.map(p => `<h2>${esc(p.toUpperCase())} · ${eur(E[p].money)}</h2><div class="pf box">
    <div class="row"><span>Starting budget</span><b>${eur(START_MONEY)}</b></div>
    ${E[p].log.map(l => `<div class="row"><span>Day ${l.d} · ${l.t === 'streak' ? 'streak bonus' : `#${l.rank}` + (l.card ? ` · ${esc(l.card)}` : '')}</span><b class="${l.v >= 0 ? 'ok' : 'no'}">${l.v >= 0 ? '+' : ''}${eur(l.v)}</b></div>`).join('') || '<p class="sub">Nothing yet.</p>'}
  </div>`).join('')}`;
  bindNav(); live = board;
}

function dayBoard(d) {
  const sc = S.scores.filter(s => s.day === d).sort((a, b) => b.score - a.score);
  if (!dayDone(d)) return `<h2>TODAY'S BOARD</h2><div class="pf box">${PLAYERS.map(p => `<div class="row"><span>${esc(p)}</span><b>${played(d, p) ? '<span class="ok">✓ played</span>' : '<span style="color:var(--mute)">…</span>'}</b></div>`).join('')}<p class="sub" style="margin:10px 0 0">Scores show once all 4 have played.</p></div>`;
  return `<h2>TODAY'S BOARD</h2><div class="pf box">${sc.map(s => { const rank = sc.filter(o => o.score > s.score).length, card = tarot(s.player, d); return `<div class="row"><span>#${rank + 1} ${esc(s.player)} · ${s.score} pts<br><small style="color:var(--mute)">${esc(card.n)}</small></span><b class="money">+${eur(card.f(PAY[rank], card.h))}</b></div>` }).join('')}</div>`;
}

// ---------- DAY 1: avatar + wordle ----------
function avatarMaker(after) {
  let c = { ...DEFAULT_AV, ...(S.players[me]?.avatar || {}) };
  const draw = () => {
    app.innerHTML = `<h1>DAY 1 · MAKE YOUR AVATAR</h1><p class="sub">This is you on the leaderboard and in every game this month.</p>
    <div class="maker"><div class="pf" style="width:170px">${avatar(c)}</div><div>${TRAITS.map(([k, n, opts]) => `<div class="trait"><button data-k="${k}" data-v="-1">◀</button><span><i>${n}</i>${opts[c[k]]}</span><button data-k="${k}" data-v="1">▶</button></div>`).join('')}</div></div>
    <div class="grid2" style="margin-top:12px"><button id="rnd">🎲 RANDOM</button><button class="grn" id="save">SAVE ▶</button></div>`;
    app.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k, n = TRAITS.find(t => t[0] === k)[2].length; c[k] = (c[k] + +b.dataset.v + n) % n; draw() });
    $('#rnd').onclick = () => { TRAITS.forEach(([k, , o]) => c[k] = Math.floor(Math.random() * o.length)); draw() };
    $('#save').onclick = async () => { $('#save').disabled = true; await DB.set('players', me, { avatar: c }); S.players[me] = { ...S.players[me], avatar: c }; after() };
  };
  draw();
}

const KEY1 = () => 'adv_w1_' + P + me;
function day1() {
  if (!S.players[me]?.avatar) return avatarMaker(day1);
  const to = GIVES[me], from = Object.keys(GIVES).find(k => GIVES[k] === me);
  const given = S.words[to], mine = S.words[me];
  if (!given) {
    app.innerHTML = `<h1>DAY 1 · WORDLE</h1>${hud()}${back}
    <div class="pf box"><b class="tag">GIVE ${esc(to.toUpperCase())} A WORD</b><br>${esc(to)} can't play until you pick. 5 letters.</div>
    <input id="w" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="WORD">
    <div class="err" id="err"></div><button class="go" id="send">SEND WORD ▶</button>
    <p style="margin-top:14px"><button class="link" id="edit">edit my avatar</button></p>`;
    bindNav(); $('#edit').onclick = () => avatarMaker(day1);
    $('#send').onclick = async () => { const w = $('#w').value.trim().toUpperCase(); if (!/^[A-Z]{5}$/.test(w)) return $('#err').textContent = 'Exactly 5 letters, A–Z.'; $('#send').disabled = true; await DB.set('words', to, { from: me, w: btoa(w.split('').reverse().join('')) }); S.words[to] = { from: me }; toast('Sent to ' + to + '!'); day1() };
    return;
  }
  if (played(1, me)) return wordleDone();
  if (!mine) {
    app.innerHTML = `<h1>DAY 1 · WORDLE</h1>${hud()}${back}<div class="pf box"><span class="ok">✓ Word sent to ${esc(to)}.</span><br><br>Waiting for <b>${esc(from)}</b> to give you a word…</div>${dayBoard(1)}`;
    bindNav(); live = day1; return;
  }
  wordle(atob(mine.w).split('').reverse().join(''), from);
}

function wordle(word, from) {
  const st = ls.get(KEY1()) || { g: [], t0: Date.now() }; ls.set(KEY1(), st);
  let cur = '', busy = false, reveal = -1, popAt = -1, msg = '', shake = false;
  const ROWS = ['QWERTZUIOP', 'ASDFGHJKL', '⏎YXCVBNM⌫'];
  const score = g => { const r = Array(5).fill('x'), w = word.split(''); g.split('').forEach((c, i) => { if (c === w[i]) { r[i] = 'g'; w[i] = null } }); g.split('').forEach((c, i) => { if (r[i] !== 'g') { const j = w.indexOf(c); if (j > -1) { r[i] = 'y'; w[j] = null } } }); return r };
  const RANK = { x: 1, y: 2, g: 3 };
  const keyState = n => { const k = {}; st.g.slice(0, n).forEach(g => score(g).forEach((r, i) => { if (!k[g[i]] || RANK[r] > RANK[k[g[i]]]) k[g[i]] = r })); return k };
  const say = (m, ms = 1400) => { msg = m; draw(); setTimeout(() => { msg = ''; if (!busy) draw() }, ms) };
  const draw = () => {
    const ks = keyState(reveal > -1 ? reveal : st.g.length);
    app.innerHTML = `<h1>DAY 1 · WORDLE</h1>${hud()}
    <div class="nyt"><div class="head"><b>Wordle</b><span>word from ${esc(from)} · ${Math.min(st.g.length + (st.g.length < 6 ? 1 : 0), 6)}/6</span></div>
    <div class="wmsg">${msg ? `<div>${esc(msg)}</div>` : ''}</div>
    <div class="wgrid">${Array.from({ length: 6 }, (_, r) => {
      const g = st.g[r], res = g ? score(g) : null, txt = g || (r === st.g.length ? cur : '');
      return `<div class="wrow ${r === st.g.length && shake ? 'shake' : ''}">${Array.from({ length: 5 }, (_, i) =>
        `<div class="tile ${res ? res[i] + (r === reveal ? ' flip' : '') : txt[i] ? 'f' + (i === popAt && r === st.g.length ? ' pop' : '') : ''}" ${r === reveal ? `style="animation-delay:${i * .3}s"` : ''}>${txt[i] || ''}</div>`).join('')}</div>` }).join('')}</div>
    <div class="kb">${ROWS.map((row, ri) => `<div class="krow ${ri === 1 ? 'mid' : ''}">${[...row].map(k => `<button class="key ${k === '⏎' || k === '⌫' ? 'wide' : ''} ${ks[k] || ''}" data-k="${k}">${k === '⏎' ? 'enter' : k === '⌫' ? '⌫' : k}</button>`).join('')}</div>`).join('')}</div></div>`;
    app.querySelectorAll('[data-k]').forEach(b => b.onclick = () => press(b.dataset.k));
    shake = false; popAt = -1;
  };
  const finish = async () => {
    const won = st.g[st.g.length - 1] === word, secs = Math.round((Date.now() - st.t0) / 1000);
    const pts = won ? (7 - st.g.length) * 100 + Math.round(100 * Math.max(0, 1 - secs / 300)) : 0;
    say(won ? ['Genius', 'Magnificent', 'Impressive', 'Splendid', 'Great', 'Phew'][st.g.length - 1] : word, 2000);
    const rec = { day: 1, player: me, score: pts, solved: won, tries: st.g.length, secs, at: Date.now() };
    await DB.set('scores', '1_' + me, rec);
    S.scores = S.scores.filter(s => !(s.day === 1 && s.player === me)).concat(rec);
    setTimeout(wordleDone, 2100);
  };
  const press = k => {
    if (busy) return;
    if (k === '⌫' || k === 'BACKSPACE') { cur = cur.slice(0, -1); return draw() }
    if (k === '⏎' || k === 'ENTER') {
      if (cur.length < 5) { shake = true; return say('Not enough letters') }
      st.g.push(cur); cur = ''; ls.set(KEY1(), st); reveal = st.g.length - 1; busy = true; draw();
      setTimeout(() => {
        reveal = -1; const done = st.g[st.g.length - 1] === word || st.g.length >= 6;
        if (done) { removeEventListener('keydown', kd); draw(); finish() } else { busy = false; draw() }
      }, 1900);
      return;
    }
    if (/^[A-Z]$/.test(k) && cur.length < 5) { cur += k; popAt = cur.length - 1; draw() }
  };
  const kd = e => { if (e.metaKey || e.ctrlKey) return; const k = e.key.toUpperCase(); if (/^[A-Z]$|^ENTER$|^BACKSPACE$/.test(k)) { e.preventDefault(); press(k) } };
  window.__kd = kd; addEventListener('keydown', kd); live = null; draw();
}

function wordleDone() {
  const s = S.scores.find(x => x.day === 1 && x.player === me) || {};
  app.innerHTML = `<h1>${s.solved ? 'SOLVED!' : 'GAME OVER'}</h1>${hud()}${back}
  <div class="big">${String(s.score ?? 0).padStart(4, '0')}</div>
  <p class="sub" style="text-align:center">${s.solved ? `Got it in ${s.tries}/6 · ${Math.floor(s.secs / 60)}m ${s.secs % 60}s` : 'Out of tries. Blame ' + esc(Object.keys(GIVES).find(k => GIVES[k] === me)) + '.'}</p>
  <p class="sub" style="text-align:center">Scoring: (7 − tries) × 100, plus up to 100 for speed (5 min).</p>
  ${dayBoard(1)}`;
  bindNav(); live = wordleDone;
}

// ---------- DAY 2: guess who ----------
const GW = {
  1: { a: 'Sofiya', chat: ['ist okay er trinkt 7 mushrooms und robben öl'] }, 2: { a: 'Sofiya', chat: ['priester sieht aus wie ter stegen'] },
  3: { a: 'Lorenz', chat: ['Jetzt gerade aufgewacht', 'Bruder 3 wecker hatte ich...'] }, 4: { a: 'Lorenz' }, 5: { a: 'Lorenz' }, 6: { a: 'Sofiya' }, 7: { a: 'Sofiya' }, 8: { a: 'Sofiya' }, 9: { a: 'Sofiya' }, 10: { a: 'Sofiya' },
  11: { a: 'Oleg', vid: 'gw-11.mp4' }, 12: { a: 'Oleg' }, 13: { a: 'Oleg' }, 14: { a: 'Lorenz' }, 15: { a: 'Max' }, 16: { a: 'Max' }, 17: { a: 'Max' },
  18: { a: 'Max', quote: 'steht morgen was an', chat: ['Bin in OÖ'] }, 19: { a: 'Lorenz' }, 20: { a: 'Oleg' },
  21: { a: 'Sofiya', chat: ['russin', 'süß', 'obwohl. sehr questionable last name', 'ist sie jüdin?'] }, 22: { a: 'Max' },
  23: { a: 'Oleg', quote: 'bisschen save up', chat: ['Was deine income source?'] }, 24: { a: 'Sofiya' }, 25: { a: 'Oleg' }, 26: { a: 'Sofiya', chat: ['feiern nach AFD win ❤️‍🩹❤️‍🩹❤️‍🩹'] }
};
for (const k in GW) { GW[k].id = +k; if (!GW[k].chat && !GW[k].vid) GW[k].img = `gw-${k}.jpg` }
const GW_ORDER = [20, 21, 4, 26, 13, 2, 15, 19, 24, 17, 7, 23, 14, 16, 1, 12, 3, 6, 18, 11, 10, 5, 9, 22, 25, 8].map(k => GW[k]);
const GW_BTN = (() => { let s = 97; const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }; return GW_ORDER.map(() => { const o = PLAYERS.slice(); for (let i = 3; i > 0; i--) { const j = Math.floor(rnd() * (i + 1));[o[i], o[j]] = [o[j], o[i]] } return o }) })();
const gwMedia = (p, small) => p.chat ? `<div class="chat">${p.quote ? `<div class="q">${esc(p.quote)}</div>` : ''}${p.chat.map(m => `<div class="b">${esc(m)}</div>`).join('')}</div>`
  : p.vid ? `<video src="${p.vid}" playsinline controls ${small ? 'muted preload="metadata"' : 'autoplay loop'}></video>` : `<img src="${p.img}" alt="Post ${p.id}" ${small ? 'loading="lazy"' : ''}>`;
const KEY2 = () => 'adv_gw_' + P + me;

function day2() {
  if (played(2, me)) return gwResults();
  const N = GW_ORDER.length, st = ls.get(KEY2()) || { i: 0, ans: [], score: 0 };
  if (st.i >= N) return gwFinish(st);
  if (st.i === 0 && !st.started) {
    app.innerHTML = `<h1>DAY 2 · GUESS WHO SENT IT</h1>${hud()}${back}
    <div class="pf box">26 posts the four of you liked, reposted and texted. Pick who sent each one.<br>Right = <b style="color:var(--gold)">100 pts</b> + up to <b style="color:var(--gold)">50 speed pts</b> (within 20s). Buttons move every level. One run, no continues.</div>
    <div style="margin-top:16px"><button class="go" id="go">▶ PRESS START</button></div>`;
    bindNav(); $('#go').onclick = () => { st.started = 1; ls.set(KEY2(), st); day2() }; return;
  }
  const p = GW_ORDER[st.i], t0 = Date.now(); let locked = false;
  app.innerHTML = `<div class="pf hud"><span>P1 <b>${esc(me.toUpperCase())}</b></span><span>LV <b>${st.i + 1}/${N}</b></span><span><b>${String(st.score).padStart(6, '0')}</b></span></div>
  <div class="bar"><i style="width:${st.i / N * 100}%"></i></div><div class="pf card">${gwMedia(p)}</div>
  <div class="ask">WHO SENT THIS?</div><div class="grid2 opts">${GW_BTN[st.i].map(n => `<button data-n="${n}">${n.toUpperCase()}</button>`).join('')}</div>
  <div class="fb" id="fb"></div><button class="go gold hide" id="nx">${st.i + 1 < N ? 'NEXT LEVEL ▶' : 'FINISH ▶'}</button>`;
  app.querySelectorAll('.opts button').forEach(b => b.onclick = () => {
    if (locked) return; locked = true;
    const ok = b.dataset.n === p.a, pts = ok ? 100 + Math.round(50 * Math.max(0, 1 - (Date.now() - t0) / 20000)) : 0;
    st.score += pts; st.ans.push({ id: p.id, g: b.dataset.n, ok }); st.i++; ls.set(KEY2(), st);
    app.querySelectorAll('.opts button').forEach(x => { x.disabled = true; x.style.opacity = 1; if (x.dataset.n === p.a) x.classList.add('right'); else if (x === b) x.classList.add('wrong') });
    const v = app.querySelector('.card video'); if (v) v.pause();
    $('#fb').innerHTML = ok ? `<span class="ok">★ CORRECT +${pts} ★</span>` : `<span class="no">✖ NOPE, IT WAS ${esc(p.a.toUpperCase())}</span>`;
    $('#nx').classList.remove('hide');
  });
  $('#nx').onclick = () => { window.scrollTo(0, 0); day2() };
}
async function gwFinish(st) {
  const c = st.ans.filter(a => a.ok).length;
  await DB.set('scores', '2_' + me, { day: 2, player: me, score: st.score, correct: c, ans: st.ans, at: Date.now() });
  S.scores = S.scores.filter(s => !(s.day === 2 && s.player === me)).concat({ day: 2, player: me, score: st.score, correct: c, ans: st.ans });
  gwResults();
}
function gwResults() {
  const s = S.scores.find(x => x.day === 2 && x.player === me) || { score: 0, correct: 0, ans: [] }, open = dayDone(2);
  app.innerHTML = `<h1>DAY 2 · GAME OVER</h1>${hud()}${back}<div class="big">${String(s.score).padStart(6, '0')}</div>
  <p class="sub" style="text-align:center">${s.correct} of 26 right</p>${dayBoard(2)}
  <h2>ALL THE ANSWERS</h2>${open ? `<div class="rev">${GW_ORDER.map(p => { const a = (s.ans || []).find(x => x.id === p.id); return `<div class="pf rv">${gwMedia(p, true)}<div style="margin-top:6px"><b>${esc(p.a)}</b> · ${a ? (a.ok ? '<span class="ok">✓</span>' : `<span class="no">you: ${esc(a.g)}</span>`) : ''}</div></div>` }).join('')}</div>`
      : '<div class="pf box">🔒 Answers unlock once all 4 have played. No spoilers.</div>'}`;
  bindNav(); live = gwResults;
}

// ---------- DAY 3: sledding run ----------
const SLED_RUNS = 3, ARTHUR_AT = 200;
const SPR = {
  tree: { p: { G: '#2e8b57', g: '#22693f', W: '#f4f8ff', B: '#6b4226' }, m: ['.....G.....', '....GWG....', '...GGGGG...', '..GgGGWGG..', '....GGG....', '...GGGGW...', '..GWGGGgG..', '.GGGgGGGWG.', '...GGGGG...', '..GgGGGWGG.', '.GGGGWGGgGG', 'GGgGGGGGGGG', '....BBB....', '....BBB....'] },
  rock: { p: { R: '#8a90a6', r: '#666b80', W: '#f4f8ff' }, m: ['..WWWW....', '.RRWWRRR..', 'RRRRRRRRr.', 'RRRRRRRrrr', '.rrRRRrrr.'] },
  drunk: { p: { H: '#5b3a24', S: '#f3c6a0', C: '#4f7ff0', P: '#2b2b35', M: '#ffd84d', F: '#ffffff', R: '#ff8a9a' }, m: ['..HHH...', '.HSSSH..', '..RSR...', '..SSS...', '.CCCC.FF', 'CCCCCCMM', 'C.CCCC.M', '..CCCC..', '..PPPP..', '..P..P..', '..P..P..', '.PP..PP.'] },
  arthur: { p: { N: '#3cc46b', S: '#f3c6a0', D: '#231f24', Y: '#ffd84d', P: '#4f7ff0' }, m: ['..NNN...', '.NNNNN..', '.DSDS..S', '..SSS..S', '.YYYYYYS', 'YYYYYY..', 'Y.YYYY..', '..YYYY..', '..PPPP..', '..P..P..', '.PP..PP.'] }
};
function sledSprite(c) {
  const hc = HAIRC[c.hc] || '#5b3a24', sk = SKIN[c.s]?.[0] || '#f3c6a0', oc = TOPC[c.oc] || '#ff5a6e';
  return { p: { H: hc, S: sk, O: oc, o: shade(oc, .75), B: '#8a4b25', b: '#5e3217' }, m: ['...HHHH....', '..HHHHHH...', '..HSSSSH...', '...SSSS....', '..OOOOOO...', '.OOOOOOOO..', '.oOOOOOOo..', 'BBBBBBBBBBB', '.b.......b.', 'bbbbbbbbbbb'] };
}
const drawSpr = (cx, s, x, y, flip) => s.m.forEach((row, j) => [...row].forEach((ch, i) => { const f = s.p[ch]; if (f) { cx.fillStyle = f; cx.fillRect(Math.round(x + (flip ? row.length - 1 - i : i)), Math.round(y + j), 1, 1) } }));
const KEY3 = () => 'adv_sled_' + P + me;

function day3() {
  const st = ls.get(KEY3()) || { runs: [] };
  if (played(3, me)) return sledResults();
  if (st.runs.length >= SLED_RUNS) return sledSubmit(st);
  if (!st.started) {
    app.innerHTML = `<h1>DAY 3 · SLEDDING RUN</h1>${hud()}${back}
    <div class="pf box">Sled down the mountain as far as you can. Dodge trees, rocks and very drunk people.<br><br>Hold <b>◀ ▶</b> (or the left/right half of the screen) to steer. It gets faster.<br><br>Somewhere on the slope is <b>Arthur</b>. Pick him up and every metre counts double, but he's heavy and you steer slower. Or leave him.<br><br>You get <b>${SLED_RUNS} runs</b>. Your best one counts.</div>
    <div style="margin-top:16px"><button class="go" id="go">▶ START RUN 1</button></div>`;
    bindNav(); $('#go').onclick = () => { st.started = 1; ls.set(KEY3(), st); day3() }; return;
  }
  sledRun(st);
}

function sledRun(st) {
  const W = 100, H = 150, PY = 28, run = st.runs.length + 1;
  app.innerHTML = `<h1>DAY 3 · SLEDDING RUN</h1>${hud(`<span>RUN <b>${run}/${SLED_RUNS}</b></span>`)}
  <div class="pf sled"><canvas id="sc" width="${W}" height="${H}"></canvas><div class="sledhud" id="sh">0 m</div><div class="ov hide" id="ov"></div></div>
  <div class="grid2 ctl"><button id="L">◀</button><button id="R">▶</button></div>`;
  const cv = $('#sc'), cx = cv.getContext('2d'), sh = $('#sh'), ov = $('#ov');
  const me_ = sledSprite(S.players[me]?.avatar || DEFAULT_AV);
  let x = W / 2, vx = 0, t = 0, dist = 0, score = 0, speed = 50, spawn = .6, obs = [], specks = [], trail = [], left = false, right = false;
  let arthur = 'none', arthurSpawned = false, paused = false, dead = false, alive = true, last = performance.now(), shakeT = 0;
  for (let i = 0; i < 26; i++) specks.push({ x: Math.random() * W, y: Math.random() * H });
  // input
  const hold = (b, set) => { const on = e => { e.preventDefault(); set(true) }, off = e => { e.preventDefault(); set(false) }; b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off) };
  hold($('#L'), v => left = v); hold($('#R'), v => right = v);
  cv.addEventListener('pointerdown', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); if (e.clientX - r.left < r.width / 2) left = true; else right = true });
  const up = () => { left = right = false }; cv.addEventListener('pointerup', up); cv.addEventListener('pointerleave', up); cv.addEventListener('pointercancel', up);
  const kd = e => { if (e.key === 'ArrowLeft' || e.key === 'a') left = true; if (e.key === 'ArrowRight' || e.key === 'd') right = true };
  const ku = e => { if (e.key === 'ArrowLeft' || e.key === 'a') left = false; if (e.key === 'ArrowRight' || e.key === 'd') right = false };
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  window.__kd = kd; const stop = () => { alive = false; removeEventListener('keydown', kd); removeEventListener('keyup', ku) };
  app.querySelector('.ctl').addEventListener('click', e => e.preventDefault());

  const add = () => {
    const r = Math.random(), type = r < .42 ? 'tree' : r < .62 ? 'rock' : 'drunk', s = SPR[type];
    obs.push({ type, s, x: 2 + Math.random() * (W - 4 - s.m[0].length), y: H + 4, ph: Math.random() * 6, hic: 0, flip: Math.random() < .5 });
  };
  const askArthur = () => {
    paused = true;
    ov.innerHTML = `<div><div class="tag" style="font-size:22px">IT'S ARTHUR!</div><p>He's standing in the snow, waving at you.</p><button class="grn" id="pk">PICK HIM UP</button><button id="lv">LEAVE HIM</button><p class="sub" style="margin-top:8px">Picked up: metres count ×2, steering slower.</p></div>`;
    ov.classList.remove('hide');
    $('#pk').onclick = () => { arthur = 'saved'; obs = obs.filter(o => o.type !== 'arthur'); ov.classList.add('hide'); paused = false; last = performance.now(); toast('Arthur is on board ×2') };
    $('#lv').onclick = () => { arthur = 'left'; ov.classList.add('hide'); paused = false; last = performance.now(); toast('You left Arthur behind') };
  };
  const crash = () => {
    dead = true; shakeT = .5;
    setTimeout(() => {
      stop(); const m = Math.round(score);
      st.runs.push({ m, arthur }); ls.set(KEY3(), st);
      const leftRuns = SLED_RUNS - st.runs.length, best = Math.max(...st.runs.map(r => r.m));
      ov.innerHTML = `<div><div class="broke">BROKE YOUR FACE</div><div class="big" style="font-size:44px">${m} m</div>
      <p>${arthur === 'saved' ? 'Arthur also broke his face.' : arthur === 'left' ? 'You abandoned Arthur.' : 'You never even met Arthur.'}</p>
      <p class="sub">Best so far: ${best} m</p>
      <button class="go" id="again">${leftRuns ? `▶ RUN ${st.runs.length + 1} (${leftRuns} LEFT)` : '▶ SEE RESULTS'}</button></div>`;
      ov.classList.remove('hide'); ov.classList.add('dead');
      $('#again').onclick = () => { window.scrollTo(0, 0); leftRuns ? sledRun(st) : sledSubmit(st) };
    }, 700);
  };
  const hit = (o) => { const w = o.s.m[0].length, h = o.s.m.length, px0 = x - 4, px1 = x + 4, py0 = PY + 3, py1 = PY + 9; const ox0 = o.x + w * .25, ox1 = o.x + w * .75, oy0 = o.y + h * .45, oy1 = o.y + h; return px1 > ox0 && px0 < ox1 && py1 > oy0 && py0 < oy1 };

  const frame = now => {
    if (!alive) return;
    if (!document.body.contains(cv)) return stop();
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!paused && !dead) {
      t += dt; speed = Math.min(170, 50 + t * 3.8);
      const acc = arthur === 'saved' ? 160 : 260, max = arthur === 'saved' ? 38 : 60;
      vx += ((right ? 1 : 0) - (left ? 1 : 0)) * acc * dt; if (!left && !right) vx *= Math.pow(.02, dt);
      vx = Math.max(-max, Math.min(max, vx)); x = Math.max(5, Math.min(W - 5, x + vx * dt));
      const dy = speed * dt; dist += dy / 6; score += dy / 6 * (arthur === 'saved' ? 2 : 1);
      obs.forEach(o => { o.y -= dy; if (o.type === 'drunk') { o.ph += dt * 3; o.x += Math.sin(o.ph) * 8 * dt; o.hic = Math.max(0, o.hic - dt); if (Math.random() < dt * .4) o.hic = .8 } });
      obs = obs.filter(o => o.y > -30); specks.forEach(s => { s.y -= dy; if (s.y < 0) { s.y += H; s.x = Math.random() * W } });
      trail.push({ x, y: PY + 9 }); trail.forEach(p => p.y -= dy); trail = trail.filter(p => p.y > -2);
      spawn -= dt; if (spawn <= 0) { add(); spawn = Math.max(.34, 1.1 - t * .018) * (.7 + Math.random() * .6) }
      if (!arthurSpawned && dist >= ARTHUR_AT) { arthurSpawned = true; const ax = x < W / 2 ? W * .6 : W * .25; obs = obs.filter(o => o.y < H - 30 || Math.abs(o.x - ax) > 14); obs.push({ type: 'arthur', s: SPR.arthur, x: ax, y: H + 4 }) }
      for (const o of obs) { if (o.type === 'arthur') { if (arthur === 'none' && o.y < PY + 45) askArthur(); continue } if (hit(o)) { crash(); break } }
      sh.textContent = Math.round(score) + ' m' + (arthur === 'saved' ? '  ×2' : '');
    }
    if (shakeT > 0) shakeT -= dt;
    // draw
    cx.save(); if (shakeT > 0) cx.translate(Math.round((Math.random() - .5) * 6), Math.round((Math.random() - .5) * 6));
    cx.fillStyle = '#eef3ff'; cx.fillRect(-4, -4, W + 8, H + 8);
    cx.fillStyle = '#d3ddf2'; specks.forEach(s => cx.fillRect(Math.round(s.x), Math.round(s.y), 2, 1));
    cx.fillStyle = '#c2cde8'; trail.forEach(p => { cx.fillRect(Math.round(p.x - 4), Math.round(p.y), 1, 1); cx.fillRect(Math.round(p.x + 4), Math.round(p.y), 1, 1) });
    obs.slice().sort((a, b) => a.y - b.y).forEach(o => {
      cx.fillStyle = '#0000001f'; cx.fillRect(Math.round(o.x + 1), Math.round(o.y + o.s.m.length), o.s.m[0].length - 1, 2);
      drawSpr(cx, o.s, o.x, o.y, o.flip);
      if (o.type === 'drunk' && o.hic > 0) { cx.fillStyle = '#231f24'; cx.font = '7px "Pixelify Sans","Pixelify Local",sans-serif'; cx.fillText('hic!', Math.round(o.x + 6), Math.round(o.y - 1)) }
      if (o.type === 'arthur') { cx.fillStyle = '#231f24'; cx.font = '7px "Pixelify Sans","Pixelify Local",sans-serif'; cx.fillText('ARTHUR', Math.round(o.x - 6), Math.round(o.y - 2)) }
    });
    if (arthur === 'saved') drawSpr(cx, SPR.arthur, x - 1, PY - 7);
    if (dead) { cx.save(); cx.translate(Math.round(x), PY + 5); cx.rotate(1.2); drawSpr(cx, me_, -5, -5); cx.restore() }
    else drawSpr(cx, me_, x - 5, PY + (arthur === 'saved' ? 1 : 0), vx < -20);
    cx.restore();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

async function sledSubmit(st) {
  const best = Math.max(0, ...st.runs.map(r => r.m)), saved = st.runs.filter(r => r.arthur === 'saved').length, abandoned = st.runs.filter(r => r.arthur === 'left').length;
  const rec = { day: 3, player: me, score: best, runs: st.runs, arthurSaved: saved, arthurLeft: abandoned, at: Date.now() };
  await DB.set('scores', '3_' + me, rec);
  S.scores = S.scores.filter(s => !(s.day === 3 && s.player === me)).concat(rec);
  sledResults();
}
function sledResults() {
  const s = S.scores.find(x => x.day === 3 && x.player === me) || { score: 0, runs: [] };
  const all = S.scores.filter(x => x.day === 3);
  app.innerHTML = `<h1>DAY 3 · DONE</h1>${hud()}${back}<div class="big">${s.score} m</div><p class="sub" style="text-align:center">your best run</p>
  <div class="pf box">${(s.runs || []).map((r, i) => `<div class="row"><span>Run ${i + 1} · ${r.arthur === 'saved' ? 'saved Arthur' : r.arthur === 'left' ? 'left Arthur' : 'no Arthur'}</span><b>${r.m} m</b></div>`).join('')}</div>
  ${dayBoard(3)}
  ${dayDone(3) ? `<h2>ARTHUR REPORT</h2><div class="pf box">${all.map(x => `<div class="row"><span>${esc(x.player)}</span><span>saved ${x.arthurSaved || 0}× · left ${x.arthurLeft || 0}×</span></div>`).join('')}</div>` : ''}`;
  bindNav(); live = sledResults;
}

// ---------- pixel snow ----------
{
  const cv = document.getElementById('snow'), cx = cv.getContext('2d'); let fl = [];
  const size = () => { cv.width = Math.ceil(innerWidth / 4); cv.height = Math.ceil(innerHeight / 4); fl = Array.from({ length: Math.round(cv.width * cv.height / 260) }, () => ({ x: Math.random() * cv.width, y: Math.random() * cv.height, v: .08 + Math.random() * .18 })) };
  size(); addEventListener('resize', size);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tick = () => { cx.clearRect(0, 0, cv.width, cv.height); cx.fillStyle = '#ffffff55'; for (const f of fl) { cx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1); if (!still) { f.y += f.v; f.x += Math.sin(f.y / 9) * .05; if (f.y > cv.height) { f.y = -1; f.x = Math.random() * cv.width } } } if (!still) requestAnimationFrame(tick) };
  tick();
}

// ---------- boot ----------
(async () => {
  try { DB = await initDB() } catch (e) { app.innerHTML = `<h1>OFFLINE</h1><p class="sub">Couldn't reach the database. Check your connection and reload.</p><p class="sub">${esc(e.message)}</p>`; return }
  let first = 0; const ready = () => { if (++first === 3) go('home') };
  const refresh = () => { if (live && first >= 3) live() };
  DB.watch('players', l => { S.players = Object.fromEntries(l.map(p => [p.id, p])); refresh(); ready() });
  DB.watch('scores', l => { S.scores = l.map(s => ({ ...s, day: +s.day })); refresh(); ready() });
  DB.watch('words', l => { S.words = Object.fromEntries(l.map(w => [w.id, w])); refresh(); ready() });
})();
