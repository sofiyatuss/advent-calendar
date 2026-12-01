// ADVENT CALENDAR — Sofiya, Lorenz, Oleg, Max · December 2026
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
const MASTER_KEY = 'ARTHUR';            // unlocks every day in test mode
const START_MONEY = 100000;
const NO_POINTS = [8, 10, 24];                   // social days: no placing money
const PAY = [10000, 6000, 3000, 1000];   // daily placing
const DAYS = { 1: 'Avatar + Wordle', 2: 'Sledding Run', 3: 'Survive the USSR', 4: 'Which Goat Are You?', 5: 'Flappy Plop', 6: 'Guess Who Sent It', 7: 'Design Your Dictator', 8: 'T-Shirt', 9: 'Casino Night #1', 10: 'Most Likely To', 11: 'The Tribunal', 12: 'Escape the School', 13: 'Gartic Phone', 14: 'Snowball Dodge', 15: 'War Day', 16: 'Banana Bread', 17: 'Shark Tank', 18: 'Catch the Bus', 19: 'Heist Night', 20: 'Casino Night #2', 21: 'Design Your Car', 22: "Arthur's Revenge", 23: 'Secret Santa', 24: 'Merry Christmas' };
const ROUTES = { 1: () => day1(), 2: () => day3(), 3: () => day15(), 4: () => day4(), 8: () => day8(), 5: () => day5(), 6: () => day2(), 7: () => day16(), 9: () => casino(9), 10: () => mostLikely(), 11: () => day11(), 12: () => inPrison(me) ? prison() : day12(), 13: () => day13(), 14: () => day14(), 15: () => war(), 16: () => bananaBread(), 17: () => sharkTank(), 21: () => day21(), 22: () => arthurRevenge(), 18: () => catchBus(), 19: () => heist(), 23: () => secretSanta(), 24: () => finale(), 20: () => casino(20) };
const BUILT = Object.keys(ROUTES).map(Number);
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
const dayDone = d => (d === 15 ? PLAYERS.every(p => S.scores.find(s => s.day === 15 && s.player === p)?.orders2) : PLAYERS.every(p => played(d, p))) || todayNum() > d;

// ---------- database (Firebase, or local mock with ?mock) ----------
const S = { players: {}, scores: [], words: {}, bail: {}, gartic: {} };
let DB, live = null;
const localDB = {
  data: ls.get('adv_mock') || {}, subs: {},
  async get(c, id) { return this.data[c]?.[id] ?? null },
  async set(c, id, v) { this.data[c] = this.data[c] || {}; this.data[c][id] = { ...(this.data[c][id] || {}), ...v }; ls.set('adv_mock', this.data); (this.subs[c] || []).forEach(f => f(this.list(c))) },
  async del(c, id) { if (this.data[c]) delete this.data[c][id]; ls.set('adv_mock', this.data); (this.subs[c] || []).forEach(f => f(this.list(c))) },
  list(c) { return Object.entries(this.data[c] || {}).map(([id, v]) => ({ id, ...v })) },
  watch(c, cb) { (this.subs[c] = this.subs[c] || []).push(cb); cb(this.list(c)) }
};
async function initDB() {
  if (window.ADV_MOCK || new URLSearchParams(location.search).has('mock')) return localDB;
  const V = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const { initializeApp } = await import(V + 'firebase-app.js');
  const F = await import(V + 'firebase-firestore.js');
  const db = F.getFirestore(initializeApp(FIREBASE));
  return {
    async get(c, id) { const s = await F.getDoc(F.doc(db, P + c, id)); return s.exists() ? s.data() : null },
    async set(c, id, v) { await F.setDoc(F.doc(db, P + c, id), v, { merge: true }) },
    async del(c, id) { await F.deleteDoc(F.doc(db, P + c, id)) },
    watch(c, cb) { F.onSnapshot(F.collection(db, P + c), s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))), e => toast('Sync error: ' + e.code)) }
  };
}

// ---------- economy ----------
function economy() {
  const E = {}; PLAYERS.forEach(p => E[p] = { money: START_MONEY, log: [] });
  for (let d = 1; d <= 24; d++) {
    const sc = S.scores.filter(s => s.day === d);
    sc.forEach(s => { if (s.bonus) { E[s.player].money += s.bonus; E[s.player].log.push({ d, t: 'bonus', v: s.bonus }) } });
    if (!sc.length || !dayDone(d) || NO_POINTS.includes(d)) continue;
    sc.forEach(s => { const rank = sc.filter(o => o.score > s.score).length; const v = PAY[rank]; E[s.player].money += v; E[s.player].log.push({ d, t: 'place', rank: rank + 1, v }) });
  }
  const WR = warAll(); if (WR) WR.spoils.forEach(x => { E[x.from].money -= WAR_SPOILS; E[x.to].money += WAR_SPOILS; E[x.from].log.push({ d: 15, t: 'warloss', who: x.to, v: -WAR_SPOILS }); E[x.to].log.push({ d: 15, t: 'warwin', who: x.from, v: WAR_SPOILS }) });
  const HR = heistResolve(); if (HR) PLAYERS.forEach(p => { if (HR.pay[p]) { E[p].money += HR.pay[p]; E[p].log.push({ d: 19, t: 'heist', v: HR.pay[p] }) } });
  S.scores.filter(x => x.day === 23 && x.spent).forEach(x => { E[x.player].money -= x.spent; E[x.player].log.push({ d: 23, t: 'gift', who: x.to, v: -x.spent }) });
  S.scores.filter(x => x.day === 21 && x.spent).forEach(x => { E[x.player].money -= x.spent; E[x.player].log.push({ d: 21, t: 'car', n: CARS[x.car.m].n, v: -x.spent }) });
  S.scores.filter(x => x.day === 16 && x.spent).forEach(x => { E[x.player].money -= x.spent; E[x.player].log.push({ d: 16, t: 'bake', v: -x.spent }) });
  if (stDone()) stRecs().forEach(x => Object.entries(x.inv).forEach(([p, v]) => { if (!v) return; const back = v * stMult(p); E[x.player].money += back - v; E[p].money += v; E[x.player].log.push({ d: 17, t: 'invest', who: p, v: back - v }); E[p].log.push({ d: 17, t: 'raised', who: x.player, v }) }));
  PLAYERS.forEach(p => buysOf(p).forEach(b => { E[p].money -= b.price; E[p].log.push({ d: 8, t: 'shirt', v: -b.price, n: SHIRTS[b.id]?.n, to: b.to }) }));
  PLAYERS.forEach(p => { if (sentenceOf(p) === FINE) { E[p].money -= FINE_AMT; E[p].log.push({ d: 11, t: 'fine', v: -FINE_AMT }) } });
  Object.entries(S.bail).forEach(([pr, doc]) => Object.entries(doc).forEach(([k, v]) => { if (k.startsWith('c_') && E[k.slice(2)] && +v) { E[k.slice(2)].money -= +v; E[k.slice(2)].log.push({ d: JAIL_DAY, t: 'bail', who: pr, v: -v }) } }));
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
const SHIRTS = [{"n":"Can't wait to gamble today","c":"#f3f1ea","img":"data:image/png;base64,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"},{"n":"Sorry I left you on read","c":"#e2562b","img":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAFAAAAAoCAIAAADmAupWAAAYZ0lEQVR42uV6aZBdx3XeOaf7Lu/et82CGQxmgBkMiIUgQYAEBYogbZEKRduSypHiWEs5tkpSHGf5EyWVyo+4Sn9jK6m4Kqn8SZzElmJbsmRZsqjFWriAGwACIAgQwGBmMMDs+7z1vntvd5+TH+8BhCzpT/76/njVfV/f0+d85/u6b7/zcP4TD8Hfp0vX19cRsdtBkfvavRYiIoKAdNvdb0WkNwx7XWZGxO59ZgYAhYCEIKCUQiBgABABAAFAIKKuLQeWxXWfEmH4qYkIER2KABDr++4jonSnBUBE+vnBCQHg/d4CgL7nJQAgCqB0uwjUnQ8BRQTwF0Emdz+l66HAXdSEmR0AOGOpZwUUERE5Zme4O4xBBICo5wYiwnuTMSB1jREBAImwiCBiF1gBBkAEuhfVvZT8wgyjkLBDFERA7gZK3Xx2zXWTiHgvMBDBe7kFQRBGZEQLIgQKEHvBo7wHh3TziiJsHXMXf0REFGYAYAAmoO6Y7hzdyEVIQHp5cgCCCL2MAHVzexcFAABm7BGga+FuakWka1h3h3a5hKB6fgH+NFTyU/hh1iMnAIIHQN24uzJABO4yV5iI7vIFuz52LdDdlgh0x0h3SgGUnkCIqDtYRFAASKD7wM/Jotwvsp+mHsB7GhAA0AgASAACyPc8601zn+H7ZSCg77nehaurdEAQvqcORKR7MHXxf89ZkXsWuw8iImNvGkRUSv0dlgr0yNzFibsTYddhvC+wXszYC6qbbRbp2dFIBCCIBAjI+LPL0t+JWXry7lG9yxO8D08RAcQuDd9bILBLy+7jQID328eeNfm5qkPC+4LvEViAe8ChQtA/X68ICNyzigKgAEAT91YyAAaFKAoEBB0go2hi6sLlEC2BBtHCAkZICBEEUQgAGYWAusLoUo8FmAABUAQQGYARSAClu3QiE4iI4p4euMfqblbuURIRgARBwIkjQhARlh6HoWeffgYq7G0IKEiM0lNbV8OGDCIoAuTurkS9zYIIBEHQgRNiR8QkaB2TCChHQozIxMICzhISITgQFEfYyz4zIwghCSAICSD3FC6I0l1QSJzwfTuFek+RCIAEAszSZbHjHv9JQAQdAQGSACMIYG+dI+iRAAWhCxd2cWFgANBawCk2DjxWWkUgmYhRKgTLICwKUWlg9gW1Bd9RR1NOEOSiiBwxCQAQIbC13ehyIUBUyBooFScK0YJmQSInLIAsIiIeKOkuzgjAogAVAyAIUXeA9OQliCgsmqhLgp5SEZUIAggiIygBBnAICKAEQIAVIhE4ABZEZOo1tHOuEeT+nsg66GzWqzkUkDa5zkVFJK7DsfFjDJqS5ZgrsrkQWBmluMV5TVoKRLPWViI/7NjUsKmoitZqx9QMY9GPtRUFmIjLsqwYhB6gFuVIEmeccUXP14CCYNkZAAYWCwigFbFlAVBILIwowHJ3fxMhBURIyCKORRGQgELKnGNmDwmBjIgD46OPCIYdCSoBJMDXP7X78KePRxOhp73WTDb9J6/xVjLwq0eGfnnEj7zWUjL97SutG9sPfOyx8HAZOWcn7Vv11R9MlQ6MVE7tAWM0U2e5sfjW/OjDB2k0bL8y096pDzx1QOlK480bpYQ74vKJvnBsML+57G20Q1AdEjNR9QsBTG9Emc0Umv5Q+gLnRAmRgXS9FpQj1szOAqBNmDwhRQjghJUjnYhnwSk0kXIMQcexQFZQvlJSz6zLaChCpWUn9zLwtJeFLAq5bfXQ+8eqp+IL37+cLPgTxw+4aujvr0x+Zu/G7ObChfaBp8eO/rMTr3zx1cK4P/gorL7NXkXtf3p8a7VGfcHER8u126myOPLrfdlXdH0rf99nT0wX080rcPifn1h6aXP1peYwlptJtuuJ4fFPH7r8BzVZaujYy3Oe/MQDxSPV8//+Rb2WdwwMPH9kz6+VXS3UXj818Cf/5fsn/8WJcLjjcej5Qxd/NH/o8YHAzzv5WlDoh1b5rS/9ZM+i3Srx5O8+HY2Gr/3hD0uVgRP/+pnFH9+68q1zJz/14ND795HHyVI29dUr2bXm0S+chlBf/dJ5vTO7untx4OTJ/avj2yuXZu4s1d7//GOJat75xsL6mWUF6cEPHy0fGEgbHUm9a69PFfuj6uRBFLHGOOlceXlqa8E++2+O7xrCS99+d+nl0t4ni9VjE6317blvni1xmGkQEjEZd+rCVgEwiEHJsrbfEQK2RE6Q2VhqXH/j9vYMxZwHnVx7aWYab3xrNs7ncD2b297pP1HsPxquv9PI3t0stB15ASXtpVcvP/yFk7v/0f5qsUS0Of3imweeOzz2K5PXX7rTXtl+5CPHjvyTh8784Rt5iCrKM210tpCe+eaNgZFo18PFk58+yBA10sZAOghN8IxiwyBWhWh11tH1Z3/rUQjMVm17ZWHz0GP70yR79PlHi9prZRt3Lm33Q3HtOwvVf7WvsEvd+suFeNkWw0KGORIrAEAFSCLCwExWAyuCTLuyY98qhZhat//U+LHT++dfvnrz6hpCgUgmn6jYW3ntzNT2uXXG0dFHj66+8W7yg7ndlYpBV/HCtTfXll7f3Pd+rZ2d/tosrpvhE33NztbGd6eT+fryA6Wx48PBcDlvpYHPAIZGTo8/+/ln/LLeWWh2giR0jdq1RhhEQx8f7v/kxJ4nRrJm3rxd88M4NOUf/o8L1/5qeXDX8OiBkazTCUNv5tXr5791SYfRriO7iWx6q1GfzyDxGxeXI+WJ5J4YBU5EhK10X3mECRjEGe065WCj4m8HkAH7Kph+c/bNr7y8cm42Fu1UZrATOenTWhXyvoJEHrGkgQ/lQqgAncqEuGyDxR/OqE6hvphsvrHQT7FzHc0Ugq8NaEsWmJFUIE5Jllu9/eqsX9UPHh+3kmy+UE9f39RtN/eN6T1P7tuzfzyp5zPfmIqWM88GVB+L585ntSYlA14lNMYpGlMzt7aub3u/+VRxFDYRPHA+VGK9x6cpxiYRCSknqLRW4RB65MgCFAAzDEo6ip/5vff5QeWdH0x3lI6C/rEj1o3qghm78r3rnhdjDd/5T6/sTqNiQbXYMXroDQItiCAQoigG0RqglvgwYDsWWm1t/K13asMPj498cqy8XRo6MZzMmmRui2sH+ibjQ79zWP3+7urG1dXFN25vnlnMXtss5sUIw8bV1a1zq2uvLay/eAtv1fs8b/vmxsa5+XLD6I5df3Oe53bMemvjwpKaT4tG1m+t1W5sF7dZsa23ko2pbbXQ9A13TwqeUMfYzbU8e3cjboOmgrPOkm6tdOp3NjrraTq1Q5uOmyJN1ppUpreub8Z+JV9N5PpWDCGBEUHqCygsty8teyuJ9jyU3qHTaoz3juQrSfrOaj/E64sbmZXdh8YGRndtzezM/PnVeNO2dmq6Wi6NDeON5wYFFVrUAuhb6xyDaF9bQ5hLoIzzMEWlLJBw6mNgAQwy5dY3Xo4++lp7aZ5Z4VhpAug4TpFLgKxAQAhQEya5JNbFWoWKjEJgTF2SOQvoWcASkAOXiGUkp6y2Eqm4Qx0FuiQRgPiYMXgtcC20RdBl9gSh+x4iCKmWFgIIl5x4Eljket6G2EefTGJKVhVRJ5JnhHns4c0P9mlGjSq3vKKNV1HKMjRUmZTz0oRFG1Xy/ZSyhrFe4A/kBAhKYytrW5tbRFZeLCoM/MQZl1sSMgSKXegrVuSMM84GfhSTFmdaeccBEGhNFHoeCzgUYmMVWavIsecRsBW0SJ5YTQK5ZgUMhJrRMjCgVtQ9DkjvWEIICgWty4xmEPJZk3VWOYU+iXGSKY6tIoegHQSI0kHb2s0HP3Fs4KFdztrti2uL37gGfjD+W4+7ZjL9F28O7Rs59NGTKz+62rq8EoU6MS588oFgXJFjMdi+tbV+Y6t6aDTaX3Gu7ftKOp59fV4SY8ZL/r7+1p0Nt5gBgXp4N/qOnU1SXrvT7gcdgmGgDgLuDZHELqWhaNZsBeygEnRGwGUSdGxVhUnJ5oEO6igkLhBwYK1AJ+2nKPWkXQa/ZQLR9RiML4WmM6ZjCgZ9VmIdoXJOIzAStJ0b+9TRoQ/0z/54Vons/8hkxvmd79yOHzJhJVqb39eouSNPR5vXvc4l1KBTSXadrlSfKGQLWgLaVzl09j+eVYfjPb893FzMJA+18ZcubKaN5p5PHBx4cnjtxeXlP3pHl73Dn3kIx7ICF9Dy7dfqK//3UuBQEB3xoX/6iFfy3vnii37DsxmasWDi356wYVbkStZqLHz79vwrW0c+f7r0YP+rf/DDw888UH2ySlZsjhsXN5e/dm3g2MRDnz268cr61JfPP/KJJ+Pj1Wv/81L/Y0ekYg8eH6m115RyBVUmjWAkxT6oHihuzdbn/nRu/k8X1m9tFo8VuU+5VtZIdiY+/ICd8ExjE42juycylxjbSl/5s7MXXnhb/MTrDztpWzo7ixeWr35j+tpXzuZbNZkM4r1xsrQ+MF7EkYIhYU7ztc5r/+3y0o2N8WeD0tH+LGNEcCRWWjZvEZJ0j/UeqrKk2+3rP7mpIm/yNx5sjmFebOqobpWhMnglt3hjKWvvTH5sT+GpPa2oo0prQ8+V+NGhTrnt9aWtkj98dHxzaW3+yqxXEvbypctLxCwgwFbYODJ5wOBZocyQRvGU9v2NhXbStoef3mNcExWgiNGcKbYKLcM/+J2nn/r4qc7tfOvaWuSXWgyTJ/uf+cxjY49ONtJ29Xi/7+uL312iMsVHKy1x5AOlqnFm7c7ZhcxzenefY0ZEJjSec4oREQlRESEGomQVrn91evHSWmEI46GqtW3gFlgwkKnMX/z66sxfzOXc6ds/5IQlB2N3Hv61vVDOXQZ6K1/767P5396a+epFL0NeVjf/19tkRTwIYEcaM62+iXjXx/eUPzZSnejL5hJTS1QYqo1w+jvXKhVAMrknAqKESUQJeKje/purt16fjcd0+cBAM+/Enrz72vz3/usPl16/yYNR/EjVqsboxEArrPU/uCtXIpzl5Oxeb/e+qnZls9PU4ASVkHKkHCIDAKFlFnCgGg6yyPPiEJhzlwOhdkCaPUTrKGF2hKQgSF0uIhrK02fa1WFVnYxSm4atRufsjX2m2Of3Zb5hlfXpokYAcS5WuPLNad8/Onn6QSSsX6ktf/1W7AR24qrZNX3x4uqb48OnHoDsIqNzTgmQp6IQRrNLl7bnW/TRU8HIEgFpKh37wGH9dIg5Xvv+7b7JXc2deklHsGmHju0NxlcI+kp72h/6D6f8aql+Nenc2BjwQ3HsVB75oVbFHMVzOTsxHpKOqwfpyS8eH5ro27nWTu/UwuI+8X1nOeRYhfLg5yYLwwWQYOftpXig5A0UOtPba02379NDjcwRuEJUzCxbMoGu5l490UYLWYOsAeNVM/ff38JdviDqTVfMJSjw2//5R5pxAgrrf3Zt7QeLfq1TpIKyUqF44QfvLr4+298Ru568+6WXaL1pBWe2mwiM2mOLskGLf7XcvL7YmGqUjlWbh2zc5KXv31b9zolwe6V2YbmyrVgrBIwzar9ZE0gKVnJxolA1efN8h1CU8mZfXt760cLutjU3XTthMiZZ7cCURH6Jt+T231yWKxvRqcrOVVduw/LLdwYf2s25DxYsASPqHDozLl8xsSic/eWSI0RBH8D4xjqrkIg0KkRDAJ5T1gcrrHJHHpDznGIETW12kJlIodXIudOKjBJrBACtYwRS2mNpR6i1H+e5zbMMAnI2ZWb2UDsVkg+KLKDHiAANSB25ig4cOxAiBw3KCYmZBSDAOBKpk3Pa9pkoBdfyEnSEokKHRaKEOFFScqTZ2wwsElVTUIKeC3JtN/0OMfabCBeeHTBK2so2UbzcVVSo2NuyiSFbUT5YSMSRYgbW7Ko6EPQ6eWYki3Q1UOIgSzrsE/hh0GHhNA9CTytCEcMsqRhwLKzZZ00QIQlDlpNFRQH6YFQHHBELIhAWcstkUySWwENBBwxWiBQpICSLvjYJ5jbzlFaKUJwy4DwEz3fOIIIoBFHoLHlOFIpFtiSEqEGUE0YwOPehgTTN6Il9wx87mK+uT/3JtUJ/uP8fH2LnTX/18tCRocpDA9oGOqZs0y3/5WW/iep0tXC0XHt9jW5u26Jf+uAYNzs7Ly1Fo7ui9/U3zq2oxaYmbAzE0eERllRzJuTRDtSv1Xkg6z9SpdCvL7XtdGOAQcASWIBgA4AmSmHJg3baWqwNZJGNKelTxBnnilp5MYtNZJJSbo1PAl6ulJG86CjnuOWbAGqVvNjAUi6MChibAbOQssCeCIoSRMg1kAMHVPWiybS4t+S+F+n9ceV92mWUvYD+A4XBDwazF9qmLYGKMsCsmh/+zbH4SKSK0Z3rO4VKuPsfjoZBeG6lwQPR+OeO3dhM8zsNAPH3BEd/7zFjV3O16fkTnSsym5w5/fnHi7tLzEqI73z7Zu2F6bLyBaQGPPjRh/Z+ZA8CKEfL5xau/+939j//yNhHdwUpa4i35uvv/vG5A8+cnPilmDJfRdou0rn/8+LJz50mX87+0ZnBvcOP/+7JhS9f6ryyEBb91OSjv300OtJ//q+vP/WRxziq2RRUGOnuD6LO2LRtkaF0ciDqD1v1VLMvzCYzppnaWsZ1v3llAeuNwunhoKzXbqz1j4/eHgpyTF19pzmgR35j3/xbNbezKcYAgO9pN5f8+Pe/Pfnr46OPx5e/fGHz/OaBXzlUnvTe/fPrSxfXH/uXD+97fu/b55dwFTKw6pHK+MeHN28uXfvanYPPHdj37OGZ8xtsOnHQees7Kyj2iU8e2Dg9lnrtYh+99cLtZI2ilmXMpa9Gozj6/OTa4nY0mNkCAIC2LvNIDapwUJHB1beWohNc2q9q1xrUq12A88hfnWpNnNxVGS+vzXVC7YMWUAjs+vvjoYnBYrXSQjPw+N60A2dfmNf9WDxSThIThHpjvlHqGxj/pXLODVIIAAqx2DTFm3VqGlSsZlqlW2mpUkizVnJpvXq92ZjdViUo9lUot2ioOFQEnTTOrYSvtrYu3HG01LfPQzROOlFfEFbLIlGeoMUs4WzviT3Hf/VwMfIh6xBJu9be+/hI/8N9Wd4Rx4iotWZCJ45zE221p79yfuWdBqrSyovrxL2anIRBtHG9HkcKwV+b6yi/aJEFhDycmZ6//LeXt2oNnBwsHFYQtZ/+wInEb1ce6U91yH7QuJXNvbTQN65z7jhgEEABJI51ATQYFOVhoCltt6WoYTzYGoF4tGTYdJKW9YxD7LRZ25iqcaso0a4iQigJOq0T4MlHSgcf7lt7dWX97J2yzyT54rXlmy9PNW7vEOhAh+vX26tbGxOnqomrkxUBycURIWvKMPfEDYR+UcfkLIZakxNGVA2TrZJbbDSmTXs7Vesub5RUCn5L5/Xw+FMPRs/FyXp49eJiVBlYeutWa645KoO7Dx+6Nbqj7NCATq7/6OLkyVPxoRHHDUAGFtGUODuoChGOiJsusk3OzOOJU8c++2DadOXB8urL624p0USIsDW13rizf/RD49GBgcq+vmzNW3979fCHH6yE+85/5Yy7tBMiFDPxwxB1eWDItwXxq4PXzyZeIQ6zyq3vzo7+u8exDAAkwIIsgtqLfSio3M9cW3m+55XQsvrCBIQY5lutpXNT8RpuXb1jrm36K+nyy9f6tqm9sLPy1vzGS0tLryxsvTmjF+rbF243X5xPL2/VZrfqU9t6qbE5tdl5dzNeb2/fbm5PNdyNWpwB6xxEg6UszWs3m3Z2O7KUNbPlqXVqeWld1l5eXf/+1FCuBFljIB23PrOqKCgGxdZsY/brV/05g7sq3BR3bjVucqRCxUoNlmweBcor9QVBXli/sdzXvyufz+qv3vZVrKG/fm5J72RKK7Yu3j8sLayfW8Q090YqGBR3LqzgzPORcoGwEmSFCGCw+xs/W1A6I6dElNU5kabcMVu2gVfQ6BuXO2tIYcq+DxJpm7qgI3mgdCAu1wacRtEpG2s5CNEXUeJ32LUls0oiG0SeZpWLOM8GBDqFrO1EFAuYAuoShHVxOZiKaPB0t6DdkSxHJ0LAyhPUHiSUBq7QZ8NtzBLPFUXHjiyBYtgoGLDcn3mE0FK5RYwkwLnnqt1ilBJicL5TjnIGp8A3KkcUbUNBCyAABOCAPUbHxD4HAC4n4zMyggXwBKwCB86z4FCLsKDx2GdChowAyREAGQ8UOGQRIQeeYEbCCEoQlfiMCZCweJbSwIZMBXCdbnWS0WrxEdAoR04LOqtyzb5iccCiIt8JsBOBXEFkJVO+JyiQ5sieBCIeo9Gqf1TdrTKqu2F1K4j+/dXH+677/0Li373TbXgA3r0q4H1m4Rd0vf+/f+L8zB3v5w0I7nYLv8D5vxfX/wMdnPeBkptMxQAAAABJRU5ErkJggg=="},{"n":"My pronouns are all/in","c":"#ece9e1","img":"data:image/png;base64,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"},{"n":"If I was a bird","c":"#fafafa","img":"data:image/png;base64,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"},{"n":"I just gotta be me","c":"#f7f7f5","img":"data:image/png;base64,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"},{"n":"Meet the beetles","c":"#1d2a4a","img":"data:image/png;base64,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"},{"n":"Proud cat owner?","c":"#fafafa","img":"data:image/png;base64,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"},{"n":"fih","c":"#fafafa","img":"data:image/png;base64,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"},{"n":"Puta madre","c":"#f2f1ec","img":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAFAAAAAoCAIAAADmAupWAAAT2UlEQVR42rV6WZAd13ne2Xu/y2wXs13MDDaCAAECIEASBBdRXBwxthaXSmXLVsryCx3a8YNdUuxUJZGlWFRileyyVVYkq2QnjmJKrFQo0rFUpkhxARABoEgRJAEQ2wyWWe/e29lPHm7sZ+JhzkO/9Knq/v7v6+9f+sBBvwU+2FrZ4DduLN28vlSv1yuVJI7jIAishZgS6ywj1GjHOS94YYypVutpnjLmKaWUUghjSqnW2loLIKQIlUWhrQ2CgGCMINJaa2e1UhhjiBCAEDrnrLPGEEK4EFme+UGAMRZSUkoRhMA5AABC6MidO8AHXuSDb72xfO36zRse8yvV2tmzb7/11luDnBspf+1f/frevXu0toRiBhjEsNvtvfjijx7+8CNSyDgMLAic1gZibQwmxAHHqBf7YSZKIURSqUghlDDWmjAMEULDuGhtvMAXRfns95/9lx/9xfpIXSpttJacB55HCCmKglJqrQW3stAH37q6us4Ya8xM1cfHf/Tiy63e4Oh9x0bHx55++stciH6vixAqiqLb7f7sZ298+9t/df7C+2EYvP7aa9/5q2+ef/99gjEhxPf9brtzZfHqD/7P3587f77b7X7vmf+53m7V6jWA0I9feuknr7xirEUYQ4wunD+/tr525sxpKWQUxfV6XWldqVYRxta5OEm0MUrrWwJ8CwxXkpgyz/OjMIx93//kpz71xL/4hVdffe3tt995882fv/zjF7/6X/7khRdeWF1dTZIkzzLOy+eff/7Eyf97+Mjhr/3pn33pi1+sJdUw8q5fXXz66ac/9rGP/d13vzvdnB0fqf/HH/37b37rm9/6xjesMYPB4MK77z311FNPf+k/CVEYB7u9Hkbov379L5eWFvft2zc/P//8D36gtP74xz++7+CBbq+3WQxXqkkUxRghpXXJxZ//6deefPK3Pvf7v/foY49CBLMsc84JITDGv/Sxj+4/eOiB++9rzm09et9RAGBRFv1uHxNirS05v+uuw1/4oy/sv3PfPXff8x+++CU/8K8sLj74oQ899vjjWya3LC4tHT9xotvtfvkrf/Krn/60UTKOwjNnTt+xZ8/jjz/+9W/85SOPPfZLH/3oX3z962srK5SQzWIYExYFEcSI81LI8tj9D9xz772//pnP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"},{"n":"Lactose tolerant","c":"#2a2a2c","img":"data:image/png;base64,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"},{"n":"Dino riding a shark","c":"#e9e3e3","img":"data:image/png;base64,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"}];
const topColor = c => (c.shirt != null && SHIRTS[c.shirt]) ? SHIRTS[c.shirt].c : TOPC[c.oc];
const DEFAULT_AV = { s: 1, h: 0, hc: 1, e: 0, ec: 0, m: 0, o: 0, oc: 0, pr: 1, a: 1 };
const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, n >> 8 & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * f)))); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('') };
function avatar(cfg, cls = 'av') {
  const c = { ...DEFAULT_AV, ...(cfg || {}) };
  TRAITS.forEach(([k, , o]) => c[k] = ((+c[k] || 0) % o.length + o.length) % o.length);
  const R = [], px = (x, y, f, w = 1, h = 1) => R.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`), sp = (y, a, b, f) => px(a, y, f, b - a + 1);
  const [sk, sk2] = SKIN[c.s], hc = HAIRC[c.hc], hc2 = shade(hc, .72), hc3 = shade(hc, 1.25), oc = topColor(c), oc2 = shade(oc, .78), oc3 = shade(oc, .6), dk = '#231f24', wh = '#fff7ee';
  px(0, 0, '#263070', 32, 32); px(0, 26, '#1f285c', 32, 6);
  // long hair behind shoulders
  if (c.h === 1) { px(6, 8, hc2, 4, 20); px(22, 8, hc2, 4, 20) }
  if (c.h === 5) { px(23, 7, hc, 3, 6); px(24, 13, hc, 3, 6); px(25, 19, hc2, 2, 4) }
  // neck + body silhouette
  px(13, 18, sk, 6, 6); px(13, 19, sk2, 6, 2);
  sp(22, 8, 23, oc); sp(23, 6, 25, oc); sp(24, 5, 26, oc); px(4, 25, oc, 24, 7);
  px(7, 25, oc2, 1, 7); px(24, 25, oc2, 1, 7); px(4, 31, oc2, 24, 1);
  const shirt = c.shirt != null && SHIRTS[c.shirt] ? SHIRTS[c.shirt] : null; if (shirt) c.o = 0;
  if (c.o === 0) { // t-shirt
    sp(22, 13, 18, sk); sp(23, 14, 17, sk); sp(22, 12, 12, oc2); sp(22, 19, 19, oc2); sp(24, 14, 17, oc2);
    px(4, 28, oc2, 3, 1); px(25, 28, oc2, 3, 1); px(4, 29, sk, 3, 3); px(25, 29, sk, 3, 3); px(4, 29, sk2, 1, 3); px(27, 29, sk2, 1, 3);
    if (shirt) R.push(`<image href="${shirt.img}" x="8" y="23.4" width="16" height="8" preserveAspectRatio="none" style="image-rendering:pixelated"/>`); else { const p = PRINTS[PRINT_KEYS[c.pr]]; if (p) p.m.forEach((row, y) => [...row].forEach((ch, x) => { if (p.c[ch]) px(12 + x, 24 + y, p.c[ch]) })) }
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

// what a player looks like right now: their avatar + the shirt they wear (a gifted shirt is forced for 24h)
const forcedShirt = p => { const f = S.players[p]?.forced; return f && f.until > Date.now() ? f : null };
const avOf = p => { const pl = S.players[p] || {}, f = forcedShirt(p); return { ...(pl.avatar || DEFAULT_AV), shirt: f ? f.shirt : (pl.wearing ?? null) } };

// ---------- screens ----------
let me = ls.get('adv_me');
const hud = (extra = '') => { const E = economy(); return `<div class="pf hud"><span>P1 <b>${esc(me.toUpperCase())}</b></span>${extra}<span><b>${eur(E[me].money)}</b></span></div>` };
const back = ''; // replaced by the always-visible ◀ CALENDAR bar
const navBar = on => { const n = document.getElementById('topnav'); if (n) n.classList.toggle('hide', !on) };
document.getElementById('homebtn').onclick = () => go('home');
function bindNav() { app.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go)) }
function go(where) {
  live = null; if (window.__kd) removeEventListener('keydown', window.__kd); window.scrollTo(0, 0);
  if (!me || !S.players[me]?.pin) return login();
  navBar(where !== 'home');
  if (where === 'home') return home();
  if (where === 'board') return board();
  if (where === 'shop') return shop();
  const d = +where.replace('day', '');
  if (ROUTES[d]) return ROUTES[d]();
  home();
}

function login() {
  live = null; navBar(false);
  let sel = null;
  const draw = () => {
    const known = sel && S.players[sel]?.pin;
    app.innerHTML = `<h1 class="name">Advent Calendar</h1><p class="sub">24 days, 4 players, one leaderboard.</p>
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
  navBar(false);
  const t = DEV ? Math.max(1, todayNum()) : todayNum(), E = economy();
  const ranked = PLAYERS.slice().sort((a, b) => E[b].money - E[a].money);
  app.innerHTML = `${DEV ? '<p class="tag" style="color:var(--pink)">TEST MODE · data goes to test_ collections</p>' : ''}
  <h1 class="name">Advent Calendar</h1>${hud()}
  ${PLAYERS.filter(p => p !== me && inPrison(p)).length ? `<h2>PRISON</h2>${PLAYERS.filter(p => p !== me && inPrison(p)).map(bailCard).join('')}` : ''}
  ${inPrison(me) ? `<div class="pf box" style="margin-top:14px"><b class="tag" style="color:var(--red)">🔒 YOU'RE IN PRISON</b><br>Open Day 12 to pay bail or ask the group for help.</div>` : ''}
  <h2>CALENDAR</h2>
  <div class="doors">${Array.from({ length: 24 }, (_, i) => i + 1).map(d => {
        const open = unlocked(d), done = played(d, me), ready = BUILT.includes(d);
        return `<button class="door ${!open ? 'locked' : done ? 'done' : d === t ? 'today' : ''}" data-d="${d}" ${open ? '' : 'disabled'}>${d}<small>${!open ? '🔒' : done ? '✓' : ready ? 'PLAY' : 'soon'}</small>${done ? `<em class="dname">${esc(DAYS[d])}</em>` : ''}</button>`
      }).join('')}</div>
  <h2>LEADERBOARD</h2>
  <div class="pf">${ranked.map((p, i) => `<div class="prow" data-who="${esc(p)}">${inPrison(p) ? `<div class="jailwrap">${avatar(avOf(p))}</div>` : avatar(avOf(p))}<div><span class="rank">#${i + 1}</span> ${esc(p)}</div><span class="money">${eur(E[p].money)}</span></div>`).join('')}</div>
  <div class="grid2" style="margin-top:14px">${unlocked(8) ? '<button class="go" style="width:auto" data-go="shop">🛍 SHIRT SHOP</button>' : ''}<button class="go gold" style="width:auto${unlocked(8) ? '' : ';grid-column:1/-1'}" data-go="board">FULL STATS</button></div>
  <div style="text-align:center;margin-top:20px"><button class="link" id="out">switch player</button><button class="link" id="mk">${DEV ? 'exit test mode' : '🔑 master key'}</button>${DEV ? '<button class="link" id="rst">reset my test data</button>' : ''}</div>
  <div id="mkbox" class="hide"><input id="mki" autocomplete="off" autocapitalize="characters" placeholder="MASTER KEY"><div class="err" id="mke"></div><button class="go gold" id="mkgo">UNLOCK ALL DAYS</button><p class="sub" style="margin-top:8px">Test mode: every door opens and nothing counts. Scores go to separate test data, so the real leaderboard stays clean.</p></div>`;
  bindNav(); bindBail(home);
  app.querySelectorAll('[data-who]').forEach(r => r.onclick = () => shirtCard(r.dataset.who));
  app.querySelectorAll('[data-d]').forEach(b => b.onclick = () => BUILT.includes(+b.dataset.d) ? go('day' + b.dataset.d) : toast(DAYS[b.dataset.d] + ': coming soon'));
  $('#out').onclick = () => { ls.set('adv_me', null); me = null; login() };
  $('#mk').onclick = () => { if (DEV) { ls.set('adv_dev', null); location.reload() } else { $('#mkbox').classList.toggle('hide'); $('#mki').focus() } };
  $('#mkgo').onclick = () => { if ($('#mki').value.trim().toUpperCase() === MASTER_KEY) { ls.set('adv_dev', 1); location.reload() } else $('#mke').textContent = 'Wrong key.' };
  const r = $('#rst'); if (r) r.onclick = async () => {
    r.disabled = true; r.textContent = 'resetting…';
    for (let d = 1; d <= 24; d++) if (played(d, me)) await DB.del('scores', d + '_' + me);
    await DB.del('words', GIVES[me]); await DB.del('words', me);
    Object.keys(localStorage).filter(k => k.startsWith('adv_') && k.includes('test_' + me)).forEach(k => localStorage.removeItem(k));
    toast('Test data reset'); setTimeout(() => location.reload(), 600);
  };
  live = home;
}

function board() {
  const E = economy();
  app.innerHTML = `<h1>STATS</h1>${hud()}${back}
  ${PLAYERS.map(p => `<h2>${esc(p.toUpperCase())} · ${eur(E[p].money)}</h2><div class="pf box">
    <div class="row"><span>Starting budget</span><b>${eur(START_MONEY)}</b></div>
    ${E[p].log.map(l => `<div class="row"><span>Day ${l.d} · ${l.t === 'bonus' ? 'flooded the school 🌊' : l.t === 'heist' ? (l.v > 0 ? 'heist loot 🕶' : 'caught after the heist 🚔') : l.t === 'gift' ? `Secret Santa gift for ${esc(l.who)} 🎁` : l.t === 'carsale' ? 'sold the car 🏎' : l.t === 'car' ? `bought a ${esc(l.n)} 🏎` : l.t === 'invest' ? `invested in ${esc(l.who)} 🦈` : l.t === 'raised' ? `investment from ${esc(l.who)} 🦈` : l.t === 'bake' ? 'banana bread ingredients 🍌' : l.t === 'warwin' ? `conquered ${esc(l.who)} ⚔️` : l.t === 'warloss' ? `conquered by ${esc(l.who)} 🏳` : l.t === 'shirt' ? `${l.to ? 'gifted ' + esc(l.to) + ' ' : 'bought '}"${esc(l.n)}"` : l.t === 'fine' ? 'court fine ⚖' : l.t === 'bail' ? `bail for ${esc(l.who)} 🔒` : `#${l.rank}` + (l.card ? ` · ${esc(l.card)}` : '')}</span><b class="${l.v >= 0 ? 'ok' : 'no'}">${l.v >= 0 ? '+' : ''}${eur(l.v)}</b></div>`).join('') || '<p class="sub">Nothing yet.</p>'}
  </div>`).join('')}`;
  bindNav(); live = board;
}

function dayBoard(d) {
  if (NO_POINTS.includes(d)) return '';
  const sc = S.scores.filter(s => s.day === d).sort((a, b) => b.score - a.score);
  if (!dayDone(d)) return `<h2>TODAY'S BOARD</h2><div class="pf box">${PLAYERS.map(p => `<div class="row"><span>${esc(p)}</span><b>${played(d, p) ? '<span class="ok">✓ played</span>' : '<span style="color:var(--mute)">…</span>'}</b></div>`).join('')}<p class="sub" style="margin:10px 0 0">Scores show once all 4 have played.</p></div>`;
  return `<h2>TODAY'S BOARD</h2><div class="pf box">${sc.map(s => { const rank = sc.filter(o => o.score > s.score).length; return `<div class="row"><span>#${rank + 1} ${esc(s.player)} · ${s.score} pts</span><b class="money">+${eur(PAY[rank])}</b></div>` }).join('')}</div>`;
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
    const rec = { day: 1, player: me, score: pts, solved: won, tries: st.g.length, secs, grid: st.g.map(g => score(g).join('')), at: Date.now() };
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
  ${s.grid ? `<div class="pf box" style="text-align:center;font-size:24px;line-height:1.2;white-space:pre">${s.grid.map(r => [...r].map(c => ({ g: '🟩', y: '🟨', x: '⬛' })[c]).join('')).join('\n')}</div>` : ''}
  ${waBtn(`Advent Calendar · Day 1 Wordle ${s.solved ? s.tries : 'X'}/6 · ${s.score} pts${s.grid ? '\n' + s.grid.map(r => [...r].map(c => ({ g: '🟩', y: '🟨', x: '⬛' })[c]).join('')).join('\n') : ''}`)}
  <p class="sub" style="text-align:center;margin-top:10px">Scoring: (7 − tries) × 100, plus up to 100 for speed (5 min).</p>
  ${dayBoard(1)}`;
  bindNav(); live = wordleDone;
}

// ---------- DAY 6: guess who ----------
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
  if (played(6, me)) return gwResults();
  const N = GW_ORDER.length, st = ls.get(KEY2()) || { i: 0, ans: [], score: 0 };
  if (st.i >= N) return gwFinish(st);
  if (st.i === 0 && !st.started) {
    app.innerHTML = `<h1>DAY 6 · GUESS WHO SENT IT</h1>${hud()}${back}
    <div class="pf box">26 posts the four of you liked, reposted and texted, in <b>3 rounds</b> (9, 9 and 8). Take breaks between rounds whenever you like. Pick who sent each one.<br>Right = <b style="color:var(--gold)">100 pts</b> + up to <b style="color:var(--gold)">50 speed pts</b> (within 20s). Buttons move every level. One run, no continues.</div>
    <div style="margin-top:16px"><button class="go" id="go">▶ PRESS START</button></div>`;
    bindNav(); $('#go').onclick = () => { st.started = 1; ls.set(KEY2(), st); day2() }; return;
  }
  const RB = [0, 9, 18, 26], rnd = st.i < 9 ? 0 : st.i < 18 ? 1 : 2;
  if (st.i > 0 && RB.includes(st.i) && st.cont !== st.i) {
    const got = st.ans.filter(a => a.ok).length;
    app.innerHTML = `<h1>DAY 6 · ROUND ${rnd} DONE</h1>${hud()}${back}<div class="big">${String(st.score).padStart(6, '0')}</div>
    <p class="sub" style="text-align:center">${got} of ${st.i} right so far</p>
    <div class="pf box">Take a break if you want. Your progress is saved, so you can come back later. The timer only runs while a post is on screen.</div>
    <div style="margin-top:16px"><button class="go" id="go">▶ START ROUND ${rnd + 1} OF 3</button></div>`;
    bindNav(); $('#go').onclick = () => { st.cont = st.i; ls.set(KEY2(), st); window.scrollTo(0, 0); day2() }; return;
  }
  const p = GW_ORDER[st.i], t0 = Date.now(), inR = st.i - RB[rnd] + 1, rLen = RB[rnd + 1] - RB[rnd]; let locked = false;
  app.innerHTML = `<div class="pf hud"><span>P1 <b>${esc(me.toUpperCase())}</b></span><span>ROUND <b>${rnd + 1}/3</b> · <b>${inR}/${rLen}</b></span><span><b>${String(st.score).padStart(6, '0')}</b></span></div>
  <div class="bar"><i style="width:${(inR - 1) / rLen * 100}%"></i></div><div class="pf card">${gwMedia(p)}</div>
  <div class="ask">WHO SENT THIS?</div><div class="grid2 opts">${GW_BTN[st.i].map(n => `<button data-n="${n}">${n.toUpperCase()}</button>`).join('')}</div>
  <div class="fb" id="fb"></div><button class="go gold hide" id="nx">${st.i + 1 >= N ? 'FINISH ▶' : RB.includes(st.i + 1) ? 'END ROUND ' + (rnd + 1) + ' ▶' : 'NEXT ▶'}</button>`;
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
  await DB.set('scores', '6_' + me, { day: 6, player: me, score: st.score, correct: c, ans: st.ans, at: Date.now() });
  S.scores = S.scores.filter(s => !(s.day === 6 && s.player === me)).concat({ day: 6, player: me, score: st.score, correct: c, ans: st.ans });
  gwResults();
}
function gwResults() {
  const s = S.scores.find(x => x.day === 6 && x.player === me) || { score: 0, correct: 0, ans: [] }, open = dayDone(6);
  app.innerHTML = `<h1>DAY 6 · GAME OVER</h1>${hud()}${back}<div class="big">${String(s.score).padStart(6, '0')}</div>
  <p class="sub" style="text-align:center">${s.correct} of 26 right</p>
  ${waBtn(`Advent Calendar · Day 6 Guess Who\n${s.correct}/26 right · ${s.score} pts`)}${dayBoard(6)}
  <h2>ALL THE ANSWERS</h2>${open ? `<div class="rev">${GW_ORDER.map(p => { const a = (s.ans || []).find(x => x.id === p.id); return `<div class="pf rv">${gwMedia(p, true)}<div style="margin-top:6px"><b>${esc(p.a)}</b> · ${a ? (a.ok ? '<span class="ok">✓</span>' : `<span class="no">you: ${esc(a.g)}</span>`) : ''}</div></div>` }).join('')}</div>`
      : '<div class="pf box">🔒 Answers unlock once all 4 have played. No spoilers.</div>'}`;
  bindNav(); live = gwResults;
}

// ---------- DAY 2: sledding run ----------
const SLED_RUNS = 3, ARTHUR_AT = 200;
const SPR = {
  tree: { p: { G: '#2e8b57', g: '#22693f', W: '#f4f8ff', B: '#6b4226' }, m: ['.....G.....', '....GWG....', '...GGGGG...', '..GgGGWGG..', '....GGG....', '...GGGGW...', '..GWGGGgG..', '.GGGgGGGWG.', '...GGGGG...', '..GgGGGWGG.', '.GGGGWGGgGG', 'GGgGGGGGGGG', '....BBB....', '....BBB....'] },
  rock: { p: { R: '#8a90a6', r: '#666b80', W: '#f4f8ff' }, m: ['..WWWW....', '.RRWWRRR..', 'RRRRRRRRr.', 'RRRRRRRrrr', '.rrRRRrrr.'] },
  drunk: { p: { H: '#5b3a24', S: '#f3c6a0', C: '#4f7ff0', P: '#2b2b35', M: '#ffd84d', F: '#ffffff', R: '#ff8a9a' }, m: ['..HHH...', '.HSSSH..', '..RSR...', '..SSS...', '.CCCC.FF', 'CCCCCCMM', 'C.CCCC.M', '..CCCC..', '..PPPP..', '..P..P..', '..P..P..', '.PP..PP.'] },
  arthur: { p: { N: '#141016', S: '#f3c6a0', D: '#231f24', Y: '#ffd84d', P: '#4f7ff0' }, m: ['..NNN...', '.NNNNN..', '.DSDS..S', '..SSS..S', '.YYYYYYS', 'YYYYYY..', 'Y.YYYY..', '..YYYY..', '..PPPP..', '..P..P..', '.PP..PP.'] }
};
function sledSprite(c) {
  const hc = HAIRC[c.hc] || '#5b3a24', sk = SKIN[c.s]?.[0] || '#f3c6a0', oc = topColor(c) || '#ff5a6e';
  return { p: { H: hc, S: sk, O: oc, o: shade(oc, .75), B: '#8a4b25', b: '#5e3217' }, m: ['...HHHH....', '..HHHHHH...', '..HSSSSH...', '...SSSS....', '..OOOOOO...', '.OOOOOOOO..', '.oOOOOOOo..', 'BBBBBBBBBBB', '.b.......b.', 'bbbbbbbbbbb'] };
}
const drawSpr = (cx, s, x, y, flip) => s.m.forEach((row, j) => [...row].forEach((ch, i) => { const f = s.p[ch]; if (f) { cx.fillStyle = f; cx.fillRect(Math.round(x + (flip ? row.length - 1 - i : i)), Math.round(y + j), 1, 1) } }));
const KEY3 = () => 'adv_sled_' + P + me;

function day3() {
  const st = ls.get(KEY3()) || { runs: [] };
  if (played(2, me)) return sledResults();
  if (st.runs.length >= SLED_RUNS) return sledSubmit(st);
  if (!st.started) {
    app.innerHTML = `<h1>DAY 2 · SLEDDING RUN</h1>${hud()}${back}
    <div class="pf box">Sled down the mountain as far as you can. Dodge trees, rocks and very drunk people.<br><br>Hold <b>◀ ▶</b> (or the left/right half of the screen) to steer. It gets faster.<br><br>Somewhere on the slope is <b>Arthur</b>. Pick him up and every metre counts double, but he's heavy and you steer slower. Or leave him.<br><br>You get <b>${SLED_RUNS} runs</b>. Your best one counts.</div>
    <div style="margin-top:16px"><button class="go" id="go">▶ START RUN 1</button></div>`;
    bindNav(); $('#go').onclick = () => { st.started = 1; ls.set(KEY3(), st); day3() }; return;
  }
  sledRun(st);
}

function sledRun(st) {
  const W = 100, H = 150, PY = 28, run = st.runs.length + 1;
  app.innerHTML = `<h1>DAY 2 · SLEDDING RUN</h1>${hud(`<span>RUN <b>${run}/${SLED_RUNS}</b></span>`)}
  <div class="pf sled"><canvas id="sc" width="${W}" height="${H}"></canvas><div class="sledhud" id="sh">0 m</div><div class="ov hide" id="ov"></div></div>
  <div class="grid2 ctl"><button id="L">◀</button><button id="R">▶</button></div>`;
  const cv = $('#sc'), cx = cv.getContext('2d'), sh = $('#sh'), ov = $('#ov');
  const me_ = sledSprite(avOf(me));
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
    if (!alive) return; if (!document.body.contains(cv)) return stop();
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
  const rec = { day: 2, player: me, score: best, runs: st.runs, arthurSaved: saved, arthurLeft: abandoned, at: Date.now() };
  await DB.set('scores', '2_' + me, rec);
  S.scores = S.scores.filter(s => !(s.day === 2 && s.player === me)).concat(rec);
  sledResults();
}
function sledResults() {
  const s = S.scores.find(x => x.day === 2 && x.player === me) || { score: 0, runs: [] };
  const all = S.scores.filter(x => x.day === 2);
  app.innerHTML = `<h1>DAY 2 · DONE</h1>${hud()}${back}<div class="big">${s.score} m</div><p class="sub" style="text-align:center">your best run</p>
  <div class="pf box">${(s.runs || []).map((r, i) => `<div class="row"><span>Run ${i + 1} · ${r.arthur === 'saved' ? 'saved Arthur' : r.arthur === 'left' ? 'left Arthur' : 'no Arthur'}</span><b>${r.m} m</b></div>`).join('')}</div>
  ${waBtn(`Advent Calendar · Day 2 Sledding Run\nBest run: ${s.score} m 🛷\nArthur: saved ${(s.runs || []).filter(r => r.arthur === 'saved').length}×, left ${(s.runs || []).filter(r => r.arthur === 'left').length}×`)}
  ${dayBoard(2)}
  ${dayDone(2) ? `<h2>ARTHUR REPORT</h2><div class="pf box">${all.map(x => `<div class="row"><span>${esc(x.player)}</span><span>saved ${x.arthurSaved || 0}× · left ${x.arthurLeft || 0}×</span></div>`).join('')}</div>` : ''}`;
  bindNav(); live = sledResults;
}

// ---------- sharing to WhatsApp ----------
// only the real GitHub Pages address gets attached (never a preview/test link)
const SITE = () => location.hostname.endsWith('github.io') ? '\n' + location.origin + location.pathname : '';
const waBtn = text => `<a class="wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(text + SITE())}">SEND TO WHATSAPP</a>`;

// ---------- shared daily random seed (same for all 4, unknown in advance) ----------
async function daySeed(d) {
  const cur = await DB.get('days', String(d));
  if (cur?.seed) return cur.seed;
  const seed = 1 + Math.floor(Math.random() * 2147483000);
  await DB.set('days', String(d), { seed, by: me, at: Date.now() });
  const again = await DB.get('days', String(d)); return again?.seed || seed;
}
const rng = seed => { let s = seed >>> 0; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } };
const pick = (r, a) => a[Math.floor(r() * a.length)];
const shuffled = (r, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };

// ---------- DAY 12: escape the school ----------
const KEY12 = () => 'adv_esc_' + P + me;
const ELEMENTS = [['Na', 'Natrium'], ['K', 'Kalium'], ['Fe', 'Eisen'], ['Cu', 'Kupfer'], ['Au', 'Gold'], ['Ag', 'Silber'], ['S', 'Schwefel'], ['Mg', 'Magnesium'], ['Zn', 'Zink'], ['Pb', 'Blei']];
const CATS = ['BISCUIT', 'PICKLE', 'NUGGET', 'WAFFLE', 'PEANUT', 'MUFFIN', 'NOODLE', 'PRETZEL', 'GNOCCHI', 'BURRITO'];
const BOTTLES = [['red', '#ff5a6e'], ['blue', '#4f7ff0'], ['green', '#3cc46b'], ['yellow', '#ffd84d']];
function escPuzzle(seed) {
  const r = rng(seed), x = 3 + Math.floor(r() * 7), y = 4 + Math.floor(r() * 6), h = 1 + Math.floor(r() * 9);
  const els = shuffled(r, ELEMENTS).slice(0, 4), cols = shuffled(r, BOTTLES), order = shuffled(r, [0, 1, 2, 3]);
  const cat = pick(r, CATS); let scr = cat; while (scr === cat) scr = shuffled(r, [...cat]).join('');
  return { x, y, h, code: String(x * y).padStart(2, '0') + h, els, cols, order, seq: order.map(i => cols[i][0]), cat, scr };
}
const svgRect = (x, y, w, h, f, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${extra}/>`;
const snowWin = (x, y, w, h) => svgRect(x - 1, y - 1, w + 2, h + 2, '#fff7ee') + svgRect(x, y, w, h, '#9fc3f0') + [[1, 2], [4, 5], [7, 1], [2, 7], [6, 8], [9, 4], [3, 10]].filter(([a, b]) => a < w && b < h).map(([a, b]) => svgRect(x + a, y + b, 1, 1, '#fff')) .join('') + svgRect(x, y + h - 2, w, 2, '#f4f8ff') + svgRect(x + w / 2 - .5, y, 1, h, '#fff7ee');
const clockSvg = (h, big) => { if (!big) return ''; const a = (h % 12) / 12 * Math.PI * 2, hx = 50 + Math.sin(a) * 22, hy = 50 - Math.cos(a) * 22;
  const nums = [...Array(12)].map((_, i) => { const n = i + 1, b = n / 12 * Math.PI * 2; return `<text x="${50 + Math.sin(b) * 35}" y="${50 - Math.cos(b) * 35}" text-anchor="middle" dominant-baseline="central" font-size="10" font-weight="700" fill="#231f24" font-family="Outfit Local, Outfit, sans-serif">${n}</text>` }).join('');
  return `<svg viewBox="0 0 100 100" class="zclock"><circle cx="50" cy="50" r="46" fill="#fff7ee" stroke="#231f24" stroke-width="5"/>${nums}<line x1="50" y1="50" x2="50" y2="16" stroke="#ff5a6e" stroke-width="2.5"/><line x1="50" y1="50" x2="${hx}" y2="${hy}" stroke="#231f24" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="50" r="4" fill="#231f24"/></svg>` };

const ROOMS = [
  {
    name: 'CLASSROOM', hints: ['The blackboard and the clock both matter. Read the sticky note on the teacher\'s desk.', 'Code = answer on the board (2 digits) + the hour on the clock. Example: 7 × 3 = 21 and the short hand on 5 → 215.'],
    scene: p => svgRect(0, 0, 64, 34, '#bcd3c4') + svgRect(0, 33, 64, 1, '#8fae99') + svgRect(0, 34, 64, 14, '#8a6a4a') + [38, 42, 46].map(y => svgRect(0, y, 64, 1, '#7a5c3f')).join('') +
      `<g data-o="board" class="obj">${svgRect(4, 5, 24, 14, '#7a5236')}${svgRect(5, 6, 22, 12, '#2f5d46')}${svgRect(7, 9, 8, 1, '#e8f0e8')}${svgRect(7, 12, 12, 1, '#e8f0e8')}${svgRect(18, 9, 5, 1, '#e8f0e8')}</g>` +
      `<g data-o="clock" class="obj">${svgRect(31, 4, 8, 8, '#231f24')}<svg x="31.5" y="4.5" width="7" height="7" viewBox="0 0 100 100" shape-rendering="geometricPrecision"><circle cx="50" cy="50" r="48" fill="#fff7ee"/><line x1="50" y1="50" x2="50" y2="10" stroke="#ff5a6e" stroke-width="8"/><line x1="50" y1="50" x2="${50 + Math.sin((p.h % 12) / 12 * 6.283) * 28}" y2="${50 - Math.cos((p.h % 12) / 12 * 6.283) * 28}" stroke="#231f24" stroke-width="14" stroke-linecap="round"/></svg></g>` +
      `<g data-o="window" class="obj">${snowWin(42, 6, 10, 11)}</g>` +
      `<g data-o="poster" class="obj">${svgRect(31, 16, 7, 9, '#fff7ee')}${svgRect(32, 17, 5, 2, '#ff5a6e')}${svgRect(33, 20, 3, 3, '#ffd84d')}${svgRect(33, 19, 3, 1, '#3cc46b')}</g>` +
      `<g data-o="door" class="obj">${svgRect(54, 12, 9, 22, '#6b4226')}${svgRect(55, 13, 7, 9, '#7d5131')}${svgRect(55, 23, 7, 10, '#7d5131')}${svgRect(56, 24, 1, 1, '#ffd84d')}${svgRect(52, 20, 2, 3, '#8a90a6')}</g>` +
      `<g data-o="desk" class="obj">${svgRect(6, 27, 18, 3, '#a0682c')}${svgRect(7, 30, 2, 7, '#6b4226')}${svgRect(21, 30, 2, 7, '#6b4226')}${svgRect(18, 25, 3, 2, '#ffd84d')}${svgRect(9, 25, 5, 2, '#fff7ee')}</g>` +
      `<g data-o="bin" class="obj">${svgRect(27, 37, 4, 6, '#8a90a6')}${svgRect(27, 36, 4, 1, '#666b80')}${svgRect(28, 35, 2, 1, '#fff7ee')}</g>` +
      svgRect(36, 35, 10, 2, '#a0682c') + svgRect(37, 37, 1, 5, '#6b4226') + svgRect(44, 37, 1, 5, '#6b4226') + svgRect(48, 39, 10, 2, '#a0682c') + svgRect(49, 41, 1, 5, '#6b4226') + svgRect(56, 41, 1, 5, '#6b4226'),
    objs: {
      board: { n: 'Blackboard', t: p => `<div class="chalk">${p.x} × ${p.y} = ?<br><small>Homework: due yesterday.</small></div>` },
      clock: { n: 'Clock', t: p => clockSvg(p.h, true) + '<p>Short black hand = the hour. The red hand has been stuck on 12 since 2014.</p>' },
      desk: { n: "Teacher's desk", t: () => `<div class="sticky">Door code =<br>answer on the board,<br>then the hour on the clock.</div><p>Also on the desk: a half-eaten Leberkässemmel.</p>` },
      window: { n: 'Window', t: () => '<p>It\'s snowing. You\'re on the 3rd floor. Not an option.</p>' },
      poster: { n: 'Poster', t: () => '<div class="poster"><b>STUDENT OF THE MONTH</b><br>ARTHUR<br><small>(again)</small></div>' },
      bin: { n: 'Bin', t: () => '<p>A crumpled maths test. Grade: 5. The name has been scribbled out very aggressively.</p>' },
      door: { n: 'Door', t: () => 'KEYPAD', code: p => p.code, len: 3 }
    }
  },
  {
    name: 'CHEMISTRY LAB', hints: ['The notebook gives element symbols. The shelf shows bottles with element names. The poster links symbols to names.', 'Press the cupboard buttons in the colour order that matches the notebook\'s symbols.'],
    scene: p => svgRect(0, 0, 64, 34, '#dfe7f2') + [...Array(8)].map((_, i) => svgRect(0, 4 + i * 4, 64, .4, '#c6d2e4')).join('') + svgRect(0, 34, 64, 14, '#55607e') + svgRect(0, 34, 64, 1, '#3e4766') +
      `<g data-o="shelf" class="obj">${svgRect(3, 12, 20, 1, '#8a4b25')}${p.cols.map((c, i) => svgRect(5 + i * 4.5, 7, 3, 5, c[1]) + svgRect(5.8 + i * 4.5, 5.5, 1.4, 1.5, '#cfd6e4')).join('')}</g>` +
      `<g data-o="table" class="obj">${svgRect(4, 28, 24, 3, '#e9edf5')}${svgRect(5, 31, 2, 7, '#8a90a6')}${svgRect(25, 31, 2, 7, '#8a90a6')}${svgRect(9, 26, 6, 2, '#fff7ee')}${svgRect(12, 26, .4, 2, '#8a90a6')}</g>` +
      `<g data-o="poster" class="obj">${svgRect(26, 5, 14, 10, '#fff7ee')}${[...Array(12)].map((_, i) => svgRect(27 + (i % 6) * 2, 6 + Math.floor(i / 6) * 2, 1.5, 1.5, ['#ff9fcf', '#9fc3f0', '#ffd84d', '#a0e3b5'][i % 4])).join('')}${svgRect(27, 11, 12, 1, '#8a90a6')}${svgRect(27, 13, 8, 1, '#8a90a6')}</g>` +
      `<g data-o="cupboard" class="obj">${svgRect(31, 18, 12, 16, '#9aa3bd')}${svgRect(32, 19, 10, 14, '#b4bccf')}${svgRect(37, 19, .5, 14, '#8a90a6')}${BOTTLES.map((b, i) => svgRect(33 + i * 2.3, 30, 1.5, 1.5, b[1])).join('')}</g>` +
      `<g data-o="sink" class="obj">${svgRect(45, 24, 8, 4, '#cfd6e4')}${svgRect(46, 25, 6, 2, '#8a90a6')}${svgRect(48, 21, 1, 3, '#8a90a6')}${svgRect(48, 21, 3, 1, '#8a90a6')}${svgRect(45, 28, 8, 6, '#9aa3bd')}</g>` +
      `<g data-o="hood" class="obj">${svgRect(44, 3, 10, 10, '#b4bccf')}${svgRect(45, 6, 8, 6, '#3a4766')}${svgRect(47, 8, 3, 3, '#7fd1b0')}${svgRect(46, 4, 6, 1, '#ff5a6e')}</g>` +
      `<g data-o="door" class="obj">${svgRect(55, 12, 8, 22, '#6b4226')}${svgRect(56, 13, 6, 20, '#7d5131')}${svgRect(56, 23, 1, 2, '#ffd84d')}</g>` +
      `<g data-o="window" class="obj">${snowWin(14, 16, 8, 8)}</g>`,
    objs: {
      table: { n: 'Lab notebook', t: p => `<div class="sticky" style="transform:none">EXPERIMENT 12<br>Add in this order:<br><b style="font-size:22px">${p.order.map(i => p.els[i][0]).join(' → ')}</b><br><small>Do NOT let Arthur near it.</small></div>` },
      shelf: { n: 'Shelf', t: p => `<div class="bottles">${p.cols.map((c, i) => `<div><i style="background:${c[1]}"></i>${esc(p.els[i][1])}</div>`).join('')}</div>` },
      poster: { n: 'Periodic table', t: () => `<div class="ptable">${ELEMENTS.map(([s, n]) => `<div><b>${s}</b><span>${n}</span></div>`).join('')}</div>` },
      cupboard: { n: 'Cupboard', t: () => 'SEQUENCE' },
      sink: { n: 'Sink', t: () => 'SINK' },
      hood: { n: 'Fume hood', t: () => '<p>A sign says "ARTHUR\'S EXPERIMENT. DO NOT OPEN." Something inside is glowing.</p>' },
      window: { n: 'Window', t: () => '<p>Still snowing. Still the 3rd floor.</p>' },
      door: { n: 'Door', t: () => 'KEYDOOR' }
    }
  },
  {
    name: "PRINCIPAL'S OFFICE", hints: ['The mug tells you what the computer password is. The photo has the letters.', 'Unscramble the letters on the back of the photo. It\'s the cat\'s name.'],
    scene: p => svgRect(0, 0, 64, 34, '#8a5a3c') + [...Array(16)].map((_, i) => svgRect(i * 4, 0, .4, 34, '#7a4e33')).join('') + svgRect(0, 34, 64, 14, '#6b2f3a') + svgRect(0, 34, 64, 1, '#4e2029') +
      `<g data-o="computer" class="obj">${svgRect(12, 18, 10, 7, '#2b2b35')}${svgRect(13, 19, 8, 5, '#4f7ff0')}${svgRect(16, 25, 2, 2, '#2b2b35')}</g>` +
      svgRect(6, 27, 26, 3, '#4a2a1a') + svgRect(7, 30, 3, 8, '#3a2014') + svgRect(28, 30, 3, 8, '#3a2014') +
      `<g data-o="mug" class="obj">${svgRect(24, 24, 3, 3, '#fff7ee')}${svgRect(27, 25, 1, 1.5, '#fff7ee')}${svgRect(24.5, 25, 2, 1, '#ff5a6e')}</g>` +
      `<g data-o="photo" class="obj">${svgRect(7, 22, 4, 5, '#ffd84d')}${svgRect(7.6, 22.6, 2.8, 3.8, '#f39a3c')}${svgRect(8.2, 23.2, .6, .6, '#231f24')}${svgRect(9.2, 23.2, .6, .6, '#231f24')}</g>` +
      `<g data-o="trophies" class="obj">${svgRect(35, 6, 12, 14, '#4a2a1a')}${svgRect(36, 7, 10, 12, '#9fc3f033')}${svgRect(37, 9, 2, 3, '#ffd84d')}${svgRect(41, 8, 2, 4, '#cfd6e4')}${svgRect(44, 10, 1.5, 2, '#c8812f')}${svgRect(36, 13, 10, .5, '#4a2a1a')}${svgRect(38, 15, 3, 3, '#ffd84d')}</g>` +
      `<g data-o="plant" class="obj">${svgRect(33, 29, 4, 5, '#c8812f')}${svgRect(32, 24, 2, 5, '#3cc46b')}${svgRect(35, 22, 2, 7, '#2e8b57')}${svgRect(37, 25, 2, 4, '#3cc46b')}</g>` +
      `<g data-o="locker" class="obj">${svgRect(41, 22, 6, 12, '#4f7ff0')}${svgRect(42, 23, 4, 1, '#2e4fa0')}${svgRect(42, 25, 4, 1, '#2e4fa0')}${svgRect(45, 28, .8, 1.5, '#cfd6e4')}</g>` +
      `<g data-o="window" class="obj">${snowWin(4, 4, 11, 11)}</g>` +
      `<g data-o="door" class="obj">${svgRect(51, 9, 2.5, 25, '#4a2a1a')}${svgRect(53, 12, 10, 22, '#3a2014')}${svgRect(54, 13, 8, 20, '#5a3420')}${svgRect(55, 9, 6, 2.5, '#3cc46b')}${svgRect(56, 22, 1, 2, '#ffd84d')}</g>`,
    objs: {
      computer: { n: 'Computer', t: () => 'PASSWORD' },
      mug: { n: 'Mug', t: () => '<div class="sticky" style="transform:none">WORLD\'S OKAYEST PRINCIPAL</div><p>A note is taped to it: "Computer password = my cat\'s name. Don\'t tell anyone."</p>' },
      photo: { n: 'Photo', t: p => `<svg viewBox="0 0 16 14" class="zcat" shape-rendering="crispEdges">${[['#231f24',[[5,0,6,1],[4,1,8,1],[7,2,2,1]]],['#ffd84d',[[8,2,1,2]]],['#f39a3c',[[3,3,2,2],[11,3,2,2],[3,5,10,6],[4,11,8,2]]],['#c8651f',[[6,5,4,1],[3,9,2,1],[11,9,2,1]]],['#231f24',[[5,7,1,1],[10,7,1,1],[7,9,2,1]]],['#ff9fcf',[[7,8,2,1]]]].map(([c,rs])=>rs.map(([x,y,w,h])=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`).join('')).join('')}</svg><p>A cat in a tiny graduation hat. On the back, in a child's handwriting:</p><div class="chalk" style="background:#fff7ee;color:#231f24">${p.scr}</div><p>"My nephew messed up the label again." — Dir.</p>` },
      trophies: { n: 'Trophy cabinet', t: () => '<p>"Best Principal 2009." The engraving looks like it was done with a key. By the principal.</p>' },
      plant: { n: 'Plant', t: () => '<p>It\'s plastic. It still looks dead.</p>' },
      locker: { n: 'Locker', t: () => '<p>Arthur is inside. He looks at you and says: "Don\'t ask. Just go."</p>' },
      window: { n: 'Window', t: () => '<p>You can see the bus stop. Your bus is leaving.</p>' },
      door: { n: 'Exit', t: () => 'EXIT' }
    }
  }
];

async function day12() {
  if (played(12, me)) return escResults();
  app.innerHTML = `<h1>DAY 12 · ESCAPE THE SCHOOL</h1>${hud()}<p class="sub">Unlocking the building…</p>`;
  const seed = await daySeed(12), p = escPuzzle(seed);
  const st = ls.get(KEY12()) || { room: 0, t0: 0, hints: 0, seen: [0, 0, 0], key: false, released: false, seed };
  if (st.seed !== seed) Object.assign(st, { room: 0, t0: 0, hints: 0, seen: [0, 0, 0], key: false, released: false, seed });
  if (!st.t0) {
    app.innerHTML = `<h1>DAY 12 · ESCAPE THE SCHOOL</h1>${hud()}${back}
    <div class="pf box">You fell asleep in class. Everyone went home. It's dark, it's snowing, and the doors are locked.<br><br>Get through <b>3 rooms</b> by tapping things to look at them. Every clue is random today, so nobody knows the answers.<br><br>The fastest escape wins. Hints cost <b>+60 seconds</b> each.</div>
    <div style="margin-top:16px"><button class="go" id="go">▶ WAKE UP</button></div>`;
    bindNav(); $('#go').onclick = () => { st.t0 = Date.now(); ls.set(KEY12(), st); day12() }; return;
  }
  if (location.search.includes('mock')) window.__esc = p;
  escRoom(st, p);
}

function escRoom(st, p) {
  const R = ROOMS[st.room]; let tick;
  const secs = () => Math.round((Date.now() - st.t0) / 1000) + st.hints * 60;
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  app.innerHTML = `<h1>DAY 12 · ESCAPE</h1>
  <div class="pf hud"><span>ROOM <b>${st.room + 1}/3</b></span><span>${R.name}</span><span>⏱ <b id="tm">${fmt(secs())}</b></span></div>
  <div class="pf scene"><svg viewBox="0 0 64 48" shape-rendering="crispEdges">${R.scene(p)}</svg><div class="zoom hide" id="zm"></div></div>
  <p class="sub" style="text-align:center;margin-top:12px">Tap anything to look at it.</p>
  <div class="objs">${Object.entries(R.objs).map(([k, o]) => `<button data-o="${k}">${esc(o.n)}</button>`).join('')}</div>
  ${st.key && st.room === 1 ? '<p class="tag" style="text-align:center">🔑 You have a key</p>' : ''}
  <div style="margin-top:10px"><button class="go gold" id="hint">${st.seen[st.room] >= 2 ? 'NO HINTS LEFT' : `HINT ${st.seen[st.room] + 1}/2 (+60s)`}</button></div>
  <div id="hintbox"></div>`;
  tick = setInterval(() => { const t = $('#tm'); if (!t) return clearInterval(tick); t.textContent = fmt(secs()) }, 1000);
  const showHints = () => { $('#hintbox').innerHTML = R.hints.slice(0, st.seen[st.room]).map(h => `<div class="pf box" style="margin-top:12px">💡 ${esc(h)}</div>`).join('') };
  showHints();
  $('#hint').onclick = () => { if (st.seen[st.room] >= 2) return; st.seen[st.room]++; st.hints++; ls.set(KEY12(), st); $('#hint').textContent = st.seen[st.room] >= 2 ? 'NO HINTS LEFT' : `HINT ${st.seen[st.room] + 1}/2 (+60s)`; showHints() };
  const zm = $('#zm'), close = () => zm.classList.add('hide');
  const next = () => { clearInterval(tick); st.room++; ls.set(KEY12(), st); if (st.room >= 3) return escFinish(st); toast('Door open!'); escRoom(st, p) };
  const open = k => {
    const o = R.objs[k], t = o.t(p); let body = t;
    if (t === 'KEYPAD' || t === 'PASSWORD') {
      const pw = t === 'PASSWORD';
      if (pw && st.released) body = '<p>DOOR RELEASED. The exit is open.</p>';
      else body = `<p>${pw ? 'LOCKED. Enter password:' : 'The door is locked. There\'s a keypad.'}</p><input id="ans" ${pw ? 'autocapitalize="characters"' : 'inputmode="numeric"'} autocomplete="off" maxlength="${pw ? 10 : 3}" placeholder="${pw ? 'PASSWORD' : '•••'}"><div class="err" id="ae"></div><button class="go grn" id="try">${pw ? 'LOG IN' : 'ENTER'}</button>`;
    }
    if (t === 'SEQUENCE') body = st.key ? '<p>Empty now. You already took the key.</p>' : `<p>The cupboard has four coloured buttons.</p><div class="seqshow" id="sq"></div><div class="grid2">${BOTTLES.map(b => `<button class="seqb" data-c="${b[0]}" style="background:${b[1]};color:#231f24">${b[0].toUpperCase()}</button>`).join('')}</div><div class="err" id="ae"></div>`;
    if (t === 'SINK') body = st.sock ? '<p>Someone left a Würstel in the sink. The drain is wide open.</p><p>You still have that roll of paper towels…</p><button class="go" id="flood">🌊 STUFF THE DRAIN AND TURN ON THE TAP</button><p class="sub">Water takes a while to rise: +4 minutes.</p>' : '<p>Someone left a Würstel in the sink. Why.</p><p>The drain is wide open. If only you had something to plug it with…</p>';
    if (t === 'KEYDOOR') body = st.key ? '<p>You use the key…</p><button class="go grn" id="unlock">UNLOCK</button>' : '<p>Locked. It needs a key.</p>';
    if (t === 'EXIT') body = st.released ? '<p>The door is unlocked. Fresh snow outside.</p><button class="go grn" id="out">ESCAPE ▶</button>' : '<p>The exit is locked. A sign says: "Door release on the principal\'s computer."</p>';
    zm.innerHTML = `<div class="zin"><div class="tag">${esc(o.n.toUpperCase())}</div>${body}<button class="link" id="zc">close</button></div>`;
    zm.classList.remove('hide'); $('#zc').onclick = close;
    const tr = $('#try'); if (tr) { const ans = $('#ans'); ans.focus(); const go = () => { const v = ans.value.trim().toUpperCase(); if (t === 'KEYPAD' ? v === o.code(p) : v === p.cat) { if (t === 'PASSWORD') { st.released = true; ls.set(KEY12(), st); zm.querySelector('.zin').innerHTML = '<div class="tag">COMPUTER</div><p>Welcome back, Director. DOOR RELEASE: <b class="ok">ON</b>.</p><button class="link" id="zc">close</button>'; $('#zc').onclick = close } else next() } else { $('#ae').textContent = t === 'KEYPAD' ? 'Beep. Wrong code.' : 'Wrong password.'; ans.value = '' } }; tr.onclick = go; ans.onkeydown = e => { if (e.key === 'Enter') go() } }
    let seq = []; zm.querySelectorAll('.seqb').forEach(b => b.onclick = () => { seq.push(b.dataset.c); $('#sq').innerHTML = seq.map(c => `<i style="background:${BOTTLES.find(x => x[0] === c)[1]}"></i>`).join(''); if (seq.length === 4) { if (seq.join() === p.seq.join()) { st.key = true; st.sock = true; ls.set(KEY12(), st); zm.querySelector('.zin').innerHTML = '<div class="tag">CUPBOARD</div><p>Click! The cupboard swings open. Inside: a <b>KEY</b> and a roll of paper towels.</p><button class="link" id="zc">close</button>'; $('#zc').onclick = () => { close(); escRoom(st, p) } } else { $('#ae').textContent = 'Bzzt. Wrong order. It reset.'; seq = []; setTimeout(() => { const q = $('#sq'); if (q) q.innerHTML = '' }, 500) } } });
    const ul = $('#unlock'); if (ul) ul.onclick = next;
    const fl = $('#flood'); if (fl) fl.onclick = () => { close(); clearInterval(tick); app.querySelector('.scene').insertAdjacentHTML('beforeend', '<div class="water"></div>'); toast('Uh oh.'); app.querySelectorAll('[data-o],#hint').forEach(b => b.style.pointerEvents = 'none'); setTimeout(() => escFinish(st, 'flood'), 5200) };
    const ou = $('#out'); if (ou) ou.onclick = next;
  };
  app.querySelectorAll('[data-o]').forEach(el => el.addEventListener('click', () => open(el.dataset.o)));
  live = null;
}
async function escFinish(st, ending = 'door') {
  const flood = ending === 'flood', secs = Math.round((Date.now() - st.t0) / 1000) + st.hints * 60 + (flood ? 240 : 0);
  st.room = 3; ls.set(KEY12(), st);
  const rec = { day: 12, player: me, score: Math.max(0, 3600 - secs), secs, hints: st.hints, ending, bonus: flood ? 5000 : 0, at: Date.now() };
  await DB.set('scores', '12_' + me, rec); S.scores = S.scores.filter(s => !(s.day === 12 && s.player === me)).concat(rec);
  escResults();
}
function escResults() {
  const s = S.scores.find(x => x.day === 12 && x.player === me) || { secs: 0, hints: 0, score: 0 };
  const t = `${Math.floor(s.secs / 60)}:${String(s.secs % 60).padStart(2, '0')}`;
  app.innerHTML = `<h1>${s.ending === 'flood' ? 'SCHOOL FLOODED!' : 'YOU ESCAPED!'}</h1>${hud()}${back}<div class="big">${t}</div>
  <p class="sub" style="text-align:center">${s.hints} hint${s.hints === 1 ? '' : 's'} used (+${s.hints} min) · ${s.score} pts</p>
  ${s.ending === 'flood' ? `<div class="pf box"><b class="tag">YOU FLOODED THE SCHOOL</b><br>The water rises to the ceiling. You float out of a window on a desk. Somewhere, a locker goes "glub… guys?"<br><br>+4 minutes for waiting, but the principal's insurance pays you <b style="color:var(--gold)">€5,000</b> to never come back.</div>` : '<div class="pf box">You run out into the snow. Behind you, a voice from a locker: "Guys? GUYS?"</div>'}
  ${waBtn(`Advent Calendar · Day 12 Escape the School\n${s.ending === 'flood' ? 'Flooded the school 🌊 and escaped' : 'Escaped'} in ${t} 🏫❄️ (${s.hints} hints)`)}
  <p class="sub" style="text-align:center;margin-top:10px">Score: 3600 minus your seconds (hints add 60s each). Fastest escape wins.</p>
  ${dayBoard(12)}`;
  bindNav(); live = escResults;
}

// ---------- Plop the pigeon (from Sofi's sprite) ----------
const PLOP_SPRITE = [
"....KK........",
"...KWWK.......",
"...KWWKKKK....",
"....KRRRRRK...",
"...KRRRRRRRK..",
"..KWWWWWWWWWK.",
"..KGGGGGGWEK..",
"..KLGGGGGEEKYK",
"..KGGGGGBBGKYK",
".KRRRRRRRRRRK.",
".KGGTPGGGGGGK.",
"KGGGGGGGGGGGK.",
"KgGGGGGGGGGgK.",
".KgggggggggK..",
"..KKKKKKKKK...",
"....KO...KO..."];
// wing frames drawn over Plop's side (offset y), flap after every tap
const PLOP_WINGS = [[7, ["KK....", "KdK...", "KddK..", ".KddK.", "..KKK."]], [10, [".KKKK.", "KddddK", ".KKKK."]], [11, [".KKKK.", "KdddK.", "KddK..", "KK...."]]];
const COOKIE = { m: ["..KKK..", ".KcccK.", "KchcccK", "KccchcK", "KchcccK", ".KcccK.", "..KKK.."], p: { K: '#3A2A20', c: '#d9a05b', h: '#5a3420' } };
const plopPal = (outfit = '#B5473A') => { const p = { K: '#3A2A20', W: '#FFF8EC', w: '#E2D6C4', Y: '#E9B84A', E: '#281C16', B: '#E79A8C', P: '#8C6FA8', T: '#5E9C8A', O: '#D98B5A', R: outfit, G: '#A9A6B3' }; return { ...p, r: shade(p.R, .76), g: shade(p.G, .85), d: shade(p.G, .66), L: shade(p.G, 1.18) } };
const drawRows = (cx, rows, pal, x, y, flip) => rows.forEach((row, j) => [...row].forEach((ch, i) => { const f = pal[ch]; if (f) { cx.fillStyle = f; cx.fillRect(Math.round(x + (flip ? row.length - 1 - i : i)), Math.round(y + j), 1, 1) } }));

// ---------- DAY 5: flappy pigeon ----------
function day5() {
  const best = S.scores.find(s => s.day === 5 && s.player === me)?.score;
  app.innerHTML = `<h1>DAY 5 · FLAPPY PLOP</h1>${hud(best !== undefined ? `<span>BEST <b>${best}</b></span>` : '')}${back}
  <div class="pf box">Tap to flap. Fly Plop between the icicles and the chimneys. Grab the cookies on the way: each one is worth <b>+2</b>.<br><br>Unlimited tries today. <b>Your best score counts.</b></div>
  <div style="margin-top:16px"><button class="go" id="go">▶ FLY</button></div>
  ${best !== undefined ? waBtn(`Advent Calendar · Day 5 Flappy Plop\nBest: ${best} 🐦`) + dayBoard(5) : ''}`;
  bindNav(); $('#go').onclick = flappyRun; live = null;
}
function flappyRun() {
  const W = 200, H = 300, GROUND = 280, GAP = 100, SPACING = 132, PW = 26, BX = 46, SPEED = 84, PAL = plopPal();
  app.innerHTML = `<h1>DAY 5 · FLAPPY PLOP</h1>
  <div class="pf sled flap"><canvas id="fc" width="${W}" height="${H}"></canvas><div class="flapscore" id="fs">0</div><div class="ov start" id="ov"><div><div class="tag" style="font-size:22px">TAP TO START</div><p>Tap anywhere on the game to flap.</p></div></div></div>
  <p class="sub" style="text-align:center;margin-top:12px">Tap, click or press space.</p>`;
  const cv = $('#fc'), cx = cv.getContext('2d'), fs = $('#fs'), ov = $('#ov');
  let y = 120, vy = 0, started = false, dead = false, alive = true, pipes = [], cookies = [], score = 0, ck = 0, last = performance.now(), t = 0, nextPipe = 0, flapT = 9;
  const stars = Array.from({ length: 50 }, () => ({ x: Math.random() * W, y: Math.random() * 180, s: Math.random() < .2 ? 2 : 1 }));
  const flakes = Array.from({ length: 40 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 12 + Math.random() * 20, s: Math.random() < .3 ? 2 : 1 }));
  const flap = e => { if (e) e.preventDefault(); if (dead) return; if (!started) { started = true; ov.classList.add('hide') } vy = -190; flapT = 0 };
  cv.parentElement.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; flap(e) });
  const kd = e => { if (e.code === 'Space' || e.key === 'ArrowUp') flap(e) }; addEventListener('keydown', kd); window.__kd = kd;
  const addPipe = () => { const top = 28 + Math.random() * (GROUND - GAP - 56); pipes.push({ x: W + 8, top, passed: false }); if (pipes.length > 1 && Math.random() < .55) { const pr = pipes[pipes.length - 2]; cookies.push({ x: W + 8 - SPACING / 2 + PW / 2 - 7, y: Math.max(30, Math.min(GROUND - 44, (pr.top + top) / 2 + GAP / 2 - 7 + (Math.random() - .5) * 60)), got: false }) } };
  const die = async () => {
    dead = true; removeEventListener('keydown', kd);
    const prev = S.scores.find(s => s.day === 5 && s.player === me), isBest = !prev || score > prev.score;
    const rec = { day: 5, player: me, score: isBest ? score : prev.score, cookies: isBest ? ck : prev.cookies, runs: (prev?.runs || 0) + 1, at: Date.now() };
    await DB.set('scores', '5_' + me, rec); S.scores = S.scores.filter(s => !(s.day === 5 && s.player === me)).concat(rec);
    setTimeout(() => {
      ov.innerHTML = `<div><div class="broke">SPLAT.</div><div class="big" style="font-size:44px">${score}</div><p>🍪 ${ck} cookie${ck === 1 ? '' : 's'} (+${ck * 2})</p><p>${isBest ? '★ New best!' : `Best: ${rec.score}`}</p>
      <button class="go" id="again">▶ AGAIN</button><button class="go gold" id="done">DONE</button></div>`;
      ov.classList.remove('hide', 'start');
      $('#again').onclick = e => { e.stopPropagation(); flappyRun() }; $('#done').onclick = e => { e.stopPropagation(); day5() };
    }, 600);
  };
  const frame = now => {
    if (!alive) return; if (!document.body.contains(cv)) { alive = false; removeEventListener('keydown', kd); return }
    const dt = Math.min(.04, (now - last) / 1000); last = now; t += dt;
    if (started && !dead) {
      vy += 660 * dt; y += vy * dt;
      nextPipe -= dt * SPEED; if (nextPipe <= 0) { addPipe(); nextPipe = SPACING }
      pipes.forEach(p => { p.x -= SPEED * dt; if (!p.passed && p.x + PW < BX) { p.passed = true; score++; fs.textContent = score } });
      pipes = pipes.filter(p => p.x > -PW - 4);
      cookies.forEach(c => { c.x -= SPEED * dt; if (!c.got && c.x < BX + 24 && c.x + 14 > BX + 4 && c.y < y + 28 && c.y + 14 > y + 2) { c.got = true; ck++; score += 2; fs.textContent = score; c.pop = 0 } }); cookies = cookies.filter(c => c.x > -10 && !(c.got && c.pop > .4));
      const bx0 = BX + 5, bx1 = BX + 23, by0 = y + 4, by1 = y + 28;
      if (by1 >= GROUND || by0 < -20) die();
      for (const p of pipes) if (bx1 > p.x && bx0 < p.x + PW && (by0 < p.top || by1 > p.top + GAP)) { die(); break }
    } else if (!started) y = 120 + Math.sin(t * 4) * 6;
    else if (dead && y < GROUND - 30) { vy += 660 * dt; y = Math.min(GROUND - 30, y + vy * dt) }
    // sky
    const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1a1f4a'); g.addColorStop(1, '#3a4a7e'); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    cx.fillStyle = '#ffffff99'; stars.forEach(s => cx.fillRect(Math.round(s.x), Math.round(s.y), s.s, s.s));
    cx.fillStyle = '#fff8ec'; [[6, 0, 8], [3, 1, 14], [2, 2, 16], [1, 3, 18], [0, 4, 20], [0, 5, 20], [0, 6, 20], [0, 7, 20], [0, 8, 20], [0, 9, 20], [0, 10, 20], [0, 11, 20], [1, 12, 18], [2, 13, 16], [3, 14, 14], [6, 15, 8]].forEach(([a, b, c]) => cx.fillRect(150 + a, 16 + b, c, 1));
    cx.fillStyle = '#e3dccb'; cx.fillRect(155, 22, 4, 4); cx.fillRect(163, 27, 3, 3);
    cx.fillStyle = '#2b3466'; [[0, 224, 60, 56], [52, 208, 44, 72], [92, 232, 52, 48], [140, 200, 60, 80]].forEach(([a, b, c, d]) => cx.fillRect(a, b, c, d));
    cx.fillStyle = '#ffd84d66'; [[12, 240], [64, 220], [76, 244], [152, 216], [172, 236], [108, 248], [180, 212]].forEach(([a, b]) => cx.fillRect(a, b, 4, 6));
    pipes.forEach(p => {
      const x = Math.round(p.x), top = Math.round(p.top);
      cx.fillStyle = '#cfe3ff'; cx.fillRect(x, 0, PW, top - 8); cx.fillStyle = '#9fc3f0'; cx.fillRect(x + PW - 6, 0, 6, top - 8); cx.fillStyle = '#ffffff'; cx.fillRect(x + 3, 0, 3, top - 12);
      for (let i = 0; i < 5; i++) { cx.fillStyle = i % 2 ? '#9fc3f0' : '#e8f1ff'; cx.fillRect(x + i * 5 + 1, top - 8, 5, 4 + (i % 2 ? 4 : 0)) }
      const by = Math.round(p.top + GAP); cx.fillStyle = '#b5473a'; cx.fillRect(x, by, PW, GROUND - by); cx.fillStyle = '#8e2f26';
      for (let yy = by + 10; yy < GROUND; yy += 8) { cx.fillRect(x, yy, PW, 2); cx.fillRect(x + ((yy / 8) % 2 ? 6 : 16), yy + 2, 2, 6) }
      cx.fillStyle = '#fff8ec'; cx.fillRect(x - 3, by, PW + 6, 6); cx.fillRect(x + 4, by + 6, 6, 2); cx.fillRect(x + 16, by + 6, 3, 3);
    });
    cx.fillStyle = '#eef3ff'; cx.fillRect(0, GROUND, W, H - GROUND); cx.fillStyle = '#c2cde8'; for (let i = 0; i < W + 12; i += 12) cx.fillRect(i - Math.round(t * SPEED) % 12, GROUND + 6, 4, 2);
    flakes.forEach(f => { f.y += f.v * dt; f.x -= 16 * dt; if (f.y > H) { f.y = -2; f.x = Math.random() * W } if (f.x < 0) f.x += W; cx.fillStyle = '#ffffffcc'; cx.fillRect(Math.round(f.x), Math.round(f.y), f.s, f.s) });
    flapT += dt; cookies.forEach(c => { if (c.got) { c.pop += dt; cx.fillStyle = '#ffd84d'; const r = 4 + c.pop * 20; [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([a, b]) => cx.fillRect(Math.round(c.x + 6 + a * r), Math.round(c.y + 6 + b * r), 2, 2)) } else { cx.save(); cx.translate(Math.round(c.x), Math.round(c.y + Math.sin(t * 5 + c.x * .1) * 2)); cx.scale(2, 2); drawRows(cx, COOKIE.m, COOKIE.p, 0, 0, false); cx.restore() } });
    cx.save(); cx.translate(BX + 14, Math.round(y) + 16); cx.rotate(dead ? 1.4 : Math.max(-.45, Math.min(1.1, vy / 440))); cx.scale(2, 2);
    drawRows(cx, PLOP_SPRITE, PAL, -7, -8, false); const wf = dead ? 1 : !started ? Math.floor(t * 6) % 3 : flapT < .3 ? [0, 1, 2, 1][Math.floor(flapT / .075) % 4] : vy > 150 ? 0 : Math.floor(t * 3) % 2 ? 1 : 2; drawRows(cx, PLOP_WINGS[wf][1], { ...PAL, d: shade(PAL.G, .72) }, -6, -8 + PLOP_WINGS[wf][0], false); cx.restore();
    requestAnimationFrame(frame);
  };
  if (location.search.includes('mock')) window.__fl = { get y() { return y }, get cookies() { return cookies }, get pipes() { return pipes }, get ck() { return ck }, flap };
  live = null; requestAnimationFrame(frame);
}

// ---------- CASINO NIGHTS (days 9 + 20) ----------
const CASINO = { 9: { cap: .25, name: 'CASINO NIGHT #1', note: 'You can bet up to 25% of your money tonight.' }, 20: { cap: .5, name: 'CASINO NIGHT #2 · HIGH STAKES', note: 'High stakes: up to 50% of your money.' } };
const SLOT = [['🍒', 30, 4], ['🍋', 25, 6], ['🔔', 18, 10], ['⭐', 12, 20], ['7️⃣', 8, 40], ['🐦', 5, 100]];
const REDS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
const slotPick = () => { let r = Math.random() * 98; for (const s of SLOT) { if ((r -= s[1]) < 0) return s } return SLOT[0] };
const card = () => { const r = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][Math.floor(Math.random() * 13)], s = ['♠', '♥', '♦', '♣'][Math.floor(Math.random() * 4)]; return { r, s } };
const handVal = h => { let v = 0, a = 0; h.forEach(c => { v += c.r === 'A' ? 11 : ['J', 'Q', 'K'].includes(c.r) ? 10 : +c.r; if (c.r === 'A') a++ }); while (v > 21 && a) { v -= 10; a-- } return v };
const cardHtml = c => c ? `<div class="pcard ${c.s === '♥' || c.s === '♦' ? 'red' : ''}"><b>${c.r}</b><span>${c.s}</span></div>` : '<div class="pcard back"></div>';

async function casino(d) {
  if (played(d, me)) return casinoResults(d);
  app.innerHTML = `<h1>DAY ${d} · CASINO</h1>${hud()}<p class="sub">Shuffling…</p>`;
  let st = await DB.get('casino', d + '_' + me);
  if (!st) { const money = economy()[me].money; const budget = Math.max(5000, Math.round(money * CASINO[d].cap / 1000) * 1000); st = { budget, chips: budget, rounds: 0, log: [] }; await DB.set('casino', d + '_' + me, st) }
  let game = 'slots', bet = Math.min(5000, st.chips), busy = false, bj = null;
  const save = () => DB.set('casino', d + '_' + me, st);
  const draw = (msg = '') => {
    const net = st.chips - st.budget;
    app.innerHTML = `<h1>DAY ${d} · CASINO</h1>
    <div class="pf hud"><span>CHIPS <b>${eur(st.chips)}</b></span><span class="${net >= 0 ? 'ok' : 'no'}">${net >= 0 ? '+' : ''}${eur(net)}</span></div>
    <p class="sub" style="text-align:center">Good luck.</p>
    <div class="tabs">${[['slots', 'SLOTS'], ['roulette', 'ROULETTE'], ['bj', 'BLACKJACK']].map(([k, n]) => `<button data-g="${k}" class="${game === k ? 'sel' : ''}">${n}</button>`).join('')}</div>
    <div class="felt" id="table">${game === 'slots' ? slotsHtml() : game === 'roulette' ? rouletteHtml() : bjHtml()}</div>
    <div class="cmsg">${msg}</div>
    ${bj && game === 'bj' && !bj.done ? '' : `<div class="lbl" style="text-align:center">BET</div><div class="bets">${[1000, 5000, 10000].map(v => `<button data-b="${v}" class="${bet === v ? 'sel' : ''}" ${v > st.chips ? 'disabled' : ''}>${eur(v)}</button>`).join('')}<button data-b="all" class="${bet === st.chips ? 'sel' : ''}">ALL IN</button></div>`}
    <div style="margin-top:16px"><button class="go gold" id="cash">CASH OUT (${eur(st.chips)})</button></div>`;
    app.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { if (busy || (bj && !bj.done)) return; game = b.dataset.g; draw() });
    app.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { if (busy) return; bet = b.dataset.b === 'all' ? st.chips : Math.min(+b.dataset.b, st.chips); draw() });
    $('#cash').onclick = () => { if (busy || (bj && !bj.done)) return toast('Finish the hand first'); finish() };
    bind();
  };
  const pay = (won, stake, label) => { // won = amount returned incl. stake
    const profit = won - stake;
    st.chips += stake + profit; st.rounds++; st.log.push({ g: label, bet: stake, p: profit }); save();
    return profit;
  };
  const take = () => { if (bet <= 0 || bet > st.chips) { toast('Not enough chips'); return false } st.chips -= bet; return true };
  const slotsHtml = (r = ['🐦', '🐦', '🐦']) => `<div class="reels">${r.map(s => `<div class="reel">${s}</div>`).join('')}</div><button class="go" id="spin">SPIN ${eur(bet)}</button><p class="sub" style="color:#d7f0dc;margin-top:8px">3 of a kind: 🍒4× 🍋6× 🔔10× ⭐20× 7️⃣40× 🐦100× · any pair: money back</p>`;
  const rouletteHtml = (res) => `<div class="wheel ${res !== undefined ? (res === 0 ? 'z' : REDS.includes(res) ? 'r' : 'b') : ''}">${res ?? '?'}</div>
    <div class="rbets">${['RED', 'BLACK', 'EVEN', 'ODD'].map(k => `<button data-r="${k}">${k} ×2</button>`).join('')}</div>
    <div class="rnum"><input id="rn" inputmode="numeric" maxlength="2" placeholder="0–36"><button data-r="NUM">NUMBER ×36</button></div>`;
  const bjHtml = () => !bj ? `<p style="color:#d7f0dc;text-align:center">Beat the dealer to 21. Blackjack pays 3:2.</p><button class="go" id="deal">DEAL ${eur(bet)}</button>`
    : `<div class="hand"><span>DEALER ${bj.done ? handVal(bj.d) : ''}</span><div>${bj.d.map((c, i) => i === 1 && !bj.done ? cardHtml(null) : cardHtml(c)).join('')}</div></div>
       <div class="hand"><span>YOU ${handVal(bj.p)}</span><div>${bj.p.map(cardHtml).join('')}</div></div>
       ${bj.done ? `<button class="go" id="deal">DEAL AGAIN ${eur(bet)}</button>` : `<div class="grid2"><button class="grn" id="hit">HIT</button><button id="stand">STAND</button></div>`}`;
  const bind = () => {
    const sp = $('#spin'); if (sp) sp.onclick = () => {
      if (busy || !take()) return; busy = true; const res = [slotPick(), slotPick(), slotPick()];
      const reels = app.querySelectorAll('.reel'); let k = 0;
      const iv = setInterval(() => { reels.forEach((r, i) => { if (k < 8 + i * 5) r.textContent = SLOT[Math.floor(Math.random() * 6)][0]; else r.textContent = res[i][0] }); if (++k > 18) { clearInterval(iv); done() } }, 70);
      const done = () => { const same = res.every(s => s === res[0]), pair = !same && (res[0] === res[1] || res[1] === res[2] || res[0] === res[2]); const ret = same ? bet * res[0][2] : pair ? bet : 0; const p = pay(ret, bet, 'slots'); busy = false; if (bet > st.chips) bet = st.chips; draw(p > 0 ? `<span class="ok">WIN +${eur(p)}!</span>` : p === 0 ? 'Pair: money back.' : `<span class="no">Lost ${eur(-p)}.</span>`); $('#table').innerHTML = slotsHtml(res.map(s => s[0])); bind(); if (st.chips <= 0) setTimeout(finish, 1200) };
    };
    app.querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
      if (busy) return; const kind = b.dataset.r, n = +($('#rn')?.value || -1);
      if (kind === 'NUM' && !(n >= 0 && n <= 36 && $('#rn').value !== '')) return toast('Type a number 0–36');
      if (!take()) return; busy = true; const res = Math.floor(Math.random() * 37), wh = app.querySelector('.wheel'); let k = 0;
      const iv = setInterval(() => { wh.textContent = Math.floor(Math.random() * 37); wh.className = 'wheel'; if (++k > 16) { clearInterval(iv); fin() } }, 80);
      const fin = () => { const red = REDS.includes(res), win = kind === 'RED' ? red : kind === 'BLACK' ? res && !red : kind === 'EVEN' ? res && res % 2 === 0 : kind === 'ODD' ? res % 2 === 1 : res === n; const p = pay(win ? bet * (kind === 'NUM' ? 36 : 2) : 0, bet, 'roulette'); busy = false; if (bet > st.chips) bet = st.chips; draw(p > 0 ? `<span class="ok">${res} · WIN +${eur(p)}!</span>` : `<span class="no">${res} · lost ${eur(-p)}.</span>`); $('#table').innerHTML = rouletteHtml(res); bind(); if (st.chips <= 0) setTimeout(finish, 1200) };
    });
    const dl = $('#deal'); if (dl) dl.onclick = () => { if (!take()) return; bj = { p: [card(), card()], d: [card(), card()], stake: bet, done: false }; if (handVal(bj.p) === 21) return settle(); draw() };
    const ht = $('#hit'); if (ht) ht.onclick = () => { bj.p.push(card()); if (handVal(bj.p) > 21) return settle(); draw() };
    const sd = $('#stand'); if (sd) sd.onclick = () => { while (handVal(bj.d) < 17) bj.d.push(card()); settle() };
  };
  const settle = () => {
    bj.done = true; const pv = handVal(bj.p), dv = handVal(bj.d), nat = pv === 21 && bj.p.length === 2;
    const ret = pv > 21 ? 0 : nat && !(dv === 21 && bj.d.length === 2) ? bj.stake * 2.5 : dv > 21 || pv > dv ? bj.stake * 2 : pv === dv ? bj.stake : 0;
    const p = pay(ret, bj.stake, 'blackjack'); if (bet > st.chips) bet = st.chips;
    draw(pv > 21 ? `<span class="no">Bust. −${eur(bj.stake)}</span>` : p > 0 ? `<span class="ok">${nat ? 'BLACKJACK! ' : ''}You win +${eur(p)}!</span>` : p === 0 ? 'Push. Money back.' : `<span class="no">Dealer wins. −${eur(-p)}</span>`);
    if (st.chips <= 0) setTimeout(finish, 1500);
  };
  const finish = async () => {
    const net = st.chips - st.budget; st.final = true; await save();
    const rec = { day: d, player: me, score: net, bonus: net, budget: st.budget, chips: st.chips, rounds: st.rounds, at: Date.now() };
    await DB.set('scores', d + '_' + me, rec); S.scores = S.scores.filter(s => !(s.day === d && s.player === me)).concat(rec);
    casinoResults(d);
  };
  if (!st.started) {
    app.innerHTML = `<h1>DAY ${d} · ${CASINO[d].name}</h1>${hud()}${back}
    <div class="pf box">Real money tonight. ${CASINO[d].note}<br><br>Your chips: <b style="color:var(--gold)">${eur(st.budget)}</b>. Win more, or lose it all. Slots, roulette and blackjack.<br><br>Cash out whenever you want. Whatever you win or lose goes straight to your money, and the biggest winner tonight also takes 1st place.</div>
    <div style="margin-top:16px"><button class="go" id="go">🎰 ENTER THE CASINO</button></div>`;
    bindNav(); $('#go').onclick = async () => { st.started = true; await save(); draw() }; return;
  }
  live = null; draw();
}
function casinoResults(d) {
  const s = S.scores.find(x => x.day === d && x.player === me) || { score: 0, chips: 0, budget: 0, rounds: 0 };
  app.innerHTML = `<h1>DAY ${d} · CASHED OUT</h1>${hud()}${back}
  <div class="big" style="color:${s.score >= 0 ? 'var(--gold)' : 'var(--red)'}">${s.score >= 0 ? '+' : '−'}${eur(Math.abs(s.score))}</div>
  <p class="sub" style="text-align:center">${eur(s.budget)} in, ${eur(s.chips)} out · ${s.rounds} rounds</p>
  <div class="pf box">${s.score > 0 ? 'The dealer slides your winnings across the table without making eye contact.' : s.score < 0 ? 'The dealer takes your chips. "The house always wins."' : 'You walked out exactly even. Boring, but smart.'}</div>
  ${waBtn(`Advent Calendar · ${CASINO[d].name.split(' ·')[0]}\n${s.score >= 0 ? 'Won' : 'Lost'} ${eur(Math.abs(s.score))} 🎰`)}
  ${dayBoard(d)}`;
  bindNav(); live = () => casinoResults(d);
}

// ---------- DAY 3: survive a day in the USSR ----------
// Each event: time, text, choices [label, effect fn(r) -> {r: rubles, s: suspicion, f: food, txt, item}]
const USSR_EVENTS = [
  { t: 'The bread line', x: 'The bakery opens at 7. The queue already goes around the block twice.', c: [
    ['Wait 3 hours', () => ({ f: 1, r: -1, txt: 'Three hours later: one loaf. It is slightly warm. You cry a little.' })],
    ['Claim you\'re a war hero\'s grandchild', q => q() < .5 ? { f: 1, s: 15, txt: 'It works. An old lady glares at you the entire time.' } : { s: 30, txt: 'The war hero is standing behind you. He is not your grandfather.' }],
    ['Go home hungry', () => ({ txt: 'Your stomach makes a noise that sounds like a protest. Careful.' })]] },
  { t: 'A man in a long coat', x: '"Psst. Western jeans. Real denim. 8 rubles."', c: [
    ['Buy the jeans (8 ₽)', () => ({ r: -8, item: 'jeans', txt: 'They are two sizes too big. You have never been happier.' })],
    ['Report him', () => ({ r: 5, s: -10, txt: 'You get a 5 ruble reward and a pat on the back. It feels weird.' })],
    ['Walk away', () => ({ txt: 'He disappears into the snow like he was never there.' })]] },
  { t: 'Knock knock', x: 'Your neighbour: "Comrade, I heard music from your flat. Was that… ABBA?"', c: [
    ['"No. It was the national anthem."', () => ({ s: 10, txt: 'She hums "Dancing Queen" while walking away. She knows.' })],
    ['Give her bread to forget it', f => ({ f: -1, s: -15, txt: 'She takes the bread. "What music?" she says.' })],
    ['Invite her in to listen', q => q() < .5 ? { r: 3, s: 20, txt: 'She pays 3 rubles for a cassette copy. Now you\'re both criminals.' } : { s: 35, txt: 'She was wearing a wire. Of course she was.' }]] },
  { t: 'Form 27-B', x: 'To get Form 27-A you need Form 27-B. To get Form 27-B you need Form 27-A.', c: [
    ['Fill in both forms', () => ({ r: -2, txt: 'This takes your whole lunch break and some of your soul. Lost wages: 2 ₽.' })],
    ['Bribe the clerk (3 ₽)', q => q() < .6 ? { r: -3, txt: 'The clerk stamps everything without looking up. Beautiful.' } : { r: -3, s: 20, txt: 'The clerk takes the money AND writes your name down.' }],
    ['Forge it', q => q() < .4 ? { r: 4, txt: 'Flawless. You leave early and sell your forging skills for 4 ₽.' } : { s: 35, txt: 'You spelled "Republic" wrong.' }]] },
  { t: 'The factory quota', x: 'Quota: 400 tractors. You built 12. Your boss wants the report.', c: [
    ['Report 400', () => ({ r: 5, s: 20, txt: 'Bonus of 5 ₽. Someone will count the tractors one day.' })],
    ['Report 12 honestly', () => ({ r: -3, s: -5, txt: 'Your pay is cut, but your conscience is clean. Your stomach is not.' })],
    ['Report 4,000', q => q() < .5 ? { r: 15, txt: 'You get a medal and 15 ₽. They put your face on a poster.' } : { s: 40, txt: 'Nobody believes 4,000. Not even the poster people.' }]] },
  { t: 'The tram inspector', x: 'You have no ticket. The inspector is getting closer.', c: [
    ['Pay the fine (3 ₽)', () => ({ r: -3, txt: 'Expensive, but at least nobody wrote anything down.' })],
    ['Run', q => q() < .5 ? { txt: 'You jump off at the next stop and slide on the ice like a hero.' } : { r: -3, s: 20, txt: 'You slip on the ice. He catches you. Fine AND a report.' }],
    ['Show an old ticket very confidently', q => q() < .35 ? { txt: 'He nods. Confidence is everything.' } : { r: -5, s: 10, txt: 'It is from 1971. Double fine.' }]] },
  { t: 'The shop', x: 'The shop has one product today: beetroot.', c: [
    ['Buy beetroot (1 ₽)', () => ({ r: -1, f: 1, txt: 'Beetroot again. Your hands are purple forever.' })],
    ['Ask if there\'s anything else', () => ({ s: 10, txt: '"Complaining, comrade?" the shopkeeper asks. You leave.' })],
    ['Trade your jeans for sausage', (q, st) => st.items.includes('jeans') ? { f: 2, item: '-jeans', txt: 'Two sausages! A feast!' } : { s: 5, txt: 'You have no jeans to trade. The shopkeeper finds this suspicious.' }]] },
  { t: 'Foreign radio', x: 'Late at night, your radio picks up a Western station.', c: [
    ['Listen under a blanket', () => ({ r: 3, s: 15, txt: 'You hear the football results and sell the news to your coworkers for 3 ₽.' })],
    ['Switch to state radio', () => ({ txt: 'A 4-hour speech about grain. You fall asleep.' })],
    ['Throw the radio out of the window', () => ({ r: -4, s: -10, txt: 'Very loyal. You now owe the state one radio (4 ₽).' })]] },
  { t: 'The party meeting', x: 'The speech has ended. Everyone is clapping. Nobody wants to stop first.', c: [
    ['Keep clapping', () => ({ s: -10, txt: 'Twelve minutes later your hands are numb, but you are a model citizen.' })],
    ['Stop clapping first', () => ({ s: 30, txt: 'Every head in the room turns to look at you.' })],
    ['Fall asleep', q => q() < .5 ? { txt: 'Nobody notices. Everyone is also asleep.' } : { s: 20, txt: 'You snore during the national anthem.' }]] },
  { t: 'A letter from abroad', x: 'A letter from your cousin in the West. It feels thick.', c: [
    ['Open it', () => ({ r: 6, s: 20, txt: 'Inside: 6 rubles and a photo of a supermarket. You stare at it for an hour.' })],
    ['Burn it', () => ({ s: -10, txt: 'You never find out what was inside. It haunts you.' })],
    ['Hand it to the authorities', () => ({ s: -20, txt: 'Very loyal. Your cousin will never forgive you.' })]] },
  { t: 'The lottery stand', x: 'State lottery! Win a fridge! (The fridge has been "coming soon" since 1968.)', c: [
    ['Buy a ticket (1 ₽)', q => q() < .15 ? { r: 19, txt: 'YOU WON 20 ₽! The fridge is still coming soon.' } : { r: -1, txt: 'Nothing. The man behind you also won nothing. Equality.' }],
    ['Buy five tickets (5 ₽)', q => q() < .5 ? { r: 7, txt: 'One ticket wins 12 ₽! Profit!' } : { r: -5, txt: 'Five tickets, five losses.' }],
    ['Don\'t gamble', () => ({ txt: 'Wise. Boring, but wise.' })]] },
  { t: 'A pigeon on the windowsill', x: 'A fat pigeon stares at you. It has a tiny red hat.', c: [
    ['Feed it bread', () => ({ f: -1, s: -5, txt: 'The pigeon nods respectfully. You feel protected.' })],
    ['Train it as a spy pigeon', q => q() < .5 ? { r: 4, txt: 'It comes back with 4 rubles. You don\'t ask where from.' } : { s: 15, txt: 'It flies straight to the police station.' }],
    ['Ignore it', () => ({ txt: 'It keeps staring. All night.' })]] },
  { t: 'Uncle at dinner', x: 'Your uncle starts telling a political joke. Very loudly.', c: [
    ['Laugh', () => ({ s: 15, txt: 'It was a very good joke. The walls are thin.' })],
    ['Change the topic to the weather', () => ({ txt: '"Cold today." "Yes." "Very cold." Peace returns.' })],
    ['Tell an even better joke', q => q() < .5 ? { r: 2, s: 10, txt: 'Uncle laughs so hard he gives you 2 ₽.' } : { s: 30, txt: 'Grandma reports you. Grandma!' }]] }
];
const KEY15 = () => 'adv_ussr_' + P + me;
async function day15() {
  if (played(3, me)) return ussrResults();
  app.innerHTML = `<h1>DAY 3 · SURVIVE THE USSR</h1>${hud()}<p class="sub">Printing your papers…</p>`;
  const seed = await daySeed(3), r = rng(seed), evs = shuffled(r, USSR_EVENTS.map((_, i) => i)).slice(0, 8);
  let st = ls.get(KEY15());
  if (!st || st.seed !== seed) st = { seed, i: 0, r: 10, s: 0, f: 1, items: [], log: [], started: false };
  if (!st.started) {
    app.innerHTML = `<h1>DAY 3 · SURVIVE THE USSR</h1>${hud()}${back}
    <div class="poster-ussr"><b>☆ ONE DAY ☆</b><span>in the life of comrade ${esc(me)}</span></div>
    <div class="pf box">You wake up in 1979 with <b>10 rubles</b>, one loaf of bread and a neighbour who listens through the wall.<br><br>Make 8 choices. Keep <b>rubles</b> and <b>food</b> high and <b>suspicion</b> low. If suspicion hits 100, you're sent to work on a potato farm.<br><br>Today's events are random, so nobody knows what's coming.</div>
    <div style="margin-top:16px"><button class="go" id="go">☭ START THE DAY</button></div>`;
    bindNav(); $('#go').onclick = () => { st.started = true; ls.set(KEY15(), st); day15() }; return;
  }
  const times = ['06:00', '07:30', '09:00', '11:00', '13:00', '15:30', '18:00', '21:00'];
  const show = (res) => {
    if (st.s >= 100 || st.i >= 8) return ussrEnd(st);
    const e = USSR_EVENTS[evs[st.i]];
    app.innerHTML = `<h1>DAY 3 · ${times[st.i]}</h1>
    <div class="pf hud"><span>₽ <b>${st.r}</b></span><span>🍞 <b>${st.f}</b></span><span>👁 <b style="color:${st.s >= 60 ? 'var(--red)' : 'var(--gold)'}">${st.s}</b></span></div>
    <div class="susbar"><i style="width:${Math.min(100, st.s)}%"></i></div>
    ${res ? `<div class="pf box ussr-res">${esc(res)}</div>` : ''}
    <div class="ussr-card"><div class="ussr-t">${esc(e.t)}</div><p>${esc(e.x)}</p></div>
    <div class="ussr-c">${e.c.map((c, k) => `<button data-k="${k}">${esc(c[0])}</button>`).join('')}</div>
    <p class="sub" style="text-align:center;margin-top:10px">Event ${st.i + 1} of 8${st.items.includes('jeans') ? ' · 👖 you own jeans' : ''}</p>`;
    app.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
      const k = +b.dataset.k, q = rng(seed + evs[st.i] * 31 + k * 7 + 1), out = e.c[k][1](q, st);
      st.r = Math.max(0, st.r + (out.r || 0)); st.s = Math.max(0, st.s + (out.s || 0)); st.f = Math.max(0, st.f + (out.f || 0));
      if (out.item) { if (out.item[0] === '-') st.items = st.items.filter(x => x !== out.item.slice(1)); else st.items.push(out.item) }
      st.log.push({ e: e.t, c: e.c[k][0] }); st.i++; ls.set(KEY15(), st); show(out.txt);
    });
  };
  live = null; show();
}
async function ussrEnd(st) {
  const farm = st.s >= 100, fainted = !farm && st.f <= 0;
  const score = farm ? 0 : st.r * 10 + st.f * 50 + Math.max(0, 100 - st.s) * 3 + (fainted ? 0 : 200);
  const rec = { day: 3, player: me, score, rubles: st.r, susp: st.s, food: st.f, end: farm ? 'farm' : fainted ? 'fainted' : 'survived', at: Date.now() };
  await DB.set('scores', '3_' + me, rec); S.scores = S.scores.filter(s => !(s.day === 3 && s.player === me)).concat(rec);
  ussrResults();
}
function ussrResults() {
  const s = S.scores.find(x => x.day === 3 && x.player === me) || { score: 0, end: 'survived', rubles: 0, food: 0, susp: 0 };
  const head = { farm: 'SENT TO THE POTATO FARM', fainted: 'YOU FAINTED FROM HUNGER', survived: 'YOU SURVIVED THE DAY' }[s.end];
  const txt = { farm: 'A black car pulls up. You spend the next 10 years becoming very, very good at potatoes.', fainted: 'You survived the authorities, but not the beetroot shortage. You wake up in a hospital. They serve beetroot.', survived: 'You lie in bed. Somewhere, a neighbour is listening. Tomorrow, you will queue for bread again.' }[s.end];
  app.innerHTML = `<h1>${head}</h1>${hud()}${back}<div class="big">${s.score}</div><p class="sub" style="text-align:center">₽ ${s.rubles} · 🍞 ${s.food} · 👁 ${s.susp}</p>
  <div class="pf box">${txt}</div>
  ${waBtn(`Advent Calendar · Day 3 Survive the USSR\n${s.end === 'farm' ? 'Sent to the potato farm 🥔' : s.end === 'fainted' ? 'Fainted from hunger 🍞' : 'Survived ☆'} · ${s.score} pts`)}
  <p class="sub" style="text-align:center;margin-top:10px">Score: 10 per ruble, 50 per food, 3 per point of suspicion under 100, +200 for surviving. The potato farm scores 0.</p>
  ${dayBoard(3)}`;
  bindNav(); live = ussrResults;
}

// ---------- DAY 7: design your dictator ----------
const DIC = {
  hat: ['Peaked cap', 'Fur ushanka', 'Crown', 'Beret', 'Giant feather hat', 'None'],
  stache: ['Walrus', 'Handlebar', 'Big beard', 'Pencil', 'None'],
  uni: [['Olive', '#5b6b3a'], ['Navy', '#2a3a6b'], ['White', '#e9e4d8'], ['Black', '#2b2b35'], ['Pink', '#e88bb5'], ['Gold', '#c9a23a']],
  sash: [['None'], ['Red', '#c8323f'], ['Blue', '#3e6be0'], ['Gold', '#ffd84d'], ['Rainbow']],
  extra: ['None', 'Shades', 'Monocle', 'Pipe'],
  t1: ['Supreme', 'Eternal', 'Glorious', 'Beloved', 'Invincible', 'Almighty', 'Infallible', 'Benevolent'],
  t2: ['Generalissimo', 'Chairman', 'Field Marshal', 'Grand Leader', 'Emperor', 'Comrade-in-Chief', 'Supreme Commander', 'President-for-Life'],
  t3: ['Father of the People', 'Conqueror of the Snow', 'Protector of the Motherland', 'Ruler of All Pigeons', 'Victor of Every War', 'Defender of the Revolution', 'Lord of the Seven Seas', 'Sun of the Nation'],
  animal: ['Pigeon', 'Angry goose', 'Hamster', 'Bear in a scarf', 'Capybara', 'Raccoon', 'Moose', 'Axolotl'],
  law: ['Mondays are illegal', 'Everyone must clap at all times', 'Pigeons can vote', 'Homework is treason', 'Mandatory naps at 15:00', 'Only one sock allowed per person', 'Arthur is banned from all buildings', 'Pineapple on pizza is a crime'],
  a1: ['Oh glorious land of snow and toast', 'We march at dawn, but only after brunch', 'Our leader\'s hat is very tall', 'Rise, comrades, rise (but slowly)'],
  a2: ['Our pigeons fly the highest of them all', 'Our borders end exactly at the mall', 'We fear no one except our grandmothers', 'Our bread lines are the longest in the world'],
  a3: ['Forever free! (terms and conditions apply)', 'Long live the snack! Long live the leader!', 'And that is all. Please go home now.', 'Glory! Glory! Group chat glory!']
};
const DIC_DEF = { hat: 0, stache: 0, uni: 0, sash: 1, extra: 0, medals: 5, t1: 0, t2: 0, t3: 0, animal: 0, law: 0, a1: 0, a2: 0, a3: 0, country: '', custom: '' };
function dictatorSvg(dc, av, cls = 'av') {
  dc = { ...DIC_DEF, ...(dc || {}) };
  const base = avatar({ ...(av || DEFAULT_AV), a: 0, o: 0, pr: 0 }, cls), R = [], px = (x, y, f, w = 1, h = 1) => R.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`);
  const u = DIC.uni[dc.uni][1], u2 = shade(u, .75), gold = '#ffd84d', hc = HAIRC[(av || DEFAULT_AV).hc] || '#5b3a24', dk = '#231f24';
  // uniform
  px(8, 22, u, 16, 1); px(6, 23, u, 20, 1); px(5, 24, u, 22, 1); px(4, 25, u, 24, 7); px(7, 25, u2, 1, 7); px(24, 25, u2, 1, 7);
  px(12, 21, u2, 8, 2); px(14, 22, u2, 4, 1); [25, 27, 29].forEach(y => px(16, y, gold));
  px(4, 23, gold, 4, 2); px(24, 23, gold, 4, 2); [5, 7].forEach(x => px(x, 25, gold, 1, 2)); [24, 26].forEach(x => px(x, 25, gold, 1, 2));
  // sash
  if (dc.sash) { const cols = dc.sash === 4 ? ['#ff5a6e', '#ffd84d', '#3cc46b', '#4f7ff0', '#9b6cf0'] : [DIC.sash[dc.sash][1]]; for (let i = 0; i < 9; i++) px(17 + i, 23 + i, cols[i % cols.length], 2, 1) }
  // medals
  const mc = ['#ffd84d', '#cfd6e4', '#c8812f', '#ff5a6e', '#4f7ff0']; for (let m = 0; m < dc.medals; m++) { const x = 8 + (m % 6) * 1.2, y = 26 + Math.floor(m / 6) * 2.5; px(x, y - 1, '#c8323f', 1, 1); px(x, y, mc[m % 5], 1, 1.3) }
  // moustache / beard
  if (dc.stache === 0) { px(12, 15, hc, 8, 2); px(11, 16, hc, 1, 2); px(20, 16, hc, 1, 2) }
  if (dc.stache === 1) { px(13, 15, hc, 6, 1); px(11, 14, hc, 2, 1); px(19, 14, hc, 2, 1); px(10, 13, hc); px(21, 13, hc) }
  if (dc.stache === 2) { px(11, 15, hc, 10, 2); px(10, 16, hc, 12, 3); px(11, 19, hc, 10, 2); px(13, 21, hc, 6, 1); px(14, 17, '#b8485a', 4, 1) }
  if (dc.stache === 3) px(13, 15, hc, 6, 1);
  // hats
  if (dc.hat === 0) { px(8, 4, u, 16, 3); px(6, 2, u, 20, 3); px(7, 1, u, 18, 1); px(8, 7, dk, 16, 1); px(6, 8, dk, 12, 1); px(14, 3, gold, 4, 2); px(15, 2, '#c8323f', 2, 1) }
  if (dc.hat === 1) { const f1 = '#9a8a7a', f2 = '#7a6a5c'; px(8, 0, f1, 16, 2); px(6, 2, f1, 20, 6); for (let x = 7; x < 25; x += 2) { px(x, 1, f2); px(x + 1, 4, f2); px(x, 6, f2) } px(4, 7, f1, 4, 9); px(24, 7, f1, 4, 9); px(5, 9, f2, 2, 5); px(25, 9, f2, 2, 5); px(14, 3, '#c8323f', 4, 3); px(15, 4, gold, 2, 1) }
  if (dc.hat === 2) { px(9, 3, gold, 14, 4); [9, 12, 15, 18, 21].forEach(x => px(x, 0, gold, 2, 3)); [10, 16, 22].forEach(x => px(x, 4, '#c8323f')); px(13, 4, '#4f7ff0'); px(19, 4, '#3cc46b') }
  if (dc.hat === 3) { px(8, 3, '#c8323f', 15, 4); px(10, 2, '#c8323f', 12, 1); px(20, 1, '#c8323f', 2, 2); px(8, 6, '#8e2430', 16, 1); px(11, 4, gold, 2, 2) }
  if (dc.hat === 4) { px(7, 3, '#2b2b35', 18, 4); px(5, 6, '#2b2b35', 22, 2); px(20, 0, '#ff9fcf', 3, 4); px(22, -2, '#ff9fcf', 3, 4); px(24, -3, '#ffd84d', 2, 3); px(8, 6, gold, 16, 1) }
  // extras
  if (dc.extra === 1) { [11, 17].forEach(x => px(x, 11, dk, 4, 3)); px(15, 11, dk, 2, 1); px(12, 11, '#ffffff66') }
  if (dc.extra === 2) { px(17, 11, gold, 4, 1); px(17, 14, gold, 4, 1); px(17, 11, gold, 1, 4); px(20, 11, gold, 1, 4); px(20, 15, gold, 1, 6) }
  if (dc.extra === 3) { px(18, 17, '#6b4226', 5, 1); px(22, 15, '#6b4226', 2, 3); px(22, 14, '#9aa3bd', 2, 1); px(23, 12, '#ffffff55', 1, 2) }
  return base.replace('</svg>', R.join('') + '</svg>');
}
const dicTitle = (dc, who) => `${DIC.t1[dc.t1]} ${DIC.t2[dc.t2]} ${esc(who)}, ${DIC.t3[dc.t3]}`;
const dicCountry = dc => esc(dc.country || 'The People\'s Republic of Nowhere');
const posterHtml = (s) => { const dc = { ...DIC_DEF, ...s.dict }; return `<div class="dposter">
  <div class="dp-top">☆ ${dicCountry(dc).toUpperCase()} ☆</div>${dictatorSvg(dc, S.players[s.player]?.avatar, 'dp-av')}
  <div class="dp-name">${dicTitle(dc, s.player)}</div>
  <div class="dp-row"><b>National animal</b> ${esc(DIC.animal[dc.animal])}</div>
  <div class="dp-row"><b>First law</b> ${esc(dc.custom || DIC.law[dc.law])}</div>
  </div>` };

function day16() {
  const mine = S.scores.find(s => s.day === 7 && s.player === me);
  if (mine) return dicVote();
  const av = S.players[me]?.avatar; let dc = { ...DIC_DEF, ...(ls.get('adv_dic_' + P + me) || {}) };
  const row = (k, label, n) => `<div class="trait"><button data-k="${k}" data-v="-1">◀</button><span><i>${label}</i>${n}</span><button data-k="${k}" data-v="1">▶</button></div>`;
  const draw = () => {
    ls.set('adv_dic_' + P + me, dc);
    app.innerHTML = `<h1>DAY 7 · DESIGN YOUR DICTATOR</h1>${hud()}${back}
    <p class="sub">Build your regime. Choose wisely.</p>
    <div class="maker"><div class="pf" style="width:170px">${dictatorSvg(dc, av)}</div><div>
      ${row('hat', 'HAT', DIC.hat[dc.hat])}${row('stache', 'FACIAL HAIR', DIC.stache[dc.stache])}${row('uni', 'UNIFORM', DIC.uni[dc.uni][0])}
      ${row('sash', 'SASH', DIC.sash[dc.sash][0])}${row('medals', 'MEDALS', dc.medals)}${row('extra', 'EXTRA', DIC.extra[dc.extra])}</div></div>
    <h2>YOUR TITLE</h2><div class="pf box">${row('t1', 'PART 1', DIC.t1[dc.t1])}${row('t2', 'PART 2', DIC.t2[dc.t2])}${row('t3', 'PART 3', DIC.t3[dc.t3])}
      <p style="text-align:center;margin:10px 0 0"><b>${dicTitle(dc, me)}</b></p></div>
    <h2>YOUR COUNTRY</h2><input id="cn" maxlength="34" placeholder="e.g. PIGEONIA" value="${esc(dc.country)}" style="text-transform:none;letter-spacing:1px;font-size:22px">
    <div class="pf box" style="margin-top:14px">${row('animal', 'NATIONAL ANIMAL', DIC.animal[dc.animal])}${row('law', 'FIRST LAW', DIC.law[dc.law])}
      <input id="cl" maxlength="60" placeholder="…or write your own law" value="${esc(dc.custom)}" style="text-transform:none;letter-spacing:0;font-size:18px;margin-top:8px"></div>
    <div style="margin-top:16px"><button class="go" id="done">☆ DECLARE MY REGIME</button></div>
    <p class="sub" style="text-align:center;margin-top:8px">Once all 4 regimes exist, you vote for the one you'd defect to. Most votes wins.</p>`;
    bindNav();
    app.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k, n = k === 'medals' ? 13 : DIC[k].length; dc[k] = (dc[k] + +b.dataset.v + n) % n; dc.country = $('#cn').value; dc.custom = $('#cl').value; const y = scrollY; draw(); scrollTo(0, y) });
    $('#cn').oninput = e => { dc.country = e.target.value; ls.set('adv_dic_' + P + me, dc) };
    $('#cl').oninput = e => { dc.custom = e.target.value; ls.set('adv_dic_' + P + me, dc) };
    $('#done').onclick = async () => { dc.country = $('#cn').value.trim(); dc.custom = $('#cl').value.trim(); if (!dc.country) return toast('Name your country first'); const rec = { day: 7, player: me, score: 0, dict: dc, at: Date.now() }; await DB.set('scores', '7_' + me, rec); S.scores = S.scores.filter(s => !(s.day === 7 && s.player === me)).concat(rec); deriveScores(); dicVote() };
  };
  live = null; draw();
}
function dicVote() {
  const all = S.scores.filter(s => s.day === 7), mine = all.find(s => s.player === me), ready = PLAYERS.every(p => all.some(s => s.player === p));
  const votes = p => all.filter(s => s.vote === p).length;
  app.innerHTML = `<h1>DAY 7 · THE REGIMES</h1>${hud()}${back}
  ${posterHtml(mine)}
  ${waBtn(`Advent Calendar · Day 16\nI am now the ${DIC.t1[mine.dict.t1]} ${DIC.t2[mine.dict.t2]} ${me} ${DIC.t3[mine.dict.t3]}, ruler of ${mine.dict.country} 🎖️\nFirst law: ${mine.dict.custom || DIC.law[mine.dict.law]}`)}
  <h2>${ready ? (mine.vote ? 'YOU DEFECTED TO…' : 'WHOSE REGIME WOULD YOU DEFECT TO?') : 'WAITING FOR THE OTHER REGIMES'}</h2>
  ${!ready ? `<div class="pf box">${PLAYERS.map(p => `<div class="row"><span>${esc(p)}</span><b>${all.some(s => s.player === p) ? '<span class="ok">✓ declared</span>' : '…'}</b></div>`).join('')}<p class="sub" style="margin:10px 0 0">Voting opens once all 4 regimes are declared.</p></div>` :
      `<div class="dgrid">${all.filter(s => s.player !== me).map(s => `<div>${posterHtml(s)}${mine.vote ? (mine.vote === s.player ? '<p class="tag" style="text-align:center">★ YOUR VOTE</p>' : '') : `<button class="go grn" data-vote="${esc(s.player)}">DEFECT HERE</button>`}${dayDone(7) && all.every(x => x.vote) ? `<p style="text-align:center">${votes(s.player)} vote${votes(s.player) === 1 ? '' : 's'}</p>` : ''}</div>`).join('')}</div>`}
  ${dayBoard(7)}`;
  bindNav();
  app.querySelectorAll('[data-vote]').forEach(b => b.onclick = async () => { const v = b.dataset.vote; await DB.set('scores', '7_' + me, { vote: v }); mine.vote = v; deriveScores(); toast('You defected to ' + v); dicVote() });
  live = dicVote;
}
function deriveScores() { S.scores.forEach(s => { if (s.day === 7) s.score = S.scores.filter(x => x.day === 7 && x.vote === s.player).length * 100; if (s.day === 11) s.score = tribScore(s.player); if (s.day === 4) s.score = goatScore(s.player); if (s.day === 13) s.score = gtVotes(s.player) * 100; if (s.day === 15) { const R = warAll(); s.score = R ? R.pts[s.player] : 0 } if (s.day === 16) s.score = bbScore(s.player); if (s.day === 21) s.score = carScore(s.player); if (s.day === 19) { const H = heistResolve(); s.score = H ? Math.round(H.pay[s.player] / 100) : 0 } if (s.day === 23) s.score = (S.scores.find(x => x.day === 23 && x.player === s.to)?.rated || 0) * 100; if (s.day === 17) s.score = stDone() ? Math.round(stRaised(s.player) / 100) : 0 }) }

// ---------- DAY 11: the tribunal ----------
const CHARGES = [
  ['crime', 'You left Arthur behind.'],
  ['crime', 'You read the group chat and didn\'t reply for 3 days.'],
  ['crime', 'You said you were coming zur zweiten Stunde.'],
  ['crime', 'You only had Lightning.']
];
const SENTENCES = ["Pay for everyone's drinks", '€5,000 fine', 'Prison for 1 day (banned tomorrow)', 'Ikkimel on repeat, forever', 'Banned from the group chat for 24h', 'Reply to all the reels', 'Sent to the gulag', 'Community service: feeding pigeons'];
const FINE = 1, PRISON = 2, FINE_AMT = 5000, BAIL = 10000, JAIL_DAY = 12;
// the jury's sentence for p (index), once all 4 juries are in and p was found guilty; otherwise null
const sentenceOf = p => { const all = S.scores.filter(x => x.day === 11); if (all.length < 4 || !all.every(x => x.jury)) return null; const js = all.filter(x => x.player !== p), g = js.filter(x => x.jury[p]?.v === 'g'); if (g.length < 2) return null; const ss = g.map(x => x.jury[p].s); return ss.reduce((b, x) => ss.filter(y => y === x).length > ss.filter(y => y === b).length ? x : b, ss[0]) };
const bailRaised = p => Object.entries(S.bail[p] || {}).filter(([k]) => k.startsWith('c_')).reduce((a, [, v]) => a + (+v || 0), 0);
const inPrison = p => sentenceOf(p) === PRISON && bailRaised(p) < BAIL && (DEV || todayNum() <= JAIL_DAY);
const TRIB_SECS = 30, KEY11 = () => 'adv_trib_' + P + me;
const tribScore = p => { const jurors = S.scores.filter(x => x.day === 11 && x.jury && x.player !== p), ng = jurors.filter(x => x.jury[p]?.v === 'ng').length; return ng * 100 + (jurors.length === 3 && ng === 3 ? 50 : 0) };
const jailed = inPrison;
async function tribCharges() { const seed = await daySeed(11), order = shuffled(rng(seed), CHARGES); const m = {}; PLAYERS.forEach((p, i) => m[p] = order[i]); return m }

async function day11() {
  app.innerHTML = `<h1>DAY 11 · THE TRIBUNAL</h1>${hud()}<p class="sub">The court is assembling…</p>`;
  const charges = await tribCharges(), mine = S.scores.find(s => s.day === 11 && s.player === me);
  if (!mine) return tribDefend(charges[me]);
  const all = S.scores.filter(s => s.day === 11);
  if (!PLAYERS.every(p => all.some(s => s.player === p))) return tribWait(mine);
  if (!mine.jury) return tribJury(charges);
  tribVerdict(charges);
}
function chargeCard(c, who) { const take = c[0] === 'take'; return `<div class="court"><div class="court-h">${take ? '⚖ THE TAKE TO DEFEND' : '⚖ THE CHARGE'}${who ? ` · ${esc(who.toUpperCase())}` : ''}</div><p>${esc(c[1])}</p></div>` }
function tribDefend(c) {
  const st = ls.get(KEY11()) || {};
  if (!st.t0) {
    app.innerHTML = `<h1>DAY 11 · THE TRIBUNAL</h1>${hud()}${back}
    <div class="pf box">Each of you is accused of a crime. Who gets which charge is random.<br><br>You get <b>${TRIB_SECS} seconds</b> to write your defence. When time's up, whatever you've written goes to the jury.<br><br>Then the other 3 vote <b>guilty or not guilty</b>, pick your sentence and leave a comment. Every not-guilty vote is 100 points.<br><br>If at least 2 find you guilty, the jury's most popular sentence applies.</div>
    <div style="margin-top:16px"><button class="go" id="go">⚖ ENTER THE COURTROOM</button></div><p class="sub" style="text-align:center;margin-top:8px">The timer starts as soon as you tap.</p>`;
    bindNav(); $('#go').onclick = () => { st.t0 = Date.now(); st.txt = ''; ls.set(KEY11(), st); tribDefend(c) }; return;
  }
  app.innerHTML = `<h1>DAY 11 · YOUR DEFENCE</h1>${chargeCard(c)}
  <div class="trib-timer"><b id="tt">${TRIB_SECS}</b><span>seconds</span></div>
  <textarea id="def" maxlength="400" placeholder="Your Honour, I can explain…">${esc(st.txt || '')}</textarea>
  <button class="go" id="send">SUBMIT DEFENCE</button>`;
  const ta = $('#def'); ta.focus(); let sent = false;
  ta.oninput = () => { st.txt = ta.value; ls.set(KEY11(), st) };
  const send = async () => {
    if (sent) return; sent = true; clearInterval(iv);
    const txt = (ta.value || st.txt || '').trim() || '…the defendant stayed silent.';
    const rec = { day: 11, player: me, score: 0, charge: c[1], kind: c[0], defence: txt, at: Date.now() };
    await DB.set('scores', '11_' + me, rec); S.scores = S.scores.filter(s => !(s.day === 11 && s.player === me)).concat(rec); deriveScores(); day11();
  };
  const iv = setInterval(() => { const left = Math.max(0, TRIB_SECS - Math.floor((Date.now() - st.t0) / 1000)), el = $('#tt'); if (!el) return clearInterval(iv); el.textContent = left; el.parentElement.classList.toggle('low', left <= 10); if (left <= 0) send() }, 250);
  $('#send').onclick = send; live = null;
}
function tribWait(mine) {
  const all = S.scores.filter(s => s.day === 11);
  app.innerHTML = `<h1>DAY 11 · DEFENCE FILED</h1>${hud()}${back}${chargeCard([mine.kind, mine.charge])}
  <div class="pf box"><b class="tag">YOUR DEFENCE</b><br>${esc(mine.defence)}</div>
  <h2>WAITING FOR THE OTHER DEFENDANTS</h2><div class="pf box">${PLAYERS.map(p => `<div class="row"><span>${esc(p)}</span><b>${all.some(s => s.player === p) ? '<span class="ok">✓ filed</span>' : '…'}</b></div>`).join('')}<p class="sub" style="margin:10px 0 0">The jury opens once all 4 have defended themselves.</p></div>`;
  bindNav(); live = day11;
}
function tribJury(charges) {
  const others = S.scores.filter(s => s.day === 11 && s.player !== me), votes = {};
  const draw = () => {
    app.innerHTML = `<h1>DAY 11 · YOU ARE THE JURY</h1>${hud()}${back}<p class="sub">Judge the other three. Be fair. Or don't.</p>
    ${others.map(s => { const v = votes[s.player] || {}, take = s.kind === 'take'; return `<div class="pf box jcase">${chargeCard([s.kind, s.charge], s.player)}
      <div class="jdef">"${esc(s.defence)}"</div>
      <div class="grid2"><button data-p="${esc(s.player)}" data-v="ng" class="${v.v === 'ng' ? 'sel' : ''}">${take ? 'CONVINCED' : 'NOT GUILTY'}</button><button data-p="${esc(s.player)}" data-v="g" class="${v.v === 'g' ? 'sel' : ''}">${take ? 'NOT CONVINCED' : 'GUILTY'}</button></div>
      ${v.v === 'g' ? `<div class="lbl">SENTENCE</div><div class="sents">${SENTENCES.map((x, i) => `<button data-p="${esc(s.player)}" data-s="${i}" class="${v.s === i ? 'sel' : ''}">${esc(x)}</button>`).join('')}</div>` : ''}
      <input data-c="${esc(s.player)}" maxlength="80" placeholder="Hate on them (optional)" value="${esc(v.c || '')}"></div>` }).join('')}
    <div class="err" id="je"></div><button class="go" id="jgo">DELIVER VERDICTS</button>`;
    bindNav();
    app.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { const p = b.dataset.p; votes[p] = { ...(votes[p] || {}), v: b.dataset.v }; if (b.dataset.v === 'ng') delete votes[p].s; keep() });
    app.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { votes[b.dataset.p].s = +b.dataset.s; keep() });
    app.querySelectorAll('[data-c]').forEach(i => i.oninput = () => { votes[i.dataset.c] = { ...(votes[i.dataset.c] || {}), c: i.value } });
    $('#jgo').onclick = async () => {
      for (const s of others) { const v = votes[s.player]; if (!v?.v) return $('#je').textContent = `Decide on ${s.player} first.`; if (v.v === 'g' && v.s === undefined) return $('#je').textContent = `Pick a sentence for ${s.player}.` }
      const jury = {}; others.forEach(s => jury[s.player] = { v: votes[s.player].v, s: votes[s.player].s ?? null, c: (votes[s.player].c || '').trim() });
      await DB.set('scores', '11_' + me, { jury }); S.scores.find(s => s.day === 11 && s.player === me).jury = jury; deriveScores(); day11();
    };
  };
  const keep = () => { const y = scrollY; draw(); scrollTo(0, y) };
  live = null; draw();
}
function tribVerdict(charges) {
  const all = S.scores.filter(s => s.day === 11), done = all.length === 4 && all.every(s => s.jury);
  if (!done) {
    app.innerHTML = `<h1>DAY 11 · THE JURY IS OUT</h1>${hud()}${back}<div class="pf box">Your verdicts are in. Waiting for the rest of the jury…</div>
    <div class="pf box" style="margin-top:12px">${PLAYERS.map(p => `<div class="row"><span>${esc(p)}</span><b>${all.find(s => s.player === p)?.jury ? '<span class="ok">✓ voted</span>' : '…'}</b></div>`).join('')}</div>`;
    bindNav(); live = day11; return;
  }
  const mineS = tribScore(me);
  app.innerHTML = `<h1>DAY 11 · THE VERDICTS</h1>${hud()}${back}
  ${PLAYERS.map(p => {
    const d = all.find(s => s.player === p), jurors = all.filter(s => s.player !== p), ng = jurors.filter(j => j.jury[p].v === 'ng').length;
    const sents = jurors.filter(j => j.jury[p].v === 'g').map(j => j.jury[p].s), top = sents.length ? SENTENCES[sents.reduce((best, x) => sents.filter(y => y === x).length > sents.filter(y => y === best).length ? x : best, sents[0])] : null;
    const verdict = ng >= 2 ? (d.kind === 'take' ? 'CONVINCING' : 'NOT GUILTY') : (d.kind === 'take' ? 'UNCONVINCING' : 'GUILTY');
    return `<div class="pf box vcase ${ng >= 2 ? 'free' : 'jail'}">${chargeCard([d.kind, d.charge], p)}<div class="jdef">"${esc(d.defence)}"</div>
      <div class="vbig">${verdict} <small>${ng}–${3 - ng}</small></div>${ng === 3 ? '<p class="tag" style="text-align:center">🕊 FREE CITIZEN</p>' : ''}${sentenceOf(p) === PRISON ? `<p class="tag" style="text-align:center;color:var(--red)">🔒 SENT TO PRISON · bail €10,000${bailRaised(p) >= BAIL ? ' · BAILED OUT' : ''}</p>` : ''}${sentenceOf(p) === FINE ? '<p class="tag" style="text-align:center;color:var(--red)">💸 FINED €5,000</p>' : ''}
      ${top && ng < 2 ? `<p style="text-align:center">Sentence: <b>${esc(top)}</b></p>` : ''}
      ${jurors.map(j => `<div class="vrow"><span><b>${esc(j.player)}</b> · ${j.jury[p].v === 'ng' ? '<span class="ok">not guilty</span>' : `<span class="no">guilty</span>${j.jury[p].s !== null ? ` · ${esc(SENTENCES[j.jury[p].s])}` : ''}`}</span>${j.jury[p].c ? `<i>"${esc(j.jury[p].c)}"</i>` : ''}</div>`).join('')}</div>` }).join('')}
  ${waBtn(`Advent Calendar · Day 11 The Tribunal\nCharge: ${all.find(s => s.player === me).charge}\nVerdict: ${mineS >= 200 ? 'NOT GUILTY ⚖️' : 'GUILTY 🔒'} (${Math.floor(mineS / 100)} of 3 jurors on my side)`)}
  ${dayBoard(11)}`;
  bindNav(); live = () => tribVerdict(charges);
}


// ---------- prison + bail ----------
async function payBail(p, amt) {
  amt = Math.min(amt, BAIL - bailRaised(p)); if (amt <= 0) return;
  const k = 'c_' + me, cur = +(S.bail[p]?.[k] || 0);
  await DB.set('bail', p, { [k]: cur + amt }); S.bail[p] = { ...(S.bail[p] || {}), [k]: cur + amt };
  toast(p === me ? 'Bail paid' : `You paid ${eur(amt)} towards ${p}'s bail`);
}
function bailCard(p) {
  const raised = bailRaised(p), left = BAIL - raised;
  return `<div class="pf box bailcard"><div class="cellrow"><div class="jailwrap">${avatar(avOf(p))}</div><div><b class="tag" style="color:var(--red)">🔒 ${esc(p.toUpperCase())} IS IN PRISON</b><br>Bail raised: <b>${eur(raised)}</b> of ${eur(BAIL)}</div></div>
  <div class="bailbar"><i style="width:${raised / BAIL * 100}%"></i></div>
  <div class="grid2">${[1000, 5000].filter(v => v < left).map(v => `<button data-bail="${esc(p)}" data-amt="${v}">CHIP IN ${eur(v)}</button>`).join('')}<button class="gold" style="grid-column:1/-1" data-bail="${esc(p)}" data-amt="${left}">PAY THE REST (${eur(left)})</button></div></div></div>`;
}
function bindBail(after) { app.querySelectorAll('[data-bail]').forEach(b => b.onclick = async () => { b.disabled = true; await payBail(b.dataset.bail, +b.dataset.amt); after() }) }
function prison() {
  if (!inPrison(me)) return day12();
  const raised = bailRaised(me), left = BAIL - raised, charge = S.scores.find(s => s.day === 11 && s.player === me)?.charge || '';
  const helpers = Object.entries(S.bail[me] || {}).filter(([k, v]) => k.startsWith('c_') && +v).map(([k, v]) => `<div class="row"><span>${esc(k.slice(2))}</span><b>${eur(+v)}</b></div>`).join('');
  app.innerHTML = `<h1>YOU'RE IN PRISON</h1>${hud()}${back}
  <div class="bigcell">${avatar(avOf(me))}</div>
  <div class="pf box">The jury sentenced you to <b>1 day in prison</b> for: "${esc(charge)}"<br><br>You can't play Day 12 until <b>${eur(BAIL)} bail</b> is paid.</div>
  <div class="bailbar" style="margin-top:16px"><i style="width:${raised / BAIL * 100}%"></i></div>
  <p class="sub" style="text-align:center">Raised ${eur(raised)} of ${eur(BAIL)}</p>
  ${helpers ? `<div class="pf box"><b class="tag">PAID SO FAR</b>${helpers}</div>` : ''}
  <div style="margin-top:14px"><button class="go gold" data-bail="${esc(me)}" data-amt="${left}">PAY THE REST YOURSELF (${eur(left)})</button></div>
  <a class="wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`🔒 I'm in prison. Help me pay my ${eur(BAIL)} bail so I can play Day 12! ${eur(left)} still missing. Chip in on the Advent Calendar!${SITE()}`)}">ASK THE GROUP FOR BAIL MONEY</a>
  <p class="sub" style="text-align:center;margin-top:10px">Friends can chip in from their home screen.</p>`;
  bindNav(); bindBail(() => inPrison(me) ? prison() : (toast('You are free!'), day12())); live = prison;
}

// ---------- DAY 4: which goat are you ----------
const GOATS = [
  { n: 'Emotionally Unavailable Goat', bg: '#3a3f5c', d: 'Leaves everyone on read. Stares at mountains. "I\'m fine." You have feelings, you just keep them in a locked barn.' },
  { n: 'Chaotic Broke Goat', bg: '#5f8a45', d: 'Spent the rent on a cheese wheel and would do it again. Your bank account is €3 and a dream.' },
  { n: 'Main Character Goat', bg: '#e8a33d', d: 'Always on top of the rock, always posing. There is a soundtrack playing when you walk. Only you can hear it.' },
  { n: 'Chronically Online Goat', bg: '#3e7be6', d: 'Sends 47 reels a day, mostly at 3am. Your screen time report is a cry for help.' },
  { n: 'Always 5 Minutes Away Goat', bg: '#f39a3c', d: '"Omw!" you text, from bed. You have never once arrived zur ersten Stunde. Your alarm has 11 snoozes.' },
  { n: 'Conspiracy Goat', bg: '#2b2b35', d: 'The farmer is a lizard. The grass is a psy-op. Your tinfoil hat is handmade and you are right about everything.' },
  { n: 'Grandma Goat', bg: '#d98ba6', d: 'In bed by 21:00. Says "back in my day". Always has snacks in your bag and an opinion about the weather.' },
  { n: 'Secretly a Pigeon Goat', bg: '#7fb7be', d: 'Nobody has noticed yet, but you are a pigeon in a goat costume.' }
];
const GOAT_QS = [
  ['The farmer forgets to feed you. You…', [['Never mention it, ever', 0], ['Post about it on 4 platforms', 3], ['He\'s being controlled by the government', 5], ['Coo at him until he notices', 7]]],
  ['Your ex-goat texts "hey". You…', [['Leave it on read for 3 weeks', 0], ['"omw" (you are not on your way)', 4], ['Reply with 14 reels', 3], ['"Who is this?" and go to bed at 20:30', 6]]],
  ['A friend goat is crying. You…', [['Awkward pat, then leave', 0], ['"I\'m coming!" (you arrive 2 hours later)', 4], ['Somehow make it about yourself', 2], ['Soup and a blanket', 6]]],
  ['You find €20 on the path.', [['Cheese. Immediately.', 1], ['Selfie with it', 2], ['It\'s a tracking device', 5], ['Gamble it away', 1]]],
  ['Group project. You…', [['Disappear', 0], ['Show up for the presentation, 10 minutes late', 4], ['Explain that the moon landing was fake', 5], ['Do it all, but only between 6 and 9am', 6]]],
  ['Your perfect Friday night.', [['Doomscrolling until 4am', 3], ['A dramatic walk in the rain', 2], ['In bed at 21:00 with tea', 6], ['Sitting on a statue, judging people', 7]]],
  ['Someone compliments your horns.', [['"I know."', 2], ['"Thanks, they were on sale"', 1], ['"Who sent you?"', 5], ['"I don\'t have horns."', 6]]],
  ['Rent is due.', [['What\'s rent?', 1], ['Pay it tomorrow. Probably.', 4], ['Rent is a scam invented by the elites', 5], ['Paid in cash, in an envelope, in person', 6]]],
  ['Pick a superpower.', [['Teleportation', 4], ['Unlimited money', 1], ['Never charging your phone again', 3], ['Flying', 7]]],
  ['It\'s midnight. You are…', [['Staring at the moon, thinking about nothing', 0], ['Watching your 400th reel', 3], ['Making a red-string conspiracy board', 5], ['Asleep on a windowsill', 7]]]
];
// side-profile goat, standing on 4 legs, facing right (32×28 grid)
function goatSvg(i, cls = 'goat') {
  const g = GOATS[i], R = [], px = (x, y, f, w = 1, h = 1) => R.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`);
  const W = '#f4efe6', w = '#ddd5c7', far = '#c9c0b0', H = '#c9b89a', hoof = i === 7 ? '#f39a3c' : '#6b5a48', dk = '#231f24', pink = '#f0a5b0';
  const oy = 5; // room above the head for hats and clouds
  px(0, 0, g.bg, 32, 28); px(0, 25, shade(g.bg, .8), 32, 3); px(5, 25, '#0003', 20, 1);
  // far legs (behind)
  px(10, 16 + oy, far, 2, 5); px(20, 16 + oy, far, 2, 5); px(10, 20 + oy, i === 7 ? hoof : '#4e4236', 2, 1); px(20, 20 + oy, i === 7 ? hoof : '#4e4236', 2, 1);
  // tail
  px(5, 7 + oy, W, 2, 2); px(4, 6 + oy, W, 1, 2);
  // body
  px(7, 9 + oy, W, 14, 1); px(6, 10 + oy, W, 16, 5); px(7, 15 + oy, W, 14, 1); px(7, 15 + oy, w, 14, 1); px(6, 14 + oy, w, 1, 1); px(8, 10 + oy, '#ffffff', 6, 1);
  // near legs
  px(7, 16 + oy, W, 2, 5); px(17, 16 + oy, W, 2, 5); px(8, 16 + oy, w, 1, 4); px(18, 16 + oy, w, 1, 4);
  if (i === 7) { [[6, 20], [16, 20]].forEach(([x, y]) => { px(x, y + oy, hoof, 4, 1); px(x + 1, y - 1 + oy, hoof, 1, 1) }) } else { px(7, 20 + oy, hoof, 2, 1); px(17, 20 + oy, hoof, 2, 1) }
  // neck + head
  px(19, 6 + oy, W, 4, 5); px(20, 5 + oy, W, 3, 1); px(21, 3 + oy, W, 6, 5); px(27, 5 + oy, W, 3, 3); px(29, 6 + oy, pink, 1, 1); px(28, 8 + oy, w, 2, 1); px(21, 8 + oy, w, 5, 1);
  // ear + horn
  px(18, 4 + oy, W, 3, 2); px(18, 5 + oy, pink, 2, 1);
  px(22, 2 + oy, H, 2, 1); px(21, 1 + oy, H, 2, 1); px(19, 0 + oy, H, 3, 1); px(18, 1 + oy, H, 1, 1);
  // beard
  px(25, 8 + oy, '#d9d0c2', 2, 3); px(25, 11 + oy, '#d9d0c2', 1, 1);
  // eye
  const eye = () => { px(24, 4 + oy, '#e9b84a', 2, 2); px(24, 5 + oy, dk, 2, 1) };
  if (i === 0) { px(24, 5 + oy, dk, 2, .5); px(16, 0, '#9aa3bd', 12, 3); px(17, -1 + 0, '#b4bccf', 8, 1); [18, 21, 24, 27].forEach((x, k) => px(x, 3 + (k % 2), '#4f7ff0', .6, 1.2)) }
  else if (i === 2) { px(23, 4 + oy, dk, 4, 2); px(24, 4 + oy, '#ffffff77', 1, 1); px(26, 4 + oy, dk, 3, .6); px(21, 0 + oy - 2, '#ffd84d', 5, 2); [21, 23, 25].forEach(x => px(x, oy - 3, '#ffd84d', 1, 1)); [[3, 3], [29, 1], [12, 4], [28, 17]].forEach(([x, y]) => px(x, y, '#fff8ec', 1, 1)) }
  else if (i === 4) { px(24, 5 + oy, dk, 2, .5); px(19, oy - 1, '#4f7ff0', 7, 2); px(17, oy - 2, '#4f7ff0', 4, 2); px(15, oy - 2, '#4f7ff0', 2, 2); px(14, oy - 1, '#fff8ec', 2, 2); px(19, oy + 1, '#fff8ec', 7, 1); [[26, 1], [28.5, 2.5], [29.5, .6]].forEach(([x, y], k) => { px(x, y, '#fff8ec', 2 - k * .5, .5); px(x + 1 - k * .3, y + .5, '#fff8ec', .5, 1); px(x, y + 1.5, '#fff8ec', 2 - k * .5, .5) }) }
  else if (i === 5) { px(24, 4 + oy, '#fff8ec', 2, 2); px(24.6, 4.6 + oy, dk, .8, .8); px(20, 1 + oy, '#cfd6e4', 7, 2); px(21, 0 + oy, '#cfd6e4', 5, 1); px(22, oy - 1, '#cfd6e4', 3, 1); px(23, oy - 2, '#e8eef6', 1, 1); [21, 23, 25].forEach(x => px(x, 2 + oy, '#9aa3bd', 1, 1)); px(27, 1, '#fff8ec', 1, 2.5); px(27, 4, '#fff8ec', 1, 1); px(2, 2, '#c8323f', 8, .5); px(9.5, 2, '#c8323f', .5, 6) }
  else if (i === 6) { eye(); px(23, 4 + oy, '#c9a23a', 4, .5); px(23, 6 + oy, '#c9a23a', 4, .5); px(23, 4 + oy, '#c9a23a', .5, 2.5); px(26.5, 4 + oy, '#c9a23a', .5, 2.5); px(20, 1 + oy, '#d9d9de', 4, 2); px(19, 8 + oy, '#c8323f', 5, 2); for (let x = 19; x < 24; x += 2) px(x, 8 + oy, '#ffd84d', 1, 1); px(19, 10 + oy, '#c8323f', 2, 3); px(27, 12 + oy, '#8a4b25', 1, 9); px(27, 11 + oy, '#8a4b25', 3, 1); px(29, 12 + oy, '#8a4b25', 1, 1) }
  else if (i === 7) { px(24, 4 + oy, '#f39a3c', 2, 2); px(24.5, 4.5 + oy, dk, 1, 1); px(28, 6 + oy, '#e9a050', 3, 2); px(29, 8 + oy, '#c8812f', 2, 1); px(10, 10 + oy, '#a9a6b3', 8, 4); px(11, 11 + oy, '#8a8796', 6, 1); px(12, 13 + oy, '#8a8796', 5, 1); px(16, 14 + oy, '#8a8796', 3, 1); px(19, 9 + oy, '#7fd1b0', 2, 1) }
  else eye();
  if (i === 1) { px(29, 7 + oy, '#ffd84d', 3, 3); px(30, 6 + oy, '#ffd84d', 1, 1); px(30, 8 + oy, '#e9b84a', 1, 1); px(11, 11 + oy, '#8a6347', 3, 3); px(11, 12 + oy, '#c9a07a', 3, .5); px(12, 11 + oy, '#c9a07a', .5, 3) }
  if (i === 3) { px(24, 6 + oy, '#9aa3bd', 2, .5); px(28, 1 + oy, '#2b2b35', 4, 6); px(28.5, 1.5 + oy, '#9fe3ff', 3, 5); px(24, 3 + oy, '#9fe3ff33', 4, 4); px(29, oy - 4, '#ff5a6e', 3, 2); px(29.5, oy - 3.5, '#fff8ec', 2, .6) }
  return `<svg class="${cls}" viewBox="0 0 32 28" shape-rendering="crispEdges">${R.join('')}</svg>`;
}
const KEY4G = () => 'adv_goat_' + P + me;
const goatOf = p => S.scores.find(s => s.day === 4 && s.player === p)?.goat;
const goatScore = p => { const s = S.scores.find(x => x.day === 4 && x.player === p); if (!s?.guess) return 0; return Object.entries(s.guess).filter(([q, g]) => goatOf(q) === g).length * 100 };

async function day4() {
  if (played(4, me)) return goatResults();
  app.innerHTML = `<h1>DAY 4 · WHICH GOAT ARE YOU?</h1>${hud()}<p class="sub">Herding the goats…</p>`;
  const seed = await daySeed(4), qs = shuffled(rng(seed), GOAT_QS.map((_, i) => i)).slice(0, 10);
  let st = ls.get(KEY4G()); if (!st || st.seed !== seed) st = { seed, i: 0, pts: Array(8).fill(0), started: false };
  if (!st.started) {
    app.innerHTML = `<h1>DAY 4 · WHICH GOAT ARE YOU?</h1>${hud()}${back}
    <div class="goatrow">${[0, 2, 4, 5].map(i => goatSvg(i, 'goat sm')).join('')}</div>
    <div class="pf box">Answer 10 questions honestly to find out which goat you are.<br><br>Then guess <b>which goat each of your friends got</b>. Every correct guess is <b>100 points</b>. Results show when all 4 are done.</div>
    <div style="margin-top:16px"><button class="go" id="go">🐐 START</button></div>`;
    bindNav(); $('#go').onclick = () => { st.started = true; ls.set(KEY4G(), st); day4() }; return;
  }
  if (st.i >= 10) return goatGuess(st);
  const [q, ans] = GOAT_QS[qs[st.i]], order = shuffled(rng(seed + qs[st.i] + hash(me)), ans);
  app.innerHTML = `<h1>DAY 4 · QUESTION ${st.i + 1}/10</h1><div class="bar"><i style="width:${st.i * 10}%"></i></div>
  <div class="ussr-card"><div class="ussr-t" style="color:#5f8a45">${esc(q)}</div></div>
  <div class="ussr-c">${order.map(([t, g]) => `<button data-g="${g}">${esc(t)}</button>`).join('')}</div>`;
  app.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { st.pts[+b.dataset.g]++; st.i++; ls.set(KEY4G(), st); window.scrollTo(0, 0); day4() });
  live = null;
}
function goatGuess(st) {
  const max = Math.max(...st.pts), top = st.pts.map((v, i) => v === max ? i : -1).filter(i => i >= 0), goat = top[hash(me + st.seed) % top.length];
  const others = PLAYERS.filter(p => p !== me), guess = st.guess || {};
  app.innerHTML = `<h1>YOU ARE…</h1>${hud()}
  <div class="goatcard">${goatSvg(goat, 'goat big')}<div class="gname">${esc(GOATS[goat].n)}</div><p>${esc(GOATS[goat].d)}</p></div>
  <h2>NOW GUESS YOUR FRIENDS</h2><p class="sub">Which goat did each of them get? 100 points per correct guess.</p>
  ${others.map(p => `<div class="pf box" style="margin-bottom:16px"><b class="tag">${esc(p.toUpperCase())} IS A…</b><div class="gpick">${GOATS.map((g, i) => `<button data-p="${esc(p)}" data-i="${i}" class="${guess[p] === i ? 'sel' : ''}">${goatSvg(i, 'goat xs')}<span>${esc(g.n.replace(' Goat', ''))}</span></button>`).join('')}</div></div>`).join('')}
  <div class="err" id="ge"></div><button class="go" id="send">LOCK IN MY GUESSES</button>`;
  app.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { guess[b.dataset.p] = +b.dataset.i; st.guess = guess; ls.set(KEY4G(), st); const y = scrollY; goatGuess(st); scrollTo(0, y) });
  $('#send').onclick = async () => {
    const miss = others.find(p => guess[p] === undefined); if (miss) return $('#ge').textContent = `Pick a goat for ${miss}.`;
    const rec = { day: 4, player: me, goat, guess, score: 0, at: Date.now() };
    await DB.set('scores', '4_' + me, rec); S.scores = S.scores.filter(s => !(s.day === 4 && s.player === me)).concat(rec); deriveScores(); goatResults();
  };
  live = null;
}
function goatResults() {
  const mine = S.scores.find(s => s.day === 4 && s.player === me), done = dayDone(4) && PLAYERS.every(p => goatOf(p) !== undefined);
  app.innerHTML = `<h1>DAY 4 · THE GOATS</h1>${hud()}${back}
  <div class="goatcard">${goatSvg(mine.goat, 'goat big')}<div class="gname">${esc(GOATS[mine.goat].n)}</div><p>${esc(GOATS[mine.goat].d)}</p></div>
  ${waBtn(`Advent Calendar · Day 4\nI am the ${GOATS[mine.goat].n} 🐐`)}
  <h2>${done ? 'EVERYONE\'S GOAT' : 'WAITING FOR THE OTHER GOATS'}</h2>
  ${done ? `<div class="pf box">${PLAYERS.filter(p => p !== me).map(p => { const g = goatOf(p), ok = mine.guess[p] === g; return `<div class="grow">${goatSvg(g, 'goat sm')}<div><b>${esc(p)}</b> is the <b>${esc(GOATS[g].n)}</b><br><small class="${ok ? 'ok' : 'no'}">${ok ? '✓ you guessed it' : `you guessed ${esc(GOATS[mine.guess[p]].n)}`}</small></div></div>` }).join('')}</div>`
    : `<div class="pf box">${PLAYERS.map(p => `<div class="row"><span>${esc(p)}</span><b>${goatOf(p) !== undefined ? '<span class="ok">✓ done</span>' : '…'}</b></div>`).join('')}<p class="sub" style="margin:10px 0 0">Goats and guesses are revealed once all 4 are done.</p></div>`}
  ${dayBoard(4)}`;
  bindNav(); live = goatResults;
}

// ---------- DAY 14: snowball dodge ----------
function dodgerSprite(c) {
  const hc = HAIRC[c.hc] || '#5b3a24', sk = SKIN[c.s]?.[0] || '#f3c6a0', oc = topColor(c) || '#ff5a6e';
  return { p: { H: hc, S: sk, K: '#231f24', O: oc, o: shade(oc, .75), L: '#2b2b35', B: '#6b4226' }, m: ['..HHHH..', '.HHHHHH.', '.HSSSSH.', '.SKSSKS.', '..SSSS..', '.OOOOOO.', 'OOOOOOOO', 'SoOOOOoS', '.oOOOOo.', '..LLLL..', '..L..L..', '.BB..BB.'] };
}
function day14() {
  const best = S.scores.find(s => s.day === 14 && s.player === me)?.score;
  app.innerHTML = `<h1>DAY 14 · SNOWBALL DODGE</h1>${hud(best !== undefined ? `<span>BEST <b>${best}</b></span>` : '')}${back}
  <div class="pf box">Snowballs are falling. Lots of them. Dodge left and right for as long as you can.<br><br>Hold <b>◀ ▶</b>, drag on the game, or use the arrow keys. Catch the <b style="color:var(--gold)">golden snowflakes</b> for bonus points.<br><br>Unlimited tries today. <b>Your best score counts.</b></div>
  <div style="margin-top:16px"><button class="go" id="go">▶ PLAY</button></div>
  ${best !== undefined ? waBtn(`Advent Calendar · Day 14 Snowball Dodge\nBest: ${best} ❄️`) + dayBoard(14) : ''}`;
  bindNav(); $('#go').onclick = dodgeRun; live = null;
}
function dodgeRun() {
  const W = 100, H = 150, PY = 132, PW = 8, ME = dodgerSprite(avOf(me));
  app.innerHTML = `<h1>DAY 14 · SNOWBALL DODGE</h1>
  <div class="pf sled dodge"><canvas id="dc" width="${W}" height="${H}"></canvas><div class="sledhud" id="sh">0</div><div class="ov hide" id="ov"></div></div>
  <div class="grid2 ctl"><button id="L">◀</button><button id="R">▶</button></div>`;
  const cv = $('#dc'), cx = cv.getContext('2d'), sh = $('#sh'), ov = $('#ov');
  let x = W / 2, vx = 0, t = 0, score = 0, bonus = 0, balls = [], spawn = .8, left = false, right = false, drag = null, dead = false, alive = true, last = performance.now(), shakeT = 0, splat = null;
  const hold = (b, set) => { b.addEventListener('pointerdown', e => { e.preventDefault(); set(true) }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, e => { e.preventDefault(); set(false) })) };
  hold($('#L'), v => left = v); hold($('#R'), v => right = v);
  const toX = e => { const r = cv.getBoundingClientRect(); return (e.clientX - r.left) / r.width * W };
  cv.addEventListener('pointerdown', e => { e.preventDefault(); drag = toX(e); cv.setPointerCapture(e.pointerId) });
  cv.addEventListener('pointermove', e => { if (drag !== null) drag = toX(e) });
  ['pointerup', 'pointercancel'].forEach(ev => cv.addEventListener(ev, () => drag = null));
  const kd = e => { if (e.key === 'ArrowLeft' || e.key === 'a') left = true; if (e.key === 'ArrowRight' || e.key === 'd') right = true };
  const ku = e => { if (e.key === 'ArrowLeft' || e.key === 'a') left = false; if (e.key === 'ArrowRight' || e.key === 'd') right = false };
  addEventListener('keydown', kd); addEventListener('keyup', ku); window.__kd = kd;
  const stop = () => { alive = false; removeEventListener('keydown', kd); removeEventListener('keyup', ku) };
  const add = () => {
    const r = Math.random(), gold = r < .07, big = !gold && r < .25;
    balls.push({ x: 4 + Math.random() * (W - 8), y: -6, r: gold ? 3 : big ? 5.5 : 3.5, v: (gold ? 34 : 40) + Math.random() * 25 + t * 1.6, vx: (Math.random() - .5) * (t > 20 ? 18 : 6), gold, spin: Math.random() * 6 });
  };
  const die = async () => {
    dead = true; shakeT = .5; stop();
    const final = Math.round(score + bonus);
    const prev = S.scores.find(s => s.day === 14 && s.player === me), isBest = !prev || final > prev.score;
    const rec = { day: 14, player: me, score: isBest ? final : prev.score, runs: (prev?.runs || 0) + 1, at: Date.now() };
    await DB.set('scores', '14_' + me, rec); S.scores = S.scores.filter(s => !(s.day === 14 && s.player === me)).concat(rec);
    setTimeout(() => {
      ov.innerHTML = `<div><div class="broke">SNOWBALL TO THE FACE</div><div class="big" style="font-size:44px">${final}</div><p>${Math.floor(t)} seconds survived${bonus ? ` · +${bonus} from golden flakes` : ''}</p><p>${isBest ? '★ New best!' : `Best: ${rec.score}`}</p>
      <button class="go" id="again">▶ AGAIN</button><button class="go gold" id="done">DONE</button></div>`;
      ov.classList.remove('hide'); ov.classList.add('dead');
      $('#again').onclick = dodgeRun; $('#done').onclick = day14;
    }, 700);
  };
  const frame = now => {
    if (!alive && !dead) return; if (!document.body.contains(cv)) { stop(); return }
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!dead) {
      t += dt; score = t * 10;
      if (drag !== null) { x += Math.max(-80 * dt, Math.min(80 * dt, drag - x)) } else {
        vx += ((right ? 1 : 0) - (left ? 1 : 0)) * 420 * dt; if (!left && !right) vx *= Math.pow(.01, dt); vx = Math.max(-75, Math.min(75, vx)); x += vx * dt
      }
      x = Math.max(PW / 2, Math.min(W - PW / 2, x));
      spawn -= dt; if (spawn <= 0) { add(); if (t > 15 && Math.random() < .3) add(); spawn = Math.max(.16, .7 - t * .012) * (.6 + Math.random() * .8) }
      balls.forEach(b => { b.y += b.v * dt; b.x += b.vx * dt; if (b.x < 2 || b.x > W - 2) b.vx *= -1; b.spin += dt * 6 });
      for (const b of balls) {
        const hx = Math.max(x - 3, Math.min(b.x, x + 3)), hy = Math.max(PY + 1, Math.min(b.y, PY + 11)), d = Math.hypot(b.x - hx, b.y - hy);
        if (d < b.r * .85) { if (b.gold) { bonus += 50; b.hit = true; toast('+50 ✦') } else { splat = { x: b.x, y: b.y }; die(); break } }
      }
      balls = balls.filter(b => !b.hit && b.y < H + 8);
      sh.textContent = Math.round(score + bonus);
    }
    if (shakeT > 0) shakeT -= dt;
    cx.save(); if (shakeT > 0) cx.translate(Math.round((Math.random() - .5) * 6), Math.round((Math.random() - .5) * 6));
    const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2b3466'); g.addColorStop(1, '#5a6aa8'); cx.fillStyle = g; cx.fillRect(-4, -4, W + 8, H + 8);
    cx.fillStyle = '#1f2752'; [[0, 96, 18, 50], [16, 88, 14, 60], [30, 100, 20, 50], [52, 84, 16, 70], [68, 94, 18, 60], [86, 90, 16, 60]].forEach(([a, b2, c, d]) => cx.fillRect(a, b2, c, d));
    cx.fillStyle = '#ffd84d55'; [[4, 104], [20, 96], [36, 110], [56, 92], [60, 104], [74, 102], [90, 98]].forEach(([a, b2]) => cx.fillRect(a, b2, 2, 3));
    cx.fillStyle = '#eef3ff'; cx.fillRect(0, PY + 12, W, H - PY - 12); cx.fillStyle = '#c2cde8'; cx.fillRect(0, PY + 12, W, 1);
    balls.forEach(b => {
      if (b.gold) { cx.fillStyle = '#ffd84d'; const a = b.spin; for (let k = 0; k < 4; k++) { const ang = a + k * Math.PI / 4; cx.fillRect(Math.round(b.x + Math.cos(ang) * 2.5), Math.round(b.y + Math.sin(ang) * 2.5), 1, 1); cx.fillRect(Math.round(b.x - Math.cos(ang) * 2.5), Math.round(b.y - Math.sin(ang) * 2.5), 1, 1) } cx.fillRect(Math.round(b.x) - 1, Math.round(b.y) - 1, 2, 2); return }
      const R = b.r, cxp = Math.round(b.x), cyp = Math.round(b.y), n = Math.ceil(R); cx.fillStyle = '#ffffff22'; cx.fillRect(cxp - 1, cyp - n - 4, 2, 3);
      for (let dy = -n; dy <= n; dy++) for (let dx = -n; dx <= n; dx++) { const d2 = (dx + .5) ** 2 + (dy + .5) ** 2; if (d2 <= R * R) { cx.fillStyle = dx + dy > n * .6 ? '#c2cde8' : dx + dy < -n ? '#ffffff' : '#eef3ff'; cx.fillRect(cxp + dx, cyp + dy, 1, 1) } }
    });
    cx.fillStyle = '#0002'; cx.fillRect(Math.round(x - 4), PY + 12, 8, 1);
    if (dead) { cx.save(); cx.translate(Math.round(x), PY + 8); cx.rotate(1.4); drawRows(cx, ME.m, ME.p, -4, -6); cx.restore(); if (splat) { cx.fillStyle = '#ffffff'; [[0, 0, 4, 2], [-2, 1, 2, 2], [3, 2, 2, 1], [-1, -2, 2, 1]].forEach(([a, b2, c, d]) => cx.fillRect(Math.round(splat.x + a - 2), Math.round(splat.y + b2), c, d)) } }
    else drawRows(cx, ME.m, ME.p, Math.round(x - 4), PY, vx < -20);
    cx.restore();
    if (alive || shakeT > 0) requestAnimationFrame(frame);
  };
  live = null; requestAnimationFrame(frame);
}

// ---------- DAY 8: would you wear it? + the shirt shop ----------
const KEY8 = () => 'adv_tee_' + P + me;
const teeVotes = () => S.scores.filter(s => s.day === 8 && s.votes);
const teeYes = i => teeVotes().filter(s => s.votes[i] === 1).map(s => s.player);
const teePrice = i => 2000 + teeYes(i).length * 2000;
const teeImg = i => `tee-${i + 1}.jpg`;
const buysOf = p => S.players[p]?.buys || [];
const owned = p => [...new Set([...buysOf(p).filter(b => !b.to).map(b => b.id), ...PLAYERS.flatMap(q => buysOf(q).filter(b => b.to === p).map(b => b.id))])];

function day8() {
  const mine = S.scores.find(s => s.day === 8 && s.player === me);
  if (mine) return teeResults();
  const st = ls.get(KEY8()) || { i: 0, v: {} };
  if (st.i >= SHIRTS.length) return teeSubmit(st);
  const i = st.i;
  app.innerHTML = `<h1>DAY 8 · WOULD YOU WEAR IT?</h1>${hud(`<span>SHIRT <b>${i + 1}/${SHIRTS.length}</b></span>`)}
  <div class="bar"><i style="width:${i / SHIRTS.length * 100}%"></i></div>
  <div class="pf card"><img src="${teeImg(i)}" alt="${esc(SHIRTS[i].n)}"></div>
  <div class="grid2" style="margin-top:16px"><button id="no" style="background:#3a3f5c">👎 NEVER</button><button id="yes" class="grn">👍 I'D WEAR IT</button></div>
  <p class="sub" style="text-align:center;margin-top:12px">After this, every shirt goes on sale. The more people would wear it, the more it costs.</p>`;
  const vote = v => { st.v[i] = v; st.i++; ls.set(KEY8(), st); day8() };
  $('#no').onclick = () => vote(0); $('#yes').onclick = () => vote(1); live = null;
}
async function teeSubmit(st) {
  const rec = { day: 8, player: me, score: 0, votes: st.v, at: Date.now() };
  await DB.set('scores', '8_' + me, rec); S.scores = S.scores.filter(s => !(s.day === 8 && s.player === me)).concat(rec); teeResults();
}
function teeResults() {
  const mine = S.scores.find(s => s.day === 8 && s.player === me), all = PLAYERS.every(p => teeVotes().some(s => s.player === p));
  const yesN = Object.values(mine.votes).filter(v => v === 1).length;
  app.innerHTML = `<h1>DAY 8 · THE VERDICT</h1>${hud()}${back}
  <p class="sub">${all ? 'Here\'s who would actually wear what.' : 'Waiting for the others. The full reveal shows once all 4 have voted.'}</p>
  <div class="tees">${SHIRTS.map((t, i) => { const yes = teeYes(i); return `<div class="pf tee"><img src="${teeImg(i)}" alt="${esc(t.n)}"><div class="tee-b">
    <b>${esc(t.n)}</b><br>${all ? (yes.length ? `<span class="ok">👍 ${yes.map(esc).join(', ')}</span>` : '<span class="no">Nobody would wear this.</span>') : (mine.votes[i] ? '<span class="ok">👍 you\'d wear it</span>' : '<span class="no">👎 not you</span>')}</div></div>` }).join('')}</div>
  <div style="margin-top:16px"><button class="go gold" data-go="shop">🛍 OPEN THE SHIRT SHOP</button></div>
  ${waBtn(`Advent Calendar · Day 8 Would You Wear It?\nI'd wear ${yesN} of ${SHIRTS.length} shirts 👕`)}`;
  bindNav(); live = teeResults;
}
function shop() {
  const E = economy(), mine = owned(me), wearing = S.players[me]?.wearing ?? null, f = forcedShirt(me);
  app.innerHTML = `<h1>THE SHIRT SHOP</h1>${hud()}${back}
  <div class="shopme"><div class="pf" style="width:110px">${avatar(avOf(me))}</div><div>${f ? `<b class="tag" style="color:var(--red)">🎁 GIFTED BY ${esc(f.from.toUpperCase())}</b><br>You have to wear "${esc(SHIRTS[f.shirt].n)}" until ${new Date(f.until).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' })} tomorrow.` : wearing != null ? `Wearing:<br><b>${esc(SHIRTS[wearing].n)}</b>` : 'Wearing your own outfit.'}</div></div>
  <p class="sub">Prices: €2,000 + €2,000 for every person who said they'd wear it. Buy one for yourself, or <b>gift</b> one to a friend: they're forced to wear it for 24 hours.</p>
  <div class="tees">${SHIRTS.map((t, i) => { const have = mine.includes(i), on = wearing === i, price = teePrice(i); return `<div class="pf tee"><img src="${teeImg(i)}" alt="${esc(t.n)}"><div class="tee-b">
    <b>${esc(t.n)}</b><br><span class="money">${eur(price)}</span>
    <div class="teebtns">${have ? `<button data-wear="${on ? -1 : i}" class="${on ? 'sel' : 'grn'}">${on ? 'TAKE OFF' : 'WEAR'}</button>` : `<button data-buy="${i}" ${E[me].money < price ? 'disabled' : ''}>BUY</button>`}
    <select data-gift="${i}" ${E[me].money < price ? 'disabled' : ''}><option value="">🎁 Gift to…</option>${PLAYERS.filter(p => p !== me).map(p => `<option>${esc(p)}</option>`).join('')}</select></div></div></div>` }).join('')}</div>`;
  bindNav();
  const buy = async (i, to) => { const price = teePrice(i), b = { id: i, price, at: Date.now(), ...(to ? { to } : {}) }; const buys = [...buysOf(me), b]; await DB.set('players', me, { buys }); S.players[me] = { ...S.players[me], buys };
    if (to) { const forced = { shirt: i, from: me, until: Date.now() + 864e5 }; await DB.set('players', to, { forced }); S.players[to] = { ...S.players[to], forced }; toast(`${to} now has to wear "${SHIRTS[i].n}" for 24h`) } else { await DB.set('players', me, { wearing: i }); S.players[me].wearing = i; toast('Bought and wearing it') } shop() };
  app.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => { b.disabled = true; buy(+b.dataset.buy) });
  app.querySelectorAll('[data-gift]').forEach(sl => sl.onchange = () => { if (sl.value) { sl.disabled = true; buy(+sl.dataset.gift, sl.value) } });
  app.querySelectorAll('[data-wear]').forEach(b => b.onclick = async () => { const w = +b.dataset.wear < 0 ? null : +b.dataset.wear; await DB.set('players', me, { wearing: w }); S.players[me].wearing = w; shop() });
  live = shop;
}
function shirtCard(p) {
  const a = avOf(p), f = forcedShirt(p), m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="pf box mbox">${avatar(a, 'av mav')}<b class="tag">${esc(p.toUpperCase())}</b><br>${a.shirt != null ? `${f ? `<span class="no">🎁 forced to wear this by ${esc(f.from)}</span><br>` : ''}<img src="${teeImg(a.shirt)}" alt="${esc(SHIRTS[a.shirt].n)}" class="mtee"><b>${esc(SHIRTS[a.shirt].n)}</b>` : '<p class="sub">Not wearing a shop shirt.</p>'}<button class="link" id="mx">close</button></div>`;
  document.body.append(m); m.onclick = e => { if (e.target === m || e.target.id === 'mx') m.remove() };
}

// ---------- DAY 13: gartic phone ----------
// 4 chains (one started by each player), 4 steps each: write → draw → describe → draw.
// Step k of chain c is done by PLAYERS[(c + k) % 4], so everyone does one step of every chain.
const GT_STEPS = ['write', 'draw', 'write', 'draw'], GT_DRAW_SECS = 90, GT_WRITE_SECS = 60;
const gk = (c, k) => c + '_' + k;
const gtTasks = () => { const m = PLAYERS.indexOf(me); return [0, 1, 2, 3].map(k => ({ c: (m - k + 4) % 4, k })) };
const gtDone = (c, k) => !!S.gartic[gk(c, k)];
const gtAllDone = () => [0, 1, 2, 3].every(c => [0, 1, 2, 3].every(k => gtDone(c, k)));
const gtVotes = p => S.scores.filter(s => s.day === 13 && s.vote && S.gartic[s.vote]?.by === p && s.player !== p).length;
const KEY13 = () => 'adv_gt_' + P + me;

async function day13() {
  const tasks = gtTasks(), next = tasks.find(t => !gtDone(t.c, t.k)), st = ls.get(KEY13()) || {};
  if (!next) {
    if (!S.scores.some(s => s.day === 13 && s.player === me)) { const rec = { day: 13, player: me, score: 0, at: Date.now() }; await DB.set('scores', '13_' + me, rec); S.scores.push(rec) }
    return gtAllDone() ? gtReveal() : gtWait('You\'ve done all your parts. The chains get revealed once everyone has finished.');
  }
  if (!st.started) {
    app.innerHTML = `<h1>DAY 13 · GARTIC PHONE</h1>${hud()}${back}
    <div class="pf box">Telephone, but with drawings.<br><br><b>1.</b> Write something for someone to draw.<br><b>2.</b> Draw what someone else wrote.<br><b>3.</b> Describe someone's drawing (badly).<br><b>4.</b> Draw that description.<br><br>You only ever see the step right before yours. At the end, all 4 chains get revealed, and everyone votes for the best drawing: <b>100 points per vote</b>.</div>
    <div style="margin-top:16px"><button class="go" id="go">✏️ START</button></div>`;
    bindNav(); $('#go').onclick = () => { st.started = 1; ls.set(KEY13(), st); day13() }; return;
  }
  if (next.k > 0 && !gtDone(next.c, next.k - 1)) {
    const waitFor = PLAYERS[(next.c + next.k - 1) % 4];
    return gtWait(`Your next turn needs <b>${esc(waitFor)}</b> to finish first. Come back in a bit.`);
  }
  GT_STEPS[next.k] === 'draw' ? gtDraw(next) : gtWrite(next);
}
function gtWait(msg) {
  const all = [0, 1, 2, 3].flatMap(c => [0, 1, 2, 3].map(k => ({ c, k }))), done = all.filter(t => gtDone(t.c, t.k)).length;
  app.innerHTML = `<h1>DAY 13 · GARTIC PHONE</h1>${hud()}${back}<div class="pf box">${msg}</div>
  <div class="bailbar"><i style="width:${done / 16 * 100}%"></i></div><p class="sub" style="text-align:center">${done} of 16 steps done</p>
  <div class="pf box">${PLAYERS.map(p => { const m = PLAYERS.indexOf(p), n = [0, 1, 2, 3].filter(k => gtDone((m - k + 4) % 4, k)).length; return `<div class="row"><span>${esc(p)}</span><b>${n === 4 ? '<span class="ok">✓ done</span>' : `${n}/4`}</b></div>` }).join('')}</div>`;
  bindNav(); live = day13;
}
function gtTimer(id, secs, onEnd) {
  const st = ls.get(KEY13()) || {}; st.t = st.t || {}; if (!st.t[id]) { st.t[id] = Date.now(); ls.set(KEY13(), st) }
  const t0 = st.t[id], iv = setInterval(() => { const el = $('#gtt'); if (!el) return clearInterval(iv); const left = Math.max(0, secs - Math.floor((Date.now() - t0) / 1000)); el.textContent = left; el.parentElement.classList.toggle('low', left <= 10); if (left <= 0) { clearInterval(iv); onEnd() } }, 250);
  return () => clearInterval(iv);
}
function gtWrite({ c, k }) {
  const first = k === 0, prev = first ? null : S.gartic[gk(c, k - 1)], id = gk(c, k);
  app.innerHTML = `<h1>DAY 13 · ${first ? 'WRITE A PROMPT' : 'WHAT IS THIS?'}</h1>
  ${first ? '<p class="sub">Write something for the next person to draw.</p>' : `<div class="pf gtimg"><img src="${prev.img}" alt="drawing"></div><p class="sub" style="text-align:center">Describe this drawing. The next person has to draw your description.</p>`}
  <div class="trib-timer"><b id="gtt">${GT_WRITE_SECS}</b><span>seconds</span></div>
  <input id="gti" maxlength="70" autocomplete="off" placeholder="${first ? 'Write anything…' : 'It\'s obviously…'}" style="text-transform:none;letter-spacing:0;font:20px var(--t)">
  <div class="err" id="gte"></div><button class="go" id="send">SEND ▶</button>`;
  const inp = $('#gti'); inp.focus(); let sent = false;
  const send = async auto => { if (sent) return; const v = inp.value.trim() || (auto ? '…no idea, honestly' : ''); if (!v) return $('#gte').textContent = 'Write something first.'; sent = true; stop(); await DB.set('gartic', id, { by: me, type: 'text', text: v, at: Date.now() }); S.gartic[id] = { by: me, type: 'text', text: v }; window.scrollTo(0, 0); day13() };
  const stop = gtTimer(id, GT_WRITE_SECS, () => send(true));
  $('#send').onclick = () => send(false); inp.onkeydown = e => { if (e.key === 'Enter') send(false) }; live = null;
}
function gtDraw({ c, k }) {
  const prev = S.gartic[gk(c, k - 1)], id = gk(c, k), COLS = ['#231f24', '#e8374a', '#4f7ff0', '#3cc46b', '#ffd84d', '#f39a3c', '#a56a42', '#ff9fcf', '#ffffff'];
  app.innerHTML = `<h1>DAY 13 · DRAW IT</h1>
  <div class="gtprompt">"${esc(prev.text)}"</div>
  <div class="trib-timer"><b id="gtt">${GT_DRAW_SECS}</b><span>seconds</span></div>
  <div class="pf gtpad"><canvas id="gtc" width="320" height="320"></canvas></div>
  <div class="gtcols">${COLS.map((cl, i) => `<button data-c="${cl}" class="${i ? '' : 'on'}" style="background:${cl}" aria-label="colour"></button>`).join('')}</div>
  <div class="gttools"><button data-w="3">thin</button><button data-w="8" class="sel">medium</button><button data-w="18">thick</button><button id="undo">↶ undo</button><button id="clr">clear</button></div>
  <button class="go" id="send">DONE ▶</button>`;
  const cv = $('#gtc'), cx = cv.getContext('2d'); let col = COLS[0], wid = 8, strokes = [], cur = null, sent = false;
  const redraw = () => { cx.fillStyle = '#fff'; cx.fillRect(0, 0, 320, 320); cx.lineCap = cx.lineJoin = 'round'; strokes.forEach(s => { cx.strokeStyle = s.c; cx.lineWidth = s.w; cx.beginPath(); s.p.forEach(([x, y], i) => i ? cx.lineTo(x, y) : cx.moveTo(x, y)); if (s.p.length === 1) cx.lineTo(s.p[0][0] + .1, s.p[0][1]); cx.stroke() }) };
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 320, (e.clientY - r.top) / r.height * 320] };
  cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); cur = { c: col, w: wid, p: [pos(e)] }; strokes.push(cur); redraw() });
  cv.addEventListener('pointermove', e => { if (!cur) return; e.preventDefault(); cur.p.push(pos(e)); redraw() });
  ['pointerup', 'pointercancel'].forEach(ev => cv.addEventListener(ev, () => cur = null));
  app.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { col = b.dataset.c; app.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('on', x === b)) });
  app.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { wid = +b.dataset.w; app.querySelectorAll('[data-w]').forEach(x => x.classList.toggle('sel', x === b)) });
  $('#undo').onclick = () => { strokes.pop(); redraw() }; $('#clr').onclick = () => { strokes = []; redraw() };
  const send = async () => { if (sent) return; sent = true; stop(); const img = cv.toDataURL('image/png'); await DB.set('gartic', id, { by: me, type: 'draw', img, at: Date.now() }); S.gartic[id] = { by: me, type: 'draw', img }; window.scrollTo(0, 0); day13() };
  const stop = gtTimer(id, GT_DRAW_SECS, send);
  $('#send').onclick = send; redraw(); live = null;
}
function gtReveal() {
  const mine = S.scores.find(s => s.day === 13 && s.player === me);
  app.innerHTML = `<h1>DAY 13 · THE REVEAL</h1>${hud()}${back}
  <p class="sub">${mine?.vote ? 'You voted. Scroll through the chaos.' : 'Vote for the best drawing (not your own). 100 points per vote.'}</p>
  ${[0, 1, 2, 3].map(c => `<h2>${esc(PLAYERS[c].toUpperCase())}'S CHAIN</h2><div class="gtchain">${[0, 1, 2, 3].map(k => { const g = S.gartic[gk(c, k)], key = gk(c, k), v = S.scores.filter(s => s.day === 13 && s.vote === key).length;
    return g.type === 'text' ? `<div class="gtstep"><small>${esc(g.by)} ${k === 0 ? 'wrote' : 'thought it was'}:</small><div class="gtprompt">"${esc(g.text)}"</div></div>`
      : `<div class="gtstep"><small>${esc(g.by)} drew:</small><div class="pf gtimg"><img src="${g.img}" alt="drawing by ${esc(g.by)}"></div>${v ? `<p class="tag" style="text-align:center">★ ${v} vote${v === 1 ? '' : 's'}</p>` : ''}${!mine?.vote && g.by !== me ? `<button class="go grn" data-vote="${key}">VOTE BEST DRAWING</button>` : mine?.vote === key ? '<p class="tag" style="text-align:center">YOUR VOTE</p>' : ''}</div>` }).join('<div class="gtarrow">↓</div>')}</div>`).join('')}
  ${waBtn(`Advent Calendar · Day 13 Gartic Phone\n"${S.gartic[gk(PLAYERS.indexOf(me), 0)]?.text || ''}" turned into chaos 🎨`)}
  ${dayBoard(13)}`;
  bindNav();
  app.querySelectorAll('[data-vote]').forEach(b => b.onclick = async () => { await DB.set('scores', '13_' + me, { vote: b.dataset.vote }); mine.vote = b.dataset.vote; deriveScores(); toast('Vote saved'); gtReveal() });
  live = gtReveal;
}

// ---------- DAY 15: war day ----------
const WAR_TROOPS = 20, WAR_ROCKET = 6, WAR_PIGEON = 6, WAR_SPOILS = 3000;
const nationOf = p => { const d = S.scores.find(s => s.day === 7 && s.player === p)?.dict; return { dc: d ? { ...DIC_DEF, ...d } : null, name: d?.country ? d.country : `The Republic of ${p}`, col: d ? DIC.uni[d.uni ?? 0][1] : '#5b6b3a' } };
const warOrders = (r = 1) => Object.fromEntries(S.scores.filter(s => s.day === 15 && s[r === 1 ? 'orders' : 'orders2']).map(s => [s.player, s[r === 1 ? 'orders' : 'orders2']]));
const warReady = (r = 1) => PLAYERS.every(p => warOrders(r)[p]);
function warResolve(r = 1) {
  if (!warReady(r)) return null;
  const O = warOrders(r), log = [], pts = Object.fromEntries(PLAYERS.map(p => [p, 0])), spoils = [], pigeon = {};
  PLAYERS.forEach(p => { if (O[p].special === 'pigeons') pigeon[p] = (hash(p + '|war-pigeons|' + r) % 2) ? 'attack' : 'poop' });
  PLAYERS.forEach(T => {
    const atk = PLAYERS.filter(A => A !== T && (O[A].att?.[T] || 0) > 0);
    const rockets = PLAYERS.filter(A => A !== T && O[A].special === 'rocket' && O[A].target === T).length;
    let D = O[T].def - rockets * WAR_ROCKET - (pigeon[T] === 'poop' ? 4 : 0); D = Math.max(0, D);
    if (!atk.length) { pts[T] += 50; log.push({ t: 'peace', T, D }); return }
    const parts = atk.map(A => ({ A, n: O[A].att[T] + (pigeon[A] === 'attack' ? WAR_PIGEON : 0) })), sum = parts.reduce((a, x) => a + x.n, 0), won = sum > D;
    if (won) { atk.forEach(A => { pts[A] += 150; spoils.push({ from: T, to: A }) }) } else pts[T] += 100;
    log.push({ t: 'battle', T, D, rockets, parts, won });
  });
  PLAYERS.forEach(A => { const al = O[A].ally; if (!al) return; if ((O[A].att?.[al] || 0) > 0) { if (O[al].ally === A) { pts[A] += 100; log.push({ t: 'betrayal', A, B: al }) } else log.push({ t: 'fakeally', A, B: al }) } else if (O[al].ally === A && !(O[al].att?.[A] > 0) && A < al) { pts[A] += 50; pts[al] += 50; log.push({ t: 'allies', A, B: al }) } });
  return { pts, log, spoils, pigeon };
}
// both rounds together: total points and all spoils
function warAll() {
  const R1 = warResolve(1); if (!R1) return null;
  const R2 = warResolve(2), pts = Object.fromEntries(PLAYERS.map(p => [p, R1.pts[p] + (R2 ? R2.pts[p] : 0)]));
  return { R1, R2, pts, spoils: R1.spoils.concat(R2 ? R2.spoils : []) };
}
// round 2 army: conquered nations regroup with fewer troops, winners recruit
const warTroops = (p, r) => { if (r === 1) return WAR_TROOPS; const R1 = warResolve(1); return WAR_TROOPS - (R1.spoils.some(s => s.from === p) ? 5 : 0) + 3 * R1.spoils.filter(s => s.to === p).length };
const KEY15W = r => 'adv_war_' + P + me + (r === 2 ? '_r2' : '');

function war() {
  const mine = S.scores.find(s => s.day === 15 && s.player === me);
  if (!mine?.orders) return warOrdersScreen(1);
  if (!warReady(1)) return warWait(1);
  if (!mine.orders2) return ls.get(KEY15W(2) + '_go') ? warOrdersScreen(2) : warReport(1);
  if (!warReady(2)) return warWait(2);
  warReport(2);
}
function warOrdersScreen(r) {
  const T = warTroops(me, r), prevSp = r === 2 ? warOrders(1)[me]?.special : null;
  const st = ls.get(KEY15W(r)) || { att: {}, ally: '', special: prevSp === 'rocket' ? 'spy' : 'rocket', target: PLAYERS.find(p => p !== me), spied: null };
  const others = PLAYERS.filter(p => p !== me), n = nationOf(me);
  const used = others.reduce((a, p) => a + (st.att[p] || 0), 0), def = T - used;
  const R1 = r === 2 ? warResolve(1) : null, lost1 = R1 && R1.spoils.some(s => s.from === me), wins1 = R1 ? R1.spoils.filter(s => s.to === me).length : 0;
  app.innerHTML = `<h1>DAY 15 · ${r === 1 ? 'WAR DAY' : 'ROUND 2'}</h1>${hud()}${back}
  <div class="warnation" style="--nc:${n.col}">${n.dc ? dictatorSvg(n.dc, S.players[me]?.avatar, 'av') : avatar(avOf(me))}<div><b>${esc(n.name.toUpperCase())}</b><br><small>${n.dc ? dicTitle(n.dc, me) : 'You skipped Day 7, so you rule a very generic country.'}</small></div></div>
  <div class="pf box">${r === 1 ? `The war has <b>2 rounds</b>. You have <b>${T} troops</b>. Send some to attack, keep the rest home to defend. Everyone gives secret orders at the same time, and each round happens when all 4 have declared.<br><br>Win an attack: <b>+150 pts</b> and <b>${eur(WAR_SPOILS)}</b> from the loser. Hold your borders: <b>+100</b>. Nobody attacks you: <b>+50</b>.`
      : `Round 1 is over. ${lost1 ? 'Your country fell, so your army regroups with <b>5 fewer troops</b>.' : 'Your borders held.'}${wins1 ? ` Your victories brought <b>+${3 * wins1} new recruits</b>.` : ''}<br><br>You have <b>${T} troops</b> this round. You can't use the same special weapon twice. Same rules, same prizes. Revenge is allowed.`}</div>
  <h2>ATTACK</h2>
  ${others.map(p => { const o = nationOf(p); return `<div class="pf box warrow" style="--nc:${o.col}"><div><b>${esc(o.name)}</b><br><small>${esc(p)}</small></div><div class="step"><button data-m="${esc(p)}" data-d="-1">−</button><span>${st.att[p] || 0}</span><button data-m="${esc(p)}" data-d="1" ${def <= 0 ? 'disabled' : ''}>+</button></div></div>` }).join('')}
  <div class="pf box warrow"><div><b>🛡 HOME DEFENCE</b><br><small>whatever you don't send</small></div><div class="step"><span class="big2">${def}</span></div></div>
  <h2>SECRET ALLIANCE</h2>
  <div class="pf box"><select id="ally"><option value="">No alliance</option>${others.map(p => `<option ${st.ally === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>
  <p class="sub" style="margin:8px 0 0">If you both pick each other and don't attack each other: +50 each. If they trust you and you attack them anyway: <b>betrayal, +100</b>.</p></div>
  <h2>SPECIAL WEAPON</h2>
  <div class="pf box">
    <div class="grid2" style="padding:0">${[['rocket', '🚀 ROCKET'], ['spy', '🕵️ SPY'], ['pigeons', '🐦 PIGEONS']].map(([k, l]) => `<button data-sp="${k}" class="${st.special === k ? 'sel' : ''}" ${k === 'pigeons' ? 'style="grid-column:1/-1"' : ''} ${k === prevSp ? 'disabled' : ''}>${l}${k === prevSp ? ' (used)' : ''}</button>`).join('')}</div>
    <p class="sub" style="margin:10px 0">${st.special === 'rocket' ? `Blows up ${WAR_ROCKET} of the target's defending troops.` : st.special === 'spy' ? 'Shows you a rival\'s orders for this round, if they\'ve already declared.' : `The pigeon air force. 50/50: +${WAR_PIGEON} to all your attacks, or they poop on your own defence (−4).`}</p>
    ${st.special !== 'pigeons' ? `<select id="tgt">${others.map(p => `<option ${st.target === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>` : ''}
    ${st.special === 'spy' ? `<button class="go gold" id="spy" style="margin-top:12px">${st.spied ? 'SPY USED' : 'SEND THE SPY'}</button>${st.spied ? `<div class="spyrep">${st.spied}</div>` : ''}` : ''}
  </div>
  <div class="err" id="we"></div><button class="go" id="go">⚔️ ${r === 1 ? 'DECLARE WAR' : 'ATTACK AGAIN'}</button>`;
  bindNav();
  const save = () => { ls.set(KEY15W(r), st); const y = scrollY; warOrdersScreen(r); scrollTo(0, y) };
  app.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { const p = b.dataset.m; st.att[p] = Math.max(0, (st.att[p] || 0) + +b.dataset.d); if (others.reduce((a, q) => a + (st.att[q] || 0), 0) > T) st.att[p]--; save() });
  $('#ally').onchange = e => { st.ally = e.target.value; ls.set(KEY15W(r), st) };
  app.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { if (st.spied && b.dataset.sp !== 'spy') return toast('Your spy is already out. You can\'t switch now.'); st.special = b.dataset.sp; save() });
  const tg = $('#tgt'); if (tg) tg.onchange = e => { st.target = e.target.value; ls.set(KEY15W(r), st) };
  const sp = $('#spy'); if (sp) sp.onclick = () => { if (st.spied) return; const t = st.target, o = warOrders(r)[t];
    st.spied = o ? `<b>${esc(t)}'s secret orders:</b><br>${Object.entries(o.att || {}).filter(([, v]) => v).map(([k, v]) => `⚔️ ${v} troops at ${esc(k)}`).join('<br>') || 'No attacks.'}<br>🛡 ${o.def} at home · ally: ${esc(o.ally || 'none')} · ${o.special}` : `${esc(t)} hasn't declared yet. Your spy found nothing but snacks.`; save() };
  $('#go').onclick = async () => {
    if (st.special === prevSp) return $('#we').textContent = 'Pick a different special weapon this round.';
    const orders = { att: Object.fromEntries(others.map(p => [p, st.att[p] || 0])), def, ally: st.ally || null, special: st.special, target: st.special === 'rocket' ? st.target : null };
    const old = S.scores.find(s => s.day === 15 && s.player === me) || {};
    const rec = r === 1 ? { day: 15, player: me, score: 0, orders, at: Date.now() } : { ...old, orders2: orders, at: Date.now() };
    await DB.set('scores', '15_' + me, rec); S.scores = S.scores.filter(s => !(s.day === 15 && s.player === me)).concat(rec); deriveScores(); war();
  };
  live = null;
}
function warWait(r) {
  app.innerHTML = `<h1>DAY 15 · ${r === 1 ? 'ORDERS SENT' : 'ROUND 2 ORDERS SENT'}</h1>${hud()}${back}<div class="pf box">Your troops are in position. ${r === 1 ? 'Round 1' : 'Round 2'} starts the moment all 4 nations have declared.</div>
  <div class="pf box" style="margin-top:12px">${PLAYERS.map(p => `<div class="row"><span>${esc(nationOf(p).name)} <small style="color:var(--mute)">(${esc(p)})</small></span><b>${warOrders(r)[p] ? '<span class="ok">✓ ready</span>' : '…'}</b></div>`).join('')}</div>`;
  bindNav(); live = war;
}
function warLogHtml(R) {
  const N = p => `<b style="color:${nationOf(p).col === '#2b2b35' ? '#9aa3bd' : 'var(--gold)'}">${esc(nationOf(p).name)}</b>`;
  return R.log.map(l => `<div class="pf box wlog">${
    l.t === 'peace' ? `🕊 Nobody attacked ${N(l.T)}. Peaceful and slightly offended. <b>+50</b>` :
    l.t === 'battle' ? `⚔️ ${l.parts.map(x => N(x.A) + ` (${x.n})`).join(' + ')} attacked ${N(l.T)} (🛡 ${l.D}${l.rockets ? `, after ${l.rockets} 🚀` : ''})<br>${l.won ? `<span class="no">${esc(nationOf(l.T).name)} has fallen.</span> Attackers <b>+150</b> each and take ${eur(WAR_SPOILS)}.` : `<span class="ok">${esc(nationOf(l.T).name)} held the line.</span> <b>+100</b>`}` :
    l.t === 'betrayal' ? `🗡 <b>BETRAYAL.</b> ${N(l.A)} promised an alliance with ${N(l.B)}, then attacked them anyway. <b>+100</b>` :
    l.t === 'fakeally' ? `🤝 ${N(l.A)} wanted to ally with ${N(l.B)}, but ${N(l.B)} never trusted them. Good instincts.` :
    `🤝 ${N(l.A)} and ${N(l.B)} stayed loyal allies. <b>+50 each</b>`}</div>`).join('') +
    Object.entries(R.pigeon).map(([p, x]) => `<div class="pf box wlog">🐦 ${N(p)}'s pigeon air force ${x === 'attack' ? `joined the attack (+${WAR_PIGEON}).` : 'pooped on their own defence (−4).'}</div>`).join('');
}
function warReport(r) {
  const A = warAll(), last = r === 2 && A.R2 ? A.R2 : A.R1, pts = r === 2 ? A.pts : A.R1.pts;
  const ranked = PLAYERS.slice().sort((a, b) => pts[b] - pts[a]);
  app.innerHTML = `<h1>DAY 15 · ${r === 1 ? 'ROUND 1' : 'THE WAR IS OVER'}</h1>${hud()}${back}
  <div class="warmap">${PLAYERS.map(p => { const lost = last.spoils.some(s => s.from === p); return `<div class="wtile ${lost ? 'lost' : ''}" style="--nc:${nationOf(p).col}">${nationOf(p).dc ? dictatorSvg(nationOf(p).dc, S.players[p]?.avatar, 'av') : avatar(avOf(p))}<b>${esc(nationOf(p).name)}</b><span>${lost ? '🏳 CONQUERED' : '🏰 STANDING'}</span></div>` }).join('')}</div>
  ${r === 2 ? `<h2>ROUND 2 REPORT</h2>${warLogHtml(A.R2)}<h2>ROUND 1 REPORT</h2>${warLogHtml(A.R1)}` : `<h2>BATTLE REPORT</h2>${warLogHtml(A.R1)}`}
  <h2>${r === 1 ? 'SCORES AFTER ROUND 1' : 'FINAL WAR SCORES'}</h2><div class="pf box">${ranked.map((p, i) => `<div class="row"><span>#${i + 1} ${esc(nationOf(p).name)} <small style="color:var(--mute)">(${esc(p)})</small></span><b>${pts[p]} pts</b></div>`).join('')}</div>
  ${r === 1 ? `<div style="margin-top:16px"><button class="go" id="r2">⚔️ PREPARE ROUND 2 (${warTroops(me, 2)} TROOPS)</button></div>`
      : waBtn(`Advent Calendar · Day 15 War Day\n${nationOf(me).name}: ${A.spoils.filter(s => s.from === me).length ? `conquered ${A.spoils.filter(s => s.from === me).length === 1 ? 'once' : 'twice'} 🏳` : 'never conquered 🏰'} · ${A.pts[me]} pts ⚔️`) + dayBoard(15)}`;
  bindNav(); const b = $('#r2'); if (b) b.onclick = () => { ls.set(KEY15W(2) + '_go', 1); window.scrollTo(0, 0); war() };
  live = war;
}

// ---------- DAY 16: make your own banana bread ----------
const BB = {
  banana: [['Perfectly spotty', 1000, 60], ['Pitch-black and mushy', 0, 70], ['Still green', 400, 10]],
  butter: [['Real butter', 800, 40], ['"Butter-ish"', 200, 15], ['Kürbiskernöl', 300, 25]],
  extra: [['Chocolate chips', 600, 30, '#3a2418'], ['Walnuts', 400, 20, '#c8a06a'], ['Cinnamon', 200, 15, '#8a4b25'], ['Leberkäse cubes', 500, -10, '#e8a0a0'], ['A single sock', 0, -20, '#4f7ff0'], ['Ikkimel\'s tears', 1000, 5, '#9fe3ff']]
};
const KEY16 = () => 'adv_bb_' + P + me;
const bbShade = b => b < .25 ? '#f1d9a0' : b < .45 ? '#e8b866' : b < .7 ? '#c98a3a' : b < .85 ? '#8a5320' : '#2b1a10';
function loafSvg(r, cls = 'loaf') {
  const c = bbShade(r?.bake ?? .55), c2 = shade(c, .78), R = [], px = (x, y, f, w = 1, h = 1) => R.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`);
  px(0, 0, '#f3e6cf', 32, 20); px(3, 15, '#9aa3bd', 26, 2); px(2, 16, '#cfd6e4', 28, 2);
  px(5, 8, c, 22, 8); px(6, 6, c, 20, 2); px(8, 5, c, 16, 1); px(5, 14, c2, 22, 2); px(8, 6, shade(c, 1.15), 10, 1);
  if ((r?.bake ?? 0) < .85) { px(12, 6, shade(c, .7), 8, 1); px(14, 7, shade(c, .7), 4, 1) }
  (r?.extras || []).forEach((e, k) => { const col = BB.extra[e]?.[3]; if (!col) return; [[8, 9], [13, 11], [18, 9], [22, 12], [10, 12], [20, 7]].forEach(([x, y], j) => { if ((j + k) % 2 === 0) px(x + k, y, col) }) });
  if ((r?.extras || []).includes(4)) { px(24, 3, '#4f7ff0', 3, 4); px(25, 2, '#4f7ff0', 3, 1); px(24, 3, '#ffffff', 3, 1) }
  if ((r?.bake ?? 0) >= .85) { px(10, 2, '#6b6b6b88', 2, 2); px(16, 1, '#6b6b6b88', 2, 3); px(22, 2, '#6b6b6b88', 2, 2) }
  if (r?.mash > 45) { px(4, 15, '#f1d9a0', 3, 1); px(26, 15, '#f1d9a0', 3, 1) }
  return `<svg class="${cls}" viewBox="0 0 32 20" shape-rendering="crispEdges">${R.join('')}</svg>`;
}
const bbStars = p => S.scores.filter(s => s.day === 16 && s.rate && s.player !== p).map(s => s.rate[p] || 0);
const bbScore = p => { const s = S.scores.find(x => x.day === 16 && x.player === p); if (!s) return 0; return (s.base || 0) + bbStars(p).reduce((a, b) => a + b, 0) * 20 };

function bananaBread() {
  const mine = S.scores.find(s => s.day === 16 && s.player === me);
  if (mine) return bbResults();
  const st = ls.get(KEY16()) || { step: 0, banana: null, butter: null, extras: [], mash: 0, mix: [], temp: 120, bake: null, name: '' };
  const save = () => ls.set(KEY16(), st), next = () => { st.step++; save(); window.scrollTo(0, 0); bananaBread() };
  const cost = () => (st.banana != null ? BB.banana[st.banana][1] : 0) + (st.butter != null ? BB.butter[st.butter][1] : 0) + st.extras.reduce((a, e) => a + BB.extra[e][1], 0);
  const head = (t, n) => `<h1>DAY 16 · ${t}</h1>${hud(`<span>STEP <b>${n}/5</b></span>`)}<div class="bar"><i style="width:${(n - 1) * 20}%"></i></div>`;
  live = null;
  if (st.step === 0) {
    app.innerHTML = `<h1>DAY 16 · BANANA BREAD</h1>${hud()}${back}<div class="bbhero">${loafSvg({ bake: .55, extras: [0] }, 'loaf big')}</div>
    <div class="pf box">Bake the best banana bread in the group.<br><br><b>1.</b> Shop for ingredients (with your money)<br><b>2.</b> Mash the bananas<br><b>3.</b> Mix the batter<br><b>4.</b> Set the oven<br><b>5.</b> Take it out at the perfect moment<br><br>The game scores your bake. Then everyone rates the other loaves from 1 to 5 stars.</div>
    <div style="margin-top:16px"><button class="go" id="go">🍌 START BAKING</button></div>`;
    bindNav(); $('#go').onclick = next; return;
  }
  if (st.step === 1) {
    const sec = (k, label, multi) => `<h2>${label}</h2><div class="bbopts">${BB[k].map((o, i) => { const on = multi ? st.extras.includes(i) : st[k] === i; return `<button data-k="${k}" data-i="${i}" class="${on ? 'sel' : ''}"><b>${esc(o[0])}</b><span>${o[1] ? eur(o[1]) : 'free'}</span></button>` }).join('')}</div>`;
    app.innerHTML = `${head('THE SHOP', 1)}${sec('banana', 'BANANAS')}${sec('butter', 'FAT')}${sec('extra', 'ADD-INS (UP TO 2)', true)}
    <div class="pf box" style="margin-top:16px;text-align:center">Total: <b class="money">${eur(cost())}</b></div><div class="err" id="be"></div><button class="go" id="go">PAY & START ▶</button>`;
    bindNav();
    app.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k, i = +b.dataset.i; if (k === 'extra') { st.extras = st.extras.includes(i) ? st.extras.filter(x => x !== i) : st.extras.length < 2 ? [...st.extras, i] : st.extras } else st[k] = i; save(); const y = scrollY; bananaBread(); scrollTo(0, y) });
    $('#go').onclick = () => { if (st.banana == null || st.butter == null) return $('#be').textContent = 'Pick bananas and a fat.'; if (cost() > economy()[me].money) return $('#be').textContent = 'You can\'t afford that.'; st.spent = cost(); next() };
    return;
  }
  if (st.step === 2) {
    app.innerHTML = `${head('MASH', 2)}<div class="pf box">Tap as fast as you can for <b>6 seconds</b>. Aim for 30–40 mashes. Too few: lumpy. Too many: banana soup.</div>
    <div class="trib-timer"><b id="tm">6</b><span>seconds</span></div><button class="mashbtn" id="mash">🍌<br><span id="mc">0</span></button>`;
    let n = 0, t0 = null, done = false;
    $('#mash').onpointerdown = e => { e.preventDefault(); if (done) return; if (!t0) { t0 = Date.now(); const iv = setInterval(() => { const left = Math.max(0, 6 - (Date.now() - t0) / 1000); const el = $('#tm'); if (el) el.textContent = Math.ceil(left); if (left <= 0) { clearInterval(iv); done = true; st.mash = n; save(); toast(n < 30 ? 'Lumpy…' : n > 45 ? 'That\'s soup now.' : 'Perfect mash!'); setTimeout(next, 900) } }, 100) } n++; $('#mc').textContent = n };
    return;
  }
  if (st.step === 3) {
    app.innerHTML = `${head('MIX', 3)}<div class="pf box">Tap <b>STIR</b> when the spoon is in the green zone. 5 stirs.</div>
    <div class="mixbar"><i class="zone"></i><i class="spoon" id="sp"></i></div><p class="sub" style="text-align:center" id="mr">${st.mix.map(v => v ? '✅' : '❌').join(' ')}</p><button class="go" id="stir">STIR</button>`;
    let x = 0, dir = 1, alive = true, last = performance.now(); const sp = $('#sp'), spd = 1.1 + st.mix.length * .25;
    const tick = now => { if (!alive || !document.body.contains(sp)) return; const dt = (now - last) / 1000; last = now; x += dir * spd * dt; if (x > 1) { x = 1; dir = -1 } if (x < 0) { x = 0; dir = 1 } sp.style.left = (x * 92) + '%'; requestAnimationFrame(tick) };
    requestAnimationFrame(tick);
    $('#stir').onclick = () => { st.mix.push(x > .38 && x < .58 ? 1 : 0); save(); if (st.mix.length >= 5) { alive = false; setTimeout(next, 500) } else { alive = false; bananaBread() } };
    return;
  }
  if (st.step === 4) {
    app.innerHTML = `${head('THE OVEN', 4)}<div class="sticky">Grandma's recipe:<br><b>Bake at 350°F</b><br><small>(she refuses to use Celsius)</small></div>
    <div class="oven"><div class="dial">${st.temp}°C</div><input type="range" id="tp" min="100" max="250" step="5" value="${st.temp}"></div>
    <button class="go" id="go">PREHEAT ▶</button>`;
    $('#tp').oninput = e => { st.temp = +e.target.value; app.querySelector('.dial').textContent = st.temp + '°C' };
    $('#go').onclick = () => { save(); next() }; return;
  }
  if (st.step === 5) {
    app.innerHTML = `${head('BAKE', 5)}<div class="pf box">Watch it bake. Tap <b>TAKE IT OUT</b> when it's perfectly golden brown. Wait too long and it burns.</div>
    <div class="bbhero" id="lf"></div><p class="sub" style="text-align:center" id="bl">raw</p><button class="go" id="out">🧤 TAKE IT OUT</button>`;
    let b = 0, alive = true, last = performance.now(); const speed = .09 * (1 + Math.max(0, st.temp - 175) / 60);
    const tick = now => { if (!alive || !$('#lf')) return; b = Math.min(1, b + speed * (now - last) / 1000); last = now; $('#lf').innerHTML = loafSvg({ bake: b, extras: st.extras, mash: st.mash }, 'loaf big'); $('#bl').textContent = b < .25 ? 'raw' : b < .45 ? 'pale' : b < .7 ? 'golden brown ✨' : b < .85 ? 'very dark…' : 'BURNT 🔥'; if (b >= 1) { alive = false; take() } else requestAnimationFrame(tick) };
    const take = () => { alive = false; st.bake = b; save(); next() };
    requestAnimationFrame(tick); $('#out').onclick = take; return;
  }
  if (st.step === 6) {
    const ing = BB.banana[st.banana][2] + BB.butter[st.butter][2] + st.extras.reduce((a, e) => a + BB.extra[e][2], 0);
    const mash = Math.max(0, 100 - Math.abs(35 - st.mash) * 6), mix = st.mix.filter(Boolean).length * 20, oven = Math.max(0, 100 - Math.abs(175 - st.temp) * 3), bake = Math.max(0, Math.round(150 - Math.abs(.575 - st.bake) * 900));
    st.base = Math.max(0, ing + mash + mix + oven + bake); st.parts = { ing, mash, mix, oven, bake }; save();
    app.innerHTML = `<h1>DAY 16 · IT'S READY</h1>${hud()}<div class="bbhero">${loafSvg(st, 'loaf big')}</div>
    <div class="pf box">${[['Ingredients', ing], ['Mash (' + st.mash + ' taps)', mash], ['Mix', mix], ['Oven (' + st.temp + '°C)', oven], ['Bake', bake]].map(([l, v]) => `<div class="row"><span>${l}</span><b>${v}</b></div>`).join('')}<div class="row"><span><b>Bake score</b></span><b class="money">${st.base}</b></div></div>
    <h2>NAME YOUR BREAD</h2><input id="nm" maxlength="40" placeholder="e.g. The Sockdough" style="text-transform:none;letter-spacing:0;font:20px var(--t)">
    <div class="err" id="ne"></div><button class="go" id="go">🍞 SERVE IT</button>`;
    $('#go').onclick = async () => { const name = $('#nm').value.trim(); if (!name) return $('#ne').textContent = 'Every bread deserves a name.';
      const rec = { day: 16, player: me, score: 0, base: st.base, parts: st.parts, name, banana: st.banana, butter: st.butter, extras: st.extras, mash: st.mash, mix: st.mix, temp: st.temp, bake: st.bake, spent: st.spent || 0, at: Date.now() };
      await DB.set('scores', '16_' + me, rec); S.scores = S.scores.filter(s => !(s.day === 16 && s.player === me)).concat(rec); deriveScores(); bbResults() };
    return;
  }
}
function bbCard(s, rate) {
  return `<div class="pf box bbcard"><div class="bbhero" style="margin:0">${loafSvg(s, 'loaf')}</div><b class="tag">"${esc(s.name)}"</b><br><small style="color:var(--mute)">by ${esc(s.player)} · ${esc(BB.banana[s.banana][0].toLowerCase())} bananas, ${esc(BB.butter[s.butter][0].toLowerCase())}${s.extras.length ? ', ' + s.extras.map(e => BB.extra[e][0].toLowerCase()).map(esc).join(' + ') : ''} · baked at ${s.temp}°C</small>${rate || ''}</div>`;
}
function bbResults() {
  const mine = S.scores.find(s => s.day === 16 && s.player === me), all = S.scores.filter(s => s.day === 16), ready = PLAYERS.every(p => all.some(s => s.player === p));
  const others = all.filter(s => s.player !== me), r = mine.rate || {};
  app.innerHTML = `<h1>DAY 16 · THE BAKE-OFF</h1>${hud()}${back}${bbCard(mine, `<p style="margin:8px 0 0">Bake score: <b class="money">${mine.base}</b>${bbStars(me).length ? ` · ⭐ ${bbStars(me).join(' + ')}` : ''}</p>`)}
  ${waBtn(`Advent Calendar · Day 16 Banana Bread\nI baked "${mine.name}" 🍌🍞 (bake score ${mine.base})`)}
  <h2>${ready ? (mine.rate ? 'YOUR RATINGS' : 'RATE THE OTHER LOAVES') : 'WAITING FOR THE OTHER BAKERS'}</h2>
  ${!ready ? `<div class="pf box">${PLAYERS.map(p => `<div class="row"><span>${esc(p)}</span><b>${all.some(s => s.player === p) ? '<span class="ok">✓ baked</span>' : '…'}</b></div>`).join('')}</div>` :
      others.map(s => bbCard(s, `<div class="stars">${[1, 2, 3, 4, 5].map(n => `<button data-r="${esc(s.player)}" data-n="${n}" class="${(r[s.player] || 0) >= n ? 'on' : ''}" ${mine.rate ? 'disabled' : ''}>★</button>`).join('')}</div>`)).join('') +
      (mine.rate ? '' : '<div class="err" id="re"></div><button class="go" id="send">SUBMIT RATINGS</button>')}
  <p class="sub" style="text-align:center;margin-top:10px">Final score = bake score + 20 per star from the others.</p>${dayBoard(16)}`;
  bindNav();
  const pend = { ...r };
  app.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { pend[b.dataset.r] = +b.dataset.n; app.querySelectorAll(`[data-r="${b.dataset.r}"]`).forEach(x => x.classList.toggle('on', +x.dataset.n <= +b.dataset.n)) });
  const sd = $('#send'); if (sd) sd.onclick = async () => { const miss = others.find(s => !pend[s.player]); if (miss) return $('#re').textContent = `Rate ${miss.player}'s loaf first.`; await DB.set('scores', '16_' + me, { rate: pend }); mine.rate = pend; deriveScores(); bbResults() };
  live = bbResults;
}

// ---------- DAY 17: shark tank (cursed edition) ----------
const ST_OBJECTS = [['🖊', 'A pen'], ['🔌', 'A used Lightning cable'], ['🪨', 'A rock'],
  ['🧮', 'A calculator that only does +'], ['🪪', 'Someone else\'s student ID'], ['❄️', 'A snowball (melting)'],
  ['🦟', 'A mosquito drone'], ['📱', 'A phone that only calls your ex'], ['🎂', 'A cake that says "Congrats on the breakup"'], ['🔕', 'An app that leaves people on read for you'],
  ['🧊', 'An ice cube tray that makes one ice cube'], ['🕰', 'A clock that only shows the wrong time with confidence'], ['🧠', 'A hat that makes you sound smarter (it doesn\'t)'], ['🪑', 'A chair with three legs'], ['🐦', 'A pigeon translator'],
  ['💨', 'A jar of fresh mountain air from Tirol']];
const ST_BUDGET = 10000, ST_MULT = [2, 1, .5, 0], ST_LABEL = ['🚀 WENT VIRAL', '😐 BROKE EVEN', '📉 STRUGGLING', '💀 TOTAL FLOP'];
const stObjOf = async () => { const seed = await daySeed(17), o = shuffled(rng(seed), ST_OBJECTS); return Object.fromEntries(PLAYERS.map((p, i) => [p, o[i]])) };
const stRecs = () => S.scores.filter(s => s.day === 17);
const stRaised = p => stRecs().reduce((a, s) => a + (s.inv?.[p] || 0), 0);
const stDone = () => PLAYERS.every(p => stRecs().some(s => s.player === p && s.inv));
const stRank = () => PLAYERS.slice().sort((a, b) => stRaised(b) - stRaised(a) || hash(a + 'st') - hash(b + 'st'));
const stMult = p => ST_MULT[stRank().indexOf(p)];

async function sharkTank() {
  app.innerHTML = `<h1>DAY 17 · SHARK TANK</h1>${hud()}<p class="sub">The sharks are circling…</p>`;
  const objs = await stObjOf(), mine = stRecs().find(s => s.player === me);
  if (!mine) return stPitch(objs[me]);
  if (!PLAYERS.every(p => stRecs().some(s => s.player === p))) return stWait('pitch');
  if (!mine.inv) return stInvest();
  if (!stDone()) return stWait('invest');
  stResults();
}
function stPitch(o) {
  app.innerHTML = `<h1>DAY 17 · SHARK TANK</h1>${hud()}${back}
  <div class="pf box">You're on Shark Tank. Your product is <b>whatever you got below</b>. Pitch it to the other 3 sharks.<br><br>Every shark gets <b>€10,000</b> to invest in the others. You keep every euro invested in you. The product with the most money <b>goes viral</b> and pays its investors double. The one with the least <b>flops</b> and investors lose it all.</div>
  <div class="stobj"><span>${o[0]}</span><b>${esc(o[1])}</b></div>
  <h2>PRODUCT NAME</h2><input id="pn" maxlength="40" placeholder="e.g. SockPro Max™" style="text-transform:none;letter-spacing:0;font:20px var(--t)">
  <h2>YOUR PITCH</h2><textarea id="pt" maxlength="300" placeholder="Sharks, have you ever…"></textarea>
  <div class="err" id="pe"></div><button class="go" id="go">🦈 PITCH TO THE SHARKS</button>`;
  bindNav();
  $('#go').onclick = async () => { const name = $('#pn').value.trim(), pitch = $('#pt').value.trim(); if (!name || !pitch) return $('#pe').textContent = 'Give it a name and a pitch.';
    const rec = { day: 17, player: me, score: 0, obj: o, name, pitch, at: Date.now() }; await DB.set('scores', '17_' + me, rec); S.scores = S.scores.filter(s => !(s.day === 17 && s.player === me)).concat(rec); deriveScores(); sharkTank() };
  live = null;
}
function stWait(what) {
  const k = what === 'pitch' ? (p => stRecs().some(s => s.player === p)) : (p => stRecs().some(s => s.player === p && s.inv));
  app.innerHTML = `<h1>DAY 17 · SHARK TANK</h1>${hud()}${back}<div class="pf box">${what === 'pitch' ? 'Your pitch is in. Investing opens once all 4 have pitched.' : 'Your investments are in. The market opens once all 4 sharks have invested.'}</div>
  <div class="pf box" style="margin-top:12px">${PLAYERS.map(p => `<div class="row"><span>${esc(p)}</span><b>${k(p) ? `<span class="ok">✓ ${what === 'pitch' ? 'pitched' : 'invested'}</span>` : '…'}</b></div>`).join('')}</div>`;
  bindNav(); live = sharkTank;
}
function stInvest() {
  const others = stRecs().filter(s => s.player !== me), inv = ls.get('adv_st_' + P + me) || {};
  const draw = () => {
    const used = others.reduce((a, s) => a + (inv[s.player] || 0), 0);
    app.innerHTML = `<h1>DAY 17 · INVEST</h1><div class="pf hud"><span>TO INVEST <b>${eur(ST_BUDGET - used)}</b></span><span>of ${eur(ST_BUDGET)}</span></div>
    <p class="sub">Back the product you think the others will back too. Most money: viral, you get ×2. Least: flop, you lose it.</p>
    ${others.map(s => `<div class="pf box stcard"><div class="stobj sm"><span>${s.obj[0]}</span><b>${esc(s.name)}</b></div><small style="color:var(--mute)">${esc(s.player)} presents: ${esc(s.obj[1].toLowerCase())}</small>
      <div class="jdef" style="margin:10px 0">"${esc(s.pitch)}"</div>
      <div class="warrow" style="margin:0;border:0"><b>Your investment</b><div class="step"><button data-p="${esc(s.player)}" data-d="-1000">−</button><span style="min-width:80px">${eur(inv[s.player] || 0)}</span><button data-p="${esc(s.player)}" data-d="1000" ${used >= ST_BUDGET ? 'disabled' : ''}>+</button></div></div></div>`).join('')}
    <button class="go" id="go">💼 LOCK IN INVESTMENTS</button>`;
    app.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const p = b.dataset.p; inv[p] = Math.max(0, (inv[p] || 0) + +b.dataset.d); if (others.reduce((a, s) => a + (inv[s.player] || 0), 0) > ST_BUDGET) inv[p] -= 1000; ls.set('adv_st_' + P + me, inv); const y = scrollY; draw(); scrollTo(0, y) });
    $('#go').onclick = async () => { const clean = Object.fromEntries(others.map(s => [s.player, inv[s.player] || 0])); await DB.set('scores', '17_' + me, { inv: clean }); stRecs().find(s => s.player === me).inv = clean; deriveScores(); sharkTank() };
  };
  live = null; draw();
}
function stResults() {
  const rank = stRank(), mine = stRecs().find(s => s.player === me);
  const myReturn = Object.entries(mine.inv).reduce((a, [p, v]) => a + v * stMult(p) - v, 0);
  app.innerHTML = `<h1>DAY 17 · THE MARKET</h1>${hud()}${back}
  ${rank.map((p, i) => { const s = stRecs().find(x => x.player === p); return `<div class="pf box stcard stres r${i}"><div class="stlabel">${ST_LABEL[i]}</div><div class="stobj sm"><span>${s.obj[0]}</span><b>${esc(s.name)}</b></div><small style="color:var(--mute)">by ${esc(p)} · ${esc(s.obj[1].toLowerCase())}</small>
    <div class="jdef" style="margin:10px 0">"${esc(s.pitch)}"</div>
    <div class="row"><span>Raised</span><b class="money">${eur(stRaised(p))}</b></div>
    ${stRecs().filter(x => x.player !== p && x.inv[p]).map(x => `<div class="row"><span>${esc(x.player)} invested ${eur(x.inv[p])}</span><b class="${ST_MULT[i] >= 1 ? 'ok' : 'no'}">→ ${eur(x.inv[p] * ST_MULT[i])}</b></div>`).join('')}</div>` }).join('')}
  <div class="pf box"><div class="row"><span>You raised</span><b class="money">+${eur(stRaised(me))}</b></div><div class="row"><span>Your investments</span><b class="${myReturn >= 0 ? 'ok' : 'no'}">${myReturn >= 0 ? '+' : '−'}${eur(Math.abs(myReturn))}</b></div></div>
  ${waBtn(`Advent Calendar · Day 17 Shark Tank\nMy "${mine.name}" ${ST_LABEL[rank.indexOf(me)].slice(2).toLowerCase()} and raised ${eur(stRaised(me))} 🦈`)}
  ${dayBoard(17)}`;
  bindNav(); live = stResults;
}

// ---------- DAY 21: design your car + race ----------
const CARS = [
  { n: 'Fiat Panda', p: 25000, sp: 30, ha: 55, st: 20, L: 34, H: 9, c0: 9, c1: 27, top: 5, sf: 2, sb: 1 },
  { n: 'BMW M3', p: 60000, sp: 70, ha: 70, st: 50, L: 42, H: 7, c0: 12, c1: 30, top: 5, sf: 4, sb: 3 },
  { n: 'Porsche 911', p: 95000, sp: 85, ha: 85, st: 70, L: 40, H: 6, c0: 13, c1: 32, top: 5, sf: 4, sb: 8 },
  { n: 'Ferrari', p: 180000, sp: 95, ha: 80, st: 90, L: 44, H: 5, c0: 15, c1: 30, top: 4, sf: 6, sb: 5 },
  { n: 'Lamborghini', p: 220000, sp: 100, ha: 72, st: 95, L: 44, H: 5, c0: 13, c1: 31, top: 3, sf: 8, sb: 6 },
  { n: 'Rolls-Royce', p: 300000, sp: 60, ha: 40, st: 100, L: 46, H: 9, c0: 14, c1: 34, top: 6, sf: 2, sb: 2 }
];
const PAINTS = [['Racing red', '#d8323f', 0], ['Midnight blue', '#2a3a8b', 0], ['Lime green', '#7ad13c', 0], ['Hot pink', '#ff6fb5', 0], ['Banana yellow', '#ffd84d', 0], ['Matte black', '#2b2b35', 0], ['Pearl white', '#f4f1e8', 0], ['Chrome wrap', '#cfd6e4', 10000], ['Gold wrap', '#e9b84a', 25000]];
const UPGRADES = [['rims', 'Gold rims', 8000, 'st', 10], ['spoiler', 'Big spoiler', 5000, 'ha', 12], ['neon', 'Neon underglow', 6000, 'st', 15], ['nitro', 'Nitro', 15000, 'sp', 15], ['dice', 'Fuzzy dice', 500, 'st', 5]];
const HORNS = ['Classic beep', 'La Cucaracha', 'A goose', 'Plop cooing', 'Air horn', 'Ikkimel sample'];
const carCost = c => CARS[c.m].p + PAINTS[c.paint][2] + UPGRADES.filter(u => c.up?.[u[0]]).reduce((a, u) => a + u[2], 0);
const carStats = c => { const s = { sp: CARS[c.m].sp, ha: CARS[c.m].ha, st: CARS[c.m].st + (PAINTS[c.paint][2] ? 15 : 0) }; UPGRADES.forEach(u => { if (c.up?.[u[0]]) s[u[3]] += u[4] }); return s };
function carSvg(c, cls = 'car') {
  const M = CARS[c.m], col = PAINTS[c.paint][1], d = shade(col, .72), hi = shade(col, 1.25), R = [], px = (x, y, f, w = 1, h = 1) => R.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`);
  const x0 = Math.round((48 - M.L) / 2), base = 19, by = base - M.H;
  if (c.up?.neon) px(x0 + 2, base + 1, '#3cf0d0aa', M.L - 4, 2);
  px(x0 + 1, by, col, M.L - 2, M.H); px(x0, by + 1, col, M.L, M.H - 2); px(x0 + 1, base - 2, d, M.L - 2, 2); px(x0 + 2, by, hi, M.L - 4, 1);
  for (let r = 0; r < M.top + 1; r++) { const y = by - 1 - r, a = x0 + M.c0 + Math.round(r * M.sb / (M.top + 1)), b = x0 + M.c1 - Math.round(r * M.sf / (M.top + 1)); px(a, y, r === M.top ? hi : col, Math.max(1, b - a)) }
  const wy = by - M.top, wa = x0 + M.c0 + Math.round(M.top * M.sb / (M.top + 1)) + 1, wb = x0 + M.c1 - Math.round(M.top * M.sf / (M.top + 1)) - 1;
  px(wa, wy + 1, '#9fd3ff', Math.max(1, wb - wa), M.top - 1); px(Math.round((wa + wb) / 2), wy + 1, col, 1, M.top - 1); px(wa + 1, wy + 1, '#ffffff88', 2, 1);
  px(x0 + M.L - 2, by + 1, '#ffe9a0', 2, 2); px(x0, by + 1, '#e8374a', 1, 2);
  if (c.m === 5) { px(x0 + M.L - 3, by + 2, '#cfd6e4', 3, M.H - 4); px(x0 + M.L - 4, by - 2, '#cfd6e4', 1, 2) }
  if (c.m === 0) px(x0 + 3, by + 3, '#ffffff66', 4, 1);
  if (c.up?.spoiler) { px(x0 - 1, by - 4, d, 5, 1); px(x0 + 1, by - 3, d, 1, 3) }
  if (c.up?.dice) { px(Math.round((wa + wb) / 2) + 2, wy + 2, '#ff6fb5', 1, 1); px(Math.round((wa + wb) / 2) + 3, wy + 3, '#ff6fb5', 1, 1) }
  if (c.arthur) { px(wa + 2, wy + 1, '#141016', 2, 1); px(wa + 2, wy + 2, '#f3c6a0', 2, 2) }
  const wr = c.up?.rims ? '#ffd84d' : '#9aa3bd', wheel = x => { px(x - 2, base - 2, '#1b1b1b', 5, 5); px(x - 3, base - 1, '#1b1b1b', 7, 3); px(x - 1, base - 1, wr, 3, 3); px(x, base, '#555', 1, 1) };
  wheel(x0 + 7); wheel(x0 + M.L - 8);
  if (c.sticker) { px(x0 + 2, by + 2, '#fff8ec', 6, 2); px(x0 + 3, by + 2.7, d, 4, .5) }
  return `<svg class="${cls}" viewBox="0 0 48 24" shape-rendering="crispEdges">${R.join('')}</svg>`;
}
const carRecs = () => S.scores.filter(s => s.day === 21 && s.car);
const carsReady = () => PLAYERS.every(p => carRecs().some(s => s.player === p));
function carRace() {
  const seed = hash(carRecs().map(s => s.player + s.at).join('|')), r = rng(seed), hitch = PLAYERS[Math.floor(r() * 4)];
  const res = PLAYERS.map(p => { const c = carRecs().find(s => s.player === p).car, st = carStats(c), t = 1000 / (st.sp * .65 + st.ha * .35 + (p === hitch ? -6 : 0) + r() * 28); return { p, c: { ...c, arthur: p === hitch }, t } }).sort((a, b) => a.t - b.t);
  return { res, hitch };
}
const carVotes = p => S.scores.filter(s => s.day === 21 && s.vote === p && s.player !== p).length;
const carScore = p => { if (!carsReady()) return 0; const i = carRace().res.findIndex(x => x.p === p); return [300, 200, 100, 0][i] + carVotes(p) * 100 };

function day21() {
  const mine = carRecs().find(s => s.player === me);
  if (mine) return carsReady() ? carShow() : carWait();
  const st = ls.get('adv_car_' + P + me) || { m: 0, paint: 0, up: {}, horn: 0, sticker: '' };
  const money = economy()[me].money, cost = carCost(st), s = carStats(st), save = () => ls.set('adv_car_' + P + me, st);
  const bar = (l, v) => `<div class="cstat"><span>${l}</span><div><i style="width:${Math.min(100, v)}%"></i></div><b>${v}</b></div>`;
  app.innerHTML = `<h1>DAY 21 · DESIGN YOUR CAR</h1>${hud()}${back}
  <div class="garage">${carSvg(st, 'car big')}${st.sticker ? `<div class="stk">"${esc(st.sticker)}"</div>` : ''}</div>
  <div class="pf box">${bar('SPEED', s.sp)}${bar('HANDLING', s.ha)}${bar('STYLE', s.st)}<div class="row" style="margin-top:8px"><span>Price</span><b class="${cost > money ? 'no' : 'money'}">${eur(cost)}</b></div><div class="row"><span>Your money</span><b>${eur(money)}</b></div></div>
  <h2>MODEL</h2><div class="bbopts">${CARS.map((c, i) => `<button data-m="${i}" class="${st.m === i ? 'sel' : ''}" ${c.p > money ? 'disabled' : ''}><b>${esc(c.n)}</b><span>${eur(c.p)}${c.p > money ? ' 🔒' : ''}</span></button>`).join('')}</div>
  <h2>PAINT</h2><div class="paints">${PAINTS.map((p, i) => `<button data-paint="${i}" class="${st.paint === i ? 'on' : ''}" style="background:${p[1]}" title="${esc(p[0])}">${p[2] ? '€' : ''}</button>`).join('')}</div><p class="sub" style="text-align:center">${esc(PAINTS[st.paint][0])}${PAINTS[st.paint][2] ? ' · ' + eur(PAINTS[st.paint][2]) : ''}</p>
  <h2>UPGRADES</h2><div class="bbopts">${UPGRADES.map(u => `<button data-up="${u[0]}" class="${st.up[u[0]] ? 'sel' : ''}"><b>${esc(u[1])}</b><span>${eur(u[2])} · +${u[4]} ${u[3] === 'sp' ? 'speed' : u[3] === 'ha' ? 'handling' : 'style'}</span></button>`).join('')}</div>
  <h2>HORN</h2><select id="horn">${HORNS.map((h, i) => `<option value="${i}" ${st.horn === i ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select>
  <h2>BUMPER STICKER</h2><input id="stk" maxlength="18" placeholder="e.g. MY OTHER CAR IS A SLED" value="${esc(st.sticker)}" style="text-transform:none;letter-spacing:0;font:18px var(--t)">
  <div class="err" id="ce"></div><button class="go" id="buy">🏎 BUY IT (${eur(cost)})</button>
  <p class="sub" style="text-align:center;margin-top:8px">Once all 4 cars are bought, they race. Then everyone votes for the best-looking car.</p>`;
  bindNav();
  const re = () => { save(); const y = scrollY; day21(); scrollTo(0, y) };
  app.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { st.m = +b.dataset.m; re() });
  app.querySelectorAll('[data-paint]').forEach(b => b.onclick = () => { st.paint = +b.dataset.paint; re() });
  app.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { st.up[b.dataset.up] = !st.up[b.dataset.up]; re() });
  $('#horn').onchange = e => { st.horn = +e.target.value; save() };
  $('#stk').onchange = e => { st.sticker = e.target.value.trim(); re() };
  $('#buy').onclick = async () => { st.sticker = $('#stk').value.trim(); if (carCost(st) > economy()[me].money) return $('#ce').textContent = 'You can\'t afford this. Remove something or pick a cheaper car.';
    const rec = { day: 21, player: me, score: 0, car: { ...st }, spent: carCost(st), at: Date.now() }; await DB.set('scores', '21_' + me, rec); S.scores = S.scores.filter(s => !(s.day === 21 && s.player === me)).concat(rec); deriveScores(); day21() };
  live = null;
}
function carWait() {
  const mine = carRecs().find(s => s.player === me);
  app.innerHTML = `<h1>DAY 21 · YOUR NEW CAR</h1>${hud()}${back}<div class="garage">${carSvg(mine.car, 'car big')}</div>
  <div class="pf box"><b class="tag">${esc(CARS[mine.car.m].n.toUpperCase())}</b> · ${esc(PAINTS[mine.car.paint][0])}<br>Horn: ${esc(HORNS[mine.car.horn])}${mine.car.sticker ? `<br>Sticker: "${esc(mine.car.sticker)}"` : ''}</div>
  <h2>WAITING FOR THE OTHER DRIVERS</h2><div class="pf box">${PLAYERS.map(p => `<div class="row"><span>${esc(p)}</span><b>${carRecs().some(s => s.player === p) ? '<span class="ok">✓ in the garage</span>' : '…'}</b></div>`).join('')}</div>`;
  bindNav(); live = carWait;
}
function carShow() {
  const { res, hitch } = carRace(), mine = S.scores.find(s => s.day === 21 && s.player === me), seen = ls.get('adv_race_' + P + me);
  app.innerHTML = `<h1>DAY 21 · THE RACE</h1>${hud()}${back}
  <div class="pf track" id="trk">${res.slice().sort((a, b) => PLAYERS.indexOf(a.p) - PLAYERS.indexOf(b.p)).map(x => `<div class="lane"><span>${esc(x.p)}</span><div class="rc" data-t="${x.t}">${carSvg(x.c, 'car')}</div></div>`).join('')}<i class="finish"></i></div>
  <button class="go" id="go" ${seen ? 'style="display:none"' : ''}>🏁 START THE RACE</button>
  <div id="after" ${seen ? '' : 'class="hide"'}>
    <div class="pf box" style="margin-top:14px">🧍 <b>Arthur</b> was hitchhiking and jumped into <b>${esc(hitch)}</b>'s car. Extra weight.</div>
    <h2>RESULTS</h2><div class="pf box">${res.map((x, i) => `<div class="row"><span>${['🥇', '🥈', '🥉', '4.'][i]} ${esc(x.p)} · ${esc(CARS[x.c.m].n)}</span><b>${(x.t * 6).toFixed(2)}s</b></div>`).join('')}</div>
    <h2>${mine.vote ? 'YOU VOTED FOR' : 'VOTE: BEST-LOOKING CAR'}</h2>
    <div class="cgrid2">${res.filter(x => x.p !== me).map(x => `<div class="pf box" style="text-align:center">${carSvg(x.c, 'car')}<b>${esc(x.p)}</b><br><small style="color:var(--mute)">${esc(CARS[x.c.m].n)} · ${esc(PAINTS[x.c.paint][0])}${x.c.sticker ? ` · "${esc(x.c.sticker)}"` : ''}</small>${mine.vote ? (mine.vote === x.p ? '<p class="tag">★ YOUR VOTE</p>' : '') : `<button class="go grn" data-vote="${esc(x.p)}" style="margin-top:10px">VOTE</button>`}</div>`).join('')}</div>
    ${waBtn(`Advent Calendar · Day 21 The Race\nI drove a ${CARS[mine.car.m].n} and finished ${['1st 🥇', '2nd 🥈', '3rd 🥉', 'last 🐌'][res.findIndex(x => x.p === me)]} 🏎`)}
    <p class="sub" style="text-align:center;margin-top:10px">Points: 300/200/100/0 for the race + 100 per style vote.</p>${dayBoard(21)}</div>`;
  bindNav();
  const run = () => { const T = 5200, max = Math.max(...res.map(x => x.t)), t0 = performance.now(), els = [...app.querySelectorAll('.rc')];
    const f = now => { const k = (now - t0) / T; els.forEach(e => { const fin = +e.dataset.t / max; e.style.left = `calc(${Math.min(1, k / fin) * 100}% * .82)` }); if (k < 1) requestAnimationFrame(f); else { ls.set('adv_race_' + P + me, 1); $('#after').classList.remove('hide') } }; requestAnimationFrame(f) };
  if (seen) app.querySelectorAll('.rc').forEach(e => e.style.left = 'calc(100% * .82)');
  const g = $('#go'); if (g) g.onclick = () => { g.style.display = 'none'; run() };
  app.querySelectorAll('[data-vote]').forEach(b => b.onclick = async () => { await DB.set('scores', '21_' + me, { vote: b.dataset.vote }); mine.vote = b.dataset.vote; deriveScores(); carShow() });
  live = carShow;
}

// ---------- DAY 22: sledding run — arthur's revenge ----------
const AR_RUNS = 3, KEY22 = () => 'adv_ar_' + P + me;
const arMood = p => { const s = S.scores.find(x => x.day === 2 && x.player === p); const left = s?.arthurLeft || 0, saved = s?.arthurSaved || 0; return Math.max(-2, Math.min(3, left - saved)) };
const arMoodText = m => m >= 3 ? 'FURIOUS. You left him behind every time.' : m >= 1 ? 'Angry. He remembers what you did.' : m === 0 ? 'Neutral. He hasn\'t decided about you yet.' : 'Grateful. You saved him, so he might help you.';
function arthurRevenge() {
  const st = ls.get(KEY22()) || { runs: [] }, prev = S.scores.find(s => s.day === 22 && s.player === me);
  if (st.runs.length >= AR_RUNS || (prev && !st.runs.length)) return arResults();
  const m = arMood(me);
  if (!st.started) {
    app.innerHTML = `<h1>DAY 22 · ARTHUR'S REVENGE</h1>${hud()}${back}
    <div class="pf box">Arthur is back on the mountain. And he remembers <b>exactly</b> what you did on Day 2.</div>
    <div class="pf box armood m${Math.max(0, m)}"><b class="tag">ARTHUR'S MOOD</b><br>${arMoodText(m)}</div>
    <div class="pf box">He's sledding right behind you. Dodge everything and stay ahead. If he catches you, the run is over.<br><br>${m >= 2 ? 'He will throw snowballs at you. 🌨' : m < 0 ? 'Sometimes he throws you a ⭐ boost.' : 'He just wants to catch you.'}<br><br><b>${AR_RUNS} runs</b>, best one counts.</div>
    <div style="margin-top:16px"><button class="go" id="go">▶ RUN</button></div>`;
    bindNav(); $('#go').onclick = () => { st.started = 1; ls.set(KEY22(), st); arthurRevenge() }; return;
  }
  const W = 100, H = 150, PY = 66, run = st.runs.length + 1;
  app.innerHTML = `<h1>DAY 22 · ARTHUR'S REVENGE</h1>${hud(`<span>RUN <b>${run}/${AR_RUNS}</b></span>`)}
  <div class="pf sled"><canvas id="sc" width="${W}" height="${H}"></canvas><div class="sledhud" id="sh">0 m</div><div class="argap" id="gp"></div><div class="ov hide" id="ov"></div></div>
  <div class="grid2 ctl"><button id="L">◀</button><button id="R">▶</button></div>`;
  const cv = $('#sc'), cx = cv.getContext('2d'), sh = $('#sh'), ov = $('#ov'), gp = $('#gp'), ME = sledSprite(avOf(me));
  const AS = { p: { ...SPR.arthur.p, B: '#8a4b25', b: '#5e3217', R: m >= 2 ? '#e8374a' : '#231f24' }, m: ['..NNN...', '.NNNNN..', '.RSRS...', '..SSS...', '.YYYYYY.', 'BBBBBBBB', '.b....b.'] };
  let x = W / 2, vx = 0, t = 0, score = 0, speed = 50, spawn = .7, obs = [], balls = [], stars = [], specks = [], gap = 55, ax = W / 2, boost = 0, throwT = 2.5, left = false, right = false, dead = false, alive = true, last = performance.now(), shakeT = 0, why = '';
  for (let i = 0; i < 26; i++) specks.push({ x: Math.random() * W, y: Math.random() * H });
  const hold = (b, set) => { b.addEventListener('pointerdown', e => { e.preventDefault(); set(true) }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, e => { e.preventDefault(); set(false) })) };
  hold($('#L'), v => left = v); hold($('#R'), v => right = v);
  cv.addEventListener('pointerdown', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); if (e.clientX - r.left < r.width / 2) left = true; else right = true });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => cv.addEventListener(ev, () => left = right = false));
  const kd = e => { if (e.key === 'ArrowLeft' || e.key === 'a') left = true; if (e.key === 'ArrowRight' || e.key === 'd') right = true };
  const ku = e => { if (e.key === 'ArrowLeft' || e.key === 'a') left = false; if (e.key === 'ArrowRight' || e.key === 'd') right = false };
  addEventListener('keydown', kd); addEventListener('keyup', ku); window.__kd = kd;
  const stop = () => { alive = false; removeEventListener('keydown', kd); removeEventListener('keyup', ku) };
  const add = () => { const r = Math.random(), type = r < .45 ? 'tree' : r < .65 ? 'rock' : 'drunk', s = SPR[type]; obs.push({ type, s, x: 2 + Math.random() * (W - 4 - s.m[0].length), y: H + 4, ph: Math.random() * 6, flip: Math.random() < .5 }) };
  const hit = o => { const w = o.s.m[0].length, h = o.s.m.length; return x + 4 > o.x + w * .25 && x - 4 < o.x + w * .75 && PY + 9 > o.y + h * .45 && PY + 3 < o.y + h };
  const end = reason => {
    if (dead) return; dead = true; why = reason; shakeT = .5;
    setTimeout(() => {
      stop(); const mtr = Math.round(score); st.runs.push({ m: mtr, why }); ls.set(KEY22(), st);
      const leftRuns = AR_RUNS - st.runs.length, best = Math.max(...st.runs.map(r => r.m));
      ov.innerHTML = `<div><div class="broke">${why === 'caught' ? 'ARTHUR GOT YOU' : 'BROKE YOUR FACE'}</div><div class="big" style="font-size:44px">${mtr} m</div>
      <p>${why === 'caught' ? (m >= 2 ? '"This is for leaving me in the snow."' : '"Tag. You\'re it."') : 'Arthur sleds past and waves.'}</p><p class="sub">Best so far: ${best} m</p>
      <button class="go" id="again">${leftRuns ? `▶ RUN ${st.runs.length + 1} (${leftRuns} LEFT)` : '▶ SEE RESULTS'}</button></div>`;
      ov.classList.remove('hide'); $('#again').onclick = () => { window.scrollTo(0, 0); leftRuns ? arthurRevenge() : arResults() };
    }, 700);
  };
  const frame = now => {
    if (!alive) return; if (!document.body.contains(cv)) return stop();
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!dead) {
      t += dt; speed = Math.min(170, 50 + t * 3.6) + (boost > 0 ? 40 : 0); boost = Math.max(0, boost - dt);
      vx += ((right ? 1 : 0) - (left ? 1 : 0)) * 260 * dt; if (!left && !right) vx *= Math.pow(.02, dt); vx = Math.max(-60, Math.min(60, vx)); x = Math.max(5, Math.min(W - 5, x + vx * dt));
      const dy = speed * dt; score += dy / 6;
      // arthur: closes in slowly, faster the angrier he is; obstacles you graze slow you down
      const chase = 2.2 + Math.max(0, m) * 1.1 + t * .05 - (boost > 0 ? 14 : 0);
      gap = Math.min(60, gap - chase * dt); ax += Math.max(-30 * dt, Math.min(30 * dt, x - ax));
      if (gap <= 3) end('caught');
      obs.forEach(o => { o.y -= dy; if (o.type === 'drunk') { o.ph += dt * 3; o.x += Math.sin(o.ph) * 8 * dt } }); obs = obs.filter(o => o.y > -30);
      specks.forEach(s => { s.y -= dy; if (s.y < 0) { s.y += H; s.x = Math.random() * W } });
      spawn -= dt; if (spawn <= 0) { add(); spawn = Math.max(.36, 1.1 - t * .016) * (.7 + Math.random() * .6) }
      throwT -= dt;
      if (throwT <= 0 && gap < PY - 6) { throwT = m >= 3 ? 1.3 : 2.2; if (m >= 2) balls.push({ x: ax, y: PY - gap + 6, vx: (x - ax) * .9, vy: 55 }); else if (m < 0 && Math.random() < .5) stars.push({ x: ax, y: PY - gap + 6, vx: (x - ax) * .8, vy: 45 }) }
      balls.forEach(b => { b.x += b.vx * dt; b.y += b.vy * dt }); stars.forEach(b => { b.x += b.vx * dt; b.y += b.vy * dt });
      for (const b of balls) if (Math.abs(b.x - x) < 4 && Math.abs(b.y - (PY + 5)) < 4) { b.hit = 1; gap -= 12; shakeT = .25; toast('Snowball! Arthur gains on you') }
      for (const b of stars) if (Math.abs(b.x - x) < 5 && Math.abs(b.y - (PY + 5)) < 5) { b.hit = 1; boost = 1.5; gap += 10; toast('⭐ Boost from Arthur') }
      balls = balls.filter(b => !b.hit && b.y < H); stars = stars.filter(b => !b.hit && b.y < H);
      for (const o of obs) if (hit(o)) { end('crash'); break }
      sh.textContent = Math.round(score) + ' m'; gp.textContent = gap < 15 ? '⚠️ ARTHUR IS RIGHT BEHIND YOU' : gap < 30 ? 'Arthur is getting closer…' : '';
    }
    if (shakeT > 0) shakeT -= dt;
    cx.save(); if (shakeT > 0) cx.translate(Math.round((Math.random() - .5) * 6), Math.round((Math.random() - .5) * 6));
    cx.fillStyle = '#eef3ff'; cx.fillRect(-4, -4, W + 8, H + 8); cx.fillStyle = '#d3ddf2'; specks.forEach(s => cx.fillRect(Math.round(s.x), Math.round(s.y), 2, 1));
    obs.slice().sort((a, b) => a.y - b.y).forEach(o => { cx.fillStyle = '#0000001f'; cx.fillRect(Math.round(o.x + 1), Math.round(o.y + o.s.m.length), o.s.m[0].length - 1, 2); drawSpr(cx, o.s, o.x, o.y, o.flip) });
    const ay = PY - gap; if (ay > -10) { cx.fillStyle = '#c2cde8'; cx.fillRect(Math.round(ax - 3), Math.round(ay - 12), 1, 12); cx.fillRect(Math.round(ax + 3), Math.round(ay - 12), 1, 12); drawSpr(cx, AS, ax - 4, ay); if (m >= 2) { cx.fillStyle = '#e8374a'; cx.font = '7px "Pixelify Local",sans-serif'; cx.fillText('!!', Math.round(ax + 5), Math.round(ay + 2)) } }
    cx.fillStyle = '#ffffff'; balls.forEach(b => { cx.fillRect(Math.round(b.x - 1), Math.round(b.y - 2), 3, 4); cx.fillRect(Math.round(b.x - 2), Math.round(b.y - 1), 5, 2) });
    cx.fillStyle = '#ffd84d'; stars.forEach(b => { cx.fillRect(Math.round(b.x - 2), Math.round(b.y), 5, 1); cx.fillRect(Math.round(b.x), Math.round(b.y - 2), 1, 5) });
    if (dead && why === 'crash') { cx.save(); cx.translate(Math.round(x), PY + 5); cx.rotate(1.2); drawSpr(cx, ME, -5, -5); cx.restore() } else drawSpr(cx, ME, x - 5, PY, vx < -20);
    if (boost > 0) { cx.fillStyle = '#ffd84d88'; cx.fillRect(Math.round(x - 1), PY - 6, 2, 5) }
    cx.restore(); requestAnimationFrame(frame);
  };
  live = null; requestAnimationFrame(frame);
}
async function arResults() {
  const st = ls.get(KEY22()) || { runs: [] };
  let s = S.scores.find(x => x.day === 22 && x.player === me);
  if (st.runs.length && (!s || st.runs.length > (s.runs?.length || 0))) { const best = Math.max(...st.runs.map(r => r.m)); s = { day: 22, player: me, score: best, runs: st.runs, at: Date.now() }; await DB.set('scores', '22_' + me, s); S.scores = S.scores.filter(x => !(x.day === 22 && x.player === me)).concat(s) }
  app.innerHTML = `<h1>DAY 22 · DONE</h1>${hud()}${back}<div class="big">${s.score} m</div><p class="sub" style="text-align:center">your best run</p>
  <div class="pf box">${(s.runs || []).map((r, i) => `<div class="row"><span>Run ${i + 1} · ${r.why === 'caught' ? 'caught by Arthur' : 'crashed'}</span><b>${r.m} m</b></div>`).join('')}</div>
  ${waBtn(`Advent Calendar · Day 22 Arthur's Revenge\nBest run: ${s.score} m 🛷 · ${(s.runs || []).filter(r => r.why === 'caught').length}× caught by Arthur`)}
  ${dayBoard(22)}`;
  bindNav(); live = null;
}

// ---------- DAY 24: grand finale (leaderboard, awards, merry christmas) ----------
function finAwards() {
  const E = economy(), top = (f, lowest) => { const v = PLAYERS.map(p => [p, f(p)]).filter(x => x[1] != null && !Number.isNaN(x[1])); if (!v.length) return null; v.sort((a, b) => lowest ? a[1] - b[1] : b[1] - a[1]); return v[0] };
  const sc = (d, p) => S.scores.find(s => s.day === d && s.player === p);
  return [
    ['💰', 'Richest of them all', top(p => E[p].money), v => eur(v)],
    ['🎰', 'High roller', top(p => (sc(9, p) || sc(20, p)) ? [9, 20].reduce((a, d) => a + (sc(d, p)?.score || 0), 0) : null), v => (v >= 0 ? '+' : '') + eur(v)],
    ['🛷', 'Arthur\'s best friend', top(p => sc(2, p) ? (sc(2, p).arthurSaved || 0) : null), v => `saved him ${v}×`],
    ['🗡', 'Arthur\'s worst enemy', top(p => sc(2, p) ? (sc(2, p).arthurLeft || 0) : null), v => `left him ${v}×`],
    ['⚖️', 'Most wanted', top(p => sc(11, p) ? tribScore(p) : null, true), v => `${Math.floor(v / 100)} not-guilty votes`],
    ['🏫', 'Escape artist', top(p => sc(12, p)?.secs ?? null, true), v => `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`],
    ['🐦', 'Flappy champion', top(p => sc(5, p)?.score ?? null), v => `${v} pipes`],
    ['🍌', 'Master baker', top(p => sc(16, p) ? bbStars(p).reduce((a, b) => a + b, 0) : null), v => `${v} stars`],
    ['👕', 'Fashion icon', top(p => buysOf(p).length || null), v => `${v} shirt${v === 1 ? '' : 's'}`],
    ['🏆', 'Most daily wins', top(p => E[p].log.filter(l => l.t === 'place' && l.rank === 1).length || null), v => `${v} win${v === 1 ? '' : 's'}`]
  ].filter(a => a[2]);
}
function finale() {
  const E = economy(), ranked = PLAYERS.slice().sort((a, b) => E[b].money - E[a].money), played = new Set(S.scores.filter(s => s.player === me && s.day < 24).map(s => s.day)).size;
  const car = S.scores.find(s => s.day === 21 && s.player === me)?.car, goat = S.scores.find(s => s.day === 4 && s.player === me)?.goat, dict = S.scores.find(s => s.day === 7 && s.player === me)?.dict, wins = E[me].log.filter(l => l.t === 'place' && l.rank === 1).length;
  app.innerHTML = `<h1>DAY 24 · MERRY CHRISTMAS</h1>${hud()}${back}
  <div class="xmas"><div class="finhero">🎄</div><b>Merry Christmas!</b><p>24 days, 4 players, way too much Arthur. Thank you for playing.</p></div>
  <h2>THE FINAL PODIUM</h2><div class="podium">${[1, 0, 2].map(i => ranked[i] ? `<div class="pod p${i}"><div class="pav">${avatar(avOf(ranked[i]))}</div><b>${esc(ranked[i])}</b><span>${eur(E[ranked[i]].money)}</span><div class="step">${i + 1}</div></div>` : '').join('')}</div>
  ${ranked[3] ? `<p class="sub" style="text-align:center">4th: ${esc(ranked[3])} · ${eur(E[ranked[3]].money)}</p>` : ''}
  <h2>THE AWARDS</h2><div class="awards">${finAwards().map(([ic, n, w, f]) => `<div class="pf award"><span>${ic}</span><b>${esc(n)}</b><div>${esc(w[0])}</div><small>${f(w[1])}</small></div>`).join('')}</div>
  <h2>GROUP PHOTO</h2><div class="pf groupphoto"><div class="gp-tree">🎄</div><div class="gp-row">${PLAYERS.map(p => `<div>${avatar(avOf(p))}<small>${esc(p)}</small></div>`).join('')}</div><div class="gp-cap">Advent Calendar · December 2026</div></div>
  <h2>YOUR DECEMBER WRAPPED</h2><div class="wrapped">
    <div><small>Days played</small><b>${played}/23</b></div><div><small>Daily wins</small><b>${wins}</b></div>
    <div><small>Started with</small><b>${eur(START_MONEY)}</b></div><div><small>Ended with</small><b>${eur(E[me].money)}</b></div>
    ${goat != null ? `<div class="wide"><small>You were the</small><b>${esc(GOATS[goat].n)}</b></div>` : ''}
    ${dict ? `<div class="wide"><small>Supreme leader of</small><b>${esc(dict.country)}</b></div>` : ''}
    ${car ? `<div class="wide"><small>You drove a</small><b>${esc(CARS[car.m].n)}</b></div>` : ''}
    <div class="wide"><small>Final rank</small><b>#${ranked.indexOf(me) + 1} of 4</b></div></div>
  ${waBtn(`Advent Calendar · Merry Christmas 🎄\nFinal rank: #${ranked.indexOf(me) + 1} with ${eur(E[me].money)}\n${wins} daily win${wins === 1 ? '' : 's'} · ${played}/23 days played${goat != null ? `\nI was the ${GOATS[goat].n}` : ''}`)}`;
  bindNav(); live = finale;
}

// ---------- DAY 10: most likely to ----------
const MLT = ['get genuinely lost while following Google Maps', 'call a "quick nap" and wake up six hours later', 'become a politician', 'go bankrupt', 'check who viewed their story first', 'get arrested for being drunk and disorderly', 'lock themselves out of the house', 'say "what did I miss?" after 300 unread messages', 'say "I\'m broke" and then show up with a €7 latte'];
const mltRecs = () => S.scores.filter(s => s.day === 10 && s.votes);
function mostLikely() {
  const mine = mltRecs().find(s => s.player === me);
  if (mine) return mltResults();
  const st = ls.get('adv_mlt_' + P + me) || { i: 0, v: {} };
  if (st.i >= MLT.length) { (async () => { const rec = { day: 10, player: me, score: 0, votes: st.v, at: Date.now() }; await DB.set('scores', '10_' + me, rec); S.scores = S.scores.filter(s => !(s.day === 10 && s.player === me)).concat(rec); mltResults() })(); return }
  app.innerHTML = `<h1>DAY 10 · MOST LIKELY TO…</h1>${hud(`<span><b>${st.i + 1}/${MLT.length}</b></span>`)}<div class="bar"><i style="width:${st.i / MLT.length * 100}%"></i></div>
  <div class="mltq">Who is most likely to<br><b>${esc(MLT[st.i])}?</b></div>
  <div class="mltgrid">${PLAYERS.map(p => `<button data-p="${esc(p)}">${avatar(avOf(p))}<span>${esc(p)}</span></button>`).join('')}</div>
  <p class="sub" style="text-align:center;margin-top:12px">Votes stay secret until all 4 have voted. You can vote for yourself.</p>`;
  app.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { st.v[st.i] = b.dataset.p; st.i++; ls.set('adv_mlt_' + P + me, st); window.scrollTo(0, 0); mostLikely() });
  live = null;
}
function mltResults() {
  const recs = mltRecs(), all = PLAYERS.every(p => recs.some(s => s.player === p));
  if (!all) {
    app.innerHTML = `<h1>DAY 10 · VOTES IN</h1>${hud()}${back}<div class="pf box">Your votes are in. The results show once everyone has voted.</div>
    <div class="pf box" style="margin-top:12px">${PLAYERS.map(p => `<div class="row"><span>${esc(p)}</span><b>${recs.some(s => s.player === p) ? '<span class="ok">✓ voted</span>' : '…'}</b></div>`).join('')}</div>`;
    bindNav(); live = mltResults; return;
  }
  const res = MLT.map((q, i) => { const c = {}; PLAYERS.forEach(p => c[p] = 0); recs.forEach(s => { const v = s.votes[i]; if (v in c) c[v]++ }); const max = Math.max(...Object.values(c)); return { q, c, win: PLAYERS.filter(p => c[p] === max) } });
  const myTitles = res.filter(r => r.win.includes(me)).map(r => r.q);
  app.innerHTML = `<h1>DAY 10 · THE RESULTS</h1>${hud()}${back}
  ${res.map(r => `<div class="pf box mltres"><div class="mltq sm">Most likely to <b>${esc(r.q)}</b></div>
    <div class="mltwin">${r.win.map(p => `<div>${avatar(avOf(p))}<b>${esc(p)}</b></div>`).join('')}</div>
    ${PLAYERS.slice().sort((a, b) => r.c[b] - r.c[a]).map(p => `<div class="mltbar"><span>${esc(p)}</span><div><i style="width:${r.c[p] / 4 * 100}%"></i></div><b>${r.c[p]}</b></div>`).join('')}</div>`).join('')}
  <h2>YOUR TITLES</h2><div class="pf box">${myTitles.length ? myTitles.map(t => `🏅 Most likely to ${esc(t)}`).join('<br>') : 'Somehow, nothing. Suspicious.'}</div>
  ${waBtn(`Advent Calendar · Day 10 Most Likely To\n${myTitles.length ? `I'm most likely to:\n${myTitles.map(t => '• ' + t).join('\n')}` : 'I won nothing. Suspicious.'}`)}`;
  bindNav(); live = mltResults;
}

// ---------- DAY 18: catch the bus ----------
// after a stumble: quick dip, short hold, then a smooth speed-up (no sudden jumps in rhythm)
const busMult = s => s < .15 ? 1 - .7 * s / .15 : s < 1.2 ? .3 : s < 3 ? .3 + .7 * (1 - (1 - (s - 1.2) / 1.8) ** 2) : 1;
const BUS_DIST = 2900, BUS_LEAVES = 34;
function catchBus() {
  const best = S.scores.find(s => s.day === 18 && s.player === me);
  app.innerHTML = `<h1>DAY 18 · CATCH THE BUS</h1>${hud(best ? `<span>BEST <b>${best.score}</b></span>` : '')}${back}
  <div class="pf box">It's 7:42. Your bus leaves in <b>${BUS_LEAVES} seconds</b>. Run.<br><br>Tap (or press space) to <b>jump</b> over puddles, pigeons and very slow tourists. Watch the sky too. Hit anything and you stumble and lose time.<br><br>Make it and you score the seconds you had left.<br><br>Unlimited tries. Best one counts.</div>
  <div style="margin-top:16px"><button class="go" id="go">🏃 RUN</button></div>${best ? waBtn(`Advent Calendar · Day 18 Catch the Bus\n${best.made ? `Caught it with ${best.left}s to spare 🚌` : 'Missed it. Zur zweiten Stunde 🚌💨'}`) + dayBoard(18) : ''}`;
  bindNav(); $('#go').onclick = busRun; live = null;
}
function busRun() {
  const W = 160, H = 100, GY = 80, PX = 28, ME = dodgerSprite(avOf(me));
  const PUD = { p: { B: '#4f7ff0', b: '#9fc3f0' }, m: ['..bbbbbbbb..', 'BBBBBBBBBBBB', '.BBBBBBBBBB.'] };
  const PIG = { p: { G: '#a9a6b3', K: '#231f24', O: '#d98b5a', g: '#8a8796', T: '#5e9c8a' }, m: ['..GG..', '.GKGO.', '.TGG..', 'GGGGG.', '.ggg..', '.O.O..'] };
  const FLY = { p: { G: '#a9a6b3', K: '#231f24', O: '#d98b5a', g: '#7d7a8a', T: '#5e9c8a' }, m: ['gg......gg', '.ggg..ggg.', '..gGGGGKO.', '...TGGG...', '....gg....'] };
  const TOU = { p: { H: '#c9b89a', S: '#f3c6a0', K: '#231f24', R: '#ff5a6e', Y: '#ffd84d', B: '#4f7ff0', L: '#2b2b35' }, m: ['.YYYY.', 'YYYYYY', '.SKSK.', '.SSSS.', 'RRRRRR', 'RRKKRR', 'RRRRRR', '.BBBB.', '.BBBB.', '.L..L.', '.L..L.'] };
  app.innerHTML = `<h1>DAY 18 · CATCH THE BUS</h1>
  <div class="pf sled busgame"><canvas id="bc" width="${W}" height="${H}"></canvas><div class="bushud"><span id="bt">${BUS_LEAVES}s</span><span id="bd">0%</span></div><div class="ov hide" id="ov"></div></div>
  <button class="go" id="jump" style="margin-top:14px;min-height:80px;font-size:22px">⬆ JUMP</button>`;
  const cv = $('#bc'), cx = cv.getContext('2d'), ov = $('#ov');
  let y = 0, vy = 0, x = 0, t = 0, obs = [], next = 140, slow = 0, stun = 9, done = false, alive = true, last = performance.now(), result = null, busX = null;
  const jump = e => { if (e) e.preventDefault(); if (done) return; if (y === 0) vy = 125 };
  $('#jump').onpointerdown = jump; cv.addEventListener('pointerdown', jump);
  const kd = e => { if (e.code === 'Space' || e.key === 'ArrowUp') jump(e) }; addEventListener('keydown', kd); window.__kd = kd;
  const stop = () => { alive = false; removeEventListener('keydown', kd) };
  const finish = async made => {
    done = true; const left = Math.max(0, Math.round(BUS_LEAVES - t)), score = made ? 100 + left * 20 : Math.round(x / BUS_DIST * 100);
    const prev = S.scores.find(s => s.day === 18 && s.player === me), isBest = !prev || score > prev.score;
    const rec = isBest ? { day: 18, player: me, score, made, left, at: Date.now() } : prev;
    if (isBest) { await DB.set('scores', '18_' + me, rec); S.scores = S.scores.filter(s => !(s.day === 18 && s.player === me)).concat(rec) }
    setTimeout(() => { stop(); ov.innerHTML = `<div><div class="broke" style="${made ? 'color:#6ee894' : ''}">${made ? 'YOU MADE IT!' : 'THE BUS LEFT'}</div><div class="big" style="font-size:44px">${score}</div>
      <p>${made ? `${left} seconds to spare. The driver nods at you.` : 'You arrive zur zweiten Stunde. Again.'}</p><p class="sub">${isBest ? '★ New best!' : `Best: ${rec.score}`}</p>
      <button class="go" id="again">▶ AGAIN</button><button class="go gold" id="dn">DONE</button></div>`; ov.classList.remove('hide'); $('#again').onclick = busRun; $('#dn').onclick = catchBus }, made ? 1200 : 1800);
  };
  const frame = now => {
    if (!alive) return; if (!document.body.contains(cv)) return stop();
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!done) {
      t += dt; stun += dt; slow = stun < 1.2 ? 1 : 0; const sp = (72 + Math.min(28, t)) * busMult(stun); x += sp * dt;
      vy -= 300 * dt; y = Math.max(0, y + vy * dt); if (y === 0 && vy < 0) vy = 0;
      next -= sp * dt; if (next <= 0 && x < BUS_DIST - 200) { const r = Math.random(), fp = Math.min(.4, .15 + t * .008); if (r < fp) obs.push({ s: FLY, wx: x + W, hit: false, alt: Math.random() < .5 ? 7 : 15 }); else { const q = Math.random(); obs.push({ s: q < .4 ? PUD : q < .75 ? PIG : TOU, wx: x + W, hit: false }); if (Math.random() < .25) obs.push(Math.random() < .5 ? { s: PIG, wx: x + W + 18, hit: false } : { s: FLY, wx: x + W + 18, hit: false, alt: 15 }) } next = 45 + Math.random() * 65 }
      for (const o of obs) { const sx = o.wx - x, w = o.s.m[0].length, h = o.s.m.length; if (o.alt !== undefined) o.cur = o.alt + Math.min(60, Math.max(0, sx - PX - 24) * .55); const hitV = o.alt !== undefined ? (y + 11 > o.cur + 1 && y < o.cur + h - 1) : y < h - 1; if (!o.hit && stun > 1.2 && sx < PX + 6 && sx + w > PX + 2 && hitV) { o.hit = true; stun = 0; toast(o.s === PUD ? 'Splash! Wet socks.' : o.s === FLY ? 'Dive-bombed by a pigeon!' : o.s === PIG ? 'Pigeon attack!' : '"Excuse me, where is Stephansdom?"') } }
      obs = obs.filter(o => o.wx - x > -20);
      if (x >= BUS_DIST) finish(true); else if (t >= BUS_LEAVES) { busX = 0; finish(false) }
      $('#bt').textContent = Math.max(0, Math.ceil(BUS_LEAVES - t)) + 's'; $('#bd').textContent = Math.min(100, Math.round(x / BUS_DIST * 100)) + '%';
    } else if (busX !== null) busX += 60 * dt;
    // draw: Vienna street
    cx.fillStyle = '#9fc3f0'; cx.fillRect(0, 0, W, H); cx.fillStyle = '#dfe9f7'; cx.fillRect(0, 50, W, 30);
    for (let i = 0; i < 6; i++) { const bx = ((i * 52 - x * .3) % 312 + 312) % 312 - 40; cx.fillStyle = ['#e8d5b0', '#d9a98a', '#c7c3b8', '#e3c48a'][i % 4]; cx.fillRect(Math.round(bx), 14, 46, 66); cx.fillStyle = '#5a6a8a'; for (let wy = 20; wy < 70; wy += 12) for (let wx = 4; wx < 42; wx += 10) cx.fillRect(Math.round(bx + wx), wy, 5, 7); cx.fillStyle = '#fff'; cx.fillRect(Math.round(bx), 12, 46, 3) }
    cx.fillStyle = '#8a90a6'; cx.fillRect(0, GY, W, 3); cx.fillStyle = '#6b7088'; cx.fillRect(0, GY + 3, W, H - GY - 3); cx.fillStyle = '#eef3ff'; for (let i = 0; i < W + 20; i += 20) cx.fillRect(Math.round(i - x % 20), GY + 8, 10, 2);
    // bus stop + bus at the end
    const stopX = BUS_DIST - x + PX + 20;
    if (stopX < W + 80) { cx.fillStyle = '#2b2b35'; cx.fillRect(Math.round(stopX), GY - 30, 2, 30); cx.fillStyle = '#ffd84d'; cx.fillRect(Math.round(stopX - 4), GY - 36, 10, 8); cx.fillStyle = '#c8323f'; cx.fillRect(Math.round(stopX - 2), GY - 34, 6, 4);
      const bX = stopX + 10 + (busX || 0); cx.fillStyle = '#c8323f'; cx.fillRect(Math.round(bX), GY - 28, 60, 24); cx.fillStyle = '#fff8ec'; cx.fillRect(Math.round(bX), GY - 12, 60, 3); cx.fillStyle = '#9fd3ff'; for (let k = 0; k < 5; k++) cx.fillRect(Math.round(bX + 4 + k * 11), GY - 24, 8, 8); cx.fillStyle = '#1b1b1b'; cx.fillRect(Math.round(bX + 8), GY - 5, 8, 6); cx.fillRect(Math.round(bX + 44), GY - 5, 8, 6) }
    obs.forEach(o => drawRows(cx, o.alt !== undefined && Math.floor(t * 8) % 2 ? o.s.m.map((r, i) => i === 0 ? '..........' : i === 1 ? 'gg......gg' : r) : o.s.m, o.s.p, Math.round(o.wx - x), Math.round(GY - o.s.m.length - (o.cur ?? o.alt ?? 0))));
    if (stun > 1.2 || Math.floor(stun * 10) % 2) drawRows(cx, ME.m, ME.p, PX, Math.round(GY - 12 - y), false);
    if (slow > 0) { cx.fillStyle = '#ffd84d'; cx.fillRect(PX + 2, Math.round(GY - 16 - y), 1, 2); cx.fillRect(PX + 5, Math.round(GY - 17 - y), 1, 2) }
    requestAnimationFrame(frame);
  };
  live = null; requestAnimationFrame(frame);
}

// ---------- DAY 23: secret santa ----------
const SANTA_GIFTS = [['🔌', 'A Lightning cable', 500], ['🎟', 'A voucher for one hug', 0], ['🐦', 'A pigeon (real, alive)', 1500], ['🍫', 'An advent calendar with every door already opened', 1000], ['📕', 'A 1,0 Matura', 700], ['💐', 'Flowers from the Billa reduced shelf', 400], ['🎮', 'GTA 6', 3000], ['🚗', 'A toy Lamborghini', 2500], ['✈️', 'A weekend trip to Barcelona', 8000], ['⌚', 'A Rolex (real this time)', 15000], ['✨', 'Choose your own', 10000]];
const CUSTOM_GIFT = 10;
const giftName = s => s.gift === CUSTOM_GIFT && s.custom ? s.custom : SANTA_GIFTS[s.gift][1];
const santaRecs = () => S.scores.filter(s => s.day === 23 && s.gift != null);
async function santaPairs() { const o = shuffled(rng(await daySeed(23)), PLAYERS); const m = {}; o.forEach((p, i) => m[p] = o[(i + 1) % 4]); return m }
async function secretSanta() {
  app.innerHTML = `<h1>DAY 23 · SECRET SANTA</h1>${hud()}<p class="sub">Checking Santa's list…</p>`;
  const pairs = await santaPairs(), to = pairs[me], mine = santaRecs().find(s => s.player === me);
  if (!mine) {
    let pick = null; const money = economy()[me].money;
    const draw = () => {
      app.innerHTML = `<h1>DAY 23 · SECRET SANTA</h1>${hud()}${back}
      <div class="santa"><span>🎅</span><div>You are the Secret Santa for<br><b>${esc(to.toUpperCase())}</b></div></div>
      <p class="sub">Buy them a gift with your own money and write a card. They won't know it's from you until they open it. They'll rate it 1–5 stars, and the best gift-giver wins.</p>
      <div class="giftgrid">${SANTA_GIFTS.map((g, i) => `<button data-g="${i}" class="${pick === i ? 'sel' : ''}" ${g[2] > money ? 'disabled' : ''}><span>${g[0]}</span><b>${esc(g[1])}</b><small>${g[2] ? eur(g[2]) : 'free'}</small></button>`).join('')}</div>
      ${pick === CUSTOM_GIFT ? `<h2>WHAT IS IT?</h2><input id="cg" maxlength="50" placeholder="e.g. A pony named Arthur" style="text-transform:none;letter-spacing:0;font:18px var(--t)">` : ''}
      <h2>YOUR CARD</h2><textarea id="msg" maxlength="200" placeholder="Dear ${esc(to)}, …"></textarea>
      <div class="err" id="ge"></div><button class="go" id="send">🎁 WRAP IT</button>`;
      bindNav();
      app.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const m = $('#msg').value; pick = +b.dataset.g; const y = scrollY; draw(); $('#msg').value = m; scrollTo(0, y) });
      $('#send').onclick = async () => { if (pick == null) return $('#ge').textContent = 'Pick a gift first.'; const msg = $('#msg').value.trim() || 'Merry Christmas!', custom = pick === CUSTOM_GIFT ? ($('#cg').value.trim()) : null;
        if (pick === CUSTOM_GIFT && !custom) return $('#ge').textContent = 'Say what the gift is.';
        const rec = { day: 23, player: me, score: 0, gift: pick, ...(custom ? { custom } : {}), to, msg, spent: SANTA_GIFTS[pick][2], at: Date.now() }; await DB.set('scores', '23_' + me, rec); S.scores = S.scores.filter(s => !(s.day === 23 && s.player === me)).concat(rec); deriveScores(); secretSanta() };
    };
    live = null; return draw();
  }
  if (!PLAYERS.every(p => santaRecs().some(s => s.player === p))) {
    app.innerHTML = `<h1>DAY 23 · GIFT WRAPPED</h1>${hud()}${back}<div class="santa"><span>${SANTA_GIFTS[mine.gift][0]}</span><div>You got <b>${esc(to)}</b>:<br>${esc(giftName(mine))}</div></div>
    <div class="pf box">Gifts get handed out once every Santa has wrapped theirs.</div><div class="pf box" style="margin-top:12px">${PLAYERS.map(p => `<div class="row"><span>${esc(p)}</span><b>${santaRecs().some(s => s.player === p) ? '<span class="ok">✓ wrapped</span>' : '…'}</b></div>`).join('')}</div>`;
    bindNav(); live = secretSanta; return;
  }
  const mineGot = santaRecs().find(s => s.to === me), opened = ls.get('adv_santa_open_' + P + me);
  if (!opened) {
    app.innerHTML = `<h1>DAY 23 · YOUR PRESENT</h1>${hud()}${back}<button class="present" id="op">🎁</button><p class="sub" style="text-align:center">Tap to unwrap</p>`;
    bindNav(); $('#op').onclick = () => { $('#op').classList.add('shake'); setTimeout(() => { ls.set('adv_santa_open_' + P + me, 1); secretSanta() }, 700) }; live = null; return;
  }
  const me23 = santaRecs().find(s => s.player === me), allRated = PLAYERS.every(p => santaRecs().find(s => s.player === p)?.rated);
  app.innerHTML = `<h1>DAY 23 · SECRET SANTA</h1>${hud()}${back}
  <div class="gotgift"><span>${SANTA_GIFTS[mineGot.gift][0]}</span><b>${esc(giftName(mineGot))}</b><div class="gcard">"${esc(mineGot.msg)}"<br><small>— your Secret Santa: <b>${esc(mineGot.player)}</b></small></div></div>
  ${me23.rated ? `<p class="tag" style="text-align:center">You rated it ${'★'.repeat(me23.rated)}</p>` : `<h2>RATE YOUR GIFT</h2><div class="stars" style="margin-bottom:10px">${[1, 2, 3, 4, 5].map(n => `<button data-r="${n}">★</button>`).join('')}</div>`}
  ${allRated ? `<h2>EVERYONE'S GIFTS</h2>${santaRecs().map(s => { const r = santaRecs().find(x => x.player === s.to).rated; return `<div class="pf box" style="margin-bottom:12px"><div class="row"><span><b>${esc(s.player)}</b> → <b>${esc(s.to)}</b></span><b class="money">${'★'.repeat(r)}${'☆'.repeat(5 - r)}</b></div>${SANTA_GIFTS[s.gift][0]} ${esc(giftName(s))}<br><small style="color:var(--mute)">"${esc(s.msg)}"</small></div>` }).join('')}` : `<div class="pf box">Everyone's gifts show once all 4 have rated theirs.</div>`}
  ${waBtn(`Advent Calendar · Day 23 Secret Santa\nMy Secret Santa ${mineGot.player} got me: ${giftName(mineGot)} ${SANTA_GIFTS[mineGot.gift][0]}`)}
  <p class="sub" style="text-align:center;margin-top:10px">Points: 100 per star your recipient gives your gift.</p>${allRated ? dayBoard(23) : ''}`;
  bindNav();
  app.querySelectorAll('[data-r]').forEach(b => b.onclick = async () => { const n = +b.dataset.r; await DB.set('scores', '23_' + me, { rated: n }); me23.rated = n; deriveScores(); secretSanta() });
  live = secretSanta;
}

// ---------- DAY 19: heist night ----------
const HEIST_ROLES = [['🚗', 'Driver', 'Gets everyone out fast.'], ['💻', 'Hacker', 'Opens the vault.'], ['👀', 'Lookout', 'Watches for the police.'], ['💪', 'Muscle', 'Handles the guards.']];
const HEIST_TARGETS = [['🏦', 'The Bank of Plop'], ['💰', 'Arthur\'s Savings & Loan'], ['🏰', 'The Gold Vault of OÖ'], ['🎰', 'The back room of the casino'], ['🍌', 'The banana bread money laundering front']];
const HEIST_CHANCE = [0, .1, .3, .6, .9], HEIST_FINE = 5000;
const heistRecs = () => S.scores.filter(s => s.day === 19 && s.role != null);
const heistReady = () => PLAYERS.every(p => heistRecs().some(s => s.player === p));
let heistSeed = 0; const heistSeedLoad = async () => { const d = await DB.get('days', '19'); if (d?.seed) heistSeed = d.seed };
function heistInfo(seed) { const r = rng(seed); return { target: pick(r, HEIST_TARGETS), haul: 40000 + Math.floor(r() * 9) * 5000 } }
function heistResolve() {
  if (!heistReady()) return null;
  const R = heistRecs(), roles = new Set(R.map(s => s.role)), covered = roles.size, info = heistInfo(heistSeed);
  const r = rng(heistSeed + hash(R.map(s => s.player + s.role + s.betray).join('|'))), success = r() < HEIST_CHANCE[covered];
  const traitors = R.filter(s => s.betray).map(s => s.player), pay = Object.fromEntries(PLAYERS.map(p => [p, 0]));
  let outcome;
  if (!success) { outcome = 'caught'; PLAYERS.forEach(p => pay[p] = -HEIST_FINE) }
  else if (traitors.length === 1) { outcome = 'betrayed'; pay[traitors[0]] = info.haul }
  else if (traitors.length > 1) { outcome = 'chaos'; PLAYERS.forEach(p => pay[p] = -HEIST_FINE) }
  else { outcome = 'clean'; PLAYERS.forEach(p => pay[p] = info.haul / 4) }
  return { ...info, covered, success, traitors, outcome, pay, missing: HEIST_ROLES.filter((_, i) => !roles.has(i)).map(x => x[1]) };
}
async function heist() {
  heistSeed = await daySeed(19);
  const info = heistInfo(heistSeed), mine = heistRecs().find(s => s.player === me);
  if (!mine) {
    const st = ls.get('adv_heist_' + P + me) || { role: null, betray: false };
    app.innerHTML = `<h1>DAY 19 · HEIST NIGHT</h1>${hud()}${back}
    <div class="heist"><span>${info.target[0]}</span><div><small>Tonight's target</small><b>${esc(info.target[1])}</b><small>Estimated haul: <b style="color:var(--gold)">${eur(info.haul)}</b></small></div></div>
    <div class="pf box">You need a <b>Driver</b>, a <b>Hacker</b>, a <b>Lookout</b> and <b>Muscle</b>. Everyone picks a role in secret. The more roles you cover, the better your chances. Two people picking the same role leaves a gap.<br><br>If it works, the haul gets split 4 ways. Unless someone <b>betrays</b> the crew…</div>
    <h2>YOUR ROLE</h2><div class="bbopts">${HEIST_ROLES.map((r, i) => `<button data-r="${i}" class="${st.role === i ? 'sel' : ''}"><b>${r[0]} ${r[1]}</b><span style="font:500 13px var(--t);color:inherit">${r[2]}</span></button>`).join('')}</div>
    <h2>YOUR PLAN</h2><input id="pl" maxlength="80" placeholder="e.g. Distract the guard with a pigeon" style="text-transform:none;letter-spacing:0;font:18px var(--t)" value="${esc(st.plan || '')}">
    <h2>SECRET CHOICE</h2><div class="grid2" style="padding:0 4px"><button data-b="0" class="${!st.betray ? 'sel' : ''}">🤝 STAY LOYAL</button><button data-b="1" class="${st.betray ? 'sel' : ''}" style="${st.betray ? 'background:var(--red)!important;color:#fff!important' : ''}">🗡 BETRAY THE CREW</button></div>
    <p class="sub" style="margin:10px 4px">Betray: if you're the only traitor and the heist works, you run off with <b>everything</b>. If more than one person betrays, it turns into chaos and everyone gets caught.</p>
    <div class="err" id="he"></div><button class="go" id="go">🕶 LOCK IN</button>`;
    bindNav();
    const re = () => { st.plan = $('#pl').value; ls.set('adv_heist_' + P + me, st); const y = scrollY; heist(); scrollTo(0, y) };
    app.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { st.role = +b.dataset.r; re() });
    app.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { st.betray = b.dataset.b === '1'; re() });
    $('#go').onclick = async () => { if (st.role == null) return $('#he').textContent = 'Pick a role first.'; const rec = { day: 19, player: me, score: 0, role: st.role, betray: st.betray, plan: $('#pl').value.trim(), at: Date.now() };
      await DB.set('scores', '19_' + me, rec); S.scores = S.scores.filter(s => !(s.day === 19 && s.player === me)).concat(rec); deriveScores(); heist() };
    live = null; return;
  }
  if (!heistReady()) {
    app.innerHTML = `<h1>DAY 19 · HEIST NIGHT</h1>${hud()}${back}<div class="heist"><span>${info.target[0]}</span><div><small>Target</small><b>${esc(info.target[1])}</b></div></div>
    <div class="pf box">You're in as the <b>${HEIST_ROLES[mine.role][0]} ${HEIST_ROLES[mine.role][1]}</b>${mine.betray ? ', with a <b style="color:var(--red)">secret plan of your own</b>' : ''}. The heist starts when the whole crew is ready.</div>
    <div class="pf box" style="margin-top:12px">${PLAYERS.map(p => `<div class="row"><span>${esc(p)}</span><b>${heistRecs().some(s => s.player === p) ? '<span class="ok">✓ ready</span>' : '…'}</b></div>`).join('')}</div>`;
    bindNav(); live = heist; return;
  }
  heistReveal();
}
function heistReveal() {
  const H = heistResolve(), seen = ls.get('adv_heist_seen_' + P + me), R = heistRecs();
  const head = { clean: '💰 THE PERFECT HEIST', betrayed: '🗡 BETRAYED', chaos: '🚨 CHAOS', caught: '🚔 CAUGHT' }[H.outcome];
  const story = { clean: `Clean in, clean out. ${eur(H.haul)} split four ways: <b>${eur(H.haul / 4)}</b> each.`, betrayed: `The heist worked… but <b>${esc(H.traitors[0])}</b> drove off with the entire ${eur(H.haul)}. Nobody else gets a cent.`, chaos: `The heist worked, but ${H.traitors.map(esc).join(' and ')} both tried to run off with the money. The fight woke up the whole street. Everyone was caught: ${eur(HEIST_FINE)} fine each.`, caught: `${H.missing.length ? `Nobody was the ${H.missing.join(' or the ')}. ` : ''}It went wrong. Everyone was caught: ${eur(HEIST_FINE)} fine each.` }[H.outcome];
  app.innerHTML = `<h1>DAY 19 · HEIST NIGHT</h1>${seen ? hud() : `<div class="pf hud"><span>P1 <b>${esc(me.toUpperCase())}</b></span><span>💰 <b>???</b></span></div>`}${back}
  <div class="heist"><span>${H.target[0]}</span><div><small>Target</small><b>${esc(H.target[1])}</b><small>Haul: ${eur(H.haul)} · ${H.covered}/4 roles covered</small></div></div>
  <h2>THE CREW</h2><div class="crew">${R.map(s => `<div class="pf box"><div style="display:flex;gap:10px;align-items:center">${avatar(avOf(s.player))}<div><b>${esc(s.player)}</b><br>${HEIST_ROLES[s.role][0]} ${HEIST_ROLES[s.role][1]}</div></div>${s.plan ? `<p class="sub" style="margin:8px 0 0">"${esc(s.plan)}"</p>` : ''}<div class="betray ${seen ? '' : 'hide'}">${s.betray ? '<span class="no">🗡 TRAITOR</span>' : '<span class="ok">🤝 loyal</span>'}</div></div>`).join('')}</div>
  <button class="go" id="go" ${seen ? 'style="display:none"' : ''}>🚨 START THE HEIST</button>
  <div id="res" class="${seen ? '' : 'hide'}"><div class="heistres ${H.outcome}"><b>${head}</b><p>${story}</p></div>
  <div class="pf box">${PLAYERS.map(p => `<div class="row"><span>${esc(p)}</span><b class="${H.pay[p] > 0 ? 'ok' : H.pay[p] < 0 ? 'no' : ''}">${H.pay[p] > 0 ? '+' : H.pay[p] < 0 ? '−' : ''}${eur(Math.abs(H.pay[p]))}</b></div>`).join('')}</div>
  ${waBtn(`Advent Calendar · Day 19 Heist Night\n${head.slice(2)} · I was the ${HEIST_ROLES[R.find(s => s.player === me).role][1]} and ${H.pay[me] >= 0 ? 'made' : 'lost'} ${eur(Math.abs(H.pay[me]))} 🕶`)}
  ${dayBoard(19)}</div>`;
  bindNav();
  const g = $('#go'); if (g) g.onclick = () => { g.style.display = 'none'; const steps = ['🚗 The van pulls up…', '💻 The hacker gets to work…', '👀 Footsteps outside…', '💪 A guard turns the corner…', '…']; let k = 0; const msg = document.createElement('div'); msg.className = 'heistres'; g.after(msg);
    const iv = setInterval(() => { msg.innerHTML = `<b>${steps[k]}</b>`; if (++k > steps.length) { clearInterval(iv); msg.remove(); ls.set('adv_heist_seen_' + P + me, 1); heistReveal() } }, 900) };
  live = heistReveal;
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
  let first = 0; const ready = () => { if (++first === 5) go('home') };
  const refresh = () => { if (live && first >= 5) live() };
  DB.watch('players', l => { S.players = Object.fromEntries(l.map(p => [p.id, p])); refresh(); ready() });
  DB.watch('scores', l => { S.scores = l.map(s => ({ ...s, day: +s.day })); deriveScores(); refresh(); ready() });
  heistSeedLoad();
  DB.watch('gartic', l => { S.gartic = Object.fromEntries(l.map(g => [g.id, g])); deriveScores(); refresh(); ready() });
  DB.watch('bail', l => { S.bail = Object.fromEntries(l.map(b => [b.id, b])); refresh(); ready() });
  DB.watch('words', l => { S.words = Object.fromEntries(l.map(w => [w.id, w])); refresh(); ready() });
})();
