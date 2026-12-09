// 自動產生，請勿直接修改：規則引擎來自 index.html，伺服器來自 server/room.js
{
'use strict';
const HEADLESS = typeof document === 'undefined';
const W = '東南西北', NUMC = '一二三四五六七八九', SUITC = '萬筒條', HONC = '東南西北中發白', FLC = '春夏秋冬梅蘭菊竹';
const LEAVE = 16;
let SPEED = 1;
const now = () => Date.now();
let G = null;

/* ---------- 牌的工具 ---------- */
const counts = a => { const c = new Array(34).fill(0); for (const t of a) if (t < 34) c[t]++; return c; };
const removeOne = (a, t) => { const b = a.slice(); const i = b.indexOf(t); if (i >= 0) b.splice(i, 1); return b; };
const sortH = a => a.sort((x, y) => x - y);
const rnd = n => { try { const u = new Uint32Array(1); crypto.getRandomValues(u); return u[0] % n; } catch (e) { return Math.floor(Math.random() * n); } };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/* 牌牆開局就洗好排定順序（跟實體砌牌一樣）：正常摸牌從牌頭，補花、槓後補牌從牌尾。排好的順序只存在房主的裝置上，不會傳給其他玩家 */
const tname = k => k < 27 ? NUMC[k % 9] + SUITC[Math.floor(k / 9)] : k < 34 ? HONC[k - 27] : FLC[k - 34];

function allSets(c, i) {
  while (i < 34 && !c[i]) i++;
  if (i >= 34) return true;
  if (c[i] >= 3) { c[i] -= 3; const r = allSets(c, i); c[i] += 3; if (r) return true; }
  if (i < 27 && i % 9 < 7 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; const r = allSets(c, i); c[i]++; c[i + 1]++; c[i + 2]++; if (r) return true; }
  return false;
}
function isLilgu(c) { let tri = 0, sum = 0; for (let i = 0; i < 34; i++) { const v = c[i]; sum += v; if (v === 3) tri++; else if (v === 1) return false; } return tri === 1 && sum === 17; }
function canWin(hand, mc) {
  if (hand.length !== 3 * (5 - mc) + 2) return false;
  const c = counts(hand);
  if (mc === 0 && lilguOn() && isLilgu(c)) return true;
  for (let i = 0; i < 34; i++) if (c[i] >= 2) { c[i] -= 2; const r = allSets(c, 0); c[i] += 2; if (r) return true; }
  return false;
}
function waitsOf(hand, mc) { const c = counts(hand), w = []; for (let k = 0; k < 34; k++) if (c[k] < 4 && canWin([...hand, k], mc)) w.push(k); return w; }
function decomps(c, m) {
  const out = [];
  const rec = (i, need, acc, pair) => {
    while (i < 34 && !c[i]) i++;
    if (i >= 34) { if (need === 0) out.push({ pair, sets: acc.slice() }); return; }
    if (need === 0) return;
    if (c[i] >= 3) { c[i] -= 3; acc.push({ t: 'p', k: i }); rec(i, need - 1, acc, pair); acc.pop(); c[i] += 3; }
    if (i < 27 && i % 9 < 7 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; acc.push({ t: 'c', k: i }); rec(i, need - 1, acc, pair); acc.pop(); c[i]++; c[i + 1]++; c[i + 2]++; }
  };
  for (let i = 0; i < 34; i++) if (c[i] >= 2) { c[i] -= 2; rec(0, m, [], i); c[i] += 2; }
  return out;
}
/* 向聽數：-1 為胡牌（每種花色分開算再組合，加速） */
const suitMemo = new Map();
function suitOpts(c, off) {
  let key = 0; for (let i = 0; i < 9; i++) key = key * 5 + c[off + i];
  let r = suitMemo.get(key); if (r) return r;
  const a = c.slice(off, off + 9), seen = new Set(), out = [];
  const rec = (i, s, p) => {
    while (i < 9 && !a[i]) i++;
    if (i >= 9) { const k = s * 32 + p; if (!seen.has(k)) { seen.add(k); out.push([s, p]); } return; }
    if (a[i] >= 3) { a[i] -= 3; rec(i, s + 1, p); a[i] += 3; }
    if (i < 7 && a[i + 1] && a[i + 2]) { a[i]--; a[i + 1]--; a[i + 2]--; rec(i, s + 1, p); a[i]++; a[i + 1]++; a[i + 2]++; }
    if (a[i] >= 2) { a[i] -= 2; rec(i, s, p + 1); a[i] += 2; }
    if (i < 8 && a[i + 1]) { a[i]--; a[i + 1]--; rec(i, s, p + 1); a[i]++; a[i + 1]++; }
    if (i < 7 && a[i + 2]) { a[i]--; a[i + 2]--; rec(i, s, p + 1); a[i]++; a[i + 2]++; }
    const t = a[i]; a[i] = 0; rec(i + 1, s, p); a[i] = t;
  };
  rec(0, 0, 0);
  r = out.filter(([s, p]) => !out.some(([s2, p2]) => s2 >= s && p2 >= p && (s2 > s || p2 > p)));
  suitMemo.set(key, r); return r;
}
function shNoPair(c, m) {
  let hs = 0, hp = 0;
  for (let i = 27; i < 34; i++) { if (c[i] >= 3) hs++; else if (c[i] === 2) hp++; }
  const A = suitOpts(c, 0), B = suitOpts(c, 9), C = suitOpts(c, 18);
  let best = 99;
  for (const a of A) for (const b of B) for (const d of C) {
    let s = hs + a[0] + b[0] + d[0], p = hp + a[1] + b[1] + d[1];
    if (s > m) s = m; const v = 2 * (m - s) - Math.min(p, m - s);
    if (v < best) best = v;
  }
  return best;
}
function shanten(c, m) {
  let best = shNoPair(c, m);
  for (let i = 0; i < 34; i++) if (c[i] >= 2) { c[i] -= 2; best = Math.min(best, shNoPair(c, m) - 1); c[i] += 2; }
  return best;
}
function bestAfterDiscard(c, m) { let b = 99; for (let t = 0; t < 34; t++) if (c[t]) { c[t]--; const s = shanten(c, m); c[t]++; if (s < b) b = s; } return b; }
function visibleCounts(p) {
  const c = new Array(34).fill(0);
  G.players.forEach((pl, i) => {
    pl.river.forEach(t => c[t]++);
    pl.melds.forEach(md => { if (md.type === 'agang' && i !== p) return; md.tiles.forEach(t => c[t]++); });
    if (i === p) pl.hand.forEach(t => { if (t < 34) c[t]++; });
  });
  return c;
}

/* ---------- 電腦 AI ---------- */
function aiLevel() { return (G && G.cfg && G.cfg.ai) || 3; }   // 1 新手、2 普通、3 高手（線上沒有電腦，預設高手）
function aiChooseDiscard(p, forbid = [], lvl = aiLevel()) {
  const pl = G.players[p], m = 5 - pl.melds.length, c = counts(pl.hand), vis = visibleCounts(p);
  const allowed = new Set(pl.hand.filter(k => !forbid.includes(k))); if (!allowed.size) pl.hand.forEach(k => allowed.add(k));
  const sw = seatWind(p), rw = roundWind();
  let threats = [0, 1, 2, 3].filter(q => q !== p && G.players[q].melds.length >= 3);
  if (lvl === 1 || (lvl === 2 && threats.length < 2)) threats = [];   // 新手不防守、普通只在很危險時防守
  const res = [];
  for (const k of allowed) {
    c[k]--; const s = shanten(c, m); let u = 0;
    for (let t = 0; t < 34; t++) { const rem = 4 - vis[t]; if (rem <= 0) continue; c[t]++; if (shanten(c, m) < s) u += rem; c[t]--; }
    c[k]++; res.push({ k, s, u });
  }
  const minS = Math.min(...res.map(r => r.s));
  if (lvl === 1 && Math.random() < .35) { const ok = res.filter(r => r.s <= minS + 1); return ok[Math.floor(Math.random() * ok.length)].k; }   // 新手偶爾打錯
  const defend = threats.length > 0 && minS >= 2;
  let best = res[0].k, bs = -1e9;
  for (const r of res) {
    let sc = -r.s * (defend ? 150 : 1000) + r.u * 4;
    if (r.k >= 27) { const val = r.k >= 31 || r.k === 27 + sw || r.k === 27 + rw; if (c[r.k] === 1) sc += val ? 2 : 6; }
    else { const n = r.k % 9; if (n === 0 || n === 8) sc += 1; }
    if (threats.length) { let safe = 0; for (const q of threats) if (G.players[q].river.includes(r.k)) safe++; sc += safe * (defend ? 120 : 15) + vis[r.k] * (defend ? 25 : 3); }
    if (sc > bs) { bs = sc; best = r.k; }
  }
  return best;
}
function aiTurn(p, allow, forbid = []) {
  const pl = G.players[p], mc = pl.melds.length, m = 5 - mc;
  if (allow && !(G.ctx && G.ctx.noTsumo) && canWin(pl.hand, mc)) return { type: 'tsumo' };
  if (pl.ting) return { type: 'discard', k: G.lastDraw[p] != null && pl.hand.includes(G.lastDraw[p]) ? G.lastDraw[p] : pl.hand[pl.hand.length - 1] };
  if (allow && G.wall.length > LEAVE) {
    const c = counts(pl.hand); const cur = bestAfterDiscard(c, m);
    for (let k = 0; k < 34; k++) if (c[k] === 4) { c[k] -= 4; const s = shanten(c, m - 1); c[k] += 4; if (s <= cur) return { type: 'ankong', k }; }
    for (const md of pl.melds) if (md.type === 'pong' && c[md.tiles[0]] > 0) { const k = md.tiles[0]; c[k]--; const s = shanten(c, m); c[k]++; if (s <= cur) return { type: 'jiakong', k }; }
  }
  const k = aiChooseDiscard(p, forbid), t = tingOption(p, k);
  return (t === 'migi' || t === 'tian' || t === 'di') && aiLevel() > 1 ? { type: 'discard', k, ting: t } : { type: 'discard', k };
}
function aiClaim(q, k, o) {
  if (o.win) return { type: 'win' };
  const pl = G.players[q], m = 5 - pl.melds.length, c = counts(pl.hand), cur = shanten(c, m);
  if (aiLevel() === 1 && Math.random() < .5) return { type: 'pass' };   // 新手常常不吃不碰
  const val = k >= 31 || k === 27 + seatWind(q) || k === 27 + roundWind();
  if (o.gang) { c[k] -= 3; const s = shanten(c, m - 1); c[k] += 3; if (s <= cur) return { type: 'gang' }; }
  if (o.pong) { c[k] -= 2; const s = bestAfterDiscard(c, m - 1); c[k] += 2; if (s < cur || (val && s <= cur)) return { type: 'pong' }; }
  if (o.chis) for (const s0 of o.chis) {
    const arr = [s0, s0 + 1, s0 + 2]; arr.splice(arr.indexOf(k), 1);
    c[arr[0]]--; c[arr[1]]--; const s = bestAfterDiscard(c, m - 1); c[arr[0]]++; c[arr[1]]++;
    if (s < cur && cur <= 3) return { type: 'chi', s0 };
  }
  return { type: 'pass' };
}

/* ---------- 一局的流程 ---------- */

function scoreHand(w, winTile, ctx) {
  const pl = G.players[w], mc = pl.melds.length, m = 5 - mc, c = counts(pl.hand);
  const sw = seatWind(w), rw = roundWind(), tsumo = !!ctx.tsumo;
  const menqing = pl.melds.every(x => x.type === 'agang');
  const common = [];
  for (const g of (southOn() ? [] : [0, 1])) {
    const fl = pl.flowers.filter(f => Math.floor((f - 34) / 4) === g);
    if (fl.length === 4) common.push(['花槓（' + (g ? '梅蘭竹菊' : '春夏秋冬') + '）', 2]);
    else if (fl.includes(34 + g * 4 + sw)) common.push(['花牌 ' + FLC[g * 4 + sw], 1]);
  }
  {   // 2026-12-09 使用者決定取消天胡、地胡、天聽、地聽，一律用咪幾算
    const tt = pl.ting === 'migi' || pl.ting === 'tian' || pl.ting === 'di';   // 咪幾報了就不能吃碰，一定門清：不另計門清（自摸照加 1 台）
    if (tt) common.push(['咪幾', 8]);   // 2026-12-09 改用 Migi 簡化派：天聽、地聽合併成咪幾 8 台（舊牌局的 tian/di 也照咪幾算）
    if (menqing && tsumo && !tt) common.push(['門清自摸', 3]);
    else { if (menqing && !tt) common.push(['門清', 1]); if (tsumo) common.push(['自摸', 1]); }
  }
  if (tsumo && G.wall.length <= LEAVE) common.push(['海底撈月', 1]);
  if (!tsumo && G.wall.length <= LEAVE && !ctx.qianggang) common.push(['海底撈魚', 1]);
  if (tsumo && ctx.lingshang) common.push(['槓上開花', 1]);
  if (ctx.qianggang) common.push(['搶槓', 1]);
  const all = [...pl.hand]; pl.melds.forEach(x => all.push(...x.tiles));
  const suits = new Set(all.filter(t => t < 27).map(t => Math.floor(t / 9))), hon = all.some(t => t >= 27);
  if (suits.size === 0) common.push(['字一色', 8]);
  else if (suits.size === 1) common.push(hon ? ['混一色', 4] : ['清一色', 8]);
  const waits = waitsOf(removeOne(pl.hand, winTile), mc).length;
  const sum = it => it.reduce((a, b) => a + b[1], 0);
  let best = null;
  const consider = items => { const t = sum(items); if (!best || t > best.total) best = { items, total: t }; };
  for (const d of decomps(c, m)) {
    const sets = d.sets.map(s => ({ t: s.t, k: s.k, open: false })).concat(pl.melds.map(x => ({ t: x.type === 'chi' ? 'c' : 'p', k: Math.min(...x.tiles), open: x.type !== 'agang' })));
    if (!tsumo) {
      const ok = d.pair === winTile || d.sets.some(s => s.t === 'c' && winTile >= s.k && winTile <= s.k + 2);
      if (!ok) { const s = sets.find(s => !s.open && s.t === 'p' && s.k === winTile); if (s) s.open = true; }
    }
    const it = [];
    if (sets.every(s => s.t === 'p')) it.push(['碰碰胡', 4]);
    if (sets.every(s => s.t === 'c') && pl.flowers.length === 0 && d.pair < 27 && !tsumo && waits >= 2) it.push(['平胡', 2]);
    const dp = sets.filter(s => s.t === 'p' && s.k >= 31);
    if (dp.length === 3) it.push(['大三元', 8]);
    else if (dp.length === 2 && d.pair >= 31) it.push(['小三元', 4]);
    else dp.forEach(s => it.push(['三元台 ' + HONC[s.k - 27], 1]));
    const wp = sets.filter(s => s.t === 'p' && s.k >= 27 && s.k <= 30);
    if (wp.length === 4) it.push(['大四喜', 16]);
    else if (wp.length === 3 && d.pair >= 27 && d.pair <= 30) it.push(['小四喜', 8]);
    else {
      if (wp.some(s => s.k === 27 + rw)) it.push(['圈風台 ' + W[rw], 1]);
      if (wp.some(s => s.k === 27 + sw)) it.push(['門風台 ' + W[sw], 1]);
    }
    const anko = sets.filter(s => s.t === 'p' && !s.open).length;
    if (anko >= 5) it.push(['五暗坎', 8]); else if (anko === 4) it.push(['四暗坎', 5]); else if (anko === 3) it.push(['三暗坎', 2]);
    if (mc === 5 && menqing === false && pl.melds.every(x => x.type !== 'agang') && !tsumo) it.push(['全求', 2]);
    else if (waits === 1) it.push(['獨聽', 1]);
    consider([...common, ...it]);
  }
  if (mc === 0 && lilguOn() && isLilgu(c)) consider([...common.filter(x => x[0] !== '門清').map(x => x[0] === '門清自摸' ? ['自摸', 1] : x), ['嚦咕嚦咕', 8]]);   // 嚦咕嚦咕一定門清：不另計門清
  const out = best || { items: common, total: sum(common) };
  if (southOn()) { out.items = out.items.map(([n, t]) => [n, SOUTH_TAI[n] ?? t]); out.total = sum(out.items); }
  return out;
}

/* ---------- 牌局引擎（狀態機，房主電腦是唯一裁判） ---------- */
function southOn() { return !!(G && G.cfg && G.cfg.south); }
// 南部玩法台數：比照鬥陣南部麻將（和北部同一張台數表，只是不打花牌；莊家、獨聽照算）
const SOUTH_TAI = {};
function lilguOn() { return !G || !G.cfg || (G.cfg.lilgu !== false && !G.cfg.south); }   // 南部麻將不玩嚦咕嚦咕
const roundWind = () => Math.floor(G.S.moves / 4) % 4;
const seatWind = p => (p - G.S.dealer + 4) % 4;
const emptyPlayers = () => [0, 1, 2, 3].map(() => ({ hand: [], melds: [], flowers: [], river: [], draws: 0, passWin: false, passClaim: [], ting: null }));

function newMatch(cfg, seats) {
  if (typeof UI !== 'undefined') UI.overId = null;
  G = { v: 2, seq: (G && G.seq || 0) + 1, host: myKey, code: G && G.code || '', server: !!(G && G.server), cfg, seats, S: { scores: [0, 0, 0, 0], dealer: 0, lian: 0, moves: 0, hands: 0, st: [0, 1, 2, 3].map(() => [0, 0, 0]), t0: Date.now() },
    phase: 'deal', mid: Math.random().toString(36).slice(2, 8), wid: G && G.wid || 0, fxn: G && G.fxn || 0, fx: null, wait: null, result: null, players: emptyPlayers(), wall: [], cur: 0, last: null,
    noClaim: true, lastDraw: [null, null, null, null], drawn: null, ctx: {}, allow: true, fi: 0 };
  // 定莊：東座（第一個座位）擲三顆骰子，從東座起逆時針數到的位子坐莊
  const dz = [1, 2, 3].map(() => 1 + rnd(6)), sum = dz[0] + dz[1] + dz[2];
  G.S.dealer = (sum - 1) % 4; G.dz = { dice: dz, sum };
}
function startHand() {
  const wall = [];
  for (let k = 0; k < 34; k++) for (let j = 0; j < 4; j++) wall.push(k);
  if (!southOn()) for (let f = 34; f < 42; f++) wall.push(f);   // 南部玩法不打花牌（136 張）
  shuffle(wall);
  // 擬真砌牌開門（2026-12-07）：洗好的牌照座位砌成四面牌牆（每墩上下兩張），莊家擲三顆骰子，
  // 從莊家數起（莊家＝1，逆時針）數到哪一家，就從他的牌牆數幾墩開門；開門處往後是牌頭（一般摸牌），開門處往前是牌尾（補花、補槓）。
  // 洗牌本來就完全隨機，這一步只讓順序跟實體牌桌一樣，不影響機率。
  const dice = G.S.hands === 0 && G.dz ? G.dz.dice : [1, 2, 3].map(() => 1 + rnd(6)), dsum = dice[0] + dice[1] + dice[2];
  const per = wall.length / 2 / 4, wseat = (G.S.dealer + dsum - 1) % 4, start = (wseat * per + Math.min(dsum, per)) % (wall.length / 2);
  const ring = wall.slice(start * 2).concat(wall.slice(0, start * 2));
  wall.length = 0; wall.push(...ring);
  Object.assign(G, { peiHua: null, brk: { s: wseat, n: Math.min(dsum, per) }, dice, forbid: null, wall, players: emptyPlayers(), cur: G.S.dealer, last: null, noClaim: true, lastDraw: [null, null, null, null], drawn: null, result: null, ctx: {}, allow: true, fi: 0, wait: null });
  // 抓牌跟實體一樣：從莊家開始一家一次抓四張（兩墩），輪四圈每人 16 張，最後莊家跳牌多拿一張
  for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) G.players[(G.S.dealer + i) % 4].hand.push(G.wall.shift());
  const t = G.wall.shift(); G.players[G.S.dealer].hand.push(t); G.lastDraw[G.S.dealer] = t; G.drawn = { p: G.S.dealer, t };
  G.players.forEach(pl => sortH(pl.hand));
  // 記下配牌後的牌牆順序（一局結束才公開，重播的牌庫用）；wf／wb＝從牌頭、牌尾各摸走幾張
  G.wall0 = G.wall.slice(); G.wf = 0; G.wb = 0;
  G.phase = 'flower';
}
// 特效／喊聲：同一瞬間連續發生的（例如 槓 之後馬上 補花）排成一串，前端依序播出，不會互相蓋掉
function fx(seat, text, sub = '') {
  const p = G.fx, t = now();
  const q = p && p.t && t - p.t < 1500 ? [...(p.q || []).slice(-2), { n: p.n, seat: p.seat, text: p.text, sub: p.sub }] : [];
  G.fx = { n: ++G.fxn, seat, text, sub, t, q };
}
function takeFlower(p, f) {
  const pl = G.players[p]; pl.flowers.push(f); sortH(pl.flowers);
  for (let q = 0; q < 4; q++) if (q !== p && G.players[q].flowers.length === 7) return { special: 'qqy', winner: q, payer: p };
  if (pl.flowers.length === 8) return { special: 'bx', winner: p };
  return null;
}
function replaceFlowersSync(p) {
  const pl = G.players[p]; let had = false;
  while (true) {
    const i = pl.hand.findIndex(t => t >= 34); if (i < 0) break;
    const f = pl.hand.splice(i, 1)[0]; had = true;
    takeFlower(p, f);   // 配牌時湊滿花不馬上胡：補完花、等輪到自己摸牌（17張）才算「配牌花胡」
    if (G.wall.length <= LEAVE) return { exhaust: true };
    const t = G.wall.pop(); G.wb = (G.wb || 0) + 1; pl.hand.push(t); G.lastDraw[p] = t;
    if (G.drawn && G.drawn.p === p) G.drawn = { p, t };
  }
  sortH(pl.hand);
  return { had };
}
function drawSync(p, back) {
  const pl = G.players[p]; let flowers = 0;
  while (true) {
    if (G.wall.length <= LEAVE) return { exhaust: true };
    const t = back ? G.wall.pop() : G.wall.shift(); if (back) G.wb = (G.wb || 0) + 1; else G.wf = (G.wf || 0) + 1;
    if (t >= 34) { flowers++; const sp = takeFlower(p, t); if (sp) return sp; back = true; continue; }
    pl.hand.push(t); sortH(pl.hand); G.lastDraw[p] = t; G.drawn = { p, t };
    return { tile: t, flowers };
  }
}
function turnOptions(p, allow) {
  const pl = G.players[p], o = [];
  if (!allow) return o;
  if (!(G.ctx && G.ctx.noTsumo) && canWin(pl.hand, pl.melds.length)) o.push({ type: 'tsumo' });
  if (pl.ting) return o;
  if (G.wall.length > LEAVE) {
    const c = counts(pl.hand);
    for (let k = 0; k < 34; k++) if (c[k] === 4) o.push({ type: 'ankong', k });
    for (const md of pl.melds) if (md.type === 'pong' && c[md.tiles[0]] > 0) o.push({ type: 'jiakong', k: md.tiles[0] });
  }
  return o;
}
/* 打出 k 之後若聽牌，可以報聽：桌上打出的牌（含這張）8 張以內、全場沒人吃碰槓、自己門清＝咪幾（8 台）；其他時候（有開眼牌功能）＝眼牌 */
const MIGI_N = 8;
function discardCount() { return G.players.reduce((a, x) => a + x.river.length, 0); }
function tingOption(p, k) {
  const pl = G.players[p]; if (!pl || pl.ting || !pl.hand.includes(k)) return null;
  const rest = removeOne(pl.hand, k); if (!waitsOf(rest, pl.melds.length).length) return null;
  if (G.noClaim && pl.melds.length === 0 && discardCount() + 1 <= MIGI_N) return 'migi';
  return G.cfg && G.cfg.eye ? 'eye' : null;
}
function claimOpts(q, k, from) {
  const pl = G.players[q], c = counts(pl.hand), o = {};
  if (!pl.passWin && canWin([...pl.hand, k], pl.melds.length)) o.win = true;
  // 海底剩 4 張內不能吃、碰、明槓；報聽後只能胡；過水（放過同一張）要摸牌後才能再吃碰
  if (G.wall.length - LEAVE > 4 && !pl.ting && !pl.passClaim.includes(k)) {
    if (c[k] >= 3 && q !== (from + 1) % 4) o.gang = true;   // 上家打的牌不能明槓
    if (c[k] >= 2) o.pong = true;
    if (q === (from + 1) % 4 && k < 27) {
      const su = Math.floor(k / 9) * 9, chis = [];
      for (const s0 of [k - 2, k - 1, k]) {
        if (s0 < su || s0 + 2 > su + 8) continue;
        if ([s0, s0 + 1, s0 + 2].filter(x => x !== k).every(x => c[x] > 0)) chis.push(s0);
      }
      if (chis.length) o.chis = chis;
    }
  }
  return (o.win || o.gang || o.pong || o.chis) ? o : null;
}
const WAIT_MS = { turn: 30000, claim: 10000, rob: 10000, ready: 12000 };
/* 公平：連線時每打出一張牌，不管有沒有人能吃碰胡，都固定等一樣久，別人看不出誰在考慮 */
const CLAIM_WINDOW = 0;   // 打出牌後等吃碰槓的最短時間：使用者 2026-12-06 決定拿掉（原 0.25 秒），能吃碰的人一按就處理
// 節奏：線上（伺服器）不加任何表演用的停頓，狀態一變就馬上往下走，打牌＋下一家摸牌會在同一則訊息送出；單機保留短停頓讓動畫看得清楚
const PACE = (solo, net) => MODE === 'host' ? net : solo;
function mkWait(kind, seats, extra = {}) {
  const t = now();
  G.wait = { id: ++G.wid, kind, seats, ans: {}, ...extra, dl: 0 };
  if (MODE === 'host' && (kind === 'claim' || kind === 'rob')) G.wait.minAt = t + CLAIM_WINDOW;
  // 出牌、吃碰槓胡都不計時：時間到也不會幫玩家決定，一律等玩家自己按
  aiAt = t + ({ turn: 550, claim: 350, rob: 300, ready: 200, ting0: 300 }[kind] || 300) / SPEED;
  // 強制胡：房間開了「強制胡牌」，或這個人已經報了眼牌 → 能自摸就自摸、能胡就胡，不能放棄
  {
    for (const s of seats) {
      if (!(G.cfg.forceWin || (G.players[s] && G.players[s].ting === 'eye'))) continue;
      if (kind === 'turn' && extra.opts.some(o => o.type === 'tsumo')) G.wait.ans[s] = { type: 'tsumo' };
      if ((kind === 'claim' || kind === 'rob') && extra.opts[s] && extra.opts[s].win) G.wait.ans[s] = { type: 'win' };
    }
  }
}
function openTurn() { G.phase = 'turn'; mkWait('turn', [G.cur], { opts: turnOptions(G.cur, G.allow), allow: G.allow, forbid: G.forbid || [] }); G.forbid = null; }
function readyWait() {
  const humans = [0, 1, 2, 3].filter(s => G.seats[s].type === 'human');
  mkWait('ready', humans.length ? humans : [0]);
}

function stepPhase() {
  if (G.phase === 'deal') { startHand(); if (G.S.hands === 0 && G.dz && !G.dz.shown) { G.dz.shown = true; fx(G.S.dealer, '擲骰定莊', `${G.dz.sum} 點，${nameOf(G.S.dealer)} 坐莊`); return 1800; } if (G.S.lian) { fx(G.S.dealer, `連${G.S.lian}拉${G.S.lian}`, `莊家連莊，莊家相關多 ${1 + 2 * G.S.lian} 台`); return 1600; } return 700; }
  if (G.phase === 'flower') {
    const p = (G.S.dealer + G.fi) % 4, r = replaceFlowersSync(p);
    if (r.special) return settleSpecial(r);
    if (r.exhaust) return endDraw();
    if (r.had) fx(p, '補花');
    G.fi++;
    if (G.fi >= 4) {
      const fl = G.players.map(x => x.flowers.length), w8 = fl.indexOf(8), w7 = fl.indexOf(7);
      if (w8 >= 0) G.peiHua = { special: 'bx', winner: w8 };
      else if (w7 >= 0) G.peiHua = { special: 'qqy', winner: w7, payer: fl.indexOf(1) };
      G.cur = G.S.dealer; G.allow = true; G.ctx = {};
      if (G.peiHua && G.peiHua.winner === G.cur) return settlePei();
      // 2026-12-09：配牌補完花就已經聽牌的閒家，先問要不要報咪幾，再開始打牌（摸牌前就能報）
      const t0 = [1, 2, 3].map(i => (G.S.dealer + i) % 4).filter(q => { const x = G.players[q]; return !x.ting && !x.melds.length && x.hand.length === 16 && waitsOf(x.hand, 0).length; });
      if (t0.length) { G.phase = 'ting0'; mkWait('ting0', t0, { opts: Object.fromEntries(t0.map(q => [q, { ting: true }])) }); return r.had ? 550 : 0; }
      openTurn();
    }
    return r.had ? 550 : 0;
  }
  if (G.phase === 'draw') {
    const cur = G.cur; G.players[cur].passWin = false; G.players[cur].passClaim = [];
    const r = drawSync(cur, !!G.ctx.back);
    if (r.special) return settleSpecial(r);
    if (r.exhaust) return endDraw();
    if (!G.ctx.back) G.players[cur].draws++;
    if (r.flowers) { fx(cur, '補花'); G.ctx = { ...G.ctx, lingshang: true }; }   // 補花後從牌尾補到的牌自摸，也算槓上開花
    G.allow = true;
    if (G.peiHua && G.peiHua.winner === cur) return settlePei();
    openTurn();
    return r.flowers ? PACE(400, 0) : 0;
  }
  return 0;
}
function resolveWait() {
  const w = G.wait; G.wait = null;
  if (w.kind === 'turn') return applyTurn(w.ans[w.seats[0]]);
  if (w.kind === 'claim') return applyClaim(w);
  if (w.kind === 'rob') return applyRob(w);
  if (w.kind === 'ting0') {
    for (const q of w.seats) if (w.ans[q] && w.ans[q].type === 'ting' && G.noClaim) { G.players[q].ting = 'migi'; fx(q, '咪幾', '報聽'); }
    openTurn(); return PACE(300, 0);
  }
  if (w.kind === 'ready') return nextHand();
  return 0;
}
function applyTurn(a) {
  const cur = G.cur, pl = G.players[cur];
  if (a.type === 'tsumo') return settle(cur, null, G.lastDraw[cur], { lingshang: !!G.ctx.lingshang });
  if (a.type === 'ankong') {
    for (let i = 0; i < 4; i++) pl.hand = removeOne(pl.hand, a.k);
    pl.melds.push({ type: 'agang', tiles: [a.k, a.k, a.k, a.k] });
    G.noClaim = false; G.drawn = null; fx(cur, '暗槓');
    G.ctx = { back: true, lingshang: true }; G.phase = 'draw'; return PACE(500, 0);
  }
  if (a.type === 'jiakong') {
    fx(cur, '加槓');
    const robbers = [1, 2, 3].map(i => (cur + i) % 4).filter(q => !G.players[q].passWin && canWin([...G.players[q].hand, a.k], G.players[q].melds.length));
    if (robbers.length) { G.phase = 'rob'; mkWait('rob', robbers, { k: a.k, from: cur, opts: Object.fromEntries(robbers.map(q => [q, { win: true }])) }); return PACE(350, 0); }
    completeJia(cur, a.k); return PACE(500, 0);
  }
  const k = a.k;
  if (a.ting && a.ting === tingOption(cur, k)) { pl.ting = a.ting; fx(cur, { migi: '咪幾', tian: '天聽', di: '地聽', eye: '眼牌' }[a.ting], '報聽'); }
  pl.hand = removeOne(pl.hand, k); pl.river.push(k); G.last = { p: cur }; G.drawn = null;
  const opts = {};
  for (const i of [1, 2, 3]) { const q = (cur + i) % 4, o = claimOpts(q, k, cur); if (o) opts[q] = o; }
  const seats = Object.keys(opts).map(Number);
  if (!seats.length) { G.cur = (cur + 1) % 4; G.ctx = {}; G.phase = 'draw'; return PACE(200, 0); }   // 沒人能吃碰槓胡：線上直接摸下一張（和打牌同一則訊息送出），單機等 0.2 秒
  // 照鬥陣：一層一層問。先問能胡的人（他能碰能吃也一起給），都不胡才問能碰／槓的人，再沒人要才問只能吃的下家
  const winS = seats.filter(q => opts[q].win);
  const pgS = seats.filter(q => !winS.includes(q) && (opts[q].pong || opts[q].gang));
  const chS = seats.filter(q => !winS.includes(q) && !pgS.includes(q));
  const pk = a => Object.fromEntries(a.map(q => [q, opts[q]]));
  const stages = [winS, pgS].filter(a => a.length).map(a => ({ seats: a, opts: pk(a) }));
  if (chS.length) stages.push({ seats: chS, opts: pk(chS), stage2: true });
  const first = stages.shift();
  G.phase = 'claim'; mkWait('claim', first.seats, { k, from: cur, opts: first.opts, chiLater: stages, ...(first.stage2 ? { stage2: true } : {}) }); return PACE(150, 0);
}
function completeJia(cur, k) {
  const pl = G.players[cur];
  pl.hand = removeOne(pl.hand, k);
  const md = pl.melds.find(x => x.type === 'pong' && x.tiles[0] === k); md.type = 'jgang'; md.tiles.push(k);
  G.noClaim = false; G.drawn = null; G.cur = cur;
  G.ctx = { back: true, lingshang: true }; G.phase = 'draw';
}
function applyRob(w) {
  const order = [1, 2, 3].map(i => (w.from + i) % 4);
  for (const q of order) if (w.ans[q] && w.ans[q].type === 'win') { G.players[w.from].hand = removeOne(G.players[w.from].hand, w.k); return settle(q, w.from, w.k, { qianggang: true }); }
  for (const q of w.seats) G.players[q].passWin = true;
  completeJia(w.from, w.k); return PACE(450, 0);
}
function applyClaim(w) {
  const from = w.from, k = w.k, order = [1, 2, 3].map(i => (from + i) % 4);
  for (const q of order) if (w.ans[q] && w.ans[q].type === 'win') { G.players[from].river.pop(); G.last = null; return settle(q, from, k, {}); }
  for (const q of w.seats) {
    if (w.opts[q].win) G.players[q].passWin = true;
    const a = w.ans[q]; if (a && a.type === 'pass' && (w.opts[q].pong || w.opts[q].chis || w.opts[q].gang) && !G.players[q].passClaim.includes(k)) G.players[q].passClaim.push(k);
  }
  let pick = null;
  for (const q of order) { const a = w.ans[q]; if (a && (a.type === 'pong' || a.type === 'gang')) { pick = { ...a, p: q }; break; } }
  const n = (from + 1) % 4;
  if (!pick && w.ans[n] && w.ans[n].type === 'chi') pick = { ...w.ans[n], p: n };
  // 這一層都不要：換下一層（能碰／槓的人，最後是只能吃的下家）
  const later = !w.chiLater ? [] : Array.isArray(w.chiLater) ? w.chiLater : [{ seats: [w.chiLater.q], opts: { [w.chiLater.q]: w.chiLater.o }, stage2: true }];   // 舊存檔的格式
  if (!pick && later.length) {
    const nx = later[0]; mkWait('claim', nx.seats, { k, from, opts: nx.opts, chiLater: later.slice(1), ...(nx.stage2 ? { stage2: true } : {}) }); G.wait.minAt = 0; return PACE(100, 0);
  }
  if (!pick) { G.cur = (from + 1) % 4; G.ctx = {}; G.phase = 'draw'; return PACE(200, 0); }
  const q = pick.p, pl = G.players[q];
  G.players[from].river.pop(); G.last = null; G.noClaim = false;
  if (pick.type === 'pong') { pl.hand = removeOne(removeOne(pl.hand, k), k); pl.melds.push({ type: 'pong', tiles: [k, k, k], from, ck: k }); }
  else if (pick.type === 'gang') { for (let i = 0; i < 3; i++) pl.hand = removeOne(pl.hand, k); pl.melds.push({ type: 'mgang', tiles: [k, k, k, k], from, ck: k }); }
  else { const arr = [pick.s0, pick.s0 + 1, pick.s0 + 2]; arr.filter(x => x !== k).forEach(x => pl.hand = removeOne(pl.hand, x)); pl.melds.push({ type: 'chi', tiles: arr, from, ck: k }); }
  fx(q, { pong: '碰', gang: '槓', chi: '吃' }[pick.type]);
  G.cur = q;
  if (pick.type === 'gang') { G.ctx = { back: true, lingshang: false, noTsumo: true }; G.phase = 'draw'; }   // 碰槓（明槓）補牌後不能自摸
  else {
    G.ctx = {}; G.allow = false;
    if (pick.type === 'chi') {   // 吃牌後不能打出吃進的牌，也不能打同一順另一頭（例：2345 吃 2 不能打 2、5）
      const s0 = pick.s0, f = [k];
      if (k === s0 && s0 % 9 <= 5) f.push(s0 + 3);
      if (k === s0 + 2 && s0 % 9 >= 1) f.push(s0 - 1);
      G.forbid = f;
    }
    openTurn();
  }
  return PACE(400, 0);   // 吃碰後：線上馬上可以出牌
}
function settlePei() {
  const r = G.peiHua; G.peiHua = null;
  return settle(r.winner, r.special === 'qqy' ? r.payer : null, null, { special: [[r.special === 'bx' ? '八仙過海' : '七搶一', 8], ['配牌花胡', 4]] });
}
function settleSpecial(r) {
  const items = [[r.special === 'bx' ? '八仙過海' : '七搶一', 8]];
  return settle(r.winner, r.special === 'qqy' ? r.payer : null, null, { special: items });
}
function settle(w, payer, winTile, ctx) {
  const pl = G.players[w], cfg = G.cfg;
  if (payer !== null && !ctx.special) { pl.hand.push(winTile); sortH(pl.hand); }
  // 2026-12-09：天胡取消，改算咪幾：莊家配牌補完花就胡（還沒機會報聽）直接算咪幾
  if (!ctx.special && payer === null && w === G.S.dealer && !pl.ting && pl.draws === 0 && !pl.melds.length && !pl.river.length && G.noClaim) pl.ting = 'migi';
  const res = ctx.special ? { items: ctx.special, total: ctx.special.reduce((a, b) => a + b[1], 0) } : scoreHand(w, winTile, { ...ctx, tsumo: payer === null });
  const payers = payer === null ? [0, 1, 2, 3].filter(q => q !== w) : [payer];
  const pays = [];
  for (const q of payers) {
    const extra = [];
    if (w === G.S.dealer || q === G.S.dealer) { extra.push(['莊家', 1]); if (G.S.lian > 0) extra.push([`連${G.S.lian}拉${G.S.lian}`, 2 * G.S.lian]); }
    let tai, capped = false;
    if (cfg.south) {   // 南部：牌型台數封頂，莊家、連莊拉莊另外加
      tai = res.total; if (cfg.cap && tai > cfg.cap) { tai = cfg.cap; capped = true; }
      tai += extra.reduce((a, b) => a + b[1], 0);
    } else {
      tai = res.total + extra.reduce((a, b) => a + b[1], 0);
      if (cfg.cap && tai > cfg.cap) { tai = cfg.cap; capped = true; }
    }
    const amt = cfg.base + tai * cfg.per;
    G.S.scores[q] -= amt; G.S.scores[w] += amt;
    pays.push({ q, tai, amt, extra, capped });
  }
  // 眼牌：報了眼牌的人，別人胡牌時要額外付胡牌者 1 台
  if (!ctx.special) for (let q = 0; q < 4; q++) {
    if (q === w || G.players[q].ting !== 'eye') continue;
    const p0 = pays.find(x => x.q === q);
    if (p0) { p0.extra.push(['眼牌', 1]); if (!(cfg.cap && p0.tai >= cfg.cap)) { p0.tai++; p0.amt += cfg.per; G.S.scores[q] -= cfg.per; G.S.scores[w] += cfg.per; } }
    else { pays.push({ q, tai: 1, amt: cfg.per, extra: [['眼牌', 1]], capped: false, eyeOnly: true }); G.S.scores[q] -= cfg.per; G.S.scores[w] += cfg.per; }
  }
  histAdd({ w, p: payer === null ? -1 : payer, t: Math.max(0, ...pays.map(x => x.tai)), x: [0, 1, 2, 3].map(q => q === w ? pays.reduce((a, b) => a + b.amt, 0) : -(pays.filter(b => b.q === q).reduce((a, b) => a + b.amt, 0))), sp: ctx.special ? res.items[0][0] : '' });
  // 統計：[自摸, 胡牌, 放槍]
  if (!G.S.st) G.S.st = [0, 1, 2, 3].map(() => [0, 0, 0]);
  if (payer === null) G.S.st[w][0]++; else { G.S.st[w][1]++; if (!ctx.special) G.S.st[payer][2]++; }
  G.result = { w, payer, winTile, res, pays, special: !!ctx.special, stay: w === G.S.dealer, hand: pl.hand.slice(), melds: pl.melds, flowers: pl.flowers };
  G.wait = null; G.cur = -1; G.phase = 'result';
  fx(w, ctx.special ? res.items[0][0] : payer === null ? '自摸' : '胡', payer !== null && !ctx.special ? nameOf(payer) + ' 放槍' : '');
  readyWait(); return 1600;
}
function histAdd(e) {
  if (!G.S.hist) G.S.hist = [];
  G.S.hist.push({ n: G.S.hands + 1, rw: roundWind(), d: G.S.dealer, l: G.S.lian, tm: Date.now(), ...e });
  if (G.S.hist.length > 80) G.S.hist.shift();
}
function endDraw() {
  histAdd({ w: -1, p: -1, t: 0, x: [0, 0, 0, 0] });
  G.result = { draw: true, stay: true }; G.wait = null; G.cur = -1; G.phase = 'result';
  fx(-1, '流局'); readyWait(); return 1200;
}
function nextHand() {
  const r = G.result;
  if (r.stay) G.S.lian++; else { G.S.dealer = (G.S.dealer + 1) % 4; G.S.lian = 0; G.S.moves++; }
  G.S.hands++;
  if (G.S.moves >= G.cfg.rounds * 4) { G.S.t1 = Date.now(); G.phase = 'over'; G.wait = null; return 0; }
  G.phase = 'deal'; return 200;
}
function aiAnswer(w, s) {
  if (w.kind === 'turn') return aiTurn(s, w.allow, w.forbid || []);
  if (w.kind === 'claim') return G.players[s].ting ? (w.opts[s].win ? { type: 'win' } : { type: 'pass' }) : aiClaim(s, w.k, w.opts[s]);
  if (w.kind === 'rob') return { type: 'win' };
  if (w.kind === 'ting0') return aiLevel() > 1 ? { type: 'ting' } : { type: 'pass' };
  return { type: 'ready' };
}
function validAns(w, s, a) {
  if (!a || typeof a.type !== 'string') return false;
  if (w.kind === 'turn') {
    if (a.type === 'discard') {
      const pl = G.players[s]; if (!pl.hand.includes(a.k)) return false;
      const fb = (w.forbid || []).filter(x => pl.hand.includes(x)); if (fb.includes(a.k) && pl.hand.some(x => !fb.includes(x))) return false;
      if (pl.ting && a.k !== G.lastDraw[s] && pl.hand.includes(G.lastDraw[s])) return false;   // 報聽後不能換聽：只能打摸進的牌
      if (a.ting && a.ting !== tingOption(s, a.k)) return false;
      return true;
    }
    return w.opts.some(o => o.type === a.type && (o.k === undefined || o.k === a.k));
  }
  if (w.kind === 'claim') { const o = w.opts[s]; if (a.type === 'pass') return true; if (a.type === 'win') return !!o.win; if (a.type === 'gang') return !!o.gang; if (a.type === 'pong') return !!o.pong; if (a.type === 'chi') return !!(o.chis && o.chis.includes(a.s0)); return false; }
  if (w.kind === 'rob') return a.type === 'win' || a.type === 'pass';
  if (w.kind === 'ting0') return a.type === 'ting' || a.type === 'pass';
  return a.type === 'ready';
}

/* ---------- 房主迴圈 ---------- */
let aiAt = 0, busyUntil = 0;
function seatAuto(s) {
  const st = G.seats[s];
  if (!st || st.type === 'ai') return true;
  if ((MODE === 'host' || MODE === 'client') && troom && !connectedKeys().has(st.key)) return false;   // 斷線的玩家一律等他回來，不由電腦代打
  if (st.auto) return true;
  // 聽牌後只自動打出摸到的牌；能自摸、能胡的時候一樣等玩家自己按
  if (G.players[s] && G.players[s].ting && G.wait && G.wait.kind === 'turn' && !((G.wait && G.wait.opts) || []).some(o => o.type === 'tsumo')) return true;

  return false;
}
function offSeats(w) {
  if (!w || !(MODE === 'host' || MODE === 'client') || !troom) return [];
  const keys = connectedKeys();
  return w.seats.filter(s => !w.ans[s] && G.seats[s] && G.seats[s].type === 'human' && !keys.has(G.seats[s].key));
}
function hostTick() {
  if (!G || !(MODE === 'solo' || MODE === 'host')) return;
  if (G.phase === 'over' || G.phase === 'lobby') return;
  if (UI.replay && MODE === 'solo') return;
  const t = now(); if (t < busyUntil) return;
  let changed = false, d = 0;
  if (MODE === 'host') changed = pullRemote() || changed;
  if (G.wait) {
    const w = G.wait;
    const off = new Set(offSeats(w));
    for (const s of w.seats) {
      if (w.ans[s] || off.has(s)) continue;
      if (seatAuto(s)) { if (t >= aiAt) { w.ans[s] = aiAnswer(w, s); changed = true; } }
      else if (w.dl && t >= w.dl) { w.ans[s] = w.kind === 'claim' || w.kind === 'rob' ? { type: 'pass' } : aiAnswer(w, s); changed = true; }
    }
    if (off.size && !w.paused) { w.paused = true; w.dl = 0; changed = true; }
    if (!off.size && w.paused) { w.paused = false; changed = true; }
    if (w.seats.every(s => w.ans[s]) && !(w.minAt && t < w.minAt)) { d = resolveWait(); changed = true; }
  } else { d = stepPhase(); changed = true; }
  if (changed) { busyUntil = t + (d || 0) / SPEED; commit(); }
}
// 2026-12-09：沒報聽一律不算咪幾，所以能報卻沒按報聽就打牌（或按「不報」）時，先問一次
const TING_NM = { migi: ['咪幾', 8] };
function discardAsk(k) {
  const s = mySeat(), tg = s >= 0 ? tingOption(s, k) : null, w = myWait(), wid = w && w.id;
  if (!TING_NM[tg]) return answer({ type: 'discard', k });
  const [nm, tai] = TING_NM[tg];
  showModal(`<h2>要報${nm}嗎？</h2><p class="sub">打這張就聽牌了，可以報${nm}（${tai} 台）。沒報聽就不算${nm}。</p>`, ['不報，直接打出', `報${nm}並打出`]).then(i => {
    { const w2 = myWait(); if (!w2 || w2.id !== wid) return; }
    if (i === 1) audioUnlock();
    answer(i === 1 ? { type: 'discard', k, ting: tg } : { type: 'discard', k });
  });
}
function tingSkipAsk() {
  const w = myWait(), wid = w && w.id;
  showModal('<h2>確定不報咪幾嗎？</h2><p class="sub">配牌就聽牌了，現在報可以算咪幾（8 台）。沒報聽就不算咪幾。</p>', ['不報', '報咪幾']).then(i => {
    { const w2 = myWait(); if (!w2 || w2.id !== wid) return; }
    answer({ type: i === 1 ? 'ting' : 'pass' });
  });
}
function answer(a) {
  if (a && a.type === 'discard' && !HEADLESS) { const el = document.querySelector('#hand .t.sel'); if (el) UI.fly = { k: a.k, r: el.getBoundingClientRect(), t: now() }; }
  const w = G && G.wait; if (!w || mySeat() < 0 || !w.seats.includes(mySeat())) return;
  const s = mySeat(); if (w.ans[s] || myAns[w.id]) return;
  if (!validAns(w, s, a)) return;
  UI.sel = -1;
  buzz(a.type === 'discard' ? 12 : a.type === 'pass' ? 8 : 25);
  if (MODE === 'client') { myAns[w.id] = a; if (troom) troom.presence({ ans: { id: w.id, a } }).catch(() => { }); if (a.type === 'discard') optDiscard(s, a.k); else if (a.type === 'ankong' || a.type === 'jiakong') optSelfKong(s, a); else optClaim(s, a, w); render(); return; }
  w.ans[s] = a; commit(); hostTick();
}
let myAns = {};
// 出牌立刻反應：先在自己畫面上把牌打出去（飛到河裡），不等伺服器回覆；
// 伺服器的新狀態一到就以伺服器為準。萬一 2.5 秒內伺服器沒接受（例如被拒絕），畫面退回伺服器最後的狀態。
function optDiscard(s, k) {
  try {
    const pl = G.players[s], i = pl.hand.indexOf(k); if (i < 0) return;
    pl.hand.splice(i, 1); pl.river.push(k); G.last = { p: s }; G.drawn = null;
    optWatch();
  } catch (e) { }
}
// 吃、碰、槓也立刻反應：只有在「這一輪只等我一個人決定」時才先動（別人不可能搶走，結果一定是我的），
// 牌的變化跟伺服器 applyClaim 完全一樣；伺服器的新狀態一到就以伺服器為準。
function optClaim(s, a, w) {
  if (!w || w.kind !== 'claim' || w.seats.length !== 1 || w.seats[0] !== s || !['pong', 'gang', 'chi'].includes(a.type)) return;
  try {
    const k = w.k, from = w.from, pl = G.players[s], rv = G.players[from].river;
    if (rv[rv.length - 1] !== k) return;
    const hand = pl.hand.slice(), rm = t => { const i = hand.indexOf(t); if (i < 0) throw new Error('tile'); hand.splice(i, 1); };
    let md;
    if (a.type === 'pong') { rm(k); rm(k); md = { type: 'pong', tiles: [k, k, k], from, ck: k }; }
    else if (a.type === 'gang') { rm(k); rm(k); rm(k); md = { type: 'mgang', tiles: [k, k, k, k], from, ck: k }; }
    else { const arr = [a.s0, a.s0 + 1, a.s0 + 2]; arr.filter(x => x !== k).forEach(rm); md = { type: 'chi', tiles: arr, from, ck: k }; }
    pl.hand = hand; rv.pop(); pl.melds.push(md); G.last = null; G.cur = s;
    if (a.type === 'gang') optKongDraw(s);
    optWatch();
  } catch (e) { }
}
// 自己暗槓、加槓也立刻反應（加槓可能被搶槓，所以只先把碰變成槓，不先補牌）
function optSelfKong(s, a) {
  try {
    const pl = G.players[s];
    if (a.type === 'ankong') {
      if (pl.hand.filter(x => x === a.k).length < 4) return;
      pl.hand = pl.hand.filter(x => x !== a.k); pl.melds.push({ type: 'agang', tiles: [a.k, a.k, a.k, a.k] }); G.drawn = null;
      optKongDraw(s);
    } else if (a.type === 'jiakong') {
      const md = pl.melds.find(x => x.type === 'pong' && x.tiles[0] === a.k), i = pl.hand.indexOf(a.k); if (!md || i < 0) return;
      pl.hand.splice(i, 1); md.type = 'jgang'; md.tiles = [a.k, a.k, a.k, a.k]; G.drawn = null;
    } else return;
    optWatch();
  } catch (e) { }
}
// 槓完補牌：用伺服器先給的牌尾（G.nx），補到花就繼續補（跟伺服器 drawSync 一樣），補到特殊花牌組合就不先動
function optKongDraw(s) {
  const nx = G.nx; if (!Array.isArray(nx) || !nx.length) return;
  const pl = G.players[s]; let i = 0;
  while (i < nx.length) {
    const t = nx[i++];
    if (t >= 34) { if (pl.flowers.length >= 6 || G.players.some((q, j) => j !== s && q.flowers.length >= 6)) return; pl.flowers.push(t); sortH(pl.flowers); continue; }   // 花：先放到花區（快湊滿八仙／七搶一時交給伺服器判斷）
    pl.hand.push(t); sortH(pl.hand); G.lastDraw[s] = t; G.drawn = { p: s, t };
    G.wall = G.wall.slice(0, Math.max(0, G.wall.length - i)); G.nx = null;
    return;
  }
}
// 萬一 2.5 秒內伺服器沒有新狀態（例如被拒絕），畫面退回伺服器最後的狀態
function optWatch() {
  const seq = G.seq; clearTimeout(UI.optT);
  UI.optT = setTimeout(() => { if (G && G.seq === seq && UI.lastSt && MODE === 'client') { try { UI.optRevert = (UI.optRevert || 0) + 1; G = unpack(UI.lastSt); G.code = UI.code; for (const id in myAns) delete myAns[id]; render(); } catch (e) { } } }, 2500);
}

/* ---------- 同步：房主把整個牌局放在 presence，大家照著畫 ---------- */
const enc = a => a.map(k => String.fromCharCode(48 + k)).join('');
const dec = s => [...(s || '')].map(c => c.charCodeAt(0) - 48);
function pack(hideOrder = false) {
  const o = { ...G };
  o.wall = enc(hideOrder ? G.wall.slice().sort((a, b) => a - b) : G.wall);
  o.wall0 = (G.phase === 'result' || G.phase === 'over') && Array.isArray(G.wall0) ? enc(G.wall0) : '';   // 配牌後的牌牆順序：一局結束才帶出去
  if (hideOrder) delete o.code;   // 傳出去的狀態不帶房號
  o.players = G.players.map(p => ({ h: enc(p.hand), f: enc(p.flowers), r: enc(p.river), m: p.melds.map(m => [m.type, enc(m.tiles), m.from ?? -1, m.ck ?? -1]), d: p.draws, pw: p.passWin ? 1 : 0, pc: enc(p.passClaim || []), t: p.ting || 0 }));
  if (G.result && G.result.hand) o.result = { ...G.result, hand: enc(G.result.hand), flowers: enc(G.result.flowers), melds: G.result.melds.map(m => [m.type, enc(m.tiles), m.from ?? -1, m.ck ?? -1]) };
  return o;
}
function unpack(o) {
  const g = { ...o };
  g.wall = dec(o.wall);
  g.wall0 = dec(o.wall0 || '');
  if (typeof o.nx === 'string') g.nx = dec(o.nx);
  g.players = o.players.map(p => ({ hand: dec(p.h), flowers: dec(p.f), river: dec(p.r), melds: p.m.map(m => ({ type: m[0], tiles: dec(m[1]), from: m[2], ck: m[3] >= 0 ? m[3] : undefined })), draws: p.d, passWin: !!p.pw, passClaim: dec(p.pc || ''), ting: p.t || null }));
  if (o.result && o.result.hand !== undefined) g.result = { ...o.result, hand: dec(o.result.hand), flowers: dec(o.result.flowers), melds: o.result.melds.map(m => ({ type: m[0], tiles: dec(m[1]), from: m[2], ck: m[3] >= 0 ? m[3] : undefined })) };
  return g;
}
function commit() {
  G.seq++;
  recordFrame(); histTouch();
  render();
  if (HEADLESS) return;
  if (MODE === 'solo') { try { localStorage.setItem(SOLO_KEY, JSON.stringify(pack())); } catch (e) { } }
}

/* ---------- 連線（房間） ---------- */
let MODE = 'home', myKey = 'local', room = null, troom = null, userCap = null;
const SOLO_KEY = 'mj2_solo', ROOM_KEY = 'mj2_room', CFG_KEY = 'mj2_cfg', NICK_KEY = 'mj2_nick';
const UI = { sel: -1, setup: null, cfg: null, lastFx: 0, server: false, lid: '' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const lsSet = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
const DEF_CFG = { base: 100, per: 20, rounds: 4, lilgu: true, eye: true, forceWin: false, cap: 0, manual: false, south: 0, ai: 2, coach: 0 };
const BASES = [10, 20, 30, 50, 100, 200, 300, 500, 1000], PERS = [5, 10, 20, 30, 50, 100, 200];
const mySeat = () => G && G.seats ? G.seats.findIndex(s => s && s.key === myKey) : -1;
const nameOf = s => G && G.seats && G.seats[s] ? G.seats[s].nick : '空位';
const peerKey = p => p.by || p.peer;
function connectedKeys() {
  const set = new Set([myKey]);
  if (troom) for (const p of troom.peers()) if (p.kind === 'viewer') set.add(peerKey(p));
  return set;
}
const cleanNick = s => String(s || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 10) || '玩家';
function myNick() { if (LINE.name) return cleanNick(LINE.name); const el = document.getElementById('nick'); const v = el ? el.value : lsGet(NICK_KEY, ''); return cleanNick(v); }


/* ---------- 雲端裁判（Cloudflare）：洗牌發牌都在伺服器，手機只收到自己看得到的牌 ---------- */
const SRV_URL = 'https://mj.j601102001.workers.dev';
// 線上對打一律走雲端裁判（舊的公開 MQTT 連線、手機當房主的方式已移除）；claude.ai 裡只能單機
const SRV = { on: false, http: '' };
if (!HEADLESS) {
  const local = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) && window.__SRVTEST;
  SRV.on = !window.claude;
  SRV.http = local ? location.origin : SRV_URL;
}
const BASE_PATH = HEADLESS ? '/' : location.pathname.replace(/[^/]*$/, '');
const srvSession = () => lsGet('mj_tok', '');
// iPhone 主畫面圖示：網址帶著登入憑證（?tk=），一打開就自動登入，不用再跳 LINE 配對
const tokInfo = t => { try { const o = JSON.parse(decodeURIComponent(escape(atob(String(t).split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))))); return o && o.u ? o : null; } catch (e) { return null; } };
if (!HEADLESS) try {
  const tk = new URLSearchParams(location.search).get('tk'), ti = tk && tokInfo(tk);
  if (ti && ti.e > Date.now()) {
    const cur = tokInfo(srvSession());
    if (!cur || !(cur.e > Date.now()) || cur.u !== ti.u && !lsGet('mj_line', null)) { lsSet('mj_tok', tk); lsSet('mj_line', { uid: ti.u, name: ti.n, pic: ti.p || '', t: Date.now() }); }
  }
} catch (e) { }
// ---- 錯誤自動回報：任何人的手機畫面出錯，自動送回伺服器，房主會收到 LINE 通知（同一種錯誤只通知一次） ----
if (!HEADLESS && SRV.on) {
  const sent = new Set(); let n = 0;
  const report = (msg, src, line, col, stack) => {
    try {
      msg = String(msg || '').slice(0, 300); if (!msg) return;
      // 不是遊戲本身的錯誤（瀏覽器外掛、跨網域腳本、版面量測警告）就不回報
      if (/^Script error\.?$|ResizeObserver loop|extension:\/\/|Non-Error promise rejection captured/.test(msg + ' ' + (src || ''))) return;
      const sig = msg + '|' + line + ':' + col; if (sent.has(sig) || ++n > 5) return; sent.add(sig);
      let bid = ''; try { bid = BUILD_ID; } catch (e) { }
      const g = typeof G !== 'undefined' && G ? G : null;
      const body = { session: srvSession(), msg, src: String(src || '').replace(location.origin, '').slice(0, 120), line: +line || 0, col: +col || 0, stack: String(stack || '').slice(0, 900),
        bid, mode: typeof MODE !== 'undefined' ? MODE : '', phase: g && g.phase || '', ua: navigator.userAgent.slice(0, 160), path: location.pathname };
      const tt = window.__SRVTEST; if (tt) Object.assign(body, { test: tt.key, uid: tt.uid, name: tt.name });
      fetch(SRV.http + '/err', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(() => { });
    } catch (e) { }
  };
  addEventListener('error', e => { if (e && e.message) report(e.message, e.filename, e.lineno, e.colno, e.error && e.error.stack); });
  addEventListener('unhandledrejection', e => { const r = e && e.reason; if (!r) return; report(r.message || String(r), '', 0, 0, r.stack); });
  window.__errReport = report;   // 測試用
}
async function srvPost(path, body) {
  const r = await fetch(SRV.http + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return r.json();
}
// 用 LINE 的登入憑證向伺服器換一張我們自己的通行證（之後重開、主畫面捷徑都用它）
async function srvLogin(idToken) {
  const o = await srvPost('/auth', { idToken });
  if (!o || !o.ok) throw new Error('伺服器驗證失敗');
  lsSet('mj_tok', o.session); lineSet({ uid: o.uid, name: o.name, pic: o.pic });
}
// 差異更新：[[路徑, 值]] 設定、[[路徑]] 刪除（伺服器 server/room.js 的 diffOps 產生）
function applyOps(root, ops) {
  for (const op of ops) {
    const p = op[0];
    if (!p.length) { root = op[1]; continue; }
    let o = root; for (let i = 0; i < p.length - 1; i++) o = o[p[i]];
    if (op.length < 2) delete o[p[p.length - 1]]; else o[p[p.length - 1]] = op[1];
  }
  return root;
}
// 跟 claude 的 room 一樣的用法：presence / peers / onPeers / leave
function srvRoom(code, createCfg) {
  if (!window.NETSTAT) { window.NETSTAT = { bg: 0, rd: 0 }; document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') NETSTAT.bg++; }); }
  let ws = null, list = [], subs = [], mine = {}, closed = false, key = '', tries = 0, fq = 0, first = true, timer = 0, lastRx = 0, probe = 0, rn = 0;
  const fire = () => { if (fq) return; fq = setTimeout(() => { fq = 0; const a = api.peers(); subs.forEach(f => { try { f({ peers: a }); } catch (e) { console.warn(e); } }); }, 0); };
  let lastTx = 0;
  const sendRaw = o => { if (ws && ws.readyState === 1) { try { ws.send(JSON.stringify(o)); lastTx = Date.now(); return true; } catch (e) { } } return false; };
  function open() {
    if (closed) return;
    clearTimeout(timer);
    try { ws = new WebSocket(SRV.http.replace(/^http/, 'ws') + '/ws?room=' + code); } catch (e) { retry(); return; }
    const me = ws; lastRx = Date.now();
    // 一直連不上（卡在連線中）：9 秒後放棄這次，照重試間隔再連
    setTimeout(() => { if (me === ws && me.readyState !== 1) { me.onclose = me.onmessage = me.onerror = null; try { me.close(); } catch (e) { } ws = null; retry(); } }, 9000);
    ws.onopen = () => {
      const t = window.__SRVTEST;
      sendRaw({ t: 'hello', dz: 1, room: code, session: srvSession(), create: first && createCfg ? createCfg : undefined, ...(t ? { test: t.key, uid: t.uid, name: t.name } : {}) });
    };
    ws.onmessage = e => {
      if (me !== ws) return;
      lastRx = Date.now(); clearTimeout(probe); probe = 0;
      let m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m.t === 'welcome') { key = m.key; myKey = key; tries = 0; first = false; api.ok = true; clearInterval(api.hb); api.hb = setInterval(() => { if (Date.now() - lastRx > 20000) return redial(); if (Date.now() - lastTx < 7000) return; sendRaw({ t: 'ping' }); }, 8000); /* 最近剛送過東西（牌局中每 5 秒會回答延遲量測）就不用再 ping，省伺服器請求數 */ if (Object.keys(mine).length) sendRaw({ t: 'pres', p: mine }); fire(); }
      else if (m.t === 'peers') { list = m.peers || []; rn = m.n || 0; fire(); }
      else if (m.t === 'pd') {   // 差異更新：套在上一次的完整狀態上；對不上就跟伺服器要完整的
        const cur = list[0] && list[0].by === 'srv' && list[0].presence ? list[0] : null;
        if (!cur || m.b !== rn) { sendRaw({ t: 'full' }); return; }
        try {
          const st = applyOps(structuredClone(cur.presence.st), m.p || []);
          list = [{ by: 'srv', presence: { st } }, ...(m.o || list.slice(1))]; rn = m.n; fire();
        } catch (x) { sendRaw({ t: 'full' }); }
      }
      else if (m.t === 'sp') {   // 伺服器量延遲：馬上回答，附上網路種類、在不在前景、切到背景／重連的次數（找卡頓原因用）
        const c = navigator.connection; sendRaw({ t: 'spr', i: m.i, net: c && c.effectiveType || '', vis: document.visibilityState === 'visible' ? 1 : 0, bg: NETSTAT.bg, rd: NETSTAT.rd, vc: SND.gender || 'f', vs: NETSTAT.vs || {} });
      }
      else if (m.t === 'prop') { try { propRecv(m); } catch (x) { } }
      else if (m.t === 'chat') { try { chatRecv(m); } catch (x) { } }
      else if (m.t === 'rec') {
        if (typeof m.f0 === 'string' && Array.isArray(m.d)) {   // 差異格式的重播：還原成每一格完整的狀態
          try { let cur = JSON.parse(m.f0); const fr = [m.f0]; for (const ops of m.d) { cur = applyOps(structuredClone(cur), ops); fr.push(JSON.stringify(cur)); } m.fr = fr; } catch (x) { return; }
        }
        if (Array.isArray(m.fr) && m.fr.length > 1) { UI.rec[m.k] = m.fr; UI.recGot = m.k; UI.histDirty && UI.histDirty.add(m.k); histTouch(); } }
      else if (m.t === 'closed') { closed = true; api.paused = 'closed'; if (api.onClosed) try { api.onClosed(m.by || '房主'); } catch (x) { } }   // 房主解散房間
      else if (m.t === 'idle') { api.paused = m.p || 'game'; if (api.onIdle) try { api.onIdle(api.paused); } catch (x) { } }   // 太久沒人動作：伺服器暫停連線，等玩家按「回到房間」
      else if (m.t === 'err') { api.err = m.e; closed = m.e === 'auth' || m.e === 'notfound' || m.e === 'exists' || m.e === 'code' || m.e === 'ended' || m.e === 'pending' || m.e === 'denied'; if (api.onErr) api.onErr(m.e); }
    };
    ws.onclose = () => { if (me !== ws) return; clearInterval(api.hb); list = []; fire(); if (!api.paused) retry(); };
    ws.onerror = () => { };
  }
  function retry() { if (closed) return; tries++; clearTimeout(timer); timer = setTimeout(open, Math.min(8000, 400 * tries)); }
  // 手機切到背景、換 Wi-Fi／行動網路後，連線常常「看起來還在、其實已經斷了」：丟掉舊連線馬上重連
  function redial() {
    if (closed || api.paused) return;
    NETSTAT.rd++;
    const old = ws; ws = null; clearInterval(api.hb); clearTimeout(probe); probe = 0;
    if (old) { old.onclose = old.onmessage = old.onerror = null; try { old.close(); } catch (e) { } }
    tries = 0; open();
  }
  const api = {
    srv: true, ok: false, err: '', onErr: null, paused: '', onIdle: null, onClosed: null,
    resume: () => { api.paused = ''; tries = 0; if (!closed) open(); },
    presence: async p => { const d = {}; for (const k in p) { if (p[k] === null || p[k] === undefined) delete mine[k]; else mine[k] = p[k]; d[k] = p[k] === undefined ? null : p[k]; } sendRaw({ t: 'pres', p: d }); },
    peers: () => [...list.map(x => ({ peer: x.by, by: x.by, isMe: false, sameTab: false, kind: 'viewer', guest: false, presence: x.presence || {} })), ...(key ? [{ peer: 'me', by: key, isMe: true, sameTab: true, kind: 'viewer', presence: mine }] : [])],
    onPeers: f => { subs.push(f); fire(); return () => { subs = subs.filter(x => x !== f); }; },
    join: async () => api,
    leave: async () => { closed = true; clearTimeout(timer); clearInterval(api.hb); try { ws && ws.close(); } catch (e) { } },
    connected: () => !!ws && ws.readyState === 1,
    // 從背景切回來：連線已關就馬上重連；看起來還連著就送一次 ping，2.5 秒內沒回應就當作斷線重連
    wake: () => {
      if (closed || api.paused) return;
      if (!ws || ws.readyState > 1) { tries = 0; clearTimeout(timer); open(); return; }
      if (ws.readyState === 1 && !probe) { const t0 = lastRx; sendRaw({ t: 'ping' }); probe = setTimeout(() => { probe = 0; if (lastRx === t0) redial(); }, 2500); }
    },
    getRec: k => sendRaw({ t: 'rec', k }),
    sendProp: (to, kind) => sendRaw({ t: 'prop', to, kind }),
    sendChat: (k, i, v) => sendRaw({ t: 'chat', k, i, v })
  };
  open();
  return api;
}
if (!HEADLESS && window.__SRVTEST) window.__T = { troom: () => troom, G: () => G, UI: () => UI, act: a => answer(a), seat: () => mySeat(), ev: src => eval(src), audio: () => ({ SND, VP, VPS, SFX, VP_T, vpLoad, sayPack, sfx, sfxLoad, audioUnlock, voiceOf }) };   // 只有本機測試頁才有
if (!HEADLESS) {
  const wake = () => { if (!document.hidden && troom && troom.srv) troom.wake(); };
  document.addEventListener('visibilitychange', wake); addEventListener('online', wake); addEventListener('pageshow', wake);
}

/* ---------- LINE 登入（LIFF）：不在 claude.ai 時強制用 LINE 帳號，換手機、換瀏覽器都能回到原本座位 ---------- */
const LIFF_ID = '2012937827-5mfU2NHy';   // LINE Developers 後台的 LIFF ID
const LINE = { need: false, ok: false, uid: '', name: '', pic: '', err: '' };
function loadLiff() {
  if (window.liff) return Promise.resolve();
  return new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'https://static.line-scdn.net/liff/edge/2/sdk.js'; sc.onload = ok; sc.onerror = no; document.head.appendChild(sc); });
}
const isStandalone = () => { try { return !!(navigator.standalone || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches); } catch (e) { return false; } };
const inLineApp = () => /\bLine\//i.test(navigator.userAgent);
function lineSet(p) { LINE.uid = p.uid; LINE.name = cleanNick(p.name); LINE.pic = picOk(p.pic) ? p.pic : ''; LINE.ok = true; lsSet('mj_line', { uid: LINE.uid, name: LINE.name, pic: LINE.pic, t: now() }); }
async function lineInit() {
  LINE.need = !window.claude && !!LIFF_ID;
  if (SRV.on && window.__SRVTEST) { const t = window.__SRVTEST; LINE.ok = true; LINE.uid = 'T' + t.uid; LINE.name = cleanNick(t.name); return true; }
  if (!LINE.need) return true;
  const saved = lsGet('mj_line', null), pair = new URLSearchParams(location.search).get('pair');
  // 這支手機登入過：直接用記住的 LINE 身分（主畫面捷徑、重開都不用再登入）
  if (saved && saved.uid && !pair && !inLineApp() && (!SRV.on || srvSession())) { lineSet(saved); return true; }
  if (isStandalone() && !(saved && saved.uid && (!SRV.on || srvSession()))) return false;   // 主畫面捷徑：用配對登入
  try {
    await loadLiff(); await liff.init({ liffId: LIFF_ID });
    if (!liff.isLoggedIn()) { if (saved && saved.uid && (!SRV.on || srvSession())) { lineSet(saved); return true; } return false; }
    if (SRV.on) { const idt = liff.getIDToken(); if (!idt) throw new Error('拿不到 LINE 登入憑證'); await srvLogin(idt); }
    else { const p = await liff.getProfile(); lineSet({ uid: 'L' + p.userId, name: p.displayName, pic: p.pictureUrl }); }
    const pc = new URLSearchParams(location.search).get('pair') || pair;
    if (pc && /^\d{6}$/.test(pc)) { await pairPublish(pc); UI.paired = true; }
    return true;
  } catch (e) { console.warn(e); if (saved && saved.uid && (!SRV.on || srvSession())) { lineSet(saved); return true; } LINE.err = e && e.message ? String(e.message) : '連不上 LINE，請確認網路後重新整理'; return false; }
}
/* 主畫面捷徑配對：捷徑開不了 LINE 登入，改成在瀏覽器／LINE 登入後，把身分透過雲端伺服器交給捷徑 */
async function pairPublish(code) {
  try { await fetch(SRV.http + '/pair?code=' + code, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ session: srvSession() }) }); } catch (e) { console.warn('pair', e); }
}
async function pairListen(code) {
  if (!SRV.on) return;
  if (UI.pairC) return; let stop = false; UI.pairC = { end() { stop = true; } };
  for (let i = 0; i < 400 && !stop && !LINE.ok; i++) {
    try { const o = await (await fetch(SRV.http + '/pair?code=' + code)).json(); if (o && o.ok && o.session) { lsSet('mj_tok', o.session); lineSet({ uid: o.uid, name: o.name, pic: o.pic }); lsSet('mj_pair', null); UI.pairC = null; MODE = 'home'; showHome(); afterLogin(); return; } } catch (e) { }
    await new Promise(r => setTimeout(r, 2500));
  }
  UI.pairC = null;
}
function lineGate() {
  MODE = 'home';
  const sa = isStandalone();
  const mob = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform || ''));
  let code = '';
  if (sa) { let p = lsGet('mj_pair', null); if (!p || now() - p.t > 10 * 60e3) { p = { code: newCode(), t: now() }; lsSet('mj_pair', p); } code = p.code; }
  // 手機：直接用 LINE App 開（LINE 會自動帶入帳號）；主畫面捷徑多帶一個配對碼，登入後自動回到捷徑
  const liffUrl = `https://liff.line.me/${LIFF_ID}${BASE_PATH.replace(/\/$/, '')}` + (sa ? `?pair=${code}` : '');
  // 主畫面捷徑：iPhone 用 https 連結開新視窗常常「閃一下就跳回來」，改用 line:// 直接切到 LINE App
  const lineScheme = `line://app/${LIFF_ID}${BASE_PATH.replace(/\/$/, '')}?pair=${code}`;
  const main = sa
    ? `<a class="lbtn line" href="${lineScheme}"><b>LINE</b> 用 LINE 開啟登入</a><a class="lalt" href="${liffUrl}" target="_blank" rel="noopener">上面沒反應？改用這個連結開 LINE</a>`
    : mob
    ? `<a class="lbtn line" href="${liffUrl}"><b>LINE</b> 用 LINE 開啟登入</a>`
    : `<button class="lbtn line" data-act="linelogin"><b>LINE</b> 使用 LINE 登入</button>`;
  const note = sa ? `按上面的按鈕會切到 LINE，登入後回到這個捷徑就會自動進入遊戲（只要做這一次）。<br>還是不行：自己打開 LINE 裡的遊戲，點右上角你的名字，輸入配對碼 <b class="pcode">${esc(code)}</b><br>最穩的方法：刪掉這個圖示，在 LINE 裡打開遊戲按「加到主畫面」重新加一次。`
    : mob ? '按上面的按鈕會打開 LINE App，LINE 會自動帶入你的帳號，直接在 LINE 裡玩。'
    : '用 LINE 帳號進遊戲。電腦上的 LINE 登入頁可以選「QR code 登入」，用手機 LINE 掃描就好。';
  const alt = mob && !sa ? '<a class="lalt" data-act="linelogin">改在這個瀏覽器登入（要輸入 LINE 的 Email 和密碼）</a>' : '';
  showScreen(`<div class="lobby"><div class="ltop"><div class="lbrand"><span class="lseal">麻</span><span>線上麻將館</span></div></div>
  <div class="ltitle"><div class="ltiles">${tileHTML(31)}${tileHTML(32)}${tileHTML(33)}</div><h1>台灣十六張麻將</h1><p>TAIWAN 16-TILE MAHJONG</p></div>
  <div class="lgate">${main}<p>${note}</p>${alt}
  ${LINE.err ? `<p class="lerr">登入失敗：${esc(LINE.err)}，請再試一次。</p>` : ''}</div><div></div></div>`);
  if (sa && code && !UI.pairC) pairListen(code);
}
if (!HEADLESS) document.addEventListener('visibilitychange', () => {
  if (document.hidden || !LINE.need || LINE.ok || UI.booted) return;
  const sv = lsGet('mj_line', null);
  if (sv && sv.uid && (!SRV.on || srvSession())) { lineSet(sv); MODE = 'home'; showHome(); afterLogin(); return; }
  const pc = isStandalone() && (lsGet('mj_pair', null) || {}).code;
  if (pc) { try { UI.pairC && UI.pairC.end(true); } catch (e) { } UI.pairC = null; pairListen(pc); }
});
function pairedScreen() {
  showScreen(`<div class="lobby"><div class="ltop"><div class="lbrand"><span class="lseal">麻</span><span>線上麻將館</span></div></div>
  <div class="ltitle"><h1 style="font-size:64px">登入完成</h1></div>
  <div class="lgate"><p style="font-size:22px">請回到手機主畫面的麻將遊戲，它會自動帶入你的 LINE 身分。</p>
  <button class="lbtn gold" style="width:360px" data-act="pairstay">在這裡直接玩</button></div><div></div></div>`);
}
const newCode = () => { const u = new Uint32Array(1); crypto.getRandomValues(u); return String(100000 + u[0] % 900000); };   // 6 位數房號，用加密等級亂數
const CODE_RE = /^\d{6}$/;
const fnv = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

function pullRemote() {
  if (!troom) return false;
  let changed = false; const w = G.wait;
  for (const p of troom.peers()) {
    if (p.sameTab || p.kind !== 'viewer') continue;
    const s = G.seats.findIndex(x => x && x.key === peerKey(p)); if (s < 0) continue;
    const pr = p.presence || {}, st = G.seats[s];
    if (pr.nick && cleanNick(pr.nick) !== st.nick) { st.nick = cleanNick(pr.nick); changed = true; }
    if (picOk(pr.pic) && pr.pic !== st.pic) { st.pic = pr.pic; changed = true; }
    if (st.sub) { st.sub = false; changed = true; }
    if (!!pr.auto !== !!st.auto) { st.auto = !!pr.auto; changed = true; }
    if (w && pr.ans && pr.ans.id === w.id && w.seats.includes(s) && !w.ans[s] && validAns(w, s, pr.ans.a)) { w.ans[s] = pr.ans.a; changed = true; }
  }
  return changed;
}
function lobbySeats() {
  if (!troom || !G || G.phase !== 'lobby') return;
  let changed = false;
  const present = troom.peers().filter(p => !p.sameTab && p.kind === 'viewer' && p.presence && p.presence.nick);
  const keys = new Set(present.map(peerKey));
  // 雲端主機：暫時斷線（切出畫面）不會離座，按「離開房間」才會讓出座位
  if (!G.server) G.seats.forEach((s, i) => { if (s && s.type === 'human' && s.key !== myKey && !keys.has(s.key)) { G.seats[i] = null; changed = true; } });
  for (const p of present) {
    const k = peerKey(p);
    const s = G.seats.findIndex(x => x && x.key === k);
    if (s >= 0) { const n = cleanNick(p.presence.nick), rd = !!G.lid && p.presence.ready === G.lid; if (G.seats[s].nick !== n) { G.seats[s].nick = n; changed = true; } if (!!G.seats[s].ready !== rd) { G.seats[s].ready = rd; changed = true; } continue; }
    const e = G.seats.findIndex(x => !x);
    if (e >= 0) { G.seats[e] = { type: 'human', key: k, nick: cleanNick(p.presence.nick), pic: picOk(p.presence.pic) ? p.presence.pic : undefined, ready: !!G.lid && p.presence.ready === G.lid }; changed = true; }
  }
  if (changed) commit();
  // 主機模式：坐下的玩家全部按「準備」就自動開打（空位補電腦）
  const hs = G.seats.filter(x => x && x.type === 'human');
  if (G.server && hs.length === 4 && hs.every(x => x.ready)) serverStart();
}
function serverStart() {
  const seats = G.seats.map((s, j) => s ? { ...s, ready: false } : { type: 'ai', nick: AINAMES[j] });
  newMatch(G.cfg, seats); busyUntil = 0; commit();
}
function mkLobby(code, cfg, server) {
  G = { v: 2, seq: (G && G.seq || 0) + 1, host: myKey, code, cfg, server, lid: Math.random().toString(36).slice(2, 8), phase: 'lobby',
    seats: server ? [null, null, null, null] : [{ type: 'human', key: myKey, nick: myNick(), pic: LINE.pic || undefined }, null, null, null],
    S: { scores: [0, 0, 0, 0], dealer: 0, lian: 0, moves: 0, hands: 0 }, players: emptyPlayers(), wall: [], wid: 0, fxn: G && G.fxn || 0, lastDraw: [null, null, null, null] };
}
/* 主機模式：一將打完大家按「再來一將」回等待室；沒人在線太久也回等待室 */
function serverHousekeep() {
  if (MODE !== 'host' || !G || !G.server || !troom || G.phase === 'lobby') return;
  const keys = connectedKeys();
  const hs = G.seats.map((x, i) => i).filter(i => G.seats[i] && G.seats[i].type === 'human');
  const on = hs.filter(i => keys.has(G.seats[i].key));
  if (on.length) UI.srvSeen = now(); else if (!UI.srvSeen) UI.srvSeen = now();
  let back = false;
  if (troom.srv) return;   // 雲端房間：打完就結束（沒有再來一將），牌局中也不會因為大家離線就清掉，一律等人回來
  if (G.phase === 'over') {
    if (!UI.overAt) UI.overAt = now();
    const votes = troom.peers().filter(p => p.presence && p.presence.again === G.mid).map(peerKey);
    if (on.length && on.every(i => votes.includes(G.seats[i].key))) back = true;
    if (now() - UI.overAt > 15 * 60e3) back = true;
  } else UI.overAt = 0;
  if (now() - UI.srvSeen > 30 * 60e3) back = true;
  if (back) { UI.overAt = 0; UI.srvSeen = now(); mkLobby(G.code, G.cfg, true); commit(); lobbySeats(); }
}
function onTablePeers() {
  if (!troom) return;
  const ps = troom.peers();
  const me = ps.find(p => p.sameTab); if (me) myKey = peerKey(me);
  let best = null;
  for (const p of ps) { const st = p.presence && p.presence.st; if (!p.sameTab && st && (!st.code || st.code === UI.code) && (!best || st.seq > best.seq)) best = st; }
  if (best && (!G || best.seq > G.seq)) {
    if (MODE === 'client') { try { G = unpack(best); G.code = UI.code; UI.lastSt = best; } catch (e) { console.warn(e); } onNewState(); if (troom && troom.srv) srvAfterState(); }
  }
  render();
}
// 一局打完：向伺服器要這一局的完整紀錄（四家的牌都打開），給重播用
function srvAfterState() {
  if (!G || !G.mid || !G.S) return;
  if (G.phase === 'result' || G.phase === 'over') {
    // 送出去才算要過；還沒收到完整紀錄（斷線、送失敗）就隔幾秒再要一次
    const k = G.mid + '-' + G.S.hands;
    if (UI.recGot === k || (UI.recAsked === k && (G.phase === 'over' || now() - (UI.recAskT || 0) < 4000))) return;
    if (troom.getRec(k)) { UI.recAsked = k; UI.recAskT = now(); }
  }
}
const isRoomOwner = () => !!(troom && troom.srv && G && G.owner && G.owner === myKey);   // 真正開房的人（不是代理房主）
const isOwner = () => !!(troom && troom.srv && G && G.ownerNow && G.ownerNow === myKey);
function onNewState() {
  if (G.phase === 'lobby' && G.lid !== UI.lid) { UI.lid = G.lid; UI.lready = false; if (troom) troom.presence({ ready: false }).catch(() => { }); }
  recordFrame(); histTouch();
  if (G.wait) for (const id in myAns) if (+id !== G.wait.id) delete myAns[id];
  if (!G.wait || !G.wait.seats.includes(mySeat())) UI.sel = -1;
}
async function enterSrvRoom(code, asHost) {
  MODE = 'client'; UI.server = false;
  if (troom) { try { await troom.leave(); } catch (e) { } }
  troom = srvRoom(code, asHost ? { ...UI.cfg } : null);
  try { troom.presence({ vc: SND.gender || 'f' }).catch(() => { }); } catch (e) { }   // 讓同桌知道我選的喊牌聲音
  troom.onErr = async e => {
    if (e === 'exists' && asHost) { const c = newCode(); return enterRoom(c, true); }   // 房號剛好被用過：換一個
    if (e === 'notfound') { await leaveRoom(); lsSet(ROOM_KEY, null); return showHome(`找不到房號 ${code} 的房間（可能打錯了，或房間已經結束）。`); }
    if (e === 'auth') { await leaveRoom(); lsSet('mj_tok', null); LINE.ok = false; return lineGate(); }
    if (e === 'code') { await leaveRoom(); return showHome('房號格式不對。'); }
    if (e === 'ended') { await leaveRoom(); lsSet(ROOM_KEY, null); return showHome(`房號 ${code} 這一將已經打完了。要再打請建立新的房間。`); }
    if (e === 'pending' || e === 'denied') { await leaveRoom(); lsSet(ROOM_KEY, null); showHome(); return memGate(); }
  };
  troom.onClosed = async by => {
    const r = troom; if (troom !== r) return;
    lsSet(ROOM_KEY, null); UI.server = false; try { await r.leave(); } catch (e) { } troom = null; UI.adv = '';
    showHome('房間已解散');
  };
  troom.onIdle = async p => {
    const r = troom;
    const msg = p === 'lobby' ? '等待室 6 分鐘沒有人動作，已經自動暫停連線。房號和座位都保留。'
      : p === 'over' ? '這一將已經打完，6 分鐘沒有人動作，已經自動暫停連線。'
      : '牌局 10 分鐘沒有人出牌或按按鈕，已經自動暫停連線。牌局完整保留，回來接著打。';
    const i = await showModal(`<h2>房間已暫停</h2><p class="sub">${msg}</p>`, [p === 'over' ? '回到成績畫面' : '回到房間', '回大廳']);
    if (troom !== r) return;
    if (i === 0) r.resume(); else { await leaveRoom(); showHome(); }
  };
  troom.presence({ auto: false }).catch(() => { });
  troom.onPeers(onTablePeers);
  hideScreen(); render();
}
async function enterRoom(code, asHost) {
  if (!room || !SRV.on) return;
  UI.code = code; lsSet(ROOM_KEY, { code, t: now() });
  showScreen(`<div class="home"><h1>連線中…</h1><p>房號 ${esc(code)}</p></div>`);
  MODE = asHost ? 'host' : 'client'; G = null; myAns = {}; UI.lastFx = 0; UI.lready = false;
  return enterSrvRoom(code, asHost);
}
// dissolve：房主自己按「離開房間」→ 整個房間解散（其他人會被送回大廳）
async function leaveRoom(dissolve) {
  lsSet(ROOM_KEY, null); UI.server = false;
  if (troom && troom.srv) { try { await troom.presence(dissolve ? { leave: true, dissolve: true } : { leave: true }); await new Promise(r => setTimeout(r, 250)); } catch (e) { } }
  if (troom) { try { await troom.leave(); } catch (e) { } }
  troom = null; UI.adv = '';
}
// 單機或房主才需要 60 毫秒推進牌局；連線玩家、大廳時每 0.5 秒看一下就好（省電）
if (!HEADLESS) (function hostLoop() { try { hostTick(); } catch (e) { } setTimeout(hostLoop, (MODE === 'solo' || MODE === 'host') && G && G.phase !== 'over' && G.phase !== 'lobby' ? 60 : 500); })();
// 背景分頁的計時器會被瀏覽器放慢；另外開一個 Worker 打拍子，主機縮到背景也照常運作
// 只在畫面切到背景、而且是單機／房主時才開 Worker（平常不用它一直叫醒手機）
if (!HEADLESS) try {
  const wurl = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),100)'], { type: 'text/javascript' })); let wk = null, n = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (MODE === 'solo' || MODE === 'host') && !wk) { wk = new Worker(wurl); wk.onmessage = () => { if (document.hidden) { hostTick(); if (++n % 20 === 0) serverHousekeep(); } }; }
    else if (!document.hidden && wk) { wk.terminate(); wk = null; }
  });
} catch (e) { }
if (!HEADLESS) setInterval(() => tickDl(), 500);

/* ---------- 牌面圖（SVG） ---------- */
function faceParts(k) {
  const C = { r: '#c8161d', g: '#0f8a3c', b: '#1d4fa8', k: '#141a33', p: '#8e2bb0', o: '#c06a00' };
  const dot = (x, y, r, c) => `<circle cx='${x}' cy='${y}' r='${r}' fill='${c}'/><circle cx='${x}' cy='${y}' r='${(r * .74).toFixed(1)}' fill='#fff'/><circle cx='${x}' cy='${y}' r='${(r * .56).toFixed(1)}' fill='${c}'/><circle cx='${x}' cy='${y}' r='${(r * .3).toFixed(1)}' fill='#fff'/><circle cx='${x}' cy='${y}' r='${(r * .15).toFixed(1)}' fill='${c}'/>`;
  const stick = (x, y, c, rot = 0, h = 34) => { const s = h / 2 - 1, d = c === C.r ? '#8a0d12' : '#075a26'; return `<g transform='translate(${x} ${y}) rotate(${rot})'><rect x='-6' y='${-h / 2}' width='12' height='${s}' rx='6' fill='${c}' stroke='${d}' stroke-width='1.4'/><rect x='-6' y='1' width='12' height='${s}' rx='6' fill='${c}' stroke='${d}' stroke-width='1.4'/><rect x='-1' y='${-h / 2 + 3}' width='2' height='${s - 6}' rx='1' fill='#fff' opacity='.75'/><rect x='-1' y='4' width='2' height='${s - 6}' rx='1' fill='#fff' opacity='.75'/><rect x='-7.5' y='-1.6' width='15' height='3.2' rx='1.6' fill='${d}'/></g>`; };
  const P = {
    2: [[50, 40, 21, 'g'], [50, 100, 21, 'b']],
    3: [[25, 30, 16, 'b'], [50, 70, 16, 'r'], [75, 110, 16, 'g']],
    4: [[29, 42, 17, 'b'], [71, 42, 17, 'g'], [29, 98, 17, 'g'], [71, 98, 17, 'b']],
    5: [[27, 34, 15, 'b'], [73, 34, 15, 'g'], [50, 70, 15, 'r'], [27, 106, 15, 'g'], [73, 106, 15, 'b']],
    6: [[30, 28, 14, 'g'], [70, 28, 14, 'g'], [30, 76, 14, 'r'], [70, 76, 14, 'r'], [30, 112, 14, 'r'], [70, 112, 14, 'r']],
    7: [[22, 22, 11, 'g'], [50, 36, 11, 'g'], [78, 50, 11, 'g'], [31, 84, 12, 'r'], [69, 84, 12, 'r'], [31, 116, 12, 'r'], [69, 116, 12, 'r']],
    8: [[31, 20, 12, 'b'], [69, 20, 12, 'b'], [31, 53, 12, 'b'], [69, 53, 12, 'b'], [31, 87, 12, 'b'], [69, 87, 12, 'b'], [31, 120, 12, 'b'], [69, 120, 12, 'b']],
    9: [[22, 28, 12, 'b'], [50, 28, 12, 'b'], [78, 28, 12, 'b'], [22, 70, 12, 'r'], [50, 70, 12, 'r'], [78, 70, 12, 'r'], [22, 112, 12, 'g'], [50, 112, 12, 'g'], [78, 112, 12, 'g']]
  };
  const S = {
    2: [[50, 44, 'g'], [50, 98, 'g']],
    3: [[50, 44, 'g'], [30, 98, 'g'], [70, 98, 'g']],
    4: [[32, 44, 'g'], [68, 44, 'g'], [32, 98, 'g'], [68, 98, 'g']],
    5: [[26, 44, 'g'], [74, 44, 'g'], [50, 71, 'r'], [26, 98, 'g'], [74, 98, 'g']],
    6: [[24, 44, 'g'], [50, 44, 'g'], [76, 44, 'g'], [24, 98, 'g'], [50, 98, 'g'], [76, 98, 'g']],
    7: [[50, 26, 'r', 0, 30], [24, 70, 'g', 0, 30], [50, 70, 'g', 0, 30], [76, 70, 'g', 0, 30], [24, 112, 'g', 0, 30], [50, 112, 'g', 0, 30], [76, 112, 'g', 0, 30]],
    8: [[20, 44, 'g', 18], [40, 44, 'g', -18], [60, 44, 'g', 18], [80, 44, 'g', -18], [20, 98, 'g', -18], [40, 98, 'g', 18], [60, 98, 'g', -18], [80, 98, 'g', 18]],
    9: [[24, 26, 'g', 0, 30], [50, 26, 'r', 0, 30], [76, 26, 'g', 0, 30], [24, 70, 'g', 0, 30], [50, 70, 'r', 0, 30], [76, 70, 'g', 0, 30], [24, 114, 'g', 0, 30], [50, 114, 'r', 0, 30], [76, 114, 'g', 0, 30]]
  };
  const NUMS = '一二三四伍六七八九';
  let b = '', t = [];
  if (k < 9) t = [[NUMS[k], 50, 62, 54, C.k], ['萬', 50, 130, 64, C.r]];
  else if (k < 18) {
    const n = k - 8;
    if (n === 1) { b = `<circle cx='50' cy='70' r='40' fill='${C.g}'/><circle cx='50' cy='70' r='35' fill='#fff'/>`; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; b += `<circle cx='${(50 + 29 * Math.cos(a)).toFixed(1)}' cy='${(70 + 29 * Math.sin(a)).toFixed(1)}' r='4.2' fill='${i % 2 ? C.r : C.g}'/>`; } b += `<circle cx='50' cy='70' r='22' fill='${C.r}'/><circle cx='50' cy='70' r='17' fill='#fff'/>`; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; b += `<circle cx='${(50 + 10 * Math.cos(a)).toFixed(1)}' cy='${(70 + 10 * Math.sin(a)).toFixed(1)}' r='3.6' fill='${C.g}'/>`; } b += `<circle cx='50' cy='70' r='4.5' fill='${C.r}'/>`; }
    else b = P[n].map(([x, y, r, c]) => dot(x, y, r, C[c])).join('');
  } else if (k < 27) {
    const n = k - 17;
    if (n === 1) b = `<path d='M40 98 Q22 120 26 136 Q40 124 50 110 Q60 124 74 136 Q78 120 60 98Z' fill='${C.g}'/><path d='M45 104 Q40 122 42 134 M55 104 Q60 122 58 134' stroke='${C.r}' stroke-width='2.4' fill='none'/><ellipse cx='50' cy='78' rx='20' ry='27' fill='${C.g}'/><path d='M36 66 Q58 56 68 84 Q52 80 36 96Z' fill='${C.r}'/><path d='M40 74 Q54 70 60 84' stroke='#fff' stroke-width='1.6' fill='none' opacity='.8'/><circle cx='50' cy='40' r='13' fill='${C.g}'/><circle cx='54' cy='37' r='3.6' fill='#fff'/><circle cx='54.6' cy='37' r='1.9' fill='${C.r}'/><path d='M62 40 L78 44 L62 48Z' fill='${C.r}'/><path d='M42 28 Q46 14 56 20 M46 28 Q54 12 62 22' stroke='${C.r}' stroke-width='2.6' fill='none'/>`;
    else b = S[n].map(([x, y, c, rot, h]) => stick(x, y, C[c], rot || 0, h || 40)).join('');
  } else if (k < 34) {
    const h = k - 27;
    if (h === 6) b = `<rect x='15' y='20' width='70' height='100' rx='6' fill='none' stroke='#1d3f86' stroke-width='6'/><rect x='24' y='29' width='52' height='82' rx='3' fill='none' stroke='#1d3f86' stroke-width='2.5'/>`;
    else t = [[HONC[h], 50, 100, 82, h === 4 ? C.r : h === 5 ? C.g : C.k]];
  } else {
    const f = k - 34, col = f < 4 ? C.p : C.o;
    b = `<circle cx='50' cy='64' r='34' fill='${col}' opacity='.12'/><text x='82' y='130' font-size='22' fill='${C.k}' font-family='sans-serif' font-weight='700' text-anchor='middle'>${f % 4 + 1}</text>`;
    t = [[FLC[f], 50, 90, 64, col]];
  }
  return { b, t };
}
const FACE_FONT = '"LXGW WenKai TC","Kaiti TC","BiauKai","DFKai-SB","STKaiti",serif';
const faceSVG = (b, t) => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='3 3 94 134'>${b}${t.map(([c, x, y, sz, col]) => `<text x='${x}' y='${y}' font-size='${sz}' fill='${col}' text-anchor='middle' font-family='Kaiti TC,BiauKai,DFKai-SB,STKaiti,serif' font-weight='700'>${c}</text>`).join('')}</svg>`;
function applyFaces(urls) {
  let st = document.getElementById('faceCSS'); if (!st) { st = document.createElement('style'); st.id = 'faceCSS'; document.head.appendChild(st); }
  st.textContent = urls.map((u, k) => `.k${k}::after{background-image:url("${u}"),linear-gradient(#ffffff,#f1ede0)}`).join('\n');
}
/* 牌面：使用者提供的牌面圖，放大後重新描邊成清晰的牌面 */
const PHOTO_FACES = ["data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,UklGRn4QAABXRUJQVlA4IHIQAAAwSgCdASqQAMAAPj0aikOiIaEVrKXEIAPEoA1TQGev/kZ+QHyvVJ+o/gP8p/kR4BRj/Vn3R/P/2H9rf738APUd+evYA/Sn/Cf2n92v6x82/7n6jP3C9Qf8q/s//C/0fuxf7H1Kf3D1BP5//d+sL9AD9uPTK/bD4Pv21/bT4Df11/5f5/7Kh4j/pXaV/fP7J+zX7qdwZ6C9vOZB03/s/Qn+L/af83/Zv3H/LznH+PP8z6gX4f/LP8T+VX9r/bPjpNA/x/oBesv0T/Tf3n94P8p6GOqV3+9gL+Y/13/jccXQA/Ufqpf1H/t/z3oA/NP8J/4f8x8A/8w/rH/B/u35N+E39qvZu/apCZK4e+WBJ4T8tzf+Hzfqi/W/2D0y3FWug0nCYBDRyADKm6BSi+wTCummJJsTNENgwRkmBgeAqfR30t3AQ8VhiLdpCP51ILV74EU7CHWdY030YJd9WFNnoFJLXcj5D3raD/Mqh7eBTA9p8mJYxbzWqMfN8GS3ArNup5M32QSXkfEihaJQI+oeMbLe2KJMBTt8cz2bAKOTf5irgl1w1uMSZxUdDu6MpE8K9wP/I6ynywUClaj4bqXteEtVovL2T9hVUdqoupK3FMvjjuXMBYQK+/VKLgurZf2hUiRgWgf7oZOgy0HIthofbdFZyVSeWUO/9W2iXaaIl0+DUuLcx3ezBRUdjv+16kShM6CkuK9eqQGo6Wqfz4Lxh1F8iZIQkfAbWV5BfaX2CHeeBH8LTV2G/EDqUnFTNRdQda3mV3wK+HcDNEoh0KO4L3p+Lrd1SQUF0NYOQAD+/qR54WZyazpOug3w8dQOIKbpmfZHVi4sxHsnTrPKNG0ow3vPLxesDlzclY0FArSc0PhHH5ZN+PJh+r+zIji6m+D4tZsJU/NZHvTuLtgr084YXT9KfNpHR0nE1X+oyrg1KYrdvJCAnIHe3nu/5S4NSdMD+HxckMGjFfOX0VmpB1GLs4xLfgoAUD8xpcZ7rVOx9YtrlT8yY0FoYePjGL7/b14ZiApJEpT+k2ljecWV0sP1mHimi2JzdCwZ9bCPwvwa9ThxKgv8mHNlaw6EPPI7vlfcEuVeUSMD1RqFissZ0Nxzz+3gmfKAL4dTNOK+exUY+GaoC2488JnhCiNVbAupDjNgVzVMTu37dRWGA1t5hJVNBAwKG/iZ97o7xaMfclr3fQaIUJUWuEXTt69jBdAadk5VnN4+xgMkmuTSkDUN+pFJdBwix/a3D7R4QLdmnCWyVU9mzZkS34f81demj2jZDir/DOKA6lNFE6Chpm8suPz3aXS7m6pjREnZQGZsos9yEfeFLXKkyJ/NWyJ7Bx/UEwllbqKkVKjNMmHjdMnXzIa39ARrSx+04QNC5tUqSYEkYSuSrr9e4rZqVL4gM0tG2H7/xz95lQj2VKZ7PmdOxI50g4KzB2p4gJglJmd/F59+zVfLeN140nyPmh02w7gj0anXyr3zSqOAFSLJEIY5bxtaWLb/vDlsWozbdjADG86/fYCPFIToRVZOV87GYv3Cy4S3rolm2dukV8j/rtgpdfmE4J35pG4GTnCRXCEoevbqs+cESXUsxMOnbLgsdZfSzbnMU/TnAACGdvtrHFEmwB7V0y+k4/t29ns7n3NqDSHCXpLoTtsBVvFgCEaM74idiTttAdOnZ9sQ9GGgHO9wAZef1t9Lgta/G+d8q33Pk/TndnbdoZj972XSjp9Vr2YAf/8ldBN61zL28lYPtoX3+yk64U6ZMNAwG35v0GkCG+YgYRjCO4j9peTlt8x/YRcsps1P0H+Z0wQXEs4liYjx2T0foIw73pZ0nNTvwQzIhKR+b5qrhKzTqI6GgpG6YeUZ/qk+e1hvlN/+iZjlqUMe0TnFfHUHbJ/MxlEcistI1L7EqWeuehMEPahNlEDc1JJd2ukCYrWoVM4lC0AYW3V3r+QbMON6HstfzgJyfX3g5Hf62Z6k0Dkn0U/Rmx8L40NBDeaNfp9XyjfGMAiJOdDGmzy2FROg69OWNPdveARz4GwdJZAq8tuUTmzNR5X6GkX/wWPOvDvQGdPrUTPtkvJtRtaj8HJ4JPHCXmRyQ+7XLevD1OdIorXfM2LjEH9MDuYk+kju+3ptgATQPv0z67MJseFb8hrRW393zKTpWqgWItwf8uSS0E8vCcQoh9OQDjvs/I91HoOewJDTquwKuLOn1EMuUfYC4+Rjg0cvOt+rlnrSk+HhXLwSEfeiqQWSt0Wd7UzOSO6PBif1zKKIPj9u548HMjE22WPfwXHl3ZpzNLm7Ew2eCD9Dmr9Sccw0DREI7eVL1Yyfqndo0vwj2iQu6ukB0j2xvR35n+Gnqcjp8G/LS7K+cSbeYqRySXuSR4nbaGmODpxttD61gq8pyslHOnq3rWrlaq9OxN8aIuXUlfJgBPe4T/r4aDUjS4zT7ugq2tdLJ+onzxpAIL6YVXR0eMoiO8dO/OwRviAzsu0WioHQcMNvhQP+V62Ouj2STruPoGsv9s6q0MGodpRUZczwiiAQWAoPlCrBEwNrRp2mBEjkAuM+krv1iXBepa2mPwgeggePLY9NfBX5bs4nt/cotGvS6D8dBKA5OSZ/6NJA36FT3YITQNuGg0D1+Uq+Z0myN4T5+7O72Gy5W6LWjqXgZhN+/lV8n10GSnrjifljpphF9in7z44xzug6wC0GV6B1mEywQSVbd9iWkcf9yfVQjFZTLPysS+OILdMncc9pN0iYaICNEBn6u6XmmJ0/zqF4OcagXCyA2vSIWhcymzp8feoYiNQPhPR0AAFqqlkVk4HchLCUEy0OPdyLTJN24uoQM1MlfO72dH2g+Qa/JBErTYNQTjKqVznSBTWHv9arwFkAjhRTyT5tA+uw3oGEjtbGDu0loRU1j7sS8lcU/9RQtNldlyXh3SDCKP83RViIIpUGD+RltdZ13GKxDoxzxgRu/tjQnjFxOs6YbOuho2IQVnJLK9GJdcxyd5CWWXvp7V5nULoERi/FVr82Rxgoa9TTT3/+9PcECjY1HoUXwHSFOWuetqWGcm6DyN9h0h37HRRb9w/STZF6XToU7X5aoLpQfL6RCzFXhwYGDyt07FSfS99xVlpW984fBjAj6pGDzeeMHxz+FTFd7dfKWE0gAdfFFGFCfyDltRor8deYvI2RIn62xSueJEDYvs8ACkzxbYT1X+DlCavVUYEbT8Fd6s8OWt3qVZtgf425WBV5s5NxK/4U8X46vZM7qW7FkTfaIUjTC1ORHvWVg5++GPA6Y93G4z2+7Ptq5FjkB1x6+zlMZO0FSxIC3jhNEZq2kMztnsaHZOn+N9xySH7sqHjBFkKrSFqTpd44DfbmxTPMBBkAaSr+NphDd/Tk2v38M4McxE0Mi/Z+H45yTLps/gNzvnQl2nKK8ntaKEjPjeF7aYutU8p89arnAA7qUWsHvUArZgjWtzQ5IOZfUK8nzuUjILyiiJlOa8FwlzNR2VcA2bzlnVEA+x+CEGhYkjslBP6N5CJypjzawXQBpVPD446QusUIqMRI87a4HNOIGBMdywe/CjJL2z4pcZdt/VW1IkS4+npTW4C80UZlcTX6gtE5yfy9qt+BASrb8eUzBvJ1rkKwUXVXjAdrHXnGXyhSlnYm2OrWZR9zW8PUk9U+0ZoeRMdecJXMYMxcIZtOS4L5rw99TDNzJ/+UbX/eqdTntiDxvcL/dlW7p1K/u9ArvRlhNif6RyOZ/WvnLtJ3qxTSdniqrhjOBhb52db9bHOlUGkZy7wCS3NMvFygbWLQBEkSTvA+girZykZ4uZvwq/2z8DQNUKVLjO6bxFg0o7Cp1GYgs69tWh4kqlw6tNVaNspoexCZ4g38cKta/tVW2cQ6iBAfhnfwfmoV+uvO08dLk0QTnGMAewpCq3GDIaq63xPbqoeHXnGjqguW/4VINJZPH+UPcpUpTLwGXC2mzTL535PLAGegrhlCFJSlHkUTFgMUSgZ/Zkv8aThj55UImlLhMGK/nCUiWzmncOAEXk8Vlgp4zaxofAnoW3YdQ1znFlQx+tG9Dh5159wBboX74GzMLyefi6MJNdrtg3Poi73sretUawHg8R0RL78cdN6SpZyviGovVQF6EeZqLNRaaADdjk0sa7R4Jj6LFRnqDP6yUoj4yEvPSrknVsW8Z7cBzfBDUaDrhVpWK9d8n9MuuFJ+5+9dA5Far1jdMq1f23vixGEhxe/JXv2TN0HX/hFgBSga5v2EHnPcBNXKRfPHxT1T2wWHqCPWrR9N0SfOgpHxyZ84SoQigxIHSir4TlRmLnn1KdBk9a++qJNt6rLFHWGH4Ufz6M+cBqZnr+Kqg1BRlteR6+voGa2TeuC5mRerj/dx7w3cTOZfO6GyICbRPxMyF0jRm6x6XKHTsnW2tRF5OgAVJf3+TCbenzHxtZwfUCUB4floYFuKuI4Yfwu9vhyhUpBYXrUrMSb2lS34PU23Meoy7EubBpJN7cr2InO+rLm4sjVg9AwcFaQeQCFrNWgWg8AhO9iC9JBIrVT4YosezL749FKmsF5/y4WXtAJJ+jA7Pwgk+HNRzgQqCOvfjeiww40rCa9hH8426BIya/n4b7uPxy7dZHgiEM5nj6Xm7gh7wqcpjGzPW4tc3DxplnXcV3BkcHQjpnX4tuKRoDXn4kLC2L3KyZOhXvpoKPaUhGSZuXyFj0kT58wCW6vKlrfz7WQv+Wj/jrLnLdsySQ5V9qVuWcvbyQrsxCxlkjaBQ2L1WKs7WqjyR2a4Rs7mJXyrunvHyBtXKxZ5qxDo41RNKS1ze9Bsqt46mmdQdOCyGOQPno1BN9cqp0OCXRraSLq1pcvYmNLt3QYFyFgg657RMMYHVhnP2cb01z1D544WGlT/86JIW5asqIgAMI39yFj4q72lsEiNTfBPqI+b8l2UfTNjjyl2UUx6Xy9aD+3KhrCF5X71LyXk3vTSJorh+tAP3bFHie0rAeD68LwUrb5JuQA8Hn/7he6iIpE63tS18mxJPQklaKbJAH5jU5n8hsWqNJ+LcIZVJ+HZcRzKbNT9+XXxl+j8nZBHoYiGO7vJuX5ghmGsCCRw5QUQ8uwLKoUWkEaiqMOgpATy0wbzzUFvicW4+f67CSmnpXc48hWaCSl7JsLYDyhMjv8Jwb1OQgWCdzoMZwNHzf5rp8UvfHQpOGRF2O0KOoZsglBdd5jBTtkOY69Jh24nQc+UvVqgBkVEK2BBHjMMd1NLX4lRjv/r8znS2/TWhLgmjItutn2h1g+s+mzbCKqi3kvLGArUVVBDRLStaV1zYF2o2deEiyMYSxt9hnlhIM8hcTYb1qO397gRFXNj1l4ay7bW/0+QPd4b9HidIW/aL5XdFV+zl1W/FQyLSQpj1Pk1b0KetM1ePrIlSU07Ti5XQqqQ3W0HNYxuDjmjCqUkbT+YG8b082gAKWAgncZEToRiOrfZmg8gKjFCXkbzCFnu+69olWhBpQxV/5BHAcpFtBnIoyuYHuw+jomc5lVDdBLYD0q4/d7vjQHxTekFgB6QFGCScaTd4E+tsSLDmD3nxklVttrRdCIU5m5iTnbQf6SQqO0qqLj1KWmvVNBf+qj6m4JBYyxSX/AYRtsCWGpTMy/3ukjEoFNNul46pfkSzDQAAAAA", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,UklGRsAOAABXRUJQVlA4ILQOAABQPQCdASqQAMAAPj0ci0QiIaETu4UoIAPEsbdwulB1X8fjvM7r79+8kHfnEU7HOWD5y/5H1Afdv7hX6qfqb60nqG8xX7H+s/6QP8Z6g/9P/uXWW+gV+xXppftj8If7YftJ7P3/tziP+ieg3vv+zflB/O/Ir9B/c/yx5dPRvmb/Gfsl+P/uP7e+w3ej8H/5v1Avxn+S/4P8oPzI444AH5r/Vv9p9w3pU6muQB+sf+w44SgB+if+77Ln81/6P8x+ZXtx/O/8F/2/8z/kfkM/l/9f/4/9//evvd+jt+2RcXcPrbh8uU0qIauMdlxMX/7gPPuUdhMfKRUIu1+9ieO6OaU7nAAF+0218Gx7WBusujIUAGYiM3QOsU0tRk98iaRUSjzSMskhD/SooDM4DPH6bDimaQB+H+NdfwHLif/9d9CWIq5B/AlUj9RuLkAre3bv8P1SqzyadvqPQmWoLvsutcBlNru/2P5H4YlRDXAlsSRM0Mr//m5w5KMXEfCHXDbWSLjggKJssWan0JKvyy5Lyb3+HzYvoGbEF5WbKop1TnfxeMFMK3btzGCeT5qV2eNtk6QseKO3N9KxDv1WBGOXgoq2TgmQirfX7gotUaYRoAtSENJbPHhT0I+ssSjXs6V1IYcOiYNWIkvO5w9UOMHH+S8Bq60AAP7/2XvV3i8D4quQMYIbMe9/iGBI+Gb0DoIFpup6ANiYN8haMOaoR5t9CP3O9FFWe2QvLlLzO9IXooPIpb7Z4dSrbG4bHaSpcS0hqUivAbT1WAvIUQrt9IZwAC9SxxuOm6IIoAlJBTFAE8UXxKjyLbqz2D9BAr8RDLMNGKQ9QhTilsdqzKyT/fOQKHDCHyQsKd1+kMixn1vR5UWy4V0Yur6FyHzKSxWZtongGPdsSk5C7I6JiAa9+Ow+I9sgwRJYIQPMHRF0sQHHS5BrBXKjF/6yOH59dIA9SVcSed5IpdzenlpA9D/kF04P5P1QFOpoHnSaryHPhsiDNK5XYZSG0O1lktUlwke0cERkQ+0NLAZXTOmn51imu1sZZBvRdgk006mHza3HacFmK62WrD6vA6KEGeDDACtnRkPFz24PlEa0VBeh8hj5I92whmELWCKGeidH0lxdNazISh6AZiYvzuPdPdfoP+aKt4PdIJhlctQow6rus7R68NXyiP1q1XlcPaCGM3VX1QjWRXQKaeZ9QFxjpKTBHVx0nt1yDOxV9UY/cG3zrehFmrHnvTt5unK2YriQ9lF+iukqAKHYyQ4gSZFBWP8fWVOQreMY4fF7fTGZAgIQJfOI/jBc+1/gyEYGnkvadkpdzQWj/vX+dHcaFw39rP2ot7CybQSDGPwgtpSaBb3OR+n9A9Ex7HyszEXui2AhnmgvTN//4axkhdpqb+eV5of7RtttjoTjpgojIFVa36DGGc8JBAQfvoHIQhw7xVYg3pRsUMXvif9UrHp6FVuZdUBS5Vy53gOIG1zvhyeiIxZBHwiUzzL3KG0xPZsR1Y6RUbRhBYshHVn0GcO2jMY/E1+aXoVo2r+/1NkrKmlj5T/evtGEJT8Gsc6XtRQ0biyF9bdM3hfSGdJCQOqx3mGvBhxuJWlE5ZCVIZJl+6/tCCSTBIWYhgfckR621rn8OvuPx1eMXt/4sRakY4XZoPid/Jm1BfLV/bc6bf8S9CwbfaI0lOLqEXAZf1CrTboct++frdurSZ0growNPJb/YUj4ZBz0nt/VPkXiPGfcfz+gkm3nhKyVIc2ljFzuXcFjtom+uuL0X+6k6WwpJQxA35lt2gGv9bjGbYdvKaexY8vX34LL7x3DcwD/vvbmINWsP0oeCnZR9Xbe83ydj073dSJuYgMylH+yEJj6qVXhZO4RNrsqiflxWvFZttpo0KP/QKDyH450h10wKMHpS90jYpPF8cXtSsxRqrqRZetU8gQ0gwUiS5YjbBPfkyIBn/5Fk1exq5pX4NhtaZZpK+/B9tEgojM9Kx2rAetTmNLBKlnvmvSOgCE/8wvx7cBsZ8FISalN5FK5czZcnRit13aB8wA9qPBhUyi7z8jvI347vf732w3AgEv/Xje2ZSC/yu0Ufx6cVKe9rw4e9jLOXRoohhDjVWdPXr+yuC+MnffG/+vU3nm4VGG5T0+NaxrIhBqV4xwIjwarPX+54bZ9F62nwLpDUKcpMuvcPQdJer1KnWNbKYw0Cb4yczkwJVk9nxH2es0Z5H1eGB6jp+y/INkzIZxE0v7awXHbEG2tR3XZ4YHdiBPJqlHqMyHQuBJfaolmDFu+ctCfGPP8OZAa+dzE9ibefW/c+1febbx9EIF3rC2U2gvb8XXiX/87Ignq68ja4bILOsdtnJwgQ/uE6TwWTO1/0ema8dOi+vgIBXsaAQLcekvdghzvAa7sG4pDGEIFTIMD35BFKS3TEQ/cJ5+0ORlnEmpKiyAG5uEu/b8bzjCHrHUzal3Yxwf5gLAQlH1pU7PbC0pWUS0DOsLa2XAIqtz3TvMO4XfChFg0SCMzIWvnbZ3y6wJj5jwDhB8KwQtwHKxDKk/AovFgNTU/PKHwIMYFM8YJygExJBPnu/MyxxEJrRbfrZ7e6/u0DeFnGrHM3CCG+zqaGMtYlHjiMR8AA36X0P57QSMHWDcoTr7PRXViklFARW/hlBKf/8ishKdILkNd2fE30omYKXKaqf49cVK9kcpFPsPLAkwXllNIMuS9vnCK25znMQ1G0s0uHzlhrcfrzzHYaZyCcemUmRYFngM/ZONreahkIgmKHPn6PIIsPatlEtK+8Rx70ppvZ2fLJuQUK/4ruSaDO+V/71kw9KHQNriOh0y9ldoRdb/tVbJDc/6P/TF0cyhJpfw/M0NcoNG3bOCEXgs43/G3D6Azr+sAJHXRr7IKTXzQHTREbgBnikoZYrpLlIddeN1glh6XwdAC1PdJNEHM+Cror90NoiBYrLCEmScFEt5ImNB8rP/fhl+5iBKnfo2kZINi2gfzRV0b6PW7wME/WagOvdiiS7R0a8U6dYegCMMRDWx9FLm/doUfEFv1iCMx41EeoVD0ll5kFpi1P8X1DL8Oxm/+HaNcilgO/1f3Mmn3aG2DHRyN+X2M3wiU8/uTdC5I1Vq7cJkvvSmghIgulfr+tv5W87MsgSYahaxV5xgIIPqBccY77Gg/Dqvts9eTSImkCYAMd7/jtnwQ2JyF4d6cdK4EngUeN900Ky34NUmJXtDcMkaadYfW5kYR1hcpgwifj4yGNLMBEeKQyIBKPpw1SC7SwA9TM2V94UN/0KzQ9Oo8vPu/tOxVhrO+vsj4sFeZ3k8P7Juao1gPFmj27XkDMaiRgtqYBYS/w6Z/MbEm7aZ6oKDHBDLtCU3z/UyNlq5z1TAQUNXhLJd2ea8BwaunBHocRI2jWvvOA3YB2+NTUWlQnuLljsGO7DaHnrzWr3Uo+Is7hdptvpDMISlRbY6gs6w5BtwLHCrUmGhy1US6osZDcTTp0ATC3uZjalLA8NlvNw5CqzAPtToWpAmRQIMRQ03vdxnH6CRok40LbbUXROrfTPuoZLrFORk7k8+ZJGn5ttJ6VUqAO1a0jwdelt9eQ/nXi1UEVlJgmZuVuqpvIoYHbTNld/NsiR11RJf653rf5Kx/38j/JxLbx2++3D4JcU7JQebowKu8hn8jdYxJLgntUO0ou2V6bsG0kiDn7Os+aKJdvfT3iiwONRj+Rsf0WnXZZpekJYOZZSY8+sLR9SsB8S3FsIUifEnqYsODVJOQ7ubufD22uBgEaxN1S2hMpZHY1qoOWlMF7f/4FF/I9jjZiM30FMMCceTAPsdnVtnpuOJVyTTlnQ7tdQLkdmJNeUHwlvsFKvfRtqP4rpDMdeH4VJb0qUpj1LV3ioDc6kRS2i6OB9JhIG8whVQfv3WG+eI4HcsNJhFhBu2HbmY4OfE2vsaF3bd4hdtHEaEdKzQTH8HOk9y4AuH1zgn0vyam5MyHwe6U+xGXVfhAAS2qWy74w/b1pan6XBu1v+hOiCMVhEmli/Wh+BJtqnw5Ur8CmYr2nliC4FE4tYRy5NCkuPujG7lsTdISBNjonmKNrZ2Kwtivhijlft0Ei8tCkwLMMfj22J1BOmZGwO0BHXTpQEpjgwj+j5ASoZs577Zv1g4lroryojjm4dRs8FAgdWR1jbe39ZVMe9DfWmJXOSH5xGkEfBWHtE9R2H+1b5egDLQDFSIKKckCiFAGynQzzEvoPLHHV3D3r6LFkvaGNO1TvY6tguIvoa2tvAvz8x9M+/SKGaXiNmQlzmO8HdMVeR4GBJzzEk1edTV9VrhH9OAGeLzGmgEWxTtfKd83aQp1MF9+cjvEgZFC9H1NwkiNNQqB9blE+0iIwCzdafGydwU37V/4O5t8vG1EXyQog4jfH3KK/iXiariOTb+FKSbojo7IRNq4+I9jTypbv/A2wSbq9vM6PdPLHx1wh2uxHOFNHAfc9EA1rIbEAvgn9wekHWhcSOUid10/iM64mgIl+933NykeugGznIfMAm3wF5CcJ1L2ucTzwhh+i2S2XTX3ONmMNc2vta59Y87DPHTw9F6kbEAV8P1M4++LsKfJXZKRTWm7GfAZ5zxFBbbLVCf+qtgcL+MUcfTI1pRZ0a5ZT6+zPfwzIGMF4E/xmvmc/0XAjomE5Holq3f/20KUHTxjDZwo77XM+n04JmoaPrxk6CMi/U9BtfyAPWXe7g7AKhrD/7TkQgcYO3IYDl8P+HQRYGZ5TUqkdFyvrt1iLkm3xrSFKb4oa1G7YOnk6oeeLFMWDzpUlKZpJCxiQ1TPndxdxxZU/N7Mkd+xu6EUUw4LAT9w9PCgY16CRBYdeGJgXf+ShVoDGY/f9+/nwqC2bW4tS4dKB++KO2klfsujBhyWseyzHa/pqbESglvUSUiWHuuqRkCKZFE6Gm9I7bnCrf/Kt94auyuwvp1y8agANDjZNsgusV5KfyEBLErAHmR76xV8TT4tuNwbpd1Zfmc2UdrNuP+nP+525FESUx2rlxane00AvqxulgmjOP/IeZZ+7jfPtfJ/0AAAAA==", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,UklGRq4bAABXRUJQVlA4IKIbAACQWQCdASqQAMAAPj0YiUMiIaEYTZXEIAPEtgBqvOi/Zuy8093f8lfYirP9z/sX6Z/K/5Vf5nqo6b8nzzD9j/2/9+/dD/B/Mn/Q+o79Ff8f3AP1B/z/99/xnYd/bv8gPgJ/S/75/2/9l7xn/D9W39o/1HsEf0j+9f8zsMvQO/bX0zv2r+ET9r/23+BH9eP+T+f/yAf+H1AOpX6R/1H0D94X3f8qvO/8a+dfv/9s/cT+/+25lb60NSD459ofzH9m/df8xfij/af2vxV+KWoF+J/y//Mf2j9wfQv/nO2O2D/J+gL7MfXv+j/f/yY9LX/A9D/sn/y/cA/of9z/4vGp0A/09/4fZf/sf/d/m/9d6evzz/Jf+n/NfAX/N/7R/zv8L22vSS/bRQjFvOiqD2tc0Ii0Hl93qBM5aKf8LzRP3QGuXqaZC8uYyp66fQybMn1k47BTN2eUdtD/Dx6Eb0mRAyFtricnUHTKBPYApvwVVtijyqD0cjcnE8cl/JqrvOwp8oBEx42YN36RnAyJax8xfmnf5zfl9pc5XsnGvu8mf/8BfhZvu9l/iLu5KTAx578chjLEug9tk4TdkX7pFVOJ2s0MsEbPIKFw+/Lfd9fiZJyTJNllnAIJVxvTdXCg4dUcc78SuYUMNqB4R4imYAsLujq8XqUE/+VwdScdStV/MVnRvfJuYucZf/DofqHUggdZwGykMfKxeA48sdiuEGaJyzo8NyNEKZK19vRPM9MKoZn18dG4RXOJMAYF79allvnHgEb+wCBKzPiPW0/ewQuyvYllYIVybM+zVwKXvViq2q7iFKRJb0Iy2BO27QxsV7qSSjWBp5QoydwMlMA6Z2Udfeu+xxm4ZfO0ogL8XtOgZr+RtotTbuzOE0JKnNgwfyxcAuIcp9izxIf+na/9ucTodqEGHf0Yom6qssROGS07eZQ7dnY/gSxN7cXOrdCtMtm11Utr5cksAAD+/tEs42qoLQeja9/5T7F/FHMJ9ODAcDfuk4yoML8Ckaet2LfHCYyE3Q2ZJqEsmXoUKl0uGWerhZtp1GPcUsV+lGy+d8r80CqBFj614vtpMAif/wm/4X7uMNm7ebj+LQyXnsx7x/e/X3sfxL8O3nEp2GXiYHRsJEGp4GIlzPz8/AxkT2fD6VI0k/cUH4ObprWO7mwSOf3O+GPNdRG/pUjy9LxGzl9iFQkDtrAjn2iFc/OrOPv/aCWjqUb6AXSPQnrt/f6np0ggij+PbtEXbL48fLt7qH91bTdyG28D7Y9REpKG/ka22oWR/oF4IFuQitdXXS+/J5phcQ0QgcaPz1hxmYXwSzQ8VnxlAU0oImDV1jX1UbjTKgjxqU3slsC/CqZdg7tC0IPcWUKa14WCn2hNU/8DyheTPvG9PSyshC6qSgfluXon3EvCgIV5EfzP6V7gyOlPR08xSr5WpeExxUUrmYPuDMbBbx3pttg5qZm3zzCADgQDBLmjYxBZFF9pO6Nt9YxPHRUQkFA4SOU67nsUZ2YKb2Pwj2e0C28ZmK2wO7QHsCFe5xOuYefXI79TIma1JM4dUD8lQtx1TVvjyn5c+JbBa5YNRcPf325eBdhn8zVDxXFpazKZbCOVNbs9JuEonWtOeajOtVGArvcywp8LVSJby69OPJIc7FJyVbaXWGxEcfAInF2/9MyzXxHaF+OjQePZzPt4qeAZW4reDdFx7kFf+Q7HKtbdNezDgznvg/k/11SruR51FamMmI7PkaHe9zkbniPuChU2OUcvbgDDYZHvKZ67Lxt+JJotf+hNRazW1LxnlFfM8c9pRt29dgs81XzkdCI3DKbJ/PHfp77QqDejyeSoC8qxCAXsWSSkfMKwRWteo5H5OTKxoC4j3oxihEr3A9QrUmOtDYnOw7BeFMMHidJtKv0BBYvWhtxb7i7oYtq9hO3bCTmWJYhR0ntS88nKsMJ9sUk4SPzogouavd5ErKvst7HgCGFX/3ls90VuN5zBZfXNzG3ugAKoihQ0QAC34l/hEV+nWeEVvX7xGtXoSKVT9LBDQ4MPHarLOFPRUDNjZ1SdvpW6N+EMGSOSjIcoRY+DYWIncqDU4poufGO1EpMbx+NShzG41WROr6mPlsKP+MpzAsuRXdzjf2m8epv9ryonvEL39P8SvxQsleK1iqADj90NnAo18Jxo/wgmTQ4rzTfMFwEe+V5I2NdVZlCL82kpUBc8wmQvwK5krRJyJxzJ2WfSiSkoGLWPGmg7O8+WLruZ33NrYWV8Jjt2hFzQ9B42AC2aCS7VYAQscou6SfcurQ+vrWKR1UdGIVyB0Tbh02OcbTMs2sZKm1+LtQOURDFgywIxGLqUBv2C7MXNiffp0LynP4SxFTjQyWhcv0MGRRk1Vu8ozEKj/iw/aQcEDf3eHb2jJI08W5ot3+HYaQCJIyj60nySlGYckytJBUqYJNY88cQhDJqyuzXSngHtcs+wYY1Iiof05Raj1REKsv0n7+lhnTFwWG35VlZh2XQwpRJ/RmLb63V7iJfNAyv7HZkSnp2sk7t/ZB9q4Jh6bY8FtxU5ePXfwuGJURF/tc2+GKJKPq7hfDsb9fAUwbv0aEzbIcFdrwc6RXZev73JsWAV0rlVUW431BjTjqBhlz+uhvOAEnyRFEAwLGyuo1ATjHXIE5Exvk875QUGhVYOfSMb576ZP8hapHZ6GInSZMbxzUFxKP0EoPdfzO33gMrLAP6n5kZPLEGhYZggQKtcAo7sv5aU/mf0QWfm+eE2T6Mqunq//JscdTgTSOCUpLXhN6HG806adezjs47vjRu77TU+zJIlbZPZs1cdOGzW5Yjw1OKDDBF8vyneunsJa3rJm/p+PoWKEqV45hNbHYxhzHRehlKdYcs9x+abXFvwVkeB4DEORHvXtjfldpO5ZEp7ViJvSzJtHy2aBe8KYo8KOomGpAe67wqhPpr5fO14TFpmR9HKqPRQ2v+f8tbVHk7UDDPw5mmC976f8FDHCWjzK/Sq6LlxS//TWjpJvlE1YOj/y8y//Ot1VIamogASo1uxiQ4xEHFtzAEQbOAFb1HLfMYu/gix/6xAWbrL0/MyuXPhWrYPvOH7qLGXYQGKeyLPs+r0p6alSZEGFWPoge5WdbxWVgHDbkFLn1e0+/sca1eQIb8VK2IK6AL/pA2n4ISv649Uxn+cmxtSOjL8i5a3MUi3Tcj4Zep+5nPuAs1eapmjAWqtuG6bgGza0YtzXt7drZqvdXYh4+8pIYNaF85uwVh1QPngNgYOpKuqvWsduUY+YPBWvohL75qfHAg3AmrBBK67GJGiCO9J+UUVC9UI52qcjKrXD4KPDZgydr+dNDana6BlnfUrt5NIRiCLdbA+5pfkdmt/ePhTWtcReNhdlByNfYcCcXx8AjKN4XOo5GWDHKP2bZFKTi3i9F1TH0CJQH24H4lLa/raKwutBGwsI5FVHWZnzqrVEGDZ3aXmuAADph4z/roCnSg57ROhp6yrMd2T3B5P4H+BUqsOEQlvI0fkSJd5ve6KuCBR/oH/8fWtr+WVb+fGGf0hZLSSlHJIdaRbCfEfciKhRSGRs4dUwhytBFbf9zzZX9EGBmFLbYeqLf3enmu0ZHx0Il+1NOQ4Bfh3cDlB1hAccQ2uyzSVdb3S7Z1HMlnYVaODx4Qs+VV0+HAZxiYHrjlfWshvrZ95JB0r7AjvXWyR6aEgP5d72R8BqddJr1L4lweLRwK0lmMtxlGgUMx9YyaC0yPJEtcZ9QYvOAaKB0dKQr8QCW6vZRICdSwh1dwJd3sx6hmkX02Ri6XQx5IIDwl1vy0YhTrdJLUDk25R2oHWKwBkHVMJc7UcjYATfeANNuyfPV9OQeAuFKobg9A1nRwHRn1pimJtkvNwTvGbgAXoyIJJL5lyYtBLTW7z5jh5d3HV39yfmNW+xYdz9BDA+qfYv2KshmkFn1f0SfQlSM01WovxXPgdZ93I/3cNObjrKLpvNbETJlKfTP33jAd73yOZ7zsh9oG4wA5AsO/Qv7lbYtiu6iTBjwTTZxhlipJbkC5zKIyjAG/sQ8L3XRLZsABLfq0tsJxWIw203de5GpN594Iv3tgpIRsJZdOxK0aNed6ezachbEDGBY23R2nfohh7Sw7MbdVnPNkDsQgsZm4yBkkWsOMM3HMjDcRHclNv8XO/4ecOXqnkVqE7Yl3wxJBklyxnFz/mBmTAnX5jCMcjn4bwj+ErpC/5quGUr535HdPN7y6swASyvHrW1/u8guLseg5W8KTSeqas46OhhqYHdrbCk4AMdZ6JH883se+4P4bpMIvD3Cmdasjgc9GBHfVenkhpB+azPr4PSuUKSHHM/SAjcVpHOqfj1sMSgbzbGE+QGmcBTmwfzbah5GHr1KLkFQklmQqlyVlF/Mo0C0vJQX6FW1HYDgylkahZKUrXCnCEWiPmT3V8KVKBgSmrSjVNTvabr4kbcsMinARIyL1P2x8RMCYRLyMat/tWceiax7PBImHqAioworuIQ+LFXWyor0WKf660fcMFvJOthM3fgIbL0gN7bFMZF0nH9bo2Yk/JhZgLwUIuxO4N4pH9q5bhyA4A5prGW4nVFHgnyUmPfBwO303jANCVmWSemYDtMV559gug+vENt5j572t80V5rzjP5FHVdke3sCCsEBJhLPNqxhA/5FfwyAkvgRlMXdccxH93/B29NoQi2RIRU6PO8/zRI6H4iB11h4iQzMpho5DShwIAWhK5zY4Q5yPjwT4/ma39Tr9yG8cwTFcGwNH9ttvrEZaWe0kH6DIMfhlKcx98giqktXW7VQ+vZHmdvWU7iYvXSlwamkhyvkdHC83a3qgtomA8x5qYV37ruztAMnSuGwi/X+ufJt9LseBhctup+wsPq0IUe8+PO/Q92+utwHyTP7t87ahrDEpsIoQTNO83DvMvAG4qC1+Cml9qk/qpvLYK8oJQkh8cpPumg1yUtPvgHhllov85SIcuV+esmuCBF/Lec9WZOD2AhhzNWpqYk/lhjbqxys+GM2JQZPdoUBrPV26eX1ZeVm+8c5nsFSNDP+mtzhtlj/T+zr5tMQDTZMM22r48kWmV+Kc92n97ADu7xV8CCQ3YWENqeptIYDogC+jkyZJZanoHXplwX+HiQjUaQAYkFgG1yi8Jl1xT6VWZ+AW6+ziSHh29sElplb1ZwWbV+pfUbNI9K8ZGfB2fgA/o7bh9zjyLnZtbPDmwS+WfuHVn7UwZVWpjbwPxYcwGso7W6V06yEktZB9KPUqK8vCi6rj7bK3PperOjPHYw69fX9tuoMnm/jyAeDmuevGhRm304rd2TERrd87/XcpW+nkbMmSVyVeAyQ795r1TuxIoPxBitF5tbY24oIoX0mhlSk1H3quNwDcUbBN8Mqwz2srsceNrfgifNBAxqGcZPY8blYB6QrKbB/rvuJYUz6iZ6ybq9ZHvnBwJ7dx4JYtqrSslIAF/R57hvkiASb5pVr6R/siiEPdwsyPnMxtlc1YbHqLSFw9WtGMp+Jfk+0T4VaoXaZC0cHSMQhXvgHA5ZwYx5bX5+mb4tNZeKyanF4C1BWikbW0OQFBHo+ODOrpGe5+9QsAXZphssEi7NmtmZDoDDxh5uMRIaZcb9d1ywIgEttbPE9xmzx4I/7M7/5z8CQohPGjw+3l1Q1tGOITHZecRLEa/ti9qmPtbvBVhEjQl2cuISLnkwmTnhV3+VlxfReJDM/D4MY4ZsjR9brqEKI+WkNqA1874SrCiYmRyy3L23f7Ogf+KTUWP5A3jsOBP0Hz7RqJw2dfyI9iBXjHJdNdaE8qK50CLr7BFmAjT6cUoH/by2UH1tL02Pb5gsusG/Ga3+fpTBFLWbLvnozCNBjzuh2/oSl5RsOT0nCRCNFFgnM7aszjzazG0n65+4ipl2ibzLK4n4O77uwQiomjxRwSNcDHHWlP6qCBkOHNyEECvKaMI0fpOrlMaAU7ZDWIh1i/pMexFzlUWQHAPnS64uDQBDRzV4yMg6B0R6JiWLVufy+Bcpj6wfzurEf4mm8gy8AP7W5UYYS1J1WzhCgbdIgAxeATho6tRzmA5ChnymTeTj944bUW+Axug3Zu0Du50/Z1m/4eLkFPuB2QMofpZDGclRFbACQs55343RNruJ3+nwJe90CvscBvMdyF2m2y+Eyt0LW7KiUk3GH92e+zC4L7BEcyC5uExjw3+qg4KTZaUgEJBYK+qcjsVDngG9DE6L/I2zX0dQCvoPbMql4IAh9vYC/GjtHBwbVuUK/9zWNafp2KUb4uJv4cuO2ue+Vvd0RHL8Yo+LlAJiljruMWDZldevjlsPu0Hknz3T45XzdQimRC5G7JeI9Qsns+Rae59qjGonrCNqO+AQ/TtgewnchjXRbcE2wnt4GqzVzvWMv4Wc5O7s+AD+hknTkZV8Bytm2rHjbaTQpkvF7RLl6HK/oUSkNgbIAsCCcQM1GOxk6Tjn5tmDpfXhhD/2Agr+Z8eItLeXqJ0XC0MUoG2k4uJkPWsr12FYCvw4iCdqN936O0aZzfVsrZD3FX1GVODB1lCOKlfRptvQb3J7xC9OhGFQX1gpJe0e40NiKRO2MwRTVCHWN5pC34n1mYb/7JSTGKHMTqkWhEeYi6RZHrPOotiMKGmuSxIEBRjZMBSes8nUQtadv3EsqVV6BHTEWKvG7sI0d+6M/y/0DgbfyfyTClbgEun6Z9WLx+dwsQ5LmXcxfTIcTdGDUs6cCjVfGwvgSIt6a4HM9zCPvfJdEYfC0rMLGaKjdIwcMpss+/PI+TxCDKrborvtx9bU33BqGTtdwRyvsCCYva4a00gs6fendXD5Y4KUSM9ik/MiPQ7thjI9GjNe3leV59UMFsavqeQicwtVZJwoe+BM+IMZI/bKDdEzlT1eyXNQevzQaXECrBJLbQvty4KczWF0YVvjOZqS+pj5gB1lL0ndZZ8SXJPIjwUeewEQl3tchaMIptCEwXWJR9BPFX0HbkPMDEBj/gb9P7ii2/vbeIx7s0GWfPZYL3BIJWtCq9UnzgV011axq4sTq/OHpcIeXMO2zTn1Pl/SIajmxPjvAIHqD/abMCw0fTm/MaFsenwxPr7Aaq7+TF8zDKakR5OFver8ed/qAWPyd7OFUZ/gxaC9bhpI/iAS576R5zBCH0m807dlB4y349LX/Xw2MZIxoBmeXA9U2SW+szRQWsugokLx9LHcZ00dXAYQb+N53SItwwwAPkh/onoYOg6jKVzO+G/57iRDFs/tGv6Vv2FDgSD9qgSqC6NM2XOtIa+iSQYmKEVsuw+mfRdzoDvIUjO8Dp/IUG6pI++zB22oz7KenHWQ+8qQ872xGLsNghk0MlDlPNJYcT15rSxXz5uOkbAxgSOmprxvfWbQIX9N3Kn7fBbo4qk/FVQomGsF9KsAczQtDOt8Ca1yRDSgS7Gl+v3gNs8ld02N7ItPgTNEcIQLEiTn34d+8AUtSGfdgQ4FMVnm73GmkqMcqmLYNqjn5aZ89HMpxsaWle0ndA0DdFUpjXaz1G34ukP2dffe0P/+z7BV4ToPkwx0rI+/6cfeOwU65LbEYhhVQwKeFGzpyoqKgHD0CYAelogkKSdXQdo2uDq8sywUWbajIrHIletCgnvvPOT5YxmFLs4rr8wfZA6u4BvpA/0z+7xISqSMMQbNkUYida7DDx2cYHcc1PYm4d0OW0irV3Zyba7iN/dmeG9Kd6k+NvLTdQ6irPdleLgKKFhnKP31+SeZ0OxYX0lWg9BYLs3YOnaPcXVX0KRsqNvlSEg66wwhJ3CqIYW5u3NpIxrBPFieJFMkIeh2pDcJTGFk9bI5X4EuqMiBp0bYZXpEGH10Kov7GSKkWPYTVrqw3cQUDS2HyPQqtj/WwCfCrMivK6xTdAzTS+v0GgN7k9/C4o8A29Xv+VZzu87UIUfqvU2+9ro/6nEn5l2uhWgTKlNUo0Xw7fSNsfkDiiPFkWcnfYL77tCnCQwQl00Q3tKXN0eawieYFbamb+YoI9goUoH7w2WC9/d/3DoKfmPivykCQapSzm5uvMKDzcrKPvr/vVOYmxjjXede3fmGUMG/kEsXjJjvY8T9wpSJ3Ak2GuhCb696XtXBkMZqjC4mWrsuPGQ6RhAA3KV0pIzOhhaNtqfdqdDysKbft9QkxNw1NVhz16IMTCUOCSHyoOpSYEUv+RUZwyp/mJFEuD5xbLozhx/9sJIDzYy+PGaxxEr9PfKs1q1VLMvWj4+01PSUni83peSNNCUjp65z5EqBwbFWyi8QZOerI2uX4maxxTpCfRzY5pChpT/UgOE7TFcpRE4TBcObbwjr4VuwDaoCyM72x2Ocqxzb987Rn7OQMWeYdytj9I1cHkdNCSKfXVCfcAE6GmGBPVDaxqiMEmf8JdKKK4gS87XW/RqdQDdpDsQeBF2pXywHrrAHNVUIrH1BfCuX/3SVwBYDqxMhs7Epemo6eHlir86b/m9+Vf++Jyllk/fcpf3WdUqJbholU0nH3jv/P8zkQnTcWvp4h130XNbKHLFBwu28ud+qDg9WKjJptpqqnr07CPfxvRRcIJ4NmI2QsAX4LjuiSFcNKxQnU7crxvU2nQfS4bfoYOwB9MRrUiw9DPFN8luo7eX9+fomSVuAc0vqD6bq0KG4qOrNL4XJtyCNxSLTxnud0cp9WR/NF/OocM8b6+hRuJfbEELywNNij2OgXWBxB+SP8+hs2y8ob4ilrSeXrASWnhYiRXFE+ahcQqGS1uAXB1vadPSVMVdRasVfk7N0nxlUGGmlo3W7mZuMu2b29ZawM6ynhkAETj6uz+E3INn3CJVpKruyPE6UOBw3Gi9Jps12FQ+vAEQcrEiS4GfzTMfbC1D5CMB58zQyhm6FdcPlfCkADJSOOrC5Xdkg5keO6r/x6ME5r3VmiVAlI+tKIOdFMwNTVHvx+vXm7Zw60aDcmkI2GUrIaqVOKJaXK6eFjpHg+xNIzKRZimQj1F7Cre1DoKRbxHqT29dRPxutqML0ccR6jAdziVW5uFsV3zOZhV5WVjqkMeaclqCe2PQ9OfnfyXuSXDpNDvBieQQkenZixkfldAtGrPXrygMhwcnb2UJXW4xcNTbnkigbp3TkNFFf5zMuXa5vlXGWIVAYdPgfsSsP8Yl1iqhTSjDYFp4yD1dybexBn+2iv5SgEJqMp/mNxfvhcYGcJ5wGnjcjobtfFudX31cSliSvmey3MXF86EbE+eD7RqYgei8V+/bnfQWg6HSX1Ks0nDDXvVFN8EKeCXuyLEv6TXJteDXjLXLGV6S6+9m83xpgXRBreTH8f+juc+Xwo5GA4TZVatYqVHA/uoN7xZxeMh3OfMo6bJjDcyFzgk4pkSq4VmR1wmRcbeUTuF0+ytFHnOrm5NR6cgwzzMLtWkiF8KCoEqn8MWtNi+suMv37OpDB0OB3DshQ+ztjBg0Jm5m6D0IYmDkYARm7o247OpyFdhBJwU9C20jMQwAAAAA=", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,UklGRswIAABXRUJQVlA4IMAIAAAQLwCdASqQAMAAPj0cjEQiIaGTKY1UIAPEtLdwulBxdh1/Y/xe8D/7N0pfm32c3crUp+HfWj87/bv2+5AfUB6gX4h/Iv8L+V/5jchRMr6gXq58w/0n94/d3/G86viAfzD+vf7zjb6Af6N9U/+a/8n+M87P5Z/gf+x/hfgG/k39O/439x/eX4uvZn+4Hs5/s+W3MgZWmTkw/D4OSlCpKlre+8huh07solxXP1+acOVfvu4qcvCMcN46ughOJq+OSVBwMYviP5utUvI120aQ2jcnRG6RjOQLyQHcdSWx93zPvNUBxNmV8a/fuH5MZgkLVKSlgH2nhB1mK2XhgY7bd1HUJa/lCQoQbwCXa9hw/fGkHg/8Ev9PQWQ7r5rIfPh7+PPHOFcjFBNiMZ6Xmz2HMv6C+7sOrOvAZoaWzvO5lOFLAGwDj+NryIfznPTZVQGp0CYiAiVSFDL3Skk0ln6jQWMbDNk58ndu/6XQKdPfm0ycxSxQup1hGlittEw2lE48HmAAAP7/1BERpAL89j2xdS+Z56GWLtJu2uwYEO1/8XkU8aksR9AnzOBa1iPq+/cQlb4wyXn4nywn4DOkvn8TAfzV1K/+UQerXK7deOABt/VkgVtvzxjGbbH6WMFf+XHKsdJ4I0UeyegCya2+yfMEbTdBXvGRAHaEMHWWZWGFH/cdfkT/ZkbMbU+zOw8rr7DQqqa7DuSr/QQ5tXreFm27ps/pAn6bAPvrKpnoc2skb1I1ZnmqE1CkC48paMOHPNkdZjx7ajXxJASm5XqTkUyMkj2EL7zXAVD1yZpsw4MWxljKExgXFKnBIov8JnOM5jva7o1tcd2Hfue052r5+xPgQTGgrcc+J7CErStPZKRH+rqsX9Q+r6Z5Llvkd+P3vldyOhAA//aYhF/Q6cfhA8OPZKqpWOhLejsaqJJHP9EqKn8Dc1Rnj8ivsy0wmFsJ73crZWgroXgnzVxEBgf795llDAXDdGGDA0Ug8Q+eGNaxnio/FPA38mtSNMMMJA7EvcjMJVaJTJCOlHnXD1j+JWCxIvcR3HioGydHrtHDgD6+bwclLtOCSL3H/bXtJnz+FqZ9GpnLTQaydvJczHZJjYuovUPtASTQq7T5KCK//KZOZUVZGp1wTLDUFn69aspdyYXOj9FNTwbPVSKHGHQgQqOXFkytXXtVEGD5+L30epkpf4hnQ2pEq5ZlHonilsOIhhUGXQyG7JiSs/IRo/ce3yFpU8T9Jvj69vLP7o3jCs3CdE4Cj211+J/76TfMgB9j5rJA3ejlRvM0PBOzyAwo3Csg+Cm639VsL1wU0f8ao40mxP8xbO1FCzTIo8pJje7uN5Yj41KCDtF8QH0xsCb2WdWslsdtgWkAVoHEjyLhvFxHOBuG5KiNbZS8tvcSRy9aGs5x6RvGrD+CDmztSCeQ8x3p12wMyMpmMAmiEgjB2Jn5Xt2nCELDpm03ZDZMSX2eAaD5u/i8uGO/9/RJUcaNdNrC705yDZcRPQ+Tie50jZzjT2qR+xvjzXBFkTDRhq9NlKA2e6A2EY4TG98WKAXdpAv/GbeUjFVjYeNULXFAzKu4Oyslq97xX0ZtrJYmEElJcXkUGr/zimBsN78fDPZf8DfICc9FbhInR8uOLxbU/CChcSf82oYO1Rf+upHEl55DjwS34t1KI4eE8h1oCSo/tVp0S2YvfsNHHvDAJzq7KWDThypJXIZxvyHcHk4JT1aoud6N0aUrwxY78aKXth8NTcgvAQ2VjIIwAYfC6yl1ubWqcvlnJdb0Xy71LXQPdFelyG1AJjY3o78eBfd6YyMLLoWocIZeLhBEgGsuZe4q51h4Mfi1qWCRa4WgZ+19+H8iWf57/uD1Q/YmqjlpxfktK9Gg3Y34dyprJCktwzmhWA7sRkcdeIPWY7NVOvV/phVBXUc/n4cwQaXw242PedTvm/QJ+kptqtEZK1mMi0bXz3TLuA0U1GHQ9hZe5p5BP6LITEKDRVzefR4RGI37+GHeNgXwAd1t25l7uWr4RpzGoHwAY9+HU+r7ugl6eEC0b3TOMxH9m2LKJA1G5qtVBHgEUqvOI0DR6pt5DUJe6fKBt+D/2AkXJ5B16XEcPf3Mgmh4DM8bATG38IN5jbefjUposWHjeQWEDWOX8Ob+qthYzq1LmJoF3N4xts0SO/Q5T379x27YRLhln/+VdfAxFC6y8ixgn7EON3I2RC+uOw5ew+hIKpVO/9MSzZ6VLT3z1HIPlrZc5ToZR+KzaUOLoMppNejiJBEDiUy4jrD0yzR6EfBoVm4onxxtmpl/LA/SbJw1sZVXJ4XfJF5sM3LIGJgk2O4IvRxycugMd3gyurJny++Owh6ZsFuO5KI0YEyaC9aDZsiB0cirJbCsIaT7wXhVk9C5qQ5G5vxhoXB9QHC9zVyTd2tu8GyMNDmu5fg8zU+FPKQDqgOpkaTg4odOB+QNItyzzKu9wYnQK9bNtLKMrTzyKhIUjenXDImnJxHKk3MsWbFhlCG9VcjZSt9OWHPuDzCkAGAHsVbp7R+8x5Rpq6SXeltj4HK+043571995XfvZjZZp5AlU/1uKA47c5bV/avyYQSMvK1QG+hA+8OMgO4bTjY48tQyiapsrfB+miCvYbz/SWb5U0zrqxhYC4uMBSMfllKZx/8QYmAM3lmaUnm9C5jyAHBGneeKjGp5phFKxAkv3fRCSScD/qwWHoGsgwTwtE/4oEJc4k5c9wvQz5+Emz+tlVrhKcL0AO7gQ+4hqP0G8HKm4WVkItREAvt3ZQihDGmulRv4itcH7VFcQjqDKAUPTL/F9fINsQwI8mfUyGHFZy+FB2+wEbgJjxoFQNPv07SKoi/bZtWmhMCx4TWjw+Kw6XUYX0n9eMXdiyv5f+m7AT3HSGKen0udixP0emrHnQsm3Ut62+zSHj0zmbOR950antNx3tYxoiQwGErz+bgll1IfXTNz3p+x+AhKK3VIiwIUmJTP+BkFykl0X/QAAAAAAA==", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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", "data:image/webp;base64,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"];
/* 牌面：原創向量牌（象牙白壓克力＋書法雕刻字＋立體筒條），所有牌面共用一份定義 */
const TNUM = ['一', '二', '三', '四', '伍', '六', '七', '八', '九'];
const THON = ['東', '南', '西', '北', '中', '發', '白'];
const TFLW = ['春', '夏', '秋', '冬', '梅', '蘭', '菊', '竹'];
const TFONT = `font-family="'Noto Serif TC','Songti TC','PMingLiU',serif" font-weight="900" text-anchor="middle"`;
// 雕刻字：下方一道白色高光、上方一道暗邊，再填漸層
const carve = (txt, x, y, size, fill) =>
  `<text x="${x}" y="${y + 1.8}" font-size="${size}" ${TFONT} fill="#fff" opacity=".95">${txt}</text>` +
  `<text x="${x}" y="${y - 1}" font-size="${size}" ${TFONT} fill="#3a2a10" opacity=".22">${txt}</text>` +
  `<text x="${x}" y="${y}" font-size="${size}" ${TFONT} fill="url(#mj${fill})">${txt}</text>`;
const svg = inner => inner;

function dot(x, y, r, c) {
  const col = { r: 'rRed', g: 'rGreen', b: 'rBlue' }[c];
  return `<g filter="url(#mjfDrop)"><circle cx="${x}" cy="${y}" r="${r}" fill="url(#mj${col})"/>` +
    `<circle cx="${x}" cy="${y}" r="${r * .66}" fill="#fffaf0"/>` +
    `<circle cx="${x}" cy="${y}" r="${r * .5}" fill="url(#mj${col})"/>` +
    `<circle cx="${x - r * .18}" cy="${y - r * .2}" r="${r * .16}" fill="#fff" opacity=".85"/></g>`;
}
function dots(n) {
  const L = {
    1: [[50, 68, 32, 'r']],
    2: [[50, 38, 19, 'g'], [50, 98, 19, 'b']],
    3: [[26, 30, 15, 'b'], [50, 68, 15, 'r'], [74, 106, 15, 'g']],
    4: [[29, 40, 16, 'b'], [71, 40, 16, 'g'], [29, 96, 16, 'g'], [71, 96, 16, 'b']],
    5: [[27, 34, 14, 'b'], [73, 34, 14, 'g'], [50, 68, 14, 'r'], [27, 102, 14, 'g'], [73, 102, 14, 'b']],
    6: [[31, 28, 13, 'g'], [69, 28, 13, 'g'], [31, 70, 13, 'r'], [69, 70, 13, 'r'], [31, 108, 13, 'r'], [69, 108, 13, 'r']],
    7: [[25, 20, 11, 'g'], [50, 35, 11, 'g'], [75, 50, 11, 'g'], [31, 84, 12, 'r'], [69, 84, 12, 'r'], [31, 114, 12, 'r'], [69, 114, 12, 'r']],
    8: [[31, 22, 12, 'b'], [69, 22, 12, 'b'], [31, 52, 12, 'b'], [69, 52, 12, 'b'], [31, 84, 12, 'b'], [69, 84, 12, 'b'], [31, 114, 12, 'b'], [69, 114, 12, 'b']],
    9: [[23, 30, 11.5, 'b'], [50, 30, 11.5, 'b'], [77, 30, 11.5, 'b'], [23, 68, 11.5, 'r'], [50, 68, 11.5, 'r'], [77, 68, 11.5, 'r'], [23, 106, 11.5, 'g'], [50, 106, 11.5, 'g'], [77, 106, 11.5, 'g']]
  }[n];
  let s = L.map(([x, y, r, c]) => dot(x, y, r, c)).join('');
  if (n === 1) s += `<circle cx="50" cy="68" r="38" fill="none" stroke="url(#mjgGreen)" stroke-width="3" stroke-dasharray="4 3.2"/>`;
  return s;
}
function stick(x, y, h, c) {
  const g = { g: 'gStickG', r: 'gStickR', b: 'gStickB' }[c], w = 11.5;
  const x0 = x - w / 2, y0 = y - h / 2;
  return `<g filter="url(#mjfDrop)"><rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="4.5" fill="url(#mj${g})"/>` +
    `<rect x="${x0 - 1}" y="${y - 2.2}" width="${w + 2}" height="4.4" rx="2" fill="url(#mj${g})" stroke="rgba(255,255,255,.55)" stroke-width=".8"/>` +
    `<rect x="${x0 - 1}" y="${y0 + 1}" width="${w + 2}" height="3.6" rx="1.8" fill="url(#mj${g})"/>` +
    `<rect x="${x0 - 1}" y="${y0 + h - 4.6}" width="${w + 2}" height="3.6" rx="1.8" fill="url(#mj${g})"/>` +
    `<rect x="${x - 1.4}" y="${y0 + 5}" width="2.8" height="${h - 10}" rx="1.4" fill="#fff" opacity=".35"/></g>`;
}
function bird() {   // 一條：原創的小鳥
  return `<g filter="url(#mjfDrop)">
    <path d="M30 96 C14 104 12 122 26 126 C34 112 40 106 46 100Z" fill="url(#mjgStickG)"/>
    <path d="M38 102 C30 118 38 130 50 128 C48 116 50 108 54 102Z" fill="url(#mjgStickB)"/>
    <path d="M48 100 C50 118 62 128 72 120 C64 110 60 104 58 98Z" fill="url(#mjgStickR)"/>
    <ellipse cx="54" cy="76" rx="22" ry="28" fill="url(#mjrGreen)"/>
    <path d="M40 70 C30 56 44 50 52 62 C58 52 74 56 64 72 C58 80 46 80 40 70Z" fill="url(#mjrBlue)" opacity=".9"/>
    <circle cx="62" cy="40" r="15" fill="url(#mjrRed)"/>
    <path d="M74 38 L90 44 L74 47Z" fill="#f2a516"/>
    <circle cx="66" cy="37" r="4.2" fill="#fff"/><circle cx="67" cy="37.5" r="2.4" fill="#111"/>
    <path d="M56 26 C58 14 66 12 66 22 C70 14 76 18 70 28Z" fill="url(#mjgRed)"/>
  </g>`;
}
function sticks(n) {
  if (n === 1) return bird();
  const L = {
    2: [[50, 38, 46, 'g'], [50, 98, 46, 'b']],
    3: [[50, 38, 46, 'b'], [30, 98, 46, 'g'], [70, 98, 46, 'g']],
    4: [[32, 38, 46, 'b'], [68, 38, 46, 'g'], [32, 98, 46, 'g'], [68, 98, 46, 'b']],
    5: [[25, 38, 46, 'g'], [75, 38, 46, 'b'], [50, 68, 46, 'r'], [25, 98, 46, 'b'], [75, 98, 46, 'g']],
    6: [[26, 38, 46, 'g'], [50, 38, 46, 'g'], [74, 38, 46, 'g'], [26, 98, 46, 'b'], [50, 98, 46, 'b'], [74, 98, 46, 'b']],
    7: [[50, 22, 32, 'r'], [26, 68, 34, 'g'], [50, 68, 34, 'g'], [74, 68, 34, 'g'], [26, 110, 34, 'b'], [50, 110, 34, 'b'], [74, 110, 34, 'b']],
    8: [[20, 38, 46, 'g'], [40, 38, 46, 'g'], [60, 38, 46, 'g'], [80, 38, 46, 'g'], [20, 98, 46, 'b'], [40, 98, 46, 'b'], [60, 98, 46, 'b'], [80, 98, 46, 'b']],
    9: [[25, 26, 34, 'r'], [50, 26, 34, 'b'], [75, 26, 34, 'g'], [25, 68, 34, 'r'], [50, 68, 34, 'b'], [75, 68, 34, 'g'], [25, 110, 34, 'r'], [50, 110, 34, 'b'], [75, 110, 34, 'g']]
  }[n];
  return L.map(([x, y, h, c]) => stick(x, y, h, c)).join('');
}
const big = (inner, z) => `<g transform="translate(50 68) scale(${z}) translate(-50 -68)">${inner}</g>`;
function tileFace(k) {
  if (k < 9) return svg(carve(TNUM[k], 50, 58, 48, 'gInk') + carve('萬', 50, 122, 54, 'gRed'));
  if (k < 18) return svg(big(dots(k - 8), k === 9 ? 1.08 : 1.22));
  if (k < 27) return svg(big(sticks(k - 17), k === 18 ? 1.12 : 1.2));
  if (k < 34) {
    const h = k - 27;
    if (h === 6) return svg(`<rect x="16" y="20" width="68" height="96" rx="10" fill="none" stroke="url(#mjgBlue)" stroke-width="6"/><rect x="25" y="29" width="50" height="78" rx="6" fill="none" stroke="url(#mjgBlue)" stroke-width="2.4"/>`);
    return svg(carve(THON[h], 50, 92, 76, h === 4 ? 'gRed' : h === 5 ? 'gGreen' : 'gInk'));
  }
  const f = k - 34;
  return svg(carve(TFLW[f], 50, 96, 70, f < 4 ? 'gRed' : 'gGreen') + carve(String(f % 4 + 1), 16, 26, 22, f < 4 ? 'gRed' : 'gGreen'));
}
const FACES2 = Array.from({ length: 42 }, (_, k) => tileFace(k));
// 牌面樣式：原版＋三套開源高解析牌面（KDE KMahjongg 牌組，GPL 授權），一張 8×6 的大圖
const LOOK_FACE = [['orig', '原版'], ['elegant', '雅緻'], ['color', '彩繪'], ['lacquer', '紅漆']];
const FACE = { set: 'orig', img: null, url: '' };
function faceSet(id) {
  if (HEADLESS) return;
  if (!LOOK_FACE.some(x => x[0] === id)) id = 'orig';
  FACE.set = id;
  if (id === 'orig') { FACE.img = null; FACE.url = ''; buildFaces(); for (const k in faceImg) delete faceImg[k]; try { R3D.faces(); } catch (e) { } return; }
  const url = location.origin + '/faces-' + id + '.webp', im = new Image();
  im.onload = () => { if (FACE.set !== id) return; FACE.img = im; FACE.url = url; buildFaces(); for (const k in faceImg) delete faceImg[k]; try { R3D.faces(); } catch (e) { } };
  im.onerror = () => { if (FACE.set === id) { FACE.set = 'orig'; } };
  im.src = url;
}
function buildFaces() {
  let st = document.getElementById('faceCSS'); if (!st) { st = document.createElement('style'); st.id = 'faceCSS'; document.head.appendChild(st); }
  if (FACE.img && FACE.url) { st.textContent = PHOTO_FACES.map((u, k) => `.t.k${k}:not(.back)::after{background-image:url("${FACE.url}"),linear-gradient(180deg,#ffffff 0%,#fafaf6 72%,#e9e9e2 100%)!important;background-size:800% 600%,100% 100%!important;background-position:${(k % 8) / 7 * 100}% ${Math.floor(k / 8) / 5 * 100}%,0 0!important;background-repeat:no-repeat!important;background-blend-mode:multiply,normal}`).join('\n'); return; }
  st.textContent = PHOTO_FACES.map((u, k) => `.t.k${k}:not(.back)::after{background-image:url("${u}"),linear-gradient(180deg,#ffffff 0%,#fafaf6 72%,#e9e9e2 100%)!important;background-blend-mode:multiply,normal}`).join('\n');
}

/* ---------- 畫面 ---------- */
const $ = id => document.getElementById(id);
const tickDl = () => { for (const el of document.querySelectorAll('[data-dl]')) el.textContent = secs(+el.dataset.dl); try { tickSound(); } catch (e) { } };
const setH = (el, html) => { if (el && el._h !== html) { el.innerHTML = html; el._h = html; if (html.includes('data-dl')) tickDl(); } };
const AINAMES = ['小刀', '高進', '綺夢', '阿珍'];   // 電腦用賭神系列角色名（使用者 2026-12-08）
const SEATCOL = ['#c0392b', '#2471a3', '#7d3c98', '#b9770e'];
function tileHTML(k, cls = '') {
  if (k === -1) return `<div class="t back ${cls}"></div>`;
  return `<div class="t k${k} ${cls}" title="${tname(k)}"></div>`;
}
// 吃碰槓被拿的那張：吃＝吃進來的牌，碰／明槓＝中間那張
function claimIdx(md) {
  if (md.type === 'agang' || md.from == null || md.from < 0) return -1;
  return md.tiles.length === 4 ? 3 : 1;   // 吃的那張擺中間，所以吃／碰都是中間那張   // 槓：箭頭標在疊在上面的那張
}
// 擺出來的順序：吃進來的那張放中間（擬真），其他兩張照大小排兩邊
function meldShow(md) {
  if (md.type !== 'chi' || md.ck == null || !md.tiles.includes(md.ck)) return md.tiles;
  const o = removeOne(md.tiles, md.ck).sort((a, b) => a - b);
  return [o[0], md.ck, o[1]];
}
// owner：這組牌是誰的；箭頭指向「被吃／被碰的那一家」（以 owner 坐在下方的方向來看：0下 1右 2上 3左）
const meldHTML = (md, show, owner) => {
  const ci = owner == null ? -1 : claimIdx(md), dir = ci >= 0 ? (md.from - owner + 4) % 4 : 0;
  return `<div class="meld${md.tiles.length === 4 ? ' kong' : ''}">${meldShow(md).map((t, j) => { const h = tileHTML(md.type === 'agang' && !show ? -1 : t); return j === ci ? h.replace(/<\/div>$/, `<i class="ma d${dir}"></i></div>`) : h; }).join('')}</div>`;
};
const secs = dl => dl ? Math.max(0, Math.ceil((dl - now()) / 1000)) : 0;
function forbidFor(w, s) { if (!w || !w.forbid || s < 0) return []; const h = G.players[s].hand, f = w.forbid.filter(x => h.includes(x)); return h.some(x => !f.includes(x)) ? f : []; }
function myWait() { const w = G.wait, s = mySeat(); return w && s >= 0 && w.seats.includes(s) && !w.ans[s] && !myAns[w.id] ? w : null; }
function visibleFor(s) {
  const c = new Array(34).fill(0);
  // 報了眼牌的人看得到四家的手牌（含暗槓），剩幾張就把別人手上的也扣掉
  const eye = s >= 0 && G.players[s] && G.players[s].ting === 'eye';
  const add = t => { if (t >= 0 && t < 34) c[t]++; };
  G.players.forEach((pl, i) => { pl.river.forEach(add); pl.melds.forEach(m => { if (m.type === 'agang' && i !== s && !eye) return; m.tiles.forEach(add); }); if (i === s || eye) pl.hand.forEach(add); });
  return c;
}
function tingHints(s) {   // 每一種手牌：打掉它之後聽哪些牌、總共還剩幾張
  const pl = G.players[s], mc = pl.melds.length, vis = visibleFor(s), out = new Map();
  for (const k of new Set(pl.hand)) {
    const w = waitsOf(removeOne(pl.hand, k), mc); if (!w.length) continue;
    out.set(k, w.reduce((a, t) => a + Math.max(0, 4 - vis[t]), 0));
  }
  return out;
}
function waitsHTML(hand, mc, s) {
  const w = waitsOf(hand, mc); if (!w.length) return '';
  const vis = visibleFor(s);
  return w.map(k => `<span class="wait">${tileHTML(k)}<em>${Math.max(0, 4 - vis[k])}</em></span>`).join('');
}
function handView(s) {
  if (s < 0) return [];
  const h = G.players[s].hand.slice(); let drawn = null;
  if (G.drawn && G.drawn.p === s && h.length % 3 === 2) { const i = h.indexOf(G.drawn.t); if (i >= 0) { h.splice(i, 1); drawn = G.drawn.t; } }
  const list = h.map(k => ({ k, d: false })); if (drawn !== null) list.push({ k: drawn, d: true });
  return list;
}
const diceSVG = n => { const pos = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[25, 25], [50, 50], [75, 75]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]] }[n] || []; return `<svg viewBox="0 0 100 100" class="die"><rect x="4" y="4" width="92" height="92" rx="20" fill="#fbfaf2"/>${pos.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${n === 1 ? 16 : 10}" fill="${n === 1 || n === 4 ? '#c8161d' : '#222'}"/>`).join('')}</svg>`; };

// 電腦頭像：三張畫像（中／發／東），同一桌的電腦不會重複
const AIPIC = { '綺夢': 'zhong', '阿珍': 'fa', '高進': 'dong', '阿美': 'zhong', '阿華': 'fa', '阿明': 'dong' }, AIPIC_ALL = ['dong', 'zhong', 'fa'];
function aiPic(s) {
  if (HEADLESS) return '';
  const used = new Set(); let res = '';
  for (let i = 0; i < 4; i++) {
    const t = G.seats[i]; if (!t || t.type !== 'ai') continue;
    let k = AIPIC[nameOf(i)]; if (!k || used.has(k)) k = AIPIC_ALL.find(x => !used.has(x));
    if (k) used.add(k); if (i === s) res = k || '';
  }
  return res ? location.origin + '/ai-' + res + '.webp' : '';
}
// 截圖用：先載好電腦頭像的圖片
const AIIMG = {};
if (!HEADLESS) AIPIC_ALL.forEach(k => { const im = new Image(); im.onload = () => AIIMG[k] = im; im.src = location.origin + '/ai-' + k + '.webp'; });
const aiImg = s => { const u = aiPic(s), k = u && u.match(/ai-(\w+)\.webp/); return k ? AIIMG[k[1]] || null : null; };
function avatarHTML(s, rep) {
  const st = G.seats[s] || {}, dealer = s === G.S.dealer, pl = G.players[s];
  const off = !rep && MODE !== 'solo' && MODE !== 'home' && st.type === 'human' && !connectedKeys().has(st.key);   // 重播不顯示現在誰斷線
  const tag = off ? '斷線中' : st.auto ? '托管' : '';
  // 報了咪幾：頭像下面一條會流動的紅金彩帶（2026-12-09 使用者選的標示）；眼牌照舊小標籤
  const tingTag = !pl.ting ? '' : pl.ting === 'eye' ? `<span class="tag tingt">眼牌</span>` : `<span class="mgRib"><b>咪幾</b><i>8台</i></span>`;
  const isHost = (MODE === 'host' || MODE === 'client') && st.key && (st.key === G.host || st.key === G.owner);
  const nick = nameOf(s), chs = [...nick], ch = (chs.length > 1 && /^[阿小老大]$/.test(chs[0]) ? chs[chs.length - 1] : chs[0]) || '？';
  return `<div class="avb ${G.cur === s && !rep ? 'on' : ''}">
    <div class="face" style="background:linear-gradient(135deg,${SEATCOL[s]},#1b1b1b)">${picOk(st.pic) ? `<img class="pic" src="${esc(st.pic)}" alt="" referrerpolicy="no-referrer">` : st.type === 'ai' && aiPic(s) ? `<img class="pic" src="${aiPic(s)}" alt="">` : `<span>${esc(ch)}</span>`}</div>
    <div class="nm">${esc(nick)}</div>
    ${dealer ? `<i class="zhuang">莊</i>` : ''}${isHost ? '<i class="hostb">房主</i>' : ''}
  </div><div class="scb ${G.S.scores[s] < 0 ? 'neg' : ''}">${G.S.scores[s] > 0 ? '+' : ''}${G.S.scores[s]}</div>
  <div class="avt">${tag ? `<span class="tag ${off ? 'off' : ''}">${tag}</span>` : ''}${tingTag}</div>${dealer && G.S.lian ? `<div class="lianb">連${G.S.lian}拉${G.S.lian}</div>` : ''}
  <div class="avf">${pl.flowers.map(f => tileHTML(f)).join('')}</div>`;
}
function edgeHTML(s, rep) {
  const pl = G.players[s];
  const me0 = mySeat(); const show = rep || G.phase === 'result' || (me0 >= 0 && G.players[me0].ting === 'eye');
  const hand = show ? pl.hand.map(k => tileHTML(k)).join('') : pl.hand.slice(0, dealVisible(pl.hand.length, s)).map(() => tileHTML(-1)).join('');
  return `<div class="edgei">${pl.melds.map(md => meldHTML(md, show, s)).join('')}<div class="eh">${hand}</div></div>`;
}
/* 海底固定在一個框內：張數多了就自動縮小牌，絕不超出框（不會碰到別人的手牌） */
function riverFit(n, side) {
  const bh = UI.bh || 602, fw = UI.fw || 1280;
  const Hb = side ? Math.min(250, fw / 2 - 196 - 78 - 14) : bh / 2 - 40 - 78 - 12;
  const Wb = side ? Math.min(312, bh / 2 + 22) : Math.max(396, Math.min(560, fw / 2 - 170));
  for (let w = 42; w >= 18; w--) {   // 海底的牌比手牌小，有距離感
    const tw = side ? w * 1.18 : w, th = (side ? w * 1.32 : w * 1.5) + 2;
    const cols = Math.max(1, Math.floor((Wb + .5) / tw)), rows = Math.max(1, Math.ceil(n / cols));
    if (rows * th <= Hb) return { w, width: cols * tw + .5 };
  }
  return { w: 18, width: Wb };
}
function riverHTML(s, side) {
  const r = G.players[s].river, f = riverFit(r.length, side);
  return `<div class="rvi" style="--w:${f.w}px;width:${f.width.toFixed(1)}px">${r.map((t, i) => tileHTML(t, G.last && G.last.p === s && i === r.length - 1 ? 'last' : '')).join('')}</div>`;
}
function compassHTML(view, rep) {
  const pos = ['cb', 'cr', 'ct', 'cl'];   // 不能用 t：t 是牌的樣式名稱
  let h = '';
  for (let r = 0; r < 4; r++) { const s = (view + r) % 4; h += `<div class="wd ${pos[r]} ${G.cur === s ? 'on' : ''}"><span>${W[seatWind(s)]}</span></div>`; }
  const left = G.wall.length;
  const center = !rep && G.wait && G.wait.dl && (G.wait.kind === 'turn' || G.wait.seats.includes(mySeat())) ? `<b data-dl="${G.wait.dl}"></b><small>剩 ${left}</small>` : CMP === 'wind' ? `<b class="sm">${W[roundWind()]}</b><small>風圈</small>` : CMP === 'logo' ? `<b class="sm">麻</b>` : `<b class="sm">${left}</b><small>剩牌</small>`;
  return `${h}<div class="cc">${center}</div>`;
}
function render() {
  if (HEADLESS) return;
  // 重播只需要影格：在大廳（沒有進行中的牌局）也要畫得出來
  if (UI.replay && !UI.setup) {
    const live = G; G = UI.replay.frames[UI.replay.i];
    try { drawTable(true); const f = G.fx; if (f && f.n !== UI.replay.lastFx) { UI.replay.lastFx = f.n; toastShow(f.seat, f.text, f.sub); } } finally { G = live; }
    drawReplayBar(); $('rp').className = ''; return;
  }
  if (MODE === 'home' || UI.setup) return;
  if (!G) return;
  $('rbar').className = '';
  if (G.phase === 'lobby') { UI.primed = true; showScreen(waitroomHTML()); return; }
  hideScreen();
  drawTable(false); UI.primed = true;
  try { vibCheck(); winShowCheck(); if (SND.bgm && !BGM.on) bgmStart(); } catch (e) { }
  try { sfxState(); } catch (e) { }
  try { flyCheck(); } catch (e) { }
  renderResult();
  if (G.fx && G.fx.n > UI.lastFx) {
    const f = G.fx, list = [...(f.q || []).filter(x => x.n > UI.lastFx), f]; UI.lastFx = f.n;
    list.forEach((x, i) => { if (!i) toastShow(x.seat, x.text, x.sub); else setTimeout(() => { try { toastShow(x.seat, x.text, x.sub); } catch (e) { } }, i * 850); });
  }
}
// 開局抓牌動畫（只在畫面上，規則和伺服器不受影響）
// 抓牌：從莊家開始照順序一家抓四張，輪四圈（16 張），最後補齊；抓完翻牌、理牌
const DEAL = { step: 115, jump: 1950, flip: 2150, sort: 2450, end: 2900 };
// ---- 擲骰子動畫：三顆骰子在桌子中央滾，停下來顯示點數 ----
const DICE_T = 1300;
let diceTimers = [];
function diceRoll() {
  const st = $('stage'); if (!st || !G || !G.dice) return;
  let box = $('diceRoll'); if (!box) { box = document.createElement('div'); box.id = 'diceRoll'; st.appendChild(box); }
  diceTimers.forEach(clearTimeout); diceTimers = [];
  const vals = G.dice.slice(0, 3), sum = vals.reduce((a, b) => a + b, 0);
  const first = G.S.hands === 0 && G.dz;
  const brk = G.brk ? `<small>${G.brk.s === mySeat() ? '從你' : '從' + esc(nameOf(G.brk.s))}的牌牆第 ${G.brk.n} 墩開門</small>` : '';
  const label = first ? `${sum} 點　${esc(nameOf(G.S.dealer))} 坐莊${brk}` : `${sum} 點${brk}`;
  const from = [[-170, -90, 540], [10, -150, -620], [180, -70, 700]];
  box.innerHTML = `<div class="dtray">${vals.map((v, i) => `<div class="dd" style="--fx:${from[i][0]}px;--fy:${from[i][1]}px;--fr:${from[i][2]}deg;animation-delay:${i * 40}ms"><span>${diceSVG(1 + Math.floor(Math.random() * 6))}</span></div>`).join('')}</div><div class="dlabel">${first ? '<small>擲骰定莊</small>' : ''}${label}</div>`;
  box.className = 'on';
  const faces = [...box.querySelectorAll('.dd span')];
  for (let t = 60; t < 640; t += 70) diceTimers.push(setTimeout(() => faces.forEach(f => f.innerHTML = diceSVG(1 + Math.floor(Math.random() * 6))), t));
  diceTimers.push(setTimeout(() => { faces.forEach((f, i) => f.innerHTML = diceSVG(vals[i])); try { sfx('click', .5, .8) || clack(.9, .8); } catch (e) { } }, 660));
  diceTimers.push(setTimeout(() => box.classList.add('lab'), 720));
  diceTimers.push(setTimeout(() => box.classList.add('out'), DICE_T - 180));
  diceTimers.push(setTimeout(() => { box.className = ''; box.innerHTML = ''; }, DICE_T + 60));
  // 洗牌聲＋骰子在碗裡彈跳
  try { if (!sfx('shuffle', .35)) { } diceTimers.push(setTimeout(() => { if (!sfx('dice', .9)) [0, 120, 260, 420].forEach(t => diceTimers.push(setTimeout(() => { try { clack(.35, 1.6 + Math.random() * .6); } catch (e) { } }, t))); }, 120)); } catch (e) { }
}
function dealGot(s, el) {   // 第 el 毫秒時，s 這家已經抓到幾張
  if (el < 0) return 0; if (el >= DEAL.jump) return 99;
  const o = (s - G.S.dealer + 4) % 4, g = Math.min(15, Math.floor(el / DEAL.step));
  return g < o ? 0 : Math.min(16, 4 * (Math.floor((g - o) / 4) + 1));
}
function dealGrabAt(s, i) {   // s 這家第 i 張牌是在第幾毫秒抓進來的
  return (4 * Math.floor(i / 4) + (s - G.S.dealer + 4) % 4) * DEAL.step;
}
function dealVisible(n, s) {   // 動畫進行中，n 張手牌現在要露出幾張
  const d = UI.deal; if (!d) return n;
  return Math.min(n, dealGot(s, now() - d.t0));
}
function dealAnim(me, rep, list) {
  if (HEADLESS || rep || me < 0 || !G || !G.S) { return null; }
  const key = `${G.mid}-${G.S.hands}-${G.S.lian || 0}-${G.S.moves}`;
  // 'deal' 階段桌上可能還是上一局的牌（按「繼續」的那一瞬間），等新局真的發好再判斷
  if (UI.dealKey !== key && G.players[me].hand.length >= 16 && !['deal', 'result', 'over', 'lobby'].includes(G.phase)) {
    UI.dealKey = key;
    // 重新整理／重新連線進來看到的牌局不重播抓牌（只有在這個畫面上看著開局的才播）
    const fresh = (UI.primed || MODE === 'solo' || MODE === 'host') && G.phase !== 'result' && G.phase !== 'over' && G.phase !== 'lobby' && G.players.every(p => p.river.length === 0 && p.melds.length === 0) && G.players[me].hand.length >= 16;
    // 每局開始先擲骰子（動畫），骰完再抓牌
    const dz = fresh ? DICE_T : 0;
    if (fresh) diceRoll();
    UI.deal = fresh ? { t0: now() + dz, lastV: 0 } : null;
    if (UI.deal && (MODE === 'solo' || MODE === 'host')) busyUntil = Math.max(busyUntil, now() + dz + DEAL.end);
  }
  const d = UI.deal; if (!d) return null;
  const el = now() - d.t0;
  if (el >= DEAL.end) { UI.deal = null; return null; }
  if (!d.perm || d.perm.length !== list.length) { d.perm = list.map((_, i) => i); for (let i = d.perm.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d.perm[i], d.perm[j]] = [d.perm[j], d.perm[i]]; } }
  d.vis = Math.min(list.length, dealGot(me, el));
  const fl = el >= DEAL.flip; if (fl && !d.flipped) d.flipNow = true; d.flipped = fl;
  if (el >= DEAL.sort && !d.sorted) { d.sorted = true; d.sortNow = true; }
  if (!UI.dealT) UI.dealT = setTimeout(() => { UI.dealT = 0; try { render(); } catch (e) { } }, 60);
  return d;
}
function drawTable(rep) {
  const s0 = mySeat(), view = Math.max(0, s0);
  const roundNo = Math.min(G.cfg.rounds, Math.floor(G.S.moves / 4) + 1);
  setH($('infoBox'), `<div class="ib r"><small>房號</small><b>${UI.replay ? '重播' : G.code ? esc(G.code) : '單機'}</b></div>
    <div class="ib r"><small>圈數</small><b>${roundNo}/${G.cfg.rounds}</b></div>
    <div class="dice">${(G.dice || [3, 5, 6]).map(diceSVG).join('')}</div>`);
  for (let r = 0; r < 4; r++) {
    const s = (view + r) % 4;
    setH($('av' + r), avatarHTML(s, rep));
    setH($('river' + r), riverHTML(s, r % 2 === 1));
    if (r > 0) setH($('edge' + r), edgeHTML(s, rep));
  }
  setH($('compass'), compassHTML(view, rep));
  setH($('wmark'), G.phase === 'over' ? '牌局結束' : `${W[roundWind()]}風${W[G.S.moves % 4]}`);   // 桌面字（局數不顯示，使用者 2026-12-06 決定）：原本「台灣北部麻將」，2026-12-06 改成目前圈風／局數（左上資訊框不再重複）
  $('lefttiles').textContent = `剩牌:${G.wall.length}`;
  if (R3D.on) { try { const me3 = mySeat(), F3 = UI.fly, rv3 = me3 >= 0 ? G.players[me3].river : null; R3D.setHold(!!(F3 && !rep && G.last && G.last.p === me3 && rv3 && rv3[rv3.length - 1] === F3.k && now() - F3.t < 3000)); R3D.update(view, rep); } catch (e) { console.warn(e); } }
  // 自己的手牌
  const me = s0 >= 0 ? s0 : (rep ? view : -1);
  const w = rep ? null : myWait(), turn = w && w.kind === 'turn';
  const list = handView(me);
  const meldsHTML = me >= 0 ? G.players[me].melds.map(md => meldHTML(md, true, me)).join('') : '';
  setH($('myMelds'), meldsHTML);
  $('hand').className = turn ? 'turn' : '';
  $('handRow').classList.toggle('hasmeld', !!meldsHTML);
  const fb = turn ? forbidFor(w, s0) : [];
  const D = dealAnim(me, rep, list);
  if (D && !D.sorted) {
    // 抓牌中：四張四張抓進來（先蓋著、順序亂），抓完翻牌，接著整理成手牌
    if (D.vis > D.lastV) { try { sfx('click', .5, 1.05) || clack(.7, 1.15); } catch (e) { } }
    const html = D.perm.slice(0, D.vis).map((i, j) => tileHTML(D.flipped ? list[i].k : -1, (j >= D.lastV ? 'dealin ' : '') + (D.flipNow ? 'flipin' : '')).replace('<div class="t', `<div data-did="${i}" class="t`)).join('');
    D.lastV = D.vis; D.flipNow = false;
    setH($('hand'), html);
  } else {
    const old = D && D.sortNow ? new Map([...document.querySelectorAll('#hand [data-did]')].map(e => [e.dataset.did, e.getBoundingClientRect()])) : null;
    // 聽牌提示：輪到自己出牌時，打出哪幾張就會聽牌，牌上標「聽」和能胡的總張數
    const tingMap = (!rep && turn && s0 >= 0 && !G.players[s0].ting && !((G.wait && G.wait.opts) || []).some(o => o.type === 'tsumo')) ? tingHints(s0) : null;   // 能自摸時不顯示滿排聽牌箭頭
    // 練習提示（單機）：電腦建議打哪一張
    let coachK = -1; if (!rep && turn && MODE === 'solo' && G.cfg.coach && s0 >= 0 && !G.players[s0].ting) { try { coachK = aiChooseDiscard(s0, fb, 3); } catch (e) { } }
    setH($('hand'), me < 0 ? '<p class="spect">觀戰中</p>' : list.map((x, i) => { let h = tileHTML(x.k, (x.d ? 'drawn ' : '') + (!rep && UI.sel === i ? 'sel ' : '') + (fb.includes(x.k) ? 'forbid ' : '') + (tingMap && tingMap.has(x.k) ? 'tingopt ' : '') + (x.k === coachK && !list.slice(0, i).some(y => y.k === coachK) ? 'coach' : '')).replace('<div class="t', `<div data-i="${i}" class="t`); if (tingMap && tingMap.has(x.k)) { const n = tingMap.get(x.k); h = h.replace(/<\/div>$/, `<i class="tn${n ? '' : ' zero'}"></i></div>`); } return h; }).join(''));
    if (old) {   // 整理手牌：每張牌從抓進來的位置滑到排好的位置
      D.sortNow = false; try { sfx('meld', .45, 1.15) || clack(.5, 1.4); } catch (e) { }
      for (const el of document.querySelectorAll('#hand [data-i]')) {
        const r0 = old.get(el.dataset.i); if (!r0) continue; const r1 = el.getBoundingClientRect();
        const dx = r0.left - r1.left, dy = r0.top - r1.top; if (!dx && !dy) continue;
        try { el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: `translate(${dx * .1}px,${dy - 14}px)`, offset: .6 }, { transform: 'translate(0,0)' }], { duration: 430, easing: 'cubic-bezier(.3,.7,.3,1)' }); } catch (e) { }
      }
    }
  }
  // 提示列
  let hint = '';
  if (!rep && s0 >= 0) {
    const pl = G.players[s0], mc = pl.melds.length;
    // 只顯示牌（聽哪幾張、各剩幾張），不寫字
    if (pl.ting) hint = waitsHTML(pl.hand.length % 3 === 1 ? pl.hand : removeOne(pl.hand, G.lastDraw[s0]), mc, s0);
    else if (turn && UI.sel >= 0 && list[UI.sel]) hint = waitsHTML(removeOne(pl.hand, list[UI.sel].k), mc, s0);
    else if (pl.hand.length % 3 === 1) hint = waitsHTML(pl.hand, mc, s0);
  }
  setH($('hint'), hint);
  // 動作鍵
  let a = '';
  if (!rep) {
    if (turn) {
      w.opts.forEach((o, i) => { a += o.type === 'tsumo' ? `<button class="ab win" data-o="${i}">胡</button>` : `<button class="ab gang wide" data-o="${i}"><span>${o.type === 'ankong' ? '暗槓' : '加槓'}</span>${tileHTML(o.k)}</button>`; });
      if (UI.sel >= 0 && list[UI.sel]) {
        const tg = tingOption(s0, list[UI.sel].k);
        if (tg) a += `<button class="ab ting ${tg}" data-ting="${tg}"><b>${{ migi: '咪幾', tian: '天聽', di: '地聽', eye: '眼' }[tg]}</b><small>報聽並打出</small></button>`;
        // 「打出」鍵 2026-12-06 使用者決定拿掉：選中的牌再點一次就打出
      }
      if (!w.allow) a = `<span class="amsg">吃碰後打一張</span>` + a;
    } else if (w && (w.kind === 'claim' || w.kind === 'rob')) {
      const o = w.opts[s0];
      a += `<span class="amsg">${w.kind === 'rob' ? '加槓 ' : ''}${tileHTML(w.k)}</span>`;   // 只放那張牌（誰打的看牌桌上的箭頭）
      if (o.chis) for (const c of o.chis) a += `<button class="ab chi wide" data-c="chi" data-s="${c}"><span>吃</span>${[c, c + 1, c + 2].map(x => tileHTML(x)).join('')}</button>`;
      if (o.pong) a += `<button class="ab pong" data-c="pong">碰</button>`;
      if (o.gang) a += `<button class="ab gang" data-c="gang">槓</button>`;
      if (o.win) a += `<button class="ab win" data-c="win">胡</button>`;
      a += `<button class="ab pass" data-c="pass">棄</button>`;
    } else if (w && w.kind === 'ting0' && w.seats.includes(s0) && !(w.ans && w.ans[s0])) {
      a += `<span class="amsg">配牌就聽牌了</span><button class="ab ting migi" data-c="ting"><b>咪幾</b><small>報聽</small></button><button class="ab pass" data-c="pass">不報</button>`;
    } else if (G.wait && G.wait.id && myAns[G.wait.id]) a = `<span class="amsg">已送出，等待其他玩家…</span>`;
  }
  if (UI.deal) { a = ''; hint = ''; setH($('hint'), ''); }
  setH($('actions'), a);
  const offs = rep ? [] : offSeats(G.wait);
  const pb = $('pauseBar');
  if (offs.length && G.phase !== 'result') {
    setH(pb, `<b>等待 ${offs.map(x => esc(nameOf(x))).join('、')} 重新連線…</b><small>牌局暫停中，對方回來就繼續</small>`);
    pb.className = 'open';
  } else { pb.className = ''; }
  $('bAuto').classList.toggle('on', s0 >= 0 && !!(G.seats[s0] && G.seats[s0].auto));
  $('bSpeed').style.display = MODE === 'client' ? 'none' : '';
  $('bSpeed').querySelector('b').textContent = SPEED > 1 ? '快速' : '倍速';
  $('bSpeed').classList.toggle('on', SPEED > 1);
}
let toastTimer = 0;
// ===== 報咪幾特效：紅金橫幅斜掃過畫面，中間大字「咪幾」（2026-12-09 使用者選的 B 橫幅＋炫一點，只寫咪幾）=====
function migiBanner() {
  const st = $('stage'); if (!st || HEADLESS) return;
  const old = $('mgBan'); if (old) old.remove();
  let sp = ''; for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283 + (i % 3) * .2, d = 220 + (i * 53) % 170; sp += `<i style="--dx:${Math.round(Math.cos(a) * d * 1.6)}px;--dy:${Math.round(Math.sin(a) * d)}px;animation-delay:${(.28 + (i % 5) * .04).toFixed(2)}s"></i>`; }
  const el = document.createElement('div'); el.id = 'mgBan';
  el.innerHTML = `<div class="mgFlash"></div><div class="mgBand"><div class="mgBar"><div class="mgLines"></div><div class="mgGlint"></div></div><div class="mgWord"><span>咪幾</span></div><div class="mgSpk">${sp}</div></div>`;
  st.appendChild(el); clearTimeout(migiBanner.t); migiBanner.t = setTimeout(() => el.remove(), 1700);
  try { buzz([30, 40, 60]); } catch (e) { }
}
function toastShow(seat, text, sub = '') {
  try { sfxFx(text, seat); } catch (e) { }
  if (text === '擲骰定莊' && $('diceRoll') && $('diceRoll').className) return;
  if (text === '咪幾') { migiBanner(); return; }   // 報咪幾：用橫幅特效，不跳一般字樣   // 擲骰動畫上已經寫了誰坐莊
  if (!UI.replay && /^(胡|自摸|八仙過海|七搶一)$/.test(text)) return;   // 胡牌演出（winShow）會大大地秀出來，這裡只放聲音
  const el = $('toast'); const view = Math.max(0, mySeat());
  el.className = 'p' + (seat < 0 ? 'c' : (seat - view + 4) % 4);
  el.innerHTML = `${seat >= 0 ? `<small>${esc(nameOf(seat))}</small>` : ''}${esc(text)}${sub ? `<small>${esc(sub)}</small>` : ''}`;
  void el.offsetWidth; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1300);
}
function scoreTable() {
  const sg = v => (v > 0 ? '+' : '') + v, cl = v => v > 0 ? 'pos' : v < 0 ? 'neg' : '';
  const st = G.S.st || [0, 1, 2, 3].map(() => [0, 0, 0]), hist = G.S.hist || [];
  const sn = p => esc([...nameOf(p)].slice(0, 4).join(''));
  const head = `<tr class="sth"><td>局</td><td>結果</td>${[0, 1, 2, 3].map(p => `<td class="n">${W[seatWind(p)]}<br>${sn(p)}</td>`).join('')}</tr>`;
  const rows = hist.slice().reverse().map(h => {
    const res = h.w < 0 ? '流局' : h.sp ? `${sn(h.w)} ${h.sp}` : h.p < 0 ? `${sn(h.w)} 自摸 ${h.t}台` : `${sn(h.w)} 胡 ${h.t}台<br><small>${sn(h.p)} 放槍</small>`;
    return `<tr><td class="stl">${W[h.rw]}風 #${h.n}<br><small>${sn(h.d)}莊${h.l ? ' 連' + h.l : ''}</small></td><td class="str">${res}</td>${h.x.map(v => `<td class="n ${cl(v)}">${v ? sg(v) : '—'}</td>`).join('')}</tr>`;
  }).join('');
  const tot = `<tr class="stt"><td colspan="2">合計</td>${[0, 1, 2, 3].map(p => `<td class="n ${cl(G.S.scores[p])}">${sg(G.S.scores[p])}</td>`).join('')}</tr>`;
  const cnt = `<tr class="stc"><td colspan="2">自摸 / 胡 / 放槍</td>${[0, 1, 2, 3].map(p => `<td class="n">${st[p][0]} / ${st[p][1]} / ${st[p][2]}</td>`).join('')}</tr>`;
  return `<h3>本將小計</h3><div class="stwrap"><table class="stab">${head}${tot}${cnt}${rows || '<tr><td colspan="6" class="stl">還沒有打完的局</td></tr>'}</table></div>`;
}
const picOk = u => typeof u === 'string' && /^https:\/\/[a-z0-9.-]*line-scdn\.net\//.test(u);
function faceHTML(s) {
  const nick = nameOf(s), chs = [...nick], ch = (chs.length > 1 && /^[阿小老大]$/.test(chs[0]) ? chs[chs.length - 1] : chs[0]) || '？';
  const pic = G && G.seats && G.seats[s] && G.seats[s].pic;
  const st = G && G.seats && G.seats[s], ap = st && st.type === 'ai' && !picOk(pic) ? aiPic(s) : '';
  return `<div class="rface" style="background:linear-gradient(135deg,${SEATCOL[s]},#1b1b1b)">${picOk(pic) ? `<img class="pic" src="${esc(pic)}" alt="" referrerpolicy="no-referrer">` : ap ? `<img class="pic" src="${ap}" alt="">` : `<span>${esc(ch)}</span>`}</div>`;
}
function overInfo() {
  const c = G.cfg, on = MODE === 'host' || MODE === 'client';
  return [on ? `房號:${G.code}` : '單機', `台灣${c.south ? '南部' : '北部'}麻將`, `${c.rounds}圈`, `底${c.base}／台${c.per}`, c.eye ? '眼牌功能' : '', c.lilgu ? '嚦咕嚦咕' : '', c.cap ? `${c.cap}台滿` : '無限台'].filter(Boolean).join('・');
}
const fmtTime = d => { const p = n => String(n).padStart(2, '0'); d = new Date(d); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
/* 一將結算畫成圖片（保存截圖／分享用） */
function overImage() {
  const W0 = 1600, H0 = 900, cv = document.createElement('canvas'); cv.width = W0; cv.height = H0;
  const x = cv.getContext('2d'), F = (w, sz) => `${w} ${sz}px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`;
  let g = x.createLinearGradient(0, 0, 0, H0); g.addColorStop(0, '#3a0e18'); g.addColorStop(.5, '#601a28'); g.addColorStop(1, '#2a0a12'); x.fillStyle = g; x.fillRect(0, 0, W0, H0);
  x.textAlign = 'center'; x.fillStyle = '#ffe9a8'; x.font = F(900, 64); x.fillText(G.cfg.rounds === 4 ? '一將結束' : G.cfg.rounds + '圈結束', W0 / 2, 86);
  x.font = F(500, 26); x.fillStyle = '#f0d9c0'; x.fillText(fmtTime(UI.overId || new Date()) + '　共打 ' + G.S.hands + ' 局', W0 / 2, 128);
  const best = Math.max(...G.S.scores), cw = 340, gap = 40, x0 = (W0 - 4 * cw - 3 * gap) / 2, y0 = 170, ch = 560;
  const rr = (X, Y, w, h, r) => { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); };
  for (let s = 0; s < 4; s++) {
    const X = x0 + s * (cw + gap), t = (G.S.st && G.S.st[s]) || [0, 0, 0], sc = G.S.scores[s];
    g = x.createLinearGradient(0, y0, 0, y0 + ch); g.addColorStop(0, '#c2506a'); g.addColorStop(1, '#8a2c44'); x.fillStyle = g; rr(X, y0, cw, ch, 22); x.fill();
    x.strokeStyle = 'rgba(255,210,220,.45)'; x.lineWidth = 3; x.stroke();
    // 頭像
    g = x.createLinearGradient(X + 24, y0 + 24, X + 124, y0 + 124); g.addColorStop(0, SEATCOL[s]); g.addColorStop(1, '#1b1b1b'); x.fillStyle = g; rr(X + 24, y0 + 26, 100, 100, 12); x.fill();
    const nick = nameOf(s), chs = [...nick], c1 = (chs.length > 1 && /^[阿小老大]$/.test(chs[0]) ? chs[chs.length - 1] : chs[0]) || '？';
    const ai1 = G.seats[s] && G.seats[s].type === 'ai' && aiImg(s);
    if (ai1) { x.save(); rr(X + 24, y0 + 26, 100, 100, 12); x.clip(); x.drawImage(ai1, X + 24, y0 + 26, 100, 100); x.restore(); }
    else { x.fillStyle = '#fff'; x.font = F(900, 58); x.fillText(c1, X + 74, y0 + 98); }
    x.textAlign = 'left'; x.font = F(900, 36); x.fillText(chs.slice(0, 6).join(''), X + 140, y0 + 72);
    x.font = F(500, 24); x.fillStyle = '#ffe0e6'; x.fillText((G.seats[s] && G.seats[s].type === 'ai') ? '電腦' : W[seatWind(s)] + '家', X + 140, y0 + 112);
    x.fillStyle = 'rgba(0,0,0,.22)'; rr(X + 24, y0 + 160, cw - 48, 230, 14); x.fill();
    [['自摸次數', t[0], '#9ff0b8'], ['胡牌次數', t[1], '#ffffff'], ['放槍次數', t[2], '#ffb3a8']].forEach(([n, v, col], i) => {
      x.textAlign = 'left'; x.fillStyle = '#ffe9ee'; x.font = F(700, 38); x.fillText(n, X + 50, y0 + 222 + i * 70);
      x.textAlign = 'right'; x.fillStyle = col; x.font = F(900, 46); x.fillText(String(v), X + cw - 50, y0 + 224 + i * 70);
    });
    x.textAlign = 'center'; x.font = 'italic ' + F(900, 76); x.fillStyle = sc > 0 ? '#ffe066' : sc < 0 ? '#ffd2d2' : '#ffffff';
    x.fillText((sc > 0 ? '+' : '') + sc, X + cw / 2, y0 + 500);
    if (sc === best && sc > 0) { x.fillStyle = '#ffd54a'; x.font = F(900, 40); x.strokeStyle = '#7a1020'; x.lineWidth = 8; x.strokeText('大贏家', X + cw - 70, y0 + 4); x.fillText('大贏家', X + cw - 70, y0 + 4); }
  }
  x.textAlign = 'center'; x.fillStyle = '#f6e2c8'; x.font = F(500, 28); x.fillText(overInfo(), W0 / 2, 800);
  return cv;
}
/* 單局結算畫成圖片 */
const faceImg = {};
function tileImg(k) {
  if (FACE.img) return faceImg[k] || (faceImg[k] = Promise.resolve((() => { const c = document.createElement('canvas'); c.width = 216; c.height = 288; c.getContext('2d').drawImage(FACE.img, (k % 8) * 216, Math.floor(k / 8) * 288, 216, 288, 0, 0, 216, 288); return c; })()));
  return faceImg[k] || (faceImg[k] = new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = PHOTO_FACES[k]; })); }
async function resultImage() {
  const r = G.result, W0 = 1600, H0 = 900, cv = document.createElement('canvas'); cv.width = W0; cv.height = H0;
  const x = cv.getContext('2d'), F = (w, sz) => `${w} ${sz}px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`;
  let g = x.createLinearGradient(0, 0, 0, H0); g.addColorStop(0, '#3a0e18'); g.addColorStop(.5, '#601a28'); g.addColorStop(1, '#2a0a12'); x.fillStyle = g; x.fillRect(0, 0, W0, H0);
  const rr = (X, Y, w, h, rad) => { x.beginPath(); x.moveTo(X + rad, Y); x.arcTo(X + w, Y, X + w, Y + h, rad); x.arcTo(X + w, Y + h, X, Y + h, rad); x.arcTo(X, Y + h, X, Y, rad); x.arcTo(X, Y, X + w, Y, rad); x.closePath(); };
  x.textAlign = 'center'; x.fillStyle = '#ffe9a8'; x.font = F(900, 58); x.fillText(r.draw ? '流局' : '結算', W0 / 2, 72);
  x.font = F(500, 24); x.fillStyle = '#f0d9c0'; x.fillText(`${W[roundWind()]}風${W[G.S.moves % 4]}局　第${G.S.hands + 1}局　${fmtTime(new Date())}`, W0 / 2, 108);
  x.textAlign = 'right'; x.font = F(700, 26); x.fillStyle = '#ffd98a'; x.fillText('台數', 1400, 150); x.fillText('得分', 1540, 150);
  const delta = [0, 0, 0, 0], tai = [0, 0, 0, 0];
  if (!r.draw) { for (const p of r.pays) { delta[p.q] -= p.amt; delta[r.w] += p.amt; tai[p.q] = -p.tai; } tai[r.w] = Math.max(...r.pays.map(p => p.tai)); }
  const order = r.draw ? [0, 1, 2, 3] : [r.w, ...[0, 1, 2, 3].filter(q => q !== r.w)];
  const imgs = await Promise.all([...Array(42).keys()].map(tileImg));
  for (let i = 0; i < 4; i++) {
    const s = order[i], Y = 170 + i * 170;
    x.fillStyle = i % 2 ? 'rgba(0,0,0,.18)' : 'rgba(255,255,255,.05)'; x.fillRect(30, Y, W0 - 60, 160);
    g = x.createLinearGradient(60, Y + 30, 160, Y + 130); g.addColorStop(0, SEATCOL[s]); g.addColorStop(1, '#1b1b1b'); x.fillStyle = g; rr(60, Y + 30, 96, 96, 12); x.fill();
    const nick = nameOf(s), chs = [...nick], c1 = (chs.length > 1 && /^[阿小老大]$/.test(chs[0]) ? chs[chs.length - 1] : chs[0]) || '？';
    const ai1 = G.seats[s] && G.seats[s].type === 'ai' && aiImg(s);
    x.textAlign = 'center';
    if (ai1) { x.save(); rr(60, Y + 30, 96, 96, 12); x.clip(); x.drawImage(ai1, 60, Y + 30, 96, 96); x.restore(); }
    else { x.fillStyle = '#fff'; x.font = F(900, 54); x.fillText(c1, 108, Y + 98); }
    if (s === G.S.dealer) { x.fillStyle = '#ffd54a'; x.font = F(900, 28); x.fillText('莊', 160, Y + 40); }
    x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = F(900, 30); x.fillText(chs.slice(0, 6).join(''), 176, Y + 70);
    let tag = '';
    if (!r.draw) { if (s === r.w) tag = r.payer === null ? '自摸' : '胡牌'; else if (s === r.payer) tag = '放槍'; }
    if (tag) { x.fillStyle = tag === '放槍' ? '#b39ddb' : '#ffb74d'; x.font = F(900, 26); x.fillText(tag, 176, Y + 110); }
    // 牌型說明
    let note = '';
    if (!r.draw && s === r.w) note = (r.res.items.length ? r.res.items.map(it => it[0]) : ['屁胡']).join('+');
    if (s === G.S.dealer && G.S.lian > 0) note += (note ? '　' : '') + `連${G.S.lian}拉${G.S.lian}`;
    if (note) { x.fillStyle = '#ffe9a8'; x.font = F(700, 24); x.fillText(note, 340, Y + 30); }
    // 牌
    let tiles = [];
    if (!r.draw && s === r.w) { r.melds.forEach(m => tiles.push(...m.tiles, -1)); tiles.push(...removeOne(r.hand, r.winTile)); if (r.winTile != null) tiles.push(-1, r.winTile); }
    else { G.players[s].melds.forEach(m => tiles.push(...m.tiles, -1)); tiles.push(...G.players[s].hand); }
    const n = tiles.filter(t => t >= 0).length, gaps = tiles.length - n, tw = Math.min(50, Math.floor((960 - gaps * 10) / Math.max(n, 1))), th = Math.round(tw * 1.36);
    let X = 340;
    for (const t of tiles) {
      if (t < 0) { X += 10; continue; }
      x.fillStyle = '#0e7a46'; rr(X, Y + 46 + 6, tw - 2, th, 6); x.fill();
      x.fillStyle = '#fbf8ef'; rr(X, Y + 46, tw - 2, th, 6); x.fill();
      if (imgs[t]) x.drawImage(imgs[t], X + 2, Y + 48, tw - 6, th - 4);
      if (!r.draw && s === r.w && t === r.winTile && X > 340 + (n - 1) * tw) { x.strokeStyle = '#e53935'; x.lineWidth = 3; rr(X, Y + 46, tw - 2, th, 6); x.stroke(); }
      X += tw;
    }
    x.textAlign = 'right'; x.font = F(900, 42);
    const col = v => v > 0 ? '#ffe066' : v < 0 ? '#ff8a80' : '#ffffff';
    x.fillStyle = col(tai[s]); x.fillText(r.draw ? '0' : (tai[s] > 0 ? '+' : '') + tai[s], 1400, Y + 96);
    x.fillStyle = col(delta[s]); x.fillText((delta[s] > 0 ? '+' : '') + delta[s], 1540, Y + 96);
  }
  x.textAlign = 'center'; x.fillStyle = '#f6e2c8'; x.font = F(500, 24); x.fillText(overInfo(), W0 / 2, 878);
  return cv;
}
async function overShot(share) {
  const cv = G.phase === 'over' ? overImage() : await resultImage(), name = `麻將${G.phase === 'over' ? '總成績' : '結算'}_${fmtTime(UI.overId || new Date()).replace(/[: ]/g, '-')}.png`;
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  if (share) {
    try { const f = new File([blob], name, { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: '麻將結算' }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  if (window.claude) { showModal(`<h2>長按圖片即可保存或分享</h2><img src="${cv.toDataURL('image/png')}" style="width:100%;border-radius:8px">`, ['關閉']); return; }   // claude.ai 裡不能直接下載
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toastShow(-1, share ? '已存成圖片' : '截圖已保存', share ? '這個瀏覽器不支援直接分享' : ''); }
  catch (e) { showModal(`<h2>長按圖片即可保存</h2><img src="${cv.toDataURL('image/png')}" style="width:100%;border-radius:8px">`, ['關閉']); }
}
// 這一局打完整將就結束（不連莊、而且是最後一圈的最後一個莊）
const isFinalHand = () => !!(G && G.phase === 'result' && G.result && !G.result.stay && G.cfg && G.S.moves + 1 >= G.cfg.rounds * 4);
function renderResult() {
  // 最後一局：自己按「總結算」就先看總成績，不用等其他三家
  if (G && G.phase === 'result' && UI.showOver && UI.showOver === G.mid + '-' + G.S.hands && isFinalHand()) {
    const live = G; G = { ...G, phase: 'over', S: { ...G.S, hands: G.S.hands + 1, t1: G.S.t1 || Date.now() } };
    try { return renderResultNow(); } finally { G = live; }
  }
  return renderResultNow();
}
function renderResultNow() {
  const rp = $('rp');
  if (G.phase !== 'result' && G.phase !== 'over') { UI.peek = false; rp.className = ''; setH(rp, ''); return; }
  if (G.phase === 'result' && winShowOn()) { rp.className = ''; return; }   // 胡牌演出中：先不出小計
  if (G.phase === 'result' && busyUntil > now() && MODE !== 'client') { rp.className = ''; setTimeout(render, busyUntil - now() + 30); return; }
  const me = mySeat(), online = MODE === 'host' || MODE === 'client';
  const recKey = G.mid ? G.mid + '-' + G.S.hands : '';
  const sign = n => n > 0 ? '+' + n : '' + n;
  const cls = n => n > 0 ? 'pos' : n < 0 ? 'neg' : '';
  const hostTag = s => online && G.seats[s] && G.seats[s].key === G.host ? '<i class="rhost">房主</i>' : '';
  const sub = s => { const st = G.seats[s] || {}, tg = G.players[s] && G.players[s].ting ? '　' + { migi: '咪幾', tian: '天聽', di: '地聽', eye: '眼牌' }[G.players[s].ting] : ''; return (st.type === 'ai' ? '電腦' : `${W[seatWind(s)]}家`) + tg; };
  let title, en, tone, rowsHTML = '', bottom = '';
  if (G.phase === 'over') {
    const rank = [0, 1, 2, 3].sort((a, b) => G.S.scores[b] - G.S.scores[a]);
    title = '總成績'; en = 'TOTAL SCORE'; tone = rank[0] === me ? 'win' : 'neu';
    const best = Math.max(...G.S.scores), wid = UI.overId || (UI.overId = new Date());
    rowsHTML = `<div class="ocards">${[0, 1, 2, 3].map(s => { const t = (G.S.st && G.S.st[s]) || [0, 0, 0], sc = G.S.scores[s];
      return `<div class="ocard ${s === me ? 'me' : ''}">${sc === best && sc > 0 ? '<div class="obig">大贏家</div>' : ''}${online && G.seats[s] && G.seats[s].key === G.host ? '<i class="ohost">房主</i>' : ''}
        <div class="oh"><div class="oav">${faceHTML(s)}</div><div class="onm"><b>${esc(nameOf(s))}</b><small>${sub(s)}${s === me ? '（你）' : ''}</small></div></div>
        <div class="ost"><p><span>自摸次數</span><b>${t[0]}</b></p><p><span>胡牌次數</span><b>${t[1]}</b></p><p><span>放槍次數</span><b>${t[2]}</b></p></div>
        <div class="osc ${cls(sc)}">${sign(sc)}</div></div>`; }).join('')}</div>
      <div class="oinfo">${esc(overInfo())}<br><small>${fmtTime(wid)}　共打 ${G.S.hands} 局</small></div>`;
    bottom = `<button class="rb gold" data-act="home">返回大廳</button><button class="rb orange" data-act="shot">保存截圖</button><button class="rb orange" data-act="share">分　享</button>${MODE !== 'client' ? '<button class="rb gold" data-act="again">再來一將</button>' : G.server ? '<span class="rwait">這個房間已經結束，要再打請建立新的房間</span>' : '<span class="rwait">等房主開新的一將</span>'}<a class="rlink" data-act="replays">每局重播／紀錄</a>`;
  } else {
    const r = G.result, w = G.wait;
    const delta = [0, 0, 0, 0], tai = [0, 0, 0, 0];
    if (!r.draw) { for (const x of r.pays) { delta[x.q] -= x.amt; delta[r.w] += x.amt; tai[x.q] = -x.tai; } tai[r.w] = Math.max(...r.pays.map(x => x.tai)); }
    if (r.draw) { title = '流局'; en = 'DRAW'; tone = 'neu'; }
    else if (me === r.w) { title = '勝利'; en = 'VICTORY'; tone = 'win'; }
    else if (me >= 0 && delta[me] < 0) { title = '失敗'; en = 'DEFEAT'; tone = 'lose'; }
    else { title = '結算'; en = 'RESULT'; tone = 'neu'; }
    const order = r.draw ? [0, 1, 2, 3].map(i => (Math.max(0, me) + i) % 4) : [r.w, ...[0, 1, 2, 3].filter(s => s !== r.w).sort((a, b) => delta[a] - delta[b])];
    const taiNote = s => {
      if (r.draw) return '';
      const zhT = p => p.extra.filter(e => e[0] !== '眼牌').reduce((a, e) => a + e[1], 0);
      const eyT = p => p.extra.filter(e => e[0] === '眼牌').reduce((a, e) => a + e[1], 0);
      if (s === r.w) { const p = r.pays.find(x => zhT(x)); return p ? `<small class="tn">牌 ${r.res.total}＋莊 ${zhT(p)}</small>` : `<small class="tn">牌 ${r.res.total}</small>`; }
      const p = r.pays.find(x => x.q === s); if (!p) return '';
      const parts = []; if (zhT(p)) parts.push(`含莊家 ${zhT(p)} 台`); if (eyT(p)) parts.push(p.eyeOnly ? '眼牌 1 台' : `含眼牌 ${eyT(p)} 台`);
      return parts.length ? `<small class="tn zh">${parts.join('，')}</small>` : '';
    };
    const rowW = s => {
      const n = (!r.draw && s === r.w) ? r.hand.length + r.flowers.length + 1 + r.melds.reduce((a, m) => a + m.tiles.length, 0) : G.players[s].hand.length + G.players[s].melds.reduce((a, m) => a + m.tiles.length, 0);
      const groups = (!r.draw && s === r.w) ? r.melds.length + 3 : G.players[s].melds.length + 1;
      const win = !r.draw && s === r.w;
      const fl = win ? r.flowers.length : 0;
      const area = (UI.sw || 1280) - 50 - 80 - 128 - 100 - 104 - 104 - 60 - 60 - groups * 6 - (win ? 12 : 0);
      // 胡牌的人手牌大一點（花牌縮小、胡的那張放大 1.25 倍），其他三家固定比胡牌的人小一號
      const wsz = Math.max(20, Math.min(50, Math.floor(area / (n - fl * .35 + .25))));
      if (win || r.draw) return win ? wsz : Math.max(20, Math.min(40, Math.floor(area / n)));
      return Math.max(20, Math.min(Math.floor(area / n), Math.round(rowW(r.w) * .92)));
    };
    const handOf = s => {
      if (!r.draw && s === r.w) {
        const rest = removeOne(r.hand, r.winTile);
        return `${r.flowers.length ? `<div class="meld fl" style="--w:${Math.round(rowW(s) * .65)}px">${r.flowers.map(f => tileHTML(f)).join('')}</div>` : ''}${r.melds.map(md => meldHTML(md, true)).join('')}<div class="meld">${rest.map(k => tileHTML(k)).join('')}</div>${r.winTile != null ? `<div class="meld wint" style="--w:${Math.round(rowW(s) * 1.25)}px">${tileHTML(r.winTile, 'hl')}</div>` : ''}`;
      }
      const pl = G.players[s];
      return `${pl.melds.map(md => meldHTML(md, true)).join('')}<div class="meld">${pl.hand.map(k => tileHTML(k)).join('')}</div>`;
    };
    let breakdown = '';
    if (!r.draw) {
      breakdown = (r.res.items.length ? r.res.items : [['屁胡', 0]]).map(([n, t]) => `<span class="chip">${esc(n)} <b>${t}台</b></span>`).join('');
      const ex = r.pays.filter(x => x.extra.some(e => e[0] !== '眼牌'));
      const eyes = r.pays.filter(x => x.extra.some(e => e[0] === '眼牌'));
      if (eyes.length) breakdown += `<span class="plus">＋</span>` + eyes.map(x => `<span class="chip eye">眼牌 <b>1台</b>（${esc(nameOf(x.q))}付）</span>`).join('');
      if (ex.length) {
        breakdown += `<span class="plus">＋</span>` + ex[0].extra.filter(e => e[0] !== '眼牌').map(([n, t]) => `<span class="chip zh">${esc(n)} <b>${t}台</b></span>`).join('');
      }
      if (r.pays.some(x => x.capped)) breakdown += `<span class="chip cap">封頂 ${G.cfg.cap}台</span>`;
    }
    const ready = s => { if (!w || w.kind !== 'ready' || !w.seats.includes(s)) return ''; if (w.ans[s]) return '<em class="ok">✓ 已同意</em>'; if (offSeats(w).includes(s)) return '<em class="off">斷線中，等待重連</em>'; if (MODE === 'solo') return ''; return '<em>等待中…</em>'; };
    rowsHTML = `<div class="rhead"><span></span><span style="grid-column:span 2">玩家</span><span></span><span>台數</span><span>得分</span><span>總分</span></div>` + order.map(s => {
      let badge = '';
      if (!r.draw) { if (s === r.w) badge = r.special ? `<div class="rbadge hu">${r.res.items[0][0].slice(0, 2)}</div>` : r.payer === null ? '<div class="rbadge hu">自摸</div>' : '<div class="rbadge hu">胡牌</div>'; else if (s === r.payer) badge = '<div class="rbadge fang">放槍</div>'; }
      return `<div class="rrow ${!r.draw && s === r.w ? 'winner' : ''} ${s === me ? 'mine' : ''}">${badge || '<div></div>'}<div class="rav">${faceHTML(s)}${s === G.S.dealer ? '<i class="rz">莊</i>' : ''}${hostTag(s)}</div>
        <div class="rname"><b>${esc(nameOf(s))}</b><small>${sub(s)}${s === me ? '　（你）' : ''}</small>${ready(s)}</div>
        <div class="rtiles">${!r.draw && s === r.w ? `<div class="rbd">${breakdown}</div>` : (s === G.S.dealer && G.S.lian > 0 ? `<div class="rbd"><span class="chip zh">連${G.S.lian}拉${G.S.lian}</span></div>` : '')}<div class="rhand" style="--w:${rowW(s)}px">${handOf(s)}</div></div>
        <div class="rnum ${r.draw ? '' : cls(tai[s])}">${r.draw ? '0' : sign(tai[s])}${taiNote(s)}</div><div class="rnum gold ${cls(delta[s])}">${sign(delta[s])}</div><div class="rnum tot ${cls(G.S.scores[s])}">${sign(G.S.scores[s])}</div></div>`;
    }).join('');
    const need = w && w.kind === 'ready' ? w.seats.length : 0, got = w && w.kind === 'ready' ? w.seats.filter(s => w.ans[s]).length : 0;
    const mine = myWait();
    const fin = isFinalHand();
    const cont = fin ? `<button class="rb gold" data-act="ready">總結算</button>`
      : mine ? `<button class="rb gold" data-act="ready">${need > 1 ? '同　意' : '繼　續'}</button>` : `<span class="rwait">${need > 1 ? `已同意 ${got}/${need}，等待其他玩家…` : '準備下一局…'}</span>`;
    const offR = offSeats(w);
    const subBtns = '';
    bottom = subBtns + `<button class="rb green" data-act="share">分　享</button><button class="rb orange" data-act="shot">保存截圖</button>${cont}<button class="rb orange" data-act="pool">牌　庫</button>${need > 1 && !fin ? `<span class="rnote">四家都同意才開下一局</span>` : ''}<a class="rlink" data-act="peek">查看桌面</a>`;
  }
  if (UI.peek && G.phase === 'result') { setH(rp, `<button class="rb gold peekback" data-act="unpeek">返回結算</button>`); rp.className = 'open peek'; return; }
  setH(rp, `<div class="rpanel ${tone}"><div class="rtitle"><b>${title}</b><small>${en}</small></div><div class="rtable">${rowsHTML}</div><div class="rbottom">${bottom}</div><div class="rmeta" style="${G.phase === 'over' ? 'display:none' : ''}">底 ${G.cfg.base}／每台 ${G.cfg.per}${G.cfg.cap ? '　' + G.cfg.cap + '台滿' : ''}　${G.phase === 'over' ? `共打 ${G.S.hands} 局` : `${W[roundWind()]}風${W[G.S.moves % 4]} 第${G.S.hands + 1}局`}</div></div>`);
  rp.className = 'open';
}
function showScreen(html) { const sc = $('screen'); setH(sc, html); sc.className = 'open'; }
function hideScreen() { $('screen').className = ''; }
function waitroomHTML() {
  const srv = !!(troom && troom.srv), host = MODE === 'host' || isOwner(), c = G.cfg, online = connectedKeys();
  const seatCard = (st, i) => {
    if (!st) return `<div class="wcard empty"><span class="wwind">${W[i]}</span><div class="wav emp">？</div><div class="winfo"><b>等待加入…</b><small>空位</small></div>${host && !srv && (i > 0 || G.server) ? `<button class="wbtn" data-act="addai" data-s="${i}">加電腦</button>` : ''}</div>`;
    const chs = [...(st.nick || '？')], ch = (chs.length > 1 && /^[阿小老大]$/.test(chs[0]) ? chs[chs.length - 1] : chs[0]) || '？';
    const me = st.key === myKey, isHost = st.key && (st.key === G.host || st.key === G.owner);
    const ready = srv ? (st.type === 'human' && !online.has(st.key) ? '<i class="wt">離線中</i>' : '') : (c.manual || G.server) && st.type === 'human' ? ((i === 0 && !G.server) || st.ready ? '<i class="wt ok">已準備</i>' : '<i class="wt">未準備</i>') : '';
    return `<div class="wcard ${me ? 'me' : ''}"><span class="wwind">${W[i]}</span>
      <div class="wav" style="background:linear-gradient(135deg,${SEATCOL[i]},#1b1b1b)">${picOk(st.pic) ? `<img class="pic" src="${esc(st.pic)}" alt="" referrerpolicy="no-referrer">` : st.type === 'ai' && aiPic(i) ? `<img class="pic" src="${aiPic(i)}" alt="">` : `<span>${esc(ch)}</span>`}</div>
      <div class="winfo"><b>${esc(st.nick)}</b><small>${st.type === 'ai' ? '<i class="wt ai">電腦</i>' : ''}${me ? '<i class="wt you">你</i>' : ''}${isHost && st.type === 'human' ? '<i class="wt host">房主</i>' : ''}${ready}</small></div>
      ${host && st.type === 'ai' ? `<button class="wbtn" data-act="rm" data-s="${i}">移除</button>` : ''}</div>`;
  };
  const humans = G.seats.filter(x => x && x.type === 'human').length;
  let main = '', note = '';
  if (srv) { const full = humans === 4; main = isOwner() ? (full ? '<button class="lbtn gold wgo" data-act="start">開始遊戲</button>' : `<button class="lbtn gold wgo" disabled>等待玩家（${humans}／4）</button>`) : `<div class="wwait">${full ? '四人到齊，等房主開始…' : `等待玩家（${humans}／4）`}</div>`; note = '四個人到齊才能開始，不會補電腦。切出畫面不會離座，按「離開房間」才會讓出位子。'; }
  else if (G.server && !host) { main = `<button class="lbtn gold wgo" data-act="lready">${UI.lready ? '取消準備' : '準　備'}</button>`; note = '人到齊後大家都按「準備」就開始，空位補電腦。'; }
  else if (host) {
    main = G.cfg.manual && G.seats.some((x, j) => j > 0 && x && x.type === 'human' && !x.ready) ? '<button class="lbtn gold wgo" disabled>等待大家準備…</button>' : '<button class="lbtn gold wgo" data-act="start">開始遊戲</button>';
    note = G.server ? '主機模式：坐下的玩家都按「準備」就會自動開始。' : '空位會自動補電腦。';
  } else { main = G.cfg.manual ? `<button class="lbtn gold wgo" data-act="lready">${UI.lready ? '取消準備' : '準　備'}</button>` : '<div class="wwait">等待房主開始遊戲…</div>'; }
  const rules = [`底 ${c.base}／台 ${c.per}`, `${c.rounds}圈`, c.south ? '南部（無花）' : '北部（有花）', c.cap ? c.cap + '台滿' : '無限台', c.lilgu ? '嚦咕嚦咕' : '', c.eye ? '眼牌' : '', c.forceWin ? '強制胡' : '', c.manual ? '手動準備' : ''].filter(Boolean).map(x => `<i>${x}</i>`).join('');
  return `<div class="lobby wroom">
  <div class="ltop"><div class="lbrand"><span class="lseal">麻</span><span>等待室</span></div>
    <button class="lsm" data-act="home">離開房間</button></div>
  <div class="wmain">
    <div class="wleft"><div class="wcode"><small>房號</small><b>${esc(G.code)}</b><button class="lbtn ghost wshare" data-act="sharecode">分享房號給朋友</button></div>
      <div class="wrules">${rules}</div><p class="wcount">已入座 <b>${humans}</b> 位玩家${G.seats.filter(x => x && x.type === 'ai').length ? `、${G.seats.filter(x => x && x.type === 'ai').length} 位電腦` : ''}</p></div>
    <div class="wright"><div class="wgrid">${G.seats.map(seatCard).join('')}</div>
      <div class="wbottom">${main}${note ? `<p class="wnote">${note}</p>` : ''}</div></div>
  </div></div>`;
}
function showHome(msg = '') {
  MODE = 'home'; G = null; UI.setup = null; UI.replay = null; $('rp').className = ''; $('rbar').className = '';
  const solo = lsGet(SOLO_KEY, null), canResume = solo && solo.phase !== 'over', hasRec = Object.keys(UI.rec).length > 0;
  const deco = [[31, -14, 5, 30], [32, 8, 13, 40], [27, -6, 88, 62], [9, 12, 93, 78], [33, -18, 3, 80], [4, 10, 91, 18]].map(([k, r, x, y]) => `<div class="ldeco" style="left:${x}%;top:${y}%;transform:rotate(${r}deg)">${tileHTML(k)}</div>`).join('');
  const nk = LINE.name || lsGet(NICK_KEY, ''), ch = [...(nk || '玩')].slice(-1)[0];
  showScreen(`<div class="lobby">${deco}
  <div class="ltop">
    <div class="lbrand"><span class="lseal">麻</span><span>${window.claude ? 'Claude' : '線上'}麻將館</span></div>
    ${LINE.ok ? `<div class="lnick" data-act="pairmenu"><span class="lface">${picOk(LINE.pic) ? `<img class="pic" src="${esc(LINE.pic)}" alt="" referrerpolicy="no-referrer">` : esc(ch)}</span><b class="lname">${esc(nk)}</b><i class="lline">LINE</i></div>` : `<label class="lnick"><span class="lface">${esc(ch)}</span><span class="lnl">暱稱</span><input id="nick" maxlength="10" value="${esc(nk)}" placeholder="輸入暱稱"></label>`}
  </div>
  <div class="ltitle"><div class="ltiles">${tileHTML(31)}${tileHTML(32)}${tileHTML(33)}</div><h1>台灣十六張麻將</h1><p>TAIWAN 16-TILE MAHJONG</p></div>
  ${msg ? `<p class="lwarn">${esc(msg)}</p>` : ''}
  ${UI.gate ? `<p class="lwarn lgate2">${UI.gate === 'pend' ? '已經用 LINE 通知房主，等房主同意後就能開房、進房（這個畫面會自動更新）。等待時可以先玩單機。' : '線上對戰暫未開放，歡迎先玩單機。'}</p>` : ''}
  <div class="lcards">
    <div class="lcard solo"><div class="lic">${tileHTML(0)}${tileHTML(9)}${tileHTML(18)}</div><h2>單機練習</h2><p>你 vs 三家電腦</p>
      ${canResume ? '<div class="ljoin"><button class="lbtn gold" style="flex:1" data-act="resume">繼續上局</button><button class="lbtn ghost" data-act="solo">新局</button></div>' : '<button class="lbtn gold" data-act="solo">開始遊戲</button>'}</div>
    <div class="lcard create"><div class="lic big">開</div><h2>創建房間</h2><p>開一桌，把房號傳給朋友</p>
      <button class="lbtn gold" data-act="create" ${room && !UI.gate ? '' : 'disabled'}>創建房間</button></div>
    <div class="lcard join"><div class="lic big">入</div><h2>加入房間</h2><p>輸入朋友給你的房號</p>
      <div class="ljoin"><input id="code" inputmode="numeric" maxlength="6" placeholder="6 位數房號"><button class="lbtn gold" data-act="join" ${room && !UI.gate ? '' : 'disabled'}>加入</button></div></div>
  </div>
  <div class="lbar">
    <button class="lsm" data-act="help">玩法說明</button>
    <button class="lsm" data-act="looks">外觀設定</button>
    <button class="lsm" data-act="stats">戰績排行</button>
    ${UI.isOwner ? '<button class="lsm" data-act="members">好友審核</button>' : ''}
    ${SRV.on && !isStandalone() ? `<button class="lsm" data-act="a2hs">加到主畫面</button>` : ''}
    <button class="lsm" data-act="replays">歷史紀錄</button>
  </div>
  <div id="tables"></div>
  <p class="lnote" id="onote">${room ? (window.claude ? '朋友要先能打開這個頁面（在 claude.ai 用「分享」邀請他們），再輸入同一個房號。' : '把這個網址傳給朋友，打開後輸入同一個房號就能一起玩，不用註冊帳號。') : (window.claude ? '正在連線… 若一直無法連線，請在 claude.ai 上打開這個頁面。' : '正在連線伺服器…')}</p>
  </div>`);
}
function setupHTML() {
  const c = UI.cfg, kind = UI.setup;
  const radio = (key, val, label) => `<button class="rd ${c[key] === val ? 'on' : ''}" data-act="set" data-k="${key}" data-v="${val}"><i></i>${label}</button>`;
  const check = (key, label) => key === 'lilgu' && c.south ? `<button class="ck off" data-act="tog" data-k="${key}" disabled style="opacity:.4;filter:grayscale(1)"><i></i>${label}</button>`   // 南部不玩嚦咕嚦咕
    : `<button class="ck ${c[key] ? 'on' : ''}" data-act="tog" data-k="${key}"><i></i>${label}</button>`;
  return `<div class="setup"><div class="stitle">${kind === 'solo' ? '單機設定' : '創建房間'}</div>
  <div class="srow"><span class="lab">底分：</span><div class="step"><button data-act="base-">‹</button><b>${c.base}</b><button data-act="base+">›</button></div>
  <span class="lab">台數：</span><div class="step"><button data-act="per-">‹</button><b>${c.per}</b><button data-act="per+">›</button></div></div>
  <div class="srow"><span class="lab">圈數：</span>${radio('rounds', 1, '1圈')}${radio('rounds', 2, '2圈')}${radio('rounds', 4, '4圈')}</div>
  <div class="srow"><span class="lab">玩法：</span>${check('lilgu', '嚦咕嚦咕')}${check('eye', '眼牌功能')}${check('forceWin', '強制胡牌')}</div>
  <div class="srow"><span class="lab">規則：</span>${radio('south', 0, '北部（有花）')}${radio('south', 1, '南部（無花）')}</div>
  <div class="srow"><span class="lab">封頂：</span>${radio('cap', 4, '4台滿')}${radio('cap', 8, '8台滿')}${radio('cap', 0, '無限台')}</div>
  ${kind === 'solo' ? `<div class="srow"><span class="lab">電腦：</span>${radio('ai', 1, '新手')}${radio('ai', 2, '普通')}${radio('ai', 3, '高手')}${check('coach', '練習提示')}</div>` : ''}
  <div class="sfoot">${kind !== 'create' ? '<span></span>' : check('manual', '手動準備開局')}<div><button class="sbtn alt" data-act="home">返回</button><button class="sbtn" data-act="confirm">確　定</button></div></div>
  <p class="snote">南部（無花）＝不打花牌（136 張），台數和北部相同（莊家、獨聽各 1 台，碰碰胡、混一色 4 台，清一色 8 台），只是沒有花的台；封頂只限牌型台數，莊家、連莊拉莊另外加。4圈＝一將。台數＝每台多少分。眼牌功能＝聽牌時可以報「眼牌」，看得到其他三家的牌，但之後不能換聽，別人胡牌時要多付胡牌者 1 台。強制胡牌＝能胡時自動胡。${kind === 'solo' ? '' : ('手動準備開局＝開局前每位玩家都要按「準備」，房主才能開始。') + '每局結束一律要四家都按「同意」才開下一局（托管的玩家自動同意；斷線的玩家會等他重新連線）。'}</p></div>`;
}
function showSetup(kind) { UI.setup = kind; UI.cfg = { ...DEF_CFG, ...lsGet(CFG_KEY, {}) }; showScreen(setupHTML()); }
function startSolo(cfg) {
  MODE = 'solo'; myKey = 'local'; G = null; UI.lastFx = 0; myAns = {};
  newMatch(cfg, [{ type: 'human', key: 'local', nick: cleanNick(LINE.name || lsGet(NICK_KEY, '') || '你'), pic: LINE.pic || undefined }, { type: 'ai', nick: '高進' }, { type: 'ai', nick: '綺夢' }, { type: 'ai', nick: '阿珍' }]);
  busyUntil = 0; hideScreen(); commit();
}


/* ---------- 聲音：牌聲用 WebAudio 合成，喊牌用語音 ---------- */
const SND = { on: true, ctx: null, voice: null, lastRiver: -1, lastDrawn: '', lastTurn: 0, lastTick: -1, lastRes: '' };
try { const v = localStorage.getItem('mj2_snd'); if (v !== null) SND.on = v === '1'; SND.rate = 1; SND.callTiles = true; SND.vib = localStorage.getItem('mj2_vib') !== '0'; SND.bgm = localStorage.getItem('mj2_bgm') === '1'; SND.lang = localStorage.getItem('mj2_lang') || 'zh'; SND.gender = localStorage.getItem('mj2_gender') || 'f'; } catch (e) { SND.rate = 1; SND.callTiles = true; }
const SPEAK_NUM = '一二三四五六七八九', SPEAK_HON = ['東風', '南風', '西風', '北風', '紅中', '青發', '白板'];
const speakTile = k => k < 27 ? SPEAK_NUM[k % 9] + '萬筒條'[Math.floor(k / 9)] : SPEAK_HON[k - 27] || '';
function audioUnlock() {
  try { if (!SND.ctx) SND.ctx = new (window.AudioContext || window.webkitAudioContext)(); if (SND.ctx.state === 'suspended') SND.ctx.resume().catch(() => { }); } catch (e) { }
  try { vpLoad(SND.gender); sfxLoad(); } catch (e) { }
  try { if (SND.bgm) bgmStart(); } catch (e) { }
  if (window.speechSynthesis && !SND.spoke) { SND.spoke = true; pickVoice(); try { const u = new SpeechSynthesisUtterance('開始'); u.lang = 'zh-TW'; if (SND.voice) u.voice = SND.voice; u.volume = 0.01; speechSynthesis.speak(u); } catch (e) { } }
}
function zhVoices() {
  // 同一個聲音常被列好幾次（不同來源、本機／網路版），名字相同的只留一個
  try { const seen = new Set(); return speechSynthesis.getVoices().filter(v => /^(zh|cmn|yue)/i.test(v.lang) || /Chinese|Mandarin|國語|中文|普通話|Mei-Jia|Meijia|Ting-Ting|Sin-ji/i.test(v.name)).filter(v => { const k = v.name.replace(/\s*\(.*?\)\s*/g, '').trim().toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }); } catch (e) { return []; }
}
function voiceScore(v) { let sc = 0; if (/TW|Taiwan|Mei-Jia|Meijia|臺灣|台灣/i.test(v.lang + v.name)) sc += 10; if (/Premium|Enhanced|加強|高品質|Neural|Natural|Online/i.test(v.name)) sc += 20; if (/HK/i.test(v.lang)) sc -= 3; return sc; }
// 男聲：手機裡有中文男聲就用（例如 Windows 的 Zhiwei、Edge 的 Yunxi），沒有就把女聲壓低音調模擬
function maleVoice() {
  try { const zh = zhVoices(); return zh.find(v => /Zhiwei|Yunxi|Yunjian|Yunyang|Yunhao|Yunjhe|YunJhe|Kangkang|Li-?mu|Lim(?:u)?\b|Yu-?shu|cmn-tw-x-ctd|cmn-cn-x-ccd|cmn-cn-x-ssa|\bmale|男/i.test(v.name) && !/female|女/i.test(v.name)) || null; } catch (e) { return null; }
}
// 台語：手機沒有內建台語語音，用國語念「台語發音的諧音」模擬
const TW_WORD = { '碰': '碰', '吃': '甲', '槓': '空', '胡了': '猴啊', '自摸': '組蹦', '補花': '補灰', '流局': '老局', '天聽': '天聽', '地聽': '地聽', '眼牌': '眼拜', '擲骰定莊': '摔骰仔', '八仙過海': '杯仙過海', '七搶一': '妻搶依', '聲音開啟': '聲音開啊',
  '東風': '當紅', '南風': '藍紅', '西風': '獅紅', '北風': '爸紅', '紅中': '昂中', '青發': '青花', '白板': '杯扮' };
const TW_NUM = { '一': '依', '二': '利', '三': '散', '四': '係', '五': '溝', '六': '辣', '七': '妻', '八': '杯', '九': '狗' }, TW_SUIT = { '萬': '慢', '筒': '糖', '條': '條' };
function toTW(t) {
  return t.split(/([，,、 ])/).map(w => {
    if (TW_WORD[w]) return TW_WORD[w];
    const mm = /^([一二三四五六七八九])([萬筒條])$/.exec(w); if (mm) return TW_NUM[mm[1]] + TW_SUIT[mm[2]];
    const lm = /^連(.+)拉(.+)$/.exec(w); if (lm) return '連' + lm[1] + '拉' + lm[2];
    return w;
  }).join('');
}
// 喊牌語音：台灣華語 AI 語音模型 PrimeTTS（Apache-2.0）事先念好的錄音，每句都用正確的台灣注音和聲調餵給模型
// 四種聲音：欣然（女）、小晴（女，PrimeTTS v1 小模型、音調調高一點）、安辰（男）、柏文（男）；一個聲音一個檔案，裡面依序是 VP_T 這些句子
const VP_T = ["碰", "吃", "槓", "胡了", "自摸", "補花", "流局", "天聽", "地聽", "眼牌", "擲骰定莊", "八仙過海", "七搶一", "聲音開啟", "東風", "南風", "西風", "北風", "紅中", "青發", "白板", "快點啦", "等我一下", "好牌", "又放槍了", "運氣真好", "我要胡了喔", "不好意思", "謝謝大家", "暗槓", "加槓", "槓上開花", "海底撈月", "聽牌", "一炮雙響", "連一拉一", "連二拉二", "連三拉三", "連四拉四", "連五拉五", "連六拉六", "連七拉七", "連八拉八", "連九拉九", "連十拉十", "一萬", "一筒", "一條", "二萬", "二筒", "二條", "三萬", "三筒", "三條", "四萬", "四筒", "四條", "五萬", "五筒", "五條", "六萬", "六筒", "六條", "七萬", "七筒", "七條", "八萬", "八筒", "八條", "九萬", "九筒", "九條", "牌好爛喔", "穩了穩了", "手氣好背", "你在聽什麼", "別放槍喔", "再來一將", "大牌來了", "恭喜恭喜"];
const VP = { f: { file: '/voice/zh-f.mp3?v=1d0f6599', name: '欣然（女）', off: [[0.15,0.299],[0.589,0.285],[1.015,0.295],[1.45,0.296],[1.886,0.382],[2.408,0.471],[3.019,0.601],[3.76,0.606],[4.505,0.483],[5.128,0.498],[5.766,0.94],[6.846,0.875],[7.861,0.691],[8.693,0.886],[9.719,0.58],[10.439,0.545],[11.125,0.511],[11.776,0.525],[12.441,0.567],[13.148,0.536],[13.824,0.39],[14.354,0.652],[15.146,0.648],[15.934,0.484],[16.558,0.86],[17.558,0.878],[18.576,0.797],[19.513,0.787],[20.44,0.891],[21.471,0.481],[22.092,0.533],[22.765,1.05],[23.956,0.819],[24.914,0.602],[25.657,0.949],[26.746,0.722],[27.608,0.802],[28.55,1.025],[29.715,0.996],[30.851,0.74],[31.731,0.968],[32.839,0.957],[33.936,0.922],[34.999,0.978],[36.117,0.932],[37.189,0.346],[37.675,0.453],[38.268,0.514],[38.922,0.413],[39.475,0.479],[40.095,0.465],[40.7,0.446],[41.286,0.486],[41.911,0.558],[42.61,0.467],[43.217,0.515],[43.872,0.533],[44.545,0.369],[45.054,0.47],[45.664,0.491],[46.296,0.436],[46.871,0.53],[47.541,0.556],[48.237,0.461],[48.838,0.544],[49.522,0.543],[50.205,0.453],[50.798,0.506],[51.444,0.513],[52.097,0.484],[52.721,0.542],[53.403,0.592],[54.136,0.748],[55.023,0.649],[55.812,0.826],[56.778,1.026],[57.943,0.868],[58.951,0.812],[59.903,0.775],[60.818,0.92]] }, m1: { file: '/voice/zh-m1.mp3?v=dfa92a48', name: '安辰（男）', off: [[0.15,0.25],[0.54,0.278],[0.958,0.296],[1.394,0.337],[1.871,0.405],[2.416,0.472],[3.028,0.602],[3.77,0.548],[4.458,0.506],[5.104,0.524],[5.769,0.95],[6.858,0.886],[7.885,0.697],[8.722,0.848],[9.709,0.557],[10.406,0.565],[11.111,0.53],[11.781,0.541],[12.462,0.555],[13.157,0.581],[13.878,0.399],[14.417,0.66],[15.217,0.666],[16.023,0.468],[16.631,0.939],[17.71,0.906],[18.757,0.809],[19.705,0.801],[20.647,0.931],[21.718,0.457],[22.315,0.529],[22.984,0.999],[24.123,0.77],[25.033,0.596],[25.769,0.942],[26.851,0.725],[27.716,0.864],[28.719,1.057],[29.916,1.003],[31.059,0.772],[31.971,0.999],[33.11,0.953],[34.204,1.011],[35.354,1.008],[36.503,0.903],[37.546,0.386],[38.072,0.483],[38.695,0.488],[39.323,0.358],[39.821,0.496],[40.456,0.436],[41.032,0.506],[41.679,0.63],[42.449,0.639],[43.228,0.48],[43.848,0.551],[44.539,0.525],[45.204,0.347],[45.691,0.516],[46.347,0.489],[46.976,0.494],[47.609,0.555],[48.305,0.551],[48.996,0.493],[49.629,0.539],[50.308,0.564],[51.012,0.439],[51.59,0.51],[52.24,0.528],[52.908,0.505],[53.553,0.57],[54.263,0.587],[54.989,0.704],[55.833,0.696],[56.669,0.85],[57.659,1.098],[58.897,0.928],[59.965,0.807],[60.912,0.787],[61.839,0.886]] }, f2: { file: '/voice/zh-f2.mp3?v=72525743', name: '小晴（女）', off: [[0.15,0.391],[0.681,0.468],[1.289,0.639],[2.068,0.506],[2.714,0.515],[3.37,0.586],[4.095,0.642],[4.878,0.668],[5.685,0.615],[6.44,0.66],[7.24,1.061],[8.441,1.169],[9.75,0.776],[10.666,1.083],[11.889,0.614],[12.643,0.632],[13.416,0.654],[14.209,0.641],[14.99,0.588],[15.719,0.637],[16.496,0.557],[17.193,0.83],[18.163,0.976],[19.278,0.654],[20.072,1.104],[21.317,1.177],[22.634,1.179],[23.952,1.022],[25.114,1.03],[26.284,0.626],[27.05,0.583],[27.773,1.144],[29.057,1.07],[30.267,0.627],[31.035,1.167],[32.342,1.021],[33.503,0.993],[34.636,1.163],[35.939,1.116],[37.195,1.05],[38.385,1.007],[39.532,1.109],[40.781,1.022],[41.943,1.154],[43.237,1.143],[44.52,0.596],[45.256,0.612],[46.008,0.609],[46.757,0.626],[47.523,0.638],[48.301,0.618],[49.059,0.559],[49.759,0.606],[50.504,0.58],[51.224,0.637],[52.001,0.667],[52.808,0.676],[53.625,0.571],[54.336,0.621],[55.097,0.614],[55.851,0.59],[56.582,0.653],[57.374,0.629],[58.143,0.548],[58.831,0.602],[59.573,0.633],[60.347,0.58],[61.066,0.651],[61.858,0.654],[62.652,0.528],[63.32,0.643],[64.103,0.656],[64.9,1.125],[66.165,0.954],[67.259,1.053],[68.453,1.21],[69.803,1.118],[71.061,1.041],[72.243,1.092],[73.475,1.159]] }, m2: { file: '/voice/zh-m2.mp3?v=32c8f622', name: '柏文（男）', off: [[0.15,0.26],[0.55,0.247],[0.937,0.292],[1.369,0.33],[1.839,0.345],[2.324,0.418],[2.882,0.621],[3.643,0.712],[4.496,0.446],[5.081,0.425],[5.646,0.841],[6.627,0.83],[7.597,0.672],[8.409,0.738],[9.286,0.537],[9.964,0.53],[10.633,0.467],[11.241,0.493],[11.873,0.532],[12.545,0.558],[13.243,0.399],[13.782,0.587],[14.509,0.594],[15.243,0.405],[15.788,0.844],[16.772,0.98],[17.892,0.748],[18.779,0.738],[19.657,0.838],[20.636,0.433],[21.209,0.468],[21.817,0.952],[22.909,0.751],[23.799,0.522],[24.461,0.836],[25.437,0.683],[26.26,0.806],[27.206,0.948],[28.294,0.935],[29.369,0.678],[30.187,0.909],[31.236,1.019],[32.395,1.026],[33.561,0.894],[34.595,0.968],[35.703,0.351],[36.193,0.399],[36.733,0.581],[37.454,0.487],[38.082,0.415],[38.637,0.424],[39.201,0.396],[39.737,0.429],[40.306,0.551],[40.998,0.312],[41.45,0.364],[41.954,0.412],[42.506,0.302],[42.948,0.431],[43.519,0.474],[44.133,0.412],[44.685,0.475],[45.3,0.662],[46.102,0.448],[46.69,0.486],[47.316,0.535],[47.991,0.367],[48.499,0.439],[49.078,0.498],[49.715,0.454],[50.309,0.489],[50.938,0.527],[51.605,0.654],[52.398,0.632],[53.17,0.784],[54.094,0.944],[55.177,0.923],[56.24,0.734],[57.114,0.784],[58.037,0.816]] }, m3: { file: '/voice/zh-m3.mp3?v=c67704e8', name: '志明（男）', off: [[0.15,0.4],[0.69,0.395],[1.225,0.338],[1.702,0.469],[2.312,0.53],[2.982,0.509],[3.631,0.616],[4.387,0.649],[5.176,0.548],[5.864,0.639],[6.643,1.138],[7.921,1.193],[9.254,0.836],[10.229,1.196],[11.565,0.568],[12.273,0.603],[13.016,0.582],[13.739,0.588],[14.467,0.548],[15.155,0.594],[15.888,0.573],[16.602,0.878],[17.62,1.018],[18.778,0.589],[19.507,1.168],[20.815,1.189],[22.144,1.179],[23.464,0.973],[24.577,1.05],[25.766,0.61],[26.516,0.602],[27.257,1.194],[28.591,1.057],[29.788,0.642],[30.57,1.215],[31.925,1.013],[33.078,1.009],[34.227,1.176],[35.543,1.145],[36.828,1.095],[38.063,1.027],[39.23,1.129],[40.499,1.035],[41.674,1.11],[42.924,1.178],[44.242,0.542],[44.924,0.588],[45.652,0.611],[46.403,0.603],[47.146,0.613],[47.899,0.631],[48.67,0.548],[49.358,0.62],[50.118,0.626],[50.884,0.548],[51.572,0.614],[52.326,0.572],[53.038,0.52],[53.698,0.585],[54.423,0.585],[55.148,0.594],[55.882,0.619],[56.641,0.636],[57.417,0.561],[58.118,0.615],[58.873,0.609],[59.623,0.524],[60.286,0.587],[61.013,0.589],[61.742,0.561],[62.443,0.632],[63.214,0.61],[63.964,1.096],[65.2,1.035],[66.375,1.082],[67.597,1.177],[68.914,1.077],[70.131,1.053],[71.324,1.105],[72.569,1.128]] }, m4: { file: '/voice/zh-m4.mp3?v=76ebe4c2', name: '家豪（男）', off: [[0.15,0.404],[0.694,0.448],[1.282,0.374],[1.795,0.542],[2.478,0.611],[3.228,0.592],[3.961,0.666],[4.767,0.712],[5.619,0.606],[6.365,0.735],[7.24,1.146],[8.526,1.287],[9.953,0.839],[10.932,1.221],[12.293,0.606],[13.039,0.656],[13.835,0.616],[14.591,0.635],[15.366,0.601],[16.107,0.616],[16.863,0.619],[17.622,0.886],[18.648,1.01],[19.799,0.659],[20.598,1.166],[21.904,1.249],[23.293,1.212],[24.645,1.139],[25.924,1.085],[27.149,0.652],[27.942,0.629],[28.71,1.226],[30.077,1.064],[31.28,0.695],[32.115,1.277],[33.532,1.115],[34.787,1.082],[36.009,1.189],[37.338,1.155],[38.633,1.177],[39.95,1.152],[41.243,1.169],[42.551,1.075],[43.767,1.224],[45.131,1.203],[46.474,0.624],[47.237,0.649],[48.027,0.665],[48.832,0.652],[49.624,0.695],[50.459,0.696],[51.295,0.655],[52.09,0.709],[52.939,0.698],[53.777,0.641],[54.558,0.647],[55.345,0.678],[56.163,0.627],[56.93,0.655],[57.725,0.675],[58.54,0.65],[59.329,0.706],[60.175,0.724],[61.039,0.598],[61.777,0.63],[62.546,0.628],[63.315,0.609],[64.064,0.636],[64.84,0.677],[65.657,0.609],[66.405,0.637],[67.182,0.676],[67.999,1.168],[69.307,1.033],[70.48,1.179],[71.799,1.212],[73.151,1.191],[74.482,1.084],[75.706,1.113],[76.958,1.205]] } };
const VPS = { buf: {}, loading: {}, srcs: [] };
const vpId = g => VP[g] ? g : g === 'm' ? 'm1' : g === 'd2' ? 'm3' : null;   // 舊設定「男生」＝安辰；舊的手機男聲＝志明
// 賭神台詞包（2026-12-08）：每個聲音另外一個小檔 voice/zh-<聲音>-q.mp3，講到台詞才下載；還沒做好或還沒下載完就先用手機語音
const VP_Q = ["人品好", "牌品自然就會好", "越爛的牌", "越要用心打", "發脾氣是沒有用的", "爛牌有爛牌的打法", "愈爛的牌愈要用心打", "只是打麻將而已", "不用賭身家", "打牌哪有不輸的", "輸了再贏回來就是了", "這是五筒扮四筒", "你該不會是海底撈月十三么吧", "好欸", "好運還沒跑", "我要替我兒子報仇", "我要替我婆婆報仇", "婆婆", "妳剛才就已經來過了", "我剛才來過了嗎", "那我有沒有報仇啊", "如果妳沒有報仇", "妳媳婦就不會幫妳報仇了啊", "那我媳婦有沒有幫我報仇啊", "保安", "可以讓人這樣打了又打", "打了又打的嗎", "我這個人最講道理的", "你們不跟我講道理", "我就跟你們講物理", "贏要衝", "輸要縮", "你明知輸定了還跟我賭", "所以說每個賭徒都有他們的藉口", "我這裡有一張瑞士銀行的本票", "跟我賭", "是你的不幸", "年輕人終究是年輕人", "太衝動了", "小賭可以養家糊口", "大賭可以創業致富", "高義", "你他媽雜碎", "公海到了沒", "不行", "我笑得好難看的", "賭神怎麼還不變超級賽亞人", "要殺我", "沒那麼容易", "我已經買了三千萬美金的人壽保險", "他好像永遠對著你笑", "笑得你心裡發寒", "龍五的手上只要有槍", "誰都沒有辦法殺他的", "同花打不打得過Full house", "那除非你爸變成了兔子", "我老爸不只變成了兔子", "還跟你老媽結婚生子", "所以才生下你這個獨眼龍的兒子", "抄下我的聯絡電話是香港3345678", "十點鐘以後不要打來", "因為我睡啦", "這裡有張A士", "只要我輕輕一搓", "就立刻變成一張皺了的A士", "投降輸一半", "我要驗牌", "今晚打老虎", "小弟三歲到澳門", "四歲進葡京", "五歲賭到變成精", "六歲學人不正經", "怎知七歲就輸得亮晶晶", "今年二十七歲還是無事一身輕"];
const VPQ = {   // 聲音代號 → { file, off }：tools/audio/build_q.py 產生，順序照 VP_Q
  f: { file: '/voice/zh-f-q.mp3?v=aee70621', off: [[0.15,0.643],[0.933,1.581],[2.654,0.87],[3.664,1.054],[4.859,1.544],[6.543,1.63],[8.313,1.7],[10.153,1.362],[11.654,1.105],[12.9,1.483],[14.522,1.826],[16.488,1.517],[18.146,2.663],[20.949,0.34],[21.429,1.094],[22.663,1.611],[24.414,1.778],[26.332,0.413],[26.885,1.693],[28.719,1.362],[30.221,1.21],[31.571,1.352],[33.062,2.23],[35.432,1.967],[37.539,0.391],[38.069,1.936],[40.145,1.195],[41.481,1.661],[43.282,1.452],[44.873,1.445],[46.458,0.708],[47.306,0.678],[48.124,1.983],[50.247,2.691],[53.078,2.423],[55.641,0.49],[56.271,0.967],[57.378,2.171],[59.689,0.866],[60.695,1.69],[62.525,1.714],[64.379,0.396],[64.915,1.032],[66.087,1.14],[67.367,0.497],[68.004,1.356],[69.5,2.546],[72.186,0.66],[72.986,0.919],[74.044,3.014],[77.198,1.926],[79.265,1.391],[80.796,1.976],[82.912,1.659],[84.711,2.402],[87.253,2.156],[89.549,2.076],[91.765,1.766],[93.672,2.615],[96.427,4.106],[100.674,1.74],[102.553,0.949],[103.643,1.247],[105.03,1.488],[106.658,2.484],[109.282,1.113],[110.535,0.809],[111.484,1.121],[112.745,1.489],[114.374,1.276],[115.791,1.61],[117.541,1.637],[119.318,2.241],[121.7,2.836]] },
  f2: { file: '/voice/zh-f2-q.mp3?v=a17d5b4e', off: [[0.15,0.938],[1.228,1.719],[3.088,1.052],[4.279,1.274],[5.693,1.786],[7.619,1.841],[9.6,1.964],[11.704,1.626],[13.47,1.234],[14.844,1.591],[16.574,1.951],[18.665,1.754],[20.559,2.919],[23.618,0.631],[24.39,1.262],[25.792,1.851],[27.782,1.848],[29.77,0.639],[30.549,1.914],[32.603,1.54],[34.284,1.76],[36.183,1.641],[37.965,2.588],[40.693,2.428],[43.261,0.549],[43.949,2.053],[46.142,1.239],[47.521,1.939],[49.601,1.744],[51.485,1.739],[53.363,0.822],[54.325,0.735],[55.2,2.187],[57.527,2.935],[60.602,2.727],[63.47,0.76],[64.37,1.205],[65.715,2.127],[67.982,1.072],[69.194,1.968],[71.302,1.904],[73.347,0.552],[74.039,1.208],[75.387,1.251],[76.778,0.573],[77.492,1.683],[79.315,2.629],[82.084,0.821],[83.045,1.209],[84.394,3.09],[87.624,1.881],[89.645,1.618],[91.403,2.092],[93.635,2.012],[95.788,2.208],[98.136,2.295],[100.57,2.192],[102.903,2.108],[105.151,2.927],[108.218,4.004],[112.361,1.971],[114.473,1.202],[115.815,1.401],[117.357,1.597],[119.094,2.693],[121.927,1.321],[123.387,1.03],[124.558,1.3],[125.998,1.674],[127.812,1.261],[129.212,1.72],[131.072,1.66],[132.872,2.254],[135.266,2.953]] },
  m1: { file: '/voice/zh-m1-q.mp3?v=b275ce83', off: [[0.15,0.709],[0.999,1.677],[2.817,0.862],[3.819,1.052],[5.01,1.61],[6.76,1.686],[8.586,1.743],[10.469,1.398],[12.007,1.095],[13.242,1.557],[14.939,1.871],[16.95,1.555],[18.645,2.767],[21.552,0.356],[22.047,1.1],[23.287,1.753],[25.18,1.903],[27.224,0.385],[27.749,1.784],[29.673,1.435],[31.247,1.344],[32.731,1.392],[34.263,2.285],[36.688,2.216],[39.043,0.39],[39.573,1.928],[41.641,1.16],[42.941,1.738],[44.82,1.471],[46.431,1.639],[48.209,0.718],[49.068,0.721],[49.928,2.191],[52.259,2.935],[55.335,2.557],[58.032,0.524],[58.697,1.021],[59.857,2.358],[62.355,0.863],[63.358,1.733],[65.23,1.895],[67.265,0.392],[67.797,1.099],[69.036,1.132],[70.308,0.465],[70.913,1.304],[72.358,2.704],[75.202,0.663],[76.005,1.074],[77.22,3.159],[80.518,2.006],[82.664,1.466],[84.27,2.072],[86.481,1.709],[88.33,2.424],[90.894,2.318],[93.352,2.279],[95.771,1.923],[97.834,2.748],[100.722,4.457],[105.32,1.781],[107.24,1.062],[108.443,1.43],[110.013,1.571],[111.724,2.705],[114.569,1.104],[115.813,0.839],[116.792,1.141],[118.073,1.474],[119.688,1.359],[121.187,1.651],[122.978,1.714],[124.831,2.468],[127.439,2.938]] },
  m2: { file: '/voice/zh-m2-q.mp3?v=6f56b095', off: [[0.15,0.771],[1.061,1.478],[2.68,0.805],[3.624,0.934],[4.699,1.478],[6.317,1.594],[8.051,1.607],[9.797,1.217],[11.155,1.002],[12.296,1.407],[13.843,1.677],[15.66,1.394],[17.194,2.531],[19.865,0.307],[20.312,1.018],[21.47,1.55],[23.16,1.666],[24.966,0.392],[25.498,1.629],[27.267,1.222],[28.629,1.12],[29.89,1.306],[31.336,2.11],[33.585,1.921],[35.646,0.368],[36.155,1.727],[38.021,1.075],[39.236,1.54],[40.916,1.324],[42.38,1.431],[43.951,0.67],[44.761,0.747],[45.648,1.979],[47.767,2.628],[50.535,2.342],[53.017,0.466],[53.624,0.963],[54.727,2.109],[56.976,0.823],[57.939,1.575],[59.654,1.649],[61.443,0.401],[61.984,0.975],[63.099,1.008],[64.246,0.44],[64.826,1.254],[66.221,2.369],[68.73,0.607],[69.477,0.893],[70.51,2.919],[73.569,1.808],[75.516,1.294],[76.95,1.86],[78.95,1.49],[80.581,2.26],[82.98,1.957],[85.078,1.911],[87.128,1.711],[88.98,2.482],[91.602,3.957],[95.699,1.599],[97.438,0.914],[98.492,1.289],[99.92,1.449],[101.509,2.434],[104.083,1.041],[105.264,0.771],[106.176,1.049],[107.364,1.334],[108.838,1.163],[110.141,1.514],[111.795,1.541],[113.476,2.151],[115.767,2.682]] },
  m3: { file: '/voice/zh-m3-q.mp3?v=4b528c20', off: [[0.15,0.939],[1.229,1.796],[3.165,1.142],[4.447,1.338],[5.925,1.881],[7.946,1.859],[9.945,2.004],[12.089,1.662],[13.891,1.229],[15.26,1.673],[17.073,1.979],[19.192,1.861],[21.192,2.939],[24.272,0.56],[24.972,1.318],[26.429,1.879],[28.448,1.901],[30.489,0.64],[31.269,1.921],[33.33,1.579],[35.049,1.686],[36.874,1.674],[38.689,2.542],[41.371,2.454],[43.965,0.525],[44.63,1.944],[46.714,1.262],[48.116,2.008],[50.264,1.738],[52.142,1.739],[54.021,0.853],[55.014,0.835],[55.988,2.053],[58.181,3.005],[61.326,2.848],[64.314,0.799],[65.253,1.191],[66.584,2.179],[68.903,1.1],[70.143,1.994],[72.277,1.97],[74.386,0.559],[75.086,1.268],[76.494,1.306],[77.939,0.575],[78.655,1.765],[80.559,2.668],[83.368,0.89],[84.397,1.219],[85.756,3.219],[89.115,1.951],[91.206,1.692],[93.038,1.998],[95.177,1.981],[97.298,2.193],[99.631,2.251],[102.022,2.199],[104.361,2.077],[106.578,3.126],[109.844,3.97],[113.954,1.964],[116.058,1.272],[117.47,1.508],[119.118,1.63],[120.888,2.756],[123.784,1.322],[125.246,1.076],[126.462,1.333],[127.935,1.772],[129.847,1.284],[131.271,1.761],[133.173,1.783],[135.096,2.346],[137.582,3.023]] },
  m4: { file: '/voice/zh-m4-q.mp3?v=cb7b6bf9', off: [[0.15,1.038],[1.328,2.145],[3.613,1.162],[4.915,1.397],[6.452,2.152],[8.744,2.22],[11.104,2.451],[13.695,1.805],[15.64,1.306],[17.086,1.888],[19.114,2.397],[21.651,2.022],[23.813,3.277],[27.229,0.633],[28.002,1.438],[29.58,2.155],[31.876,2.17],[34.186,0.711],[35.036,2.288],[37.464,1.828],[39.432,1.859],[41.431,1.798],[43.369,2.869],[46.378,2.931],[49.45,0.54],[50.13,2.333],[52.603,1.37],[54.113,2.308],[56.561,1.997],[58.698,2.132],[60.97,0.95],[62.06,0.871],[63.071,2.482],[65.693,3.485],[69.317,3.339],[72.797,0.813],[73.75,1.166],[75.055,2.436],[77.631,1.172],[78.943,2.281],[81.364,2.174],[83.678,0.577],[84.395,1.352],[85.887,1.332],[87.359,0.612],[88.111,1.859],[90.11,3.183],[93.433,1.012],[94.585,1.232],[95.958,3.742],[99.84,2.491],[102.471,1.873],[104.484,2.462],[107.086,2.274],[109.5,2.62],[112.26,2.658],[115.058,2.576],[117.774,2.434],[120.348,3.59],[124.078,4.408],[128.627,2.415],[131.182,1.327],[132.649,1.568],[134.357,1.817],[136.314,3.074],[139.528,1.476],[141.143,1.133],[142.416,1.394],[143.951,2.031],[146.122,1.396],[147.657,2.005],[149.802,2.143],[152.084,2.823],[155.047,3.476]] }
};
function vpLoadQ(id) {
  const c = SND.ctx, k = id + ':q'; if (!c || !VPQ[id] || VPS.buf[k] || VPS.loading[k]) return;
  VPS.loading[k] = true;
  fetch(VPQ[id].file).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(b => new Promise((ok, no) => c.decodeAudioData(b, ok, no))).then(buf => { VPS.buf[k] = buf; }).catch(() => { }).finally(() => { VPS.loading[k] = false; });
}
function vpLoad(g) {
  const id = vpId(g), c = SND.ctx; if (!id || !c || VPS.buf[id] || VPS.loading[id]) return;
  VPS.loading[id] = true;
  fetch(VP[id].file).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(b => new Promise((ok, no) => c.decodeAudioData(b, ok, no))).then(buf => { VPS.buf[id] = buf; }).catch(() => { }).finally(() => { VPS.loading[id] = false; });
}
// 這一家用哪個聲音：自己＝自己選的；別人＝他在聲音設定選的（伺服器轉給大家）；電腦玩家＝自動分配不同的聲音
function voiceOf(seat) {
  const mine = SND.gender || 'f', me = mySeat();
  if (seat == null || seat < 0 || seat === me || !G || !G.seats) return mine;
  const st = G.seats[seat];
  if (st && st.type === 'ai') { const pool = ['f', 'f2', 'm1', 'm2', 'm3', 'm4'].filter(v => v !== vpId(mine)); const ai = G.seats.map((x, i) => x && x.type === 'ai' ? i : -1).filter(i => i >= 0); const v = pool[ai.indexOf(seat) % pool.length] || 'm1'; vpLoad(v); return v; }
  const key = st && st.key; if (!key) return mine;
  const map = UI.vcMap || (UI.vcMap = {});
  try { const pp = troom && troom.peers().find(x => x.by === key && !x.isMe); if (pp && pp.presence && pp.presence.vc) map[key] = pp.presence.vc; } catch (e) { }
  const v = map[key];
  if (v) { if (v === 'dev') return 'd1'; vpLoad(v); return v; }
  return mine;   // 對方用手機語音、或還不知道：用自己的設定
}
function sayPack(t, g) {
  const id = vpId(g), c = actx(), B = id && VPS.buf[id]; if (!c || !B) return false;
  const parts = t.split(/[，,、。？?！!～]/).map(x => x.trim()).filter(Boolean);
  let wq = false;
  const idx = parts.map(x => { const i = VP_T.indexOf(x); if (i >= 0) return [B, VP[id].off[i]]; const j = VP_Q.indexOf(x); if (j < 0 || !VPQ[id]) return null; const QB = VPS.buf[id + ':q']; if (!QB) { vpLoadQ(id); wq = true; return 0; } return [QB, VPQ[id].off[j]]; });
  if (!idx.length || idx.some(x => x === null)) return false;
  if (wq) return 'q';   // 只差台詞包還沒下載好：等它（不要先用手機語音念）
  for (const x of VPS.srcs) try { x.stop(); } catch (e) { }
  VPS.srcs = []; let at = c.currentTime + .02;
  for (const [BB, od] of idx) { const [o, d] = od; const x = c.createBufferSource(); x.buffer = BB; const gn = c.createGain(); gn.gain.value = 1.1; x.connect(gn); gn.connect(c.destination); x.start(at, o, d); VPS.srcs.push(x); at += d + .04; }
  return true;
}
function pickVoice() {
  try {
    const all = speechSynthesis.getVoices(); SND.nVoices = all.length;
    const zh = zhVoices(); let saved = ''; try { saved = localStorage.getItem('mj2_voice') || ''; } catch (e) { }
    SND.voice = zh.find(v => v.name === saved) || zh.slice().sort((a, b) => voiceScore(b) - voiceScore(a))[0] || null;
  } catch (e) { }
}
if (!HEADLESS && window.speechSynthesis) { try { speechSynthesis.onvoiceschanged = pickVoice; pickVoice(); } catch (e) { } }
// 省電：20 秒沒有任何聲音（也沒開背景音樂）就讓手機的音效晶片休息；下一個聲音要播時再叫醒（iPhone 一直開著音效會比較耗電）
const actx = () => {
  if (!SND.on || UI.server || !SND.ctx) return null;
  const c = SND.ctx; SND.used = Date.now();
  if (c.state === 'running') return c;
  if (SND.napped && c.state === 'suspended') { SND.napped = false; c.resume().catch(() => { }); return c; }
  return null;
};
if (!HEADLESS) {
  setInterval(() => { const c = SND.ctx; if (c && c.state === 'running' && !(typeof BGM !== 'undefined' && BGM.on) && Date.now() - (SND.used || 0) > 20000) { SND.napped = true; c.suspend().catch(() => { }); } }, 5000);
  addEventListener('pointerdown', () => { const c = SND.ctx; SND.used = Date.now(); if (c && SND.napped && c.state === 'suspended') { SND.napped = false; c.resume().catch(() => { }); } }, { capture: true, passive: true });
}
// 音效：預先用物理模型算好的真實牌聲（打牌落桌、碰槓拍桌、摸牌、理牌、洗牌、骰子、胡牌鐘聲…），放在 /sfx.mp3
// 每種有幾個變化版本隨機挑，播放速度也微調，不會像同一聲重複；還沒載入完成時用舊的合成聲代替
const SFX = { buf: null, loading: false, off: {"discard":[[0.0,0.22],[0.34,0.22],[0.68,0.22],[1.02,0.22],[1.36,0.22]],"slam":[[1.7,0.42],[2.24,0.42],[2.78,0.42]],"click":[[3.32,0.08],[3.52,0.08],[3.72,0.08],[3.92,0.08]],"draw":[[4.12,0.2],[4.44,0.2],[4.76,0.2]],"meld":[[5.08,0.3],[5.5,0.3]],"shuffle":[[5.92,1.6]],"dice":[[7.64,0.9],[8.66,0.9]],"win":[[9.68,1.8]],"bigwin":[[11.6,2.4]],"turn":[[14.12,0.4]],"tap":[[14.64,0.05],[14.81,0.05]],"flower":[[14.98,0.9]],"splat":[[16.0,0.5]],"boom":[[16.62,1.4]],"slap":[[18.14,0.35]],"egg":[[18.61,0.6]],"clink":[[19.33,1.3]],"fire":[[20.75,1.6]],"coins":[[22.47,0.9]]} };
function sfxLoad() {
  const c = SND.ctx; if (SFX.buf || SFX.loading || !c) return;
  SFX.loading = true;
  fetch('/sfx.mp3?v=4d26fd1c').then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(b => new Promise((ok, no) => c.decodeAudioData(b, ok, no))).then(buf => { SFX.buf = buf; }).catch(() => { }).finally(() => { SFX.loading = false; });
}
function sfx(name, vol = 1, rate = 1) {
  const c = actx(); if (!c) return true;   // 沒開聲音：當作已處理，不要再播合成聲
  const v = SFX.buf && SFX.off[name]; if (!v) { sfxLoad(); return false; }
  try {
    const [o, d] = v[Math.floor(Math.random() * v.length)];
    const src = c.createBufferSource(); src.buffer = SFX.buf; src.playbackRate.value = rate * (.97 + Math.random() * .06);
    const g = c.createGain(); g.gain.value = vol; src.connect(g); g.connect(c.destination); src.start(c.currentTime, o, d + .02);
    return true;
  } catch (e) { return false; }
}
function say(t, gv) {
  if (!SND.on || UI.server) return;
  if (t === SND.lastT && Date.now() - SND.lastAt < 1200) return; SND.lastT = t; SND.lastAt = Date.now(); t = t.split('\u200b')[0];
  const g = gv || SND.gender || 'f';
  if (vpId(g)) {
    vpLoad(g); const r = sayPack(t, g);
    if (r === 'q') { const t0 = Date.now(), id = vpId(g); const wait = () => { if (VPS.buf[id + ':q']) { sayPack(t, g); return; } if (Date.now() - t0 < 3000 && VPS.loading[id + ':q']) { setTimeout(wait, 100); return; } sayTTS(t, g); }; setTimeout(wait, 100); return; }
    if (r) return;
  }
  sayTTS(t, g);
}
function sayTTS(t, g) {
  if (!window.speechSynthesis) return;   // 預錄的台灣口音語音；這句沒有預錄（或還在下載）才用手機語音
  const male = /^m/.test(vpId(g) || '');   // 預錄還沒載入時用手機語音代替：男聲角色用手機男聲（沒有就把女聲壓低）；怡君（d1）＝手機的中文女聲
  const mv = male ? maleVoice() : null;
  try {
    if (!SND.voice) pickVoice();
    const go = () => { try { const u = new SpeechSynthesisUtterance(t); const vv = mv || SND.voice; u.lang = vv ? vv.lang : 'zh-TW'; if (vv) u.voice = vv; u.rate = (SND.rate || 1) * (male && !mv ? .95 : 1); u.pitch = male && !mv ? .5 : 1; u.volume = 1; speechSynthesis.resume(); speechSynthesis.speak(u); } catch (e) { } };
    if (speechSynthesis.speaking || speechSynthesis.pending) { speechSynthesis.cancel(); setTimeout(go, 60); } else go();
  } catch (e) { }
}
function clack(vol = 1, pitch = 1) {
  const c = actx(); if (!c) return; const t0 = c.currentTime;
  const hit = (t, v, f) => {
    const n = Math.floor(c.sampleRate * .045), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 6);
    const src = c.createBufferSource(); src.buffer = buf;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const pk = c.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = f; pk.Q.value = 6; pk.gain.value = 14;
    const g = c.createGain(); g.gain.value = v; src.connect(hp); hp.connect(pk); pk.connect(g); g.connect(c.destination); src.start(t);
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f * .9, t); o.frequency.exponentialRampToValueAtTime(f * .55, t + .03);
    const g2 = c.createGain(); g2.gain.setValueAtTime(v * .25, t); g2.gain.exponentialRampToValueAtTime(.001, t + .05); o.connect(g2); g2.connect(c.destination); o.start(t); o.stop(t + .06);
  };
  hit(t0, .9 * vol, 2900 * pitch); hit(t0 + .028, .35 * vol, 3400 * pitch);
}
function tones(fs, dur = .12, type = 'triangle', vol = .22, gap = .1) {
  const c = actx(); if (!c) return; const t0 = c.currentTime;
  fs.forEach((f, i) => { const t = t0 + i * gap, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + .02); });
}
const SAY = { '咪幾': '聽牌', '天聽': '天聽', '地聽': '地聽', '眼牌': '眼牌', '擲骰定莊': '擲骰定莊', '碰': '碰', '吃': '吃', '槓': '槓', '暗槓': '暗槓', '加槓': '加槓', '胡': '胡了', '自摸': '自摸', '補花': '補花', '流局': '流局', '八仙過海': '八仙過海', '七搶一': '七搶一' };
function sfxFx(text, seat = -1) {
  const gv = voiceOf(seat);
  // 聲音診斷：記下每一家實際用哪個聲音喊（~＝預錄還沒下載好、改用手機語音），隨連線報告送回去（使用者回報換聲音沒成功，2026-12-07）
  try { if (seat >= 0 && SAY[text]) { const ns = window.NETSTAT; if (ns) { const vs = ns.vs || (ns.vs = {}), m = vs[seat] || (vs[seat] = {}), id = vpId(gv), k = (id || gv) + (id && !VPS.buf[id] ? '~' : ''); m[k] = (m[k] || 0) + 1; } } } catch (e) { }
  const lm = /^連(\d+)拉\1$/.exec(text);
  if (lm) { const n = +lm[1], cn = n <= 10 ? '零一二三四五六七八九十'[n] : String(n); tones([784, 988], .14, 'triangle', .16, .12); say(`連${cn}拉${cn}`, gv); return; }
  if (!SAY[text]) return;
  if (text === '胡' || text === '自摸' || text === '八仙過海' || text === '七搶一') { sfx('slam', 1.1); setTimeout(() => sfx('win', .75) || tones([523, 659, 784, 1047], .22, 'triangle', .2, .11), 80); setTimeout(() => say(SAY[text], gv), 140); return; }
  if (/^(碰|槓|暗槓|加槓)$/.test(text)) sfx('slam') || clack(.9, .9);
  else if (text === '吃') sfx('meld') || clack(.9, .9);
  else if (text !== '補花' && text !== '流局') sfx('click', .6) || clack(.9, .9);
  say(SAY[text], gv);
}
// 自己打出的牌：從手上飛到海底，落地時砸桌（放大→縮小→微彈）、桌面微震、喀噠聲
function flyCheck() {
  const F = UI.fly; if (!F) return;
  if (now() - F.t > 3000) { UI.fly = null; return; }
  const me = mySeat(); if (me < 0 || !G.last || G.last.p !== me) return;
  let tgt = null, to = null;
  if (R3D.on) { const rv = G.players[me].river; if (rv[rv.length - 1] !== F.k) return; to = R3D.myLastRect(); if (!to) return; tgt = { style: {} }; }
  else { tgt = document.querySelector('#river0 .rvi .t.last'); if (!tgt || !tgt.classList.contains('k' + F.k)) return; to = tgt.getBoundingClientRect(); }
  UI.fly = null;
  tgt.style.visibility = 'hidden'; tgt.style.animation = 'none';
  const box = document.createElement('div'); box.innerHTML = tileHTML(F.k); const el = box.firstChild;
  el.classList.add('flyt'); el.style.setProperty('--w', F.r.width + 'px'); el.style.left = F.r.left + 'px'; el.style.top = F.r.top + 'px';
  document.body.appendChild(el);
  const dx = to.left + to.width / 2 - (F.r.left + F.r.width / 2), dy = to.top + to.height / 2 - (F.r.top + F.r.height / 2), sc = Math.max(.3, to.width / F.r.width);
  const land = () => {
    el.remove(); tgt.style.visibility = ''; tgt.style.animation = ''; if (R3D.on) R3D.hold(false);
    if (!sfx('discard', 1.15)) { clack(1.1, 1); slamThump(); }
    const f = $('felt'); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake');
  };
  try {
    el.animate([
      { transform: 'translate(0,0) scale(1.04) rotate(0deg)' },
      { transform: `translate(${dx * .45}px,${dy * .55 - 50}px) scale(${(1 + sc) / 2 + .2}) rotate(-6deg)`, offset: .55 },
      { transform: `translate(${dx}px,${dy}px) scale(${sc * 1.3}) rotate(0deg)` }
    ], { duration: 320, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'forwards' }).onfinish = land;
  } catch (e) { land(); }
}
function slamThump() {   // 牌砸在桌面上的低沉「咚」
  const c = actx(); if (!c) return; const t = c.currentTime;
  const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(70, t + .12);
  const g = c.createGain(); g.gain.setValueAtTime(.45, t); g.gain.exponentialRampToValueAtTime(.001, t + .16); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .17);
}
function sfxState() {
  if (!G || !G.players) return;
  const tot = G.players.reduce((a, p) => a + p.river.length, 0);
  if (SND.lastRiver >= 0 && tot > SND.lastRiver) { if (!(UI.fly && G.last && G.last.p === mySeat())) sfx('discard') || clack(1, 1); if (SND.callTiles && G.last) { const rv = G.players[G.last.p].river; if (rv.length) say(speakTile(rv[rv.length - 1]) + '\u200b' + tot, voiceOf(G.last.p)); } }
  SND.lastRiver = tot;
  const me = mySeat();
  const dk = G.drawn && G.drawn.p === me ? `${G.S.hands}-${G.drawn.t}-${G.players[me].hand.length}-${G.wall.length}` : '';
  if (dk && dk !== SND.lastDrawn) sfx('draw', .6) || clack(.45, 1.5);
  SND.lastDrawn = dk;
  const w = G.wait && me >= 0 && G.wait.seats.includes(me) && !G.wait.ans[me] ? G.wait : null;
  if (w && w.id !== SND.lastTurn && (w.kind === 'turn' || w.kind === 'claim' || w.kind === 'rob' || (w.kind === 'ting0' && w.seats.includes(mySeat())))) { SND.lastTurn = w.id; sfx('turn', w.kind === 'turn' ? .55 : .8, w.kind === 'turn' ? 1 : 1.12) || tones(w.kind === 'turn' ? [880, 1318] : [1046, 1046], .09, 'sine', .12, .08); }
  if (G.phase === 'result' && G.result && !G.result.draw) {
    const k = `${G.mid}-${G.S.hands}`;
    if (k !== SND.lastRes) {
      SND.lastRes = k; const d = G.result.w === me ? 1 : G.result.pays.some(x => x.q === me) ? -1 : 0; if (d < 0) setTimeout(() => tones([659, 523, 392], .25, 'sine', .14, .16), 900);
      // 特別的胡法念出來（槓上開花、海底撈月）
      const sp = ((G.result.res && G.result.res.items) || []).map(x => x[0]).find(n => n === '槓上開花' || n === '海底撈月');
      if (sp && !UI.replay) setTimeout(() => { SND.lastT = ''; say(sp); }, 1300);
    }
  }
}
function tickSound() {
  const w = G && G.wait, me = mySeat();
  if (!w || !w.dl || me < 0 || !w.seats.includes(me) || w.ans[me]) { SND.lastTick = -1; return; }
  const sec = secs(w.dl); if (sec <= 5 && sec > 0 && sec !== SND.lastTick) { SND.lastTick = sec; tones([1600], .05, 'square', .05); }
}


// 喊牌聲音：六個有名字的聲音放在一起選（前四個是預錄的 AI 語音，後兩個用手機內建語音）
const VOICE_OPTS = [['f', '欣然'], ['f2', '小晴'], ['m1', '安辰'], ['m2', '柏文'], ['m3', '志明'], ['m4', '家豪'], ['d1', '怡君']];
async function voiceSettings() {
  SND.on = true; try { localStorage.setItem('mj2_snd', '1'); } catch (e) { }
  audioUnlock(); pickVoice();
  const save = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
  const demo = () => { SND.lastT = ''; say('三萬，紅中，碰，自摸'); };
  return new Promise(done => {
    const draw = () => {
      const seg = (key, cur, opts) => `<div class="seg">${opts.map(([v, l]) => `<button type="button" data-set="${key}" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
      const tog = (key, on) => `<button type="button" class="tog ${on ? 'on' : ''}" data-set="${key}"><i></i></button>`;
      $('card').innerHTML = `<div class="setp">
        <h2>聲音設定</h2>
        <div class="srow2"><span class="lb">聲音</span>${tog('on', SND.on)}</div>
        <div class="srow2"><span class="lb">背景音樂</span>${tog('bgm', SND.bgm)}</div>
        <div class="srow2"><span class="lb">震動</span>${tog('vib', SND.vib)}</div>
        <p class="note">iPhone 開著靜音（側邊開關）時，背景音樂和牌聲不會響；iPhone 也不支援網頁震動，震動只有 Android 手機有。</p>
        <div class="srow2 vrow"><span class="lb">喊牌聲音</span>${seg('gender', vpId(SND.gender) || (SND.gender === 'd1' || SND.gender === 'dev' ? 'd1' : 'f'), VOICE_OPTS)}</div>
        <p class="note">${vpId(SND.gender) || !SND.gender ? (VPS.buf[vpId(SND.gender) || 'f'] ? '欣然、小晴（女）、安辰、柏文、志明、家豪（男）是預錄的 AI 語音，每句都照台灣注音念。' : '聲音下載中…（第一次約 300KB）') : '怡君用手機內建的語音，每支手機聽起來不一樣。'}同桌的人會聽到你選的聲音。</p>
        <div class="btns"><button type="button" class="alt" data-set="test">試聽</button><button type="button" data-set="done">完成</button></div>
      </div>`;
    };
    draw(); $('modal').className = 'open';
    $('card').onclick = e => {
      const b = e.target.closest('[data-set]'); if (!b) return;
      const k = b.dataset.set, v = b.dataset.v;
      if (k === 'done') { $('modal').className = ''; $('card').onclick = null; done(); return; }
      if (k === 'test') { demo(); return; }
      if (k === 'on') { SND.on = !SND.on; save('mj2_snd', SND.on ? '1' : '0'); if (SND.on) { audioUnlock(); clack(1, 1); demo(); } else { try { speechSynthesis.cancel(); } catch (e) { } try { bgmStop(); } catch (e) { } } }
      if (k === 'bgm') { SND.bgm = !SND.bgm; save('mj2_bgm', SND.bgm ? '1' : '0'); if (SND.bgm) { audioUnlock(); bgmStart(); } else bgmStop(); }
      if (k === 'vib') { SND.vib = !SND.vib; save('mj2_vib', SND.vib ? '1' : '0'); if (SND.vib) { try { navigator.vibrate && navigator.vibrate(80); } catch (e) { } } }
      if (k === 'lang') { SND.lang = v; save('mj2_lang', v); demo(); }
      if (k === 'gender') { SND.gender = v; save('mj2_gender', v); try { if (troom && troom.srv) troom.presence({ vc: v }).catch(() => { }); } catch (e) { } if (vpId(v)) { vpLoad(v); const t0 = Date.now(); const wait = () => { if (VPS.buf[vpId(v)]) { demo(); if ($('modal').className === 'open') draw(); } else if (Date.now() - t0 < 8000) setTimeout(wait, 200); }; wait(); } else demo(); }
      if (k === 'call') { SND.callTiles = !SND.callTiles; save('mj2_call', SND.callTiles ? '1' : '0'); if (SND.callTiles) { SND.lastT = ''; say('九萬'); } }
      if (k === 'rate') { SND.rate = +v; save('mj2_rate', v); SND.lastT = ''; say('二條，東風'); }
      draw();
    };
  });
}

/* ---------- 牌局重播 ---------- */
const REC_KEY = 'mj2_rec';
UI.rec = HEADLESS ? {} : lsGet(REC_KEY, {});
let recSaveT = 0;
function recordFrame() {
  if (HEADLESS || !G || !G.players || G.phase === 'lobby' || G.phase === 'deal' || G.phase === 'over' || !G.players[0].hand.length) return;
  const key = (G.mid || G.code || 'solo') + '-' + G.S.hands;
  const p = pack(); delete p.wall;
  const sig = JSON.stringify([p.players, p.cur, p.phase === 'result']);
  if (UI.lastSig === sig) return; UI.lastSig = sig;
  const arr = UI.rec[key] || (UI.rec[key] = []);
  p.wait = null; p.wallN = G.wall.length;
  arr.push(JSON.stringify(p));
  const keys = Object.keys(UI.rec); while (keys.length > 8) delete UI.rec[keys.shift()];
  clearTimeout(recSaveT);
  recSaveT = setTimeout(() => { const ks = Object.keys(UI.rec).slice(-4); const o = {}; ks.forEach(k => o[k] = UI.rec[k]); try { localStorage.setItem(REC_KEY, JSON.stringify(o)); } catch (e) { try { localStorage.setItem(REC_KEY, JSON.stringify({ [ks[ks.length - 1]]: o[ks[ks.length - 1]] })); } catch (e2) { } } }, 1500);
}
function frameOf(str) { const o = JSON.parse(str); o.wall = ''; const g = unpack(o); g.wall = new Array(o.wallN || 0).fill(0); return g; }
function startReplay(key, arr) {
  const fr = (arr || UI.rec[key] || []).map(frameOf); if (fr.length < 2) return;
  UI.replay = { key, frames: fr, i: 0, playing: true, speed: 1, pool: !!lsGet('mj_rpool', ''), op: +lsGet('mj_rpop', 0) || 0, lastFx: fr[0].fx ? fr[0].fx.n : 0 };
  $('rp').className = ''; $('modal').className = ''; hideScreen(); replayLoop(); render();
}
function replayLoop() {
  clearTimeout(UI.rt); const R = UI.replay; if (!R) return;
  if (R.playing && R.i < R.frames.length - 1) UI.rt = setTimeout(() => { if (UI.replay !== R) return; R.i++; const a = R.frames[R.i - 1], b = R.frames[R.i], ra = a.players.reduce((x, p) => x + p.river.length, 0), rb = b.players.reduce((x, p) => x + p.river.length, 0); if (rb > ra) { clack(1, 1); if (SND.callTiles && b.last) { const rv = b.players[b.last.p].river; if (rv.length) say(speakTile(rv[rv.length - 1]) + '\u200b' + R.i); } } render(); replayLoop(); }, 800 / R.speed);
  else if (R.i >= R.frames.length - 1 && R.playing) { R.playing = false; render(); }
}
function stopReplay() { clearTimeout(UI.rt); UI.replay = null; $('rbar').className = ''; UI.lastFx = G && G.fx ? G.fx.n : 0; const back = UI.replayBack; UI.replayBack = null; if (MODE === 'home') { showHome(); if (back) histDetail(back); return; } busyUntil = 0; render(); if (back) histDetail(back); }
const ICON = {
  ff: '<svg viewBox="0 0 48 48"><path d="M6 10l18 14L6 38zM24 10l18 14-18 14z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 48 48"><rect x="10" y="8" width="9" height="32" rx="3" fill="currentColor"/><rect x="29" y="8" width="9" height="32" rx="3" fill="currentColor"/></svg>',
  play: '<svg viewBox="0 0 48 48"><path d="M12 8l28 16-28 16z" fill="currentColor"/></svg>',
  re: '<svg viewBox="0 0 48 48"><path d="M36 14A15 15 0 1 0 39 26" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/><path d="M28 6h12v12z" fill="currentColor"/></svg>',
  x: '<svg viewBox="0 0 48 48"><path d="M10 10l28 28M38 10L10 38" stroke="currentColor" stroke-width="8" stroke-linecap="round"/></svg>'
};
function drawReplayBar() {
  const R = UI.replay, el = $('rbar');
  // 牌庫：照目前播到的那一刻，算每種牌還有幾張沒出現（扣掉河裡、碰槓的明牌、看得到的手牌）；隨播放一起變
  let pool = '';
  if (R.pool) {
    // 牌庫＝這一局真正的摸牌順序：配牌後的牌牆從前到後排開；播放到哪，已經被摸走的就變暗（牌頭從左邊摸、補花補槓從右邊摸）
    const g = R.frames[R.i], W0 = R.w0 || (R.w0 = (R.frames.slice().reverse().find(f => f.wall0 && f.wall0.length) || {}).wall0 || []);
    const op = [.85, .55, .25][R.op || 0];
    if (!W0.length) pool = `<div class="rpool" style="background:rgba(6,24,48,${op})"><div class="rpt">這一局的紀錄沒有牌牆順序（更新前打的，或還沒打完）</div></div>`;
    else {
      const wf = g.phase === 'deal' ? 0 : g.wf || 0, wb = g.phase === 'deal' ? 0 : g.wb || 0, n = W0.length, iron = n - LEAVE;
      const cells = W0.map((t, j) => { const gone = j < wf || j >= n - wb, nx = j === wf && !gone; return `<div class="rw${gone ? ' gone' : ''}${nx ? ' nx' : ''}${j >= iron ? ' iron' : ''}">${tileHTML(t)}</div>`; });
      const rows = []; for (let a = 0; a < n; a += 27) rows.push(`<div class="rwr">${cells.slice(a, a + 27).join('')}</div>`);
      pool = `<div class="rpool" style="background:rgba(6,24,48,${op})"><div class="rpt">牌庫（真正的摸牌順序）　<small>剩 ${Math.max(0, n - wf - wb)} 張</small>　<span class="rlg"><i class="nx"></i>下一張　<i class="iron"></i>最後 ${LEAVE} 張不摸</span><button type="button" data-r="op" class="rop">背景 ${['濃', '中', '淡'][R.op || 0]}</button></div>${rows.join('')}<div class="rnote">← 一般摸牌從這頭　　　　補花、補槓從這頭 →</div></div>`;
    }
  }
  setH(el, `${pool}<div class="rprog">${R.i + 1}/${R.frames.length}　${R.speed}倍速</div><div class="rctl"><button data-r="ff" title="倍速">${ICON.ff}</button><button data-r="pp" title="${R.playing ? '暫停' : '播放'}">${R.playing ? ICON.pause : ICON.play}</button><button data-r="re" title="重播">${ICON.re}</button><button data-r="pool" class="rpb${R.pool ? ' on' : ''}" title="牌庫">牌庫</button><button data-r="x" title="關閉">${ICON.x}</button></div><input id="rslide" type="range" min="0" max="${R.frames.length - 1}" value="${R.i}">`);
  const sl = $('rslide'); if (sl && +sl.value !== R.i) sl.value = R.i;
  el.className = 'open' + (R.pool ? ' wp' : '');
}
function replayLabel(key) {
  const arr = UI.rec[key]; if (!arr || !arr.length) return key;
  try {
    const a = JSON.parse(arr[0]), b = JSON.parse(arr[arr.length - 1]);
    const rw = Math.floor(a.S.moves / 4) % 4, nm = s => (a.seats[s] && a.seats[s].nick) || '';
    const r = b.result;
    const end = !r ? '未完成' : r.draw ? '流局' : `${nm(r.w)} ${r.payer === null || r.payer === undefined ? '自摸' : '胡'}`;
    return `${W[rw]}風${W[a.S.moves % 4]} 第${a.S.hands + 1}局（${end}）`;
  } catch (e) { return key; }
}

/* ---------- 歷史紀錄：每一將的時間、分數、每局明細與重播（存在這台裝置的 IndexedDB） ---------- */
const HDB = {
  open() { if (this.p) return this.p; this.p = new Promise(res => { try { const r = indexedDB.open('mj2_hist', 1); r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('m')) d.createObjectStore('m'); if (!d.objectStoreNames.contains('f')) d.createObjectStore('f'); }; r.onsuccess = () => res(r.result); r.onerror = () => res(null); } catch (e) { res(null); } }); return this.p; },
  async tx(st, mode, fn) { const d = await this.open(); if (!d) return null; return new Promise(res => { try { const t = d.transaction(st, mode), o = t.objectStore(st), rq = fn(o); t.oncomplete = () => res(rq ? rq.result : null); t.onerror = t.onabort = () => res(null); } catch (e) { res(null); } }); },
  put(st, k, v) { return this.tx(st, 'readwrite', o => { o.put(v, k); }); },
  get(st, k) { return this.tx(st, 'readonly', o => o.get(k)); },
  del(st, k) { return this.tx(st, 'readwrite', o => { o.delete(k); }); },
  all(st) { return this.tx(st, 'readonly', o => o.getAll()); },
  keys(st) { return this.tx(st, 'readonly', o => o.getAllKeys()); }
};
const HIST_KEEP = 60, HIST_FRAMES_KEEP = 12;
UI.histT0 = {}; UI.histDirty = new Set(); UI.histSeen = {};
let histT = 0;
function histTouch() {
  if (HEADLESS || !G || !G.mid || !G.players || G.phase === 'lobby') return;
  if (!UI.histT0[G.mid]) UI.histT0[G.mid] = G.S.t0 || Date.now();
  UI.histDirty.add(G.mid + '-' + G.S.hands);
  clearTimeout(histT); histT = setTimeout(histFlush, G.phase === 'result' || G.phase === 'over' ? 300 : 2500);
}
function histMeta() {
  return { mid: G.mid, code: G.code || '', mode: MODE, t0: G.S.t0 || UI.histT0[G.mid] || Date.now(), t1: G.S.t1 || 0, last: Date.now(),
    seats: [0, 1, 2, 3].map(s => ({ n: nameOf(s), pic: (G.seats && G.seats[s] && G.seats[s].pic) || '' })), me: mySeat(),
    south: !!(G.cfg && G.cfg.south), rounds: G.cfg ? G.cfg.rounds : 1, base: G.cfg ? G.cfg.base : 0, per: G.cfg ? G.cfg.per : 0,
    scores: G.S.scores.slice(), st: (G.S.st || []).map(x => x.slice()), hist: (G.S.hist || []).slice(), hands: G.S.hands, done: G.phase === 'over' };
}
async function histFlush() {
  clearTimeout(histT);
  if (HEADLESS || !G || !G.mid || !G.players) return;
  const mid = G.mid, meta = histMeta(), dirty = [...UI.histDirty]; UI.histDirty.clear();
  await HDB.put('m', mid, meta);
  for (const k of dirty) if (UI.rec[k] && UI.rec[k].length) await HDB.put('f', k, UI.rec[k].slice());
  if (!UI.histSeen[mid]) { UI.histSeen[mid] = 1; histPrune(); }
}
async function histPrune() {
  const ms = (await HDB.all('m')) || []; ms.sort((a, b) => (b.last || 0) - (a.last || 0));
  for (const m of ms.slice(HIST_KEEP)) await HDB.del('m', m.mid);
  const keepF = new Set(ms.slice(0, HIST_FRAMES_KEEP).map(m => m.mid));
  for (const k of (await HDB.keys('f')) || []) if (!keepF.has(String(k).split('-')[0])) await HDB.del('f', k);
}
const hmTime = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${p(d.getHours())}:${p(d.getMinutes())}`; };
const hmDate = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())}`; };
const hmDur = ms => { const m = Math.max(1, Math.round(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} 小時 ${m % 60} 分` : `${m} 分鐘`; };
const sgn = v => (v > 0 ? '+' : '') + v, scl = v => v > 0 ? 'pos' : v < 0 ? 'neg' : '';
async function histList() {
  await histFlush();
  const ms = ((await HDB.all('m')) || []).sort((a, b) => (b.t0 || 0) - (a.t0 || 0));
  if (!ms.length) { await showModal('<h2>歷史紀錄</h2><p class="sub">還沒有紀錄。打完的每一將都會留在這台手機／電腦上。</p>', ['知道了']); return; }
  const rows = ms.map((m, i) => {
    const me = m.me >= 0 ? m.me : -1, myS = me >= 0 ? m.scores[me] : null;
    const best = Math.max(...m.scores), win = m.scores.indexOf(best);
    const end = m.done ? `${hmTime(m.t1 || m.last)}（${hmDur((m.t1 || m.last) - m.t0)}）` : (G && G.mid === m.mid && G.phase !== 'over' ? '進行中' : '未打完');
    return `<div class="hrow" data-m="${100 + i}"><div class="hd"><b>${hmDate(m.t0)}</b><span>${hmTime(m.t0)} → ${end}</span></div>
      <div class="hm"><span class="htag">${m.mode === 'host' || m.mode === 'client' ? '房號 ' + esc(m.code) : '單機'}</span><span class="htag ${m.south ? 's' : ''}">${m.south ? '南部' : '北部'}</span><span>${m.hands} 局</span><span>最高：${esc(m.seats[win].n)} ${sgn(best)}</span></div>
      <div class="hs ${myS === null ? '' : scl(myS)}">${myS === null ? '' : sgn(myS)}<small>${myS === null ? '' : '我'}</small></div></div>`;
  }).join('');
  const i = await showModal(`<h2>歷史紀錄</h2><p class="sub">點一將看開始／結束時間、每局明細和重播。最近 ${HIST_FRAMES_KEEP} 將可以重播。</p><div class="hlist">${rows}</div>`, ['關閉']);
  if (i >= 100) histDetail(ms[i - 100].mid);
}
async function histDetail(mid) {
  if (G && G.mid === mid) await histFlush();
  const m = await HDB.get('m', mid);
  if (!m) { await showModal('<h2>牌局紀錄</h2><p class="sub">找不到這一將的紀錄。</p>', ['知道了']); return; }
  const fk = new Set(((await HDB.keys('f')) || []).filter(k => String(k).startsWith(mid + '-')));
  const nm = s => esc([...(m.seats[s] ? m.seats[s].n : '')].slice(0, 5).join(''));
  const st = m.st && m.st.length ? m.st : [0, 1, 2, 3].map(() => [0, 0, 0]);
  const rank = [0, 1, 2, 3].sort((a, b) => m.scores[b] - m.scores[a]);
  const players = rank.map((s, r) => `<tr class="${s === m.me ? 'me' : ''}"><td>${r + 1}. ${nm(s)}${s === m.me ? '（我）' : ''}</td><td class="n ${scl(m.scores[s])}">${sgn(m.scores[s])}</td><td class="n">${st[s][0]} / ${st[s][1]} / ${st[s][2]}</td></tr>`).join('');
  let hands = (m.hist || []).map(h => ({ ...h, key: mid + '-' + (h.n - 1) }));
  if (!hands.length) hands = [...fk].map(k => ({ key: k, n: +String(k).split('-')[1] + 1, old: true })).sort((a, b) => a.n - b.n);
  const hr = hands.map((h, i) => {
    const can = fk.has(h.key);
    const res = h.old ? '' : h.w < 0 ? '流局' : h.sp ? `${nm(h.w)} ${h.sp}` : h.p < 0 ? `${nm(h.w)} 自摸 ${h.t}台` : `${nm(h.w)} 胡 ${h.t}台・${nm(h.p)} 放槍`;
    const md = !h.old && m.me >= 0 ? h.x[m.me] : null;
    return `<div class="hh"><div class="hn">${h.old ? '' : W[h.rw] + '風 '}第${h.n}局${h.old ? '' : `<small>${nm(h.d)}莊${h.l ? ' 連' + h.l : ''}${h.tm ? '・' + hmTime(h.tm) : ''}</small>`}</div><div class="hr">${res}</div><div class="hx ${md === null ? '' : scl(md)}">${md === null || !md ? '' : sgn(md)}</div>${can ? `<button class="hp" data-m="${200 + i}">▶ 重播</button><button class="hp hs" data-m="${300 + i}">分享</button>` : '<span class="hp off">無錄影</span>'}</div>`;
  }).join('');
  const live = G && G.mid === mid && G.phase !== 'over';
  const end = m.done ? `${hmDate(m.t1 || m.last).slice(5)} ${hmTime(m.t1 || m.last)}` : live ? '進行中' : '未打完';
  const i = await showModal(`<h2>牌局紀錄</h2>
    <div class="hinfo"><div><small>開始</small><b>${hmDate(m.t0).slice(5)} ${hmTime(m.t0)}</b></div><div><small>結束</small><b>${end}</b></div><div><small>時長</small><b>${m.done ? hmDur((m.t1 || m.last) - m.t0) : hmDur(Date.now() - m.t0)}</b></div><div><small>${hmDate(m.t0).slice(0, 4)} 年・${m.mode === 'host' || m.mode === 'client' ? '房號' : '模式'}</small><b>${m.mode === 'host' || m.mode === 'client' ? esc(m.code) : '單機'}・${m.south ? '南部' : '北部'}・${m.rounds}圈</b></div></div>
    <table class="htab"><tr class="hth"><td>名次</td><td class="n">分數</td><td class="n">自摸 / 胡 / 放槍</td></tr>${players}</table>
    <h3>每局明細（共 ${m.hands} 局）</h3><div class="hhs">${hr || '<p class="sub">還沒有打完的局。</p>'}</div>`, ['返回列表', '關閉']);
  if (i === 0) return histList();
  if (i >= 300) { const h = hands[i - 300], arr = await HDB.get('f', h.key); if (arr && arr.length > 1) shareReplay(arr, `${W[h.rw] || ''}風 第${h.n}局 ${h.old ? '' : (h.w < 0 ? '流局' : h.sp ? nm(h.w) + ' ' + h.sp : h.p < 0 ? nm(h.w) + ' 自摸' : nm(h.w) + ' 胡')}`.replace(/&[a-z]+;/g, '')); return; }
  if (i >= 200) { const h = hands[i - 200], arr = await HDB.get('f', h.key); if (arr && arr.length > 1) { UI.replayBack = mid; startReplay(h.key, arr); } }
}
// ---- 重播分享：把一局的重播存到雲端，產生連結傳到 LINE ----
async function shareReplay(arr, label) {
  if (!SRV.on) { await showModal('<h2>分享重播</h2><p class="sub">要在線上版才能分享。</p>', ['知道了']); return; }
  showModal('<h2>分享重播</h2><p class="sub">產生連結中…</p>', ['取消']);
  let id = '';
  try { const t = window.__SRVTEST; const o = await srvPost('/share', { session: srvSession(), fr: arr, label, ...(t ? { test: t.key, uid: t.uid, name: t.name } : {}) }); if (o && o.ok) id = o.id; } catch (e) { }
  if (!id) { await showModal('<h2>分享重播</h2><p class="sub">產生連結失敗，請確認網路後再試一次。</p>', ['知道了']); return; }
  const url = !window.claude && LIFF_ID ? `https://liff.line.me/${LIFF_ID}${BASE_PATH.replace(/\/$/, '')}?rep=${id}` : location.origin + location.pathname + '?rep=' + id;
  const text = `🀄 麻將重播：${label}\n${url}`;
  try { if (window.liff && liff.isApiAvailable && liff.isApiAvailable('shareTargetPicker')) { $('modal').className = ''; await liff.shareTargetPicker([{ type: 'text', text }]); return; } } catch (e) { }
  const i = await showModal(`<h2>分享重播</h2><p class="sub">連結做好了，朋友點開就能看這一局（所有人的牌都打開）。</p><p class="note" style="word-break:break-all">${esc(url)}</p>`, ['傳到 LINE', '複製連結', '關閉']);
  if (i === 0) location.href = 'https://line.me/R/share?text=' + encodeURIComponent(text);
  if (i === 1) { try { await navigator.clipboard.writeText(text); } catch (e) { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (x) { } ta.remove(); } showModal('<h2>分享重播</h2><p class="sub">已複製，貼到 LINE 群組就可以了。</p>', ['好']); }
}
async function openShared(id) {
  showModal('<h2>重播</h2><p class="sub">讀取朋友分享的重播…</p>', ['取消']);
  try {
    const o = await (await fetch(SRV.http + '/rep?id=' + encodeURIComponent(id))).json();
    if (!o || !o.ok || !Array.isArray(o.fr) || o.fr.length < 2) throw 0;
    try { history.replaceState(null, '', location.pathname); } catch (e) { }
    $('modal').className = ''; startReplay('share-' + id, o.fr);
  } catch (e) { showModal('<h2>重播</h2><p class="sub">找不到這個重播，可能連結打錯或已經過期。</p>', ['知道了']); }
}

async function pickReplay() {
  const keys = Object.keys(UI.rec).filter(k => UI.rec[k].length > 2).reverse();
  if (!keys.length) { await showModal('<h2>牌局重播</h2><p class="sub">還沒有可以重播的牌局。</p>', ['知道了']); return; }
  const i = await showModal('<h2>牌局重播</h2><p class="sub">選一局來看，所有人的手牌都會打開。</p>', [...keys.map(replayLabel), '取消'], true);
  if (i < keys.length) startReplay(keys[i]);
}

const HELP = () => {
  const c = G && G.cfg ? G.cfg : DEF_CFG;
  const row = (n, t) => `<tr><td>${n}</td><td class="n">${t}台</td></tr>`;
  const tabs = ['基本規則', '基本台數', '特殊規則', '遊戲結算', '公平性'];
  const sec = [
    `<h4>遊戲牌數</h4><p>${c.south ? '共 136 張（南部不打花牌）：萬、筒、條各 1～9 各四張；東南西北各四張；中、發、白各四張。' : '共 144 張：萬、筒、條各 1～9 各四張；東南西北各四張；中、發、白各四張；春夏秋冬、梅蘭菊竹各一張。'}</p>
     <h4>定莊</h4><p>每將第一局由東座擲三顆骰子，從東座起逆時針數到的位子坐莊。莊家胡牌或流局就連莊，否則換下家坐莊。</p>
     <h4>門風</h4><p>莊家是東，下家南、對家西、上家北。有自己門風的刻子或槓加 1 台。</p>
     <h4>風圈</h4><p>從東風圈開始，四家都當過一次莊就換下一圈（東→南→西→北）。有本圈風的刻子或槓加 1 台，門風和圈風可以疊加。</p>
     <h4>補花</h4><p>配牌後由莊家開始依序補花；摸到花牌也要從牌尾補一張。</p>
     <h4>聽牌與咪幾</h4><p>只差一張就胡牌稱為聽牌，一般不必報知。咪幾（8 台）＝桌上打出的牌 8 張以內（含自己打的這張）、全場沒有人吃碰槓、自己門清時聽牌，打牌的同時報聽；報了之後不能換牌、不能吃碰槓。閒家配牌補完花就已經聽牌的，開打前會先問要不要報咪幾。莊家配牌補完花就胡（還沒機會報聽），直接算咪幾。沒報聽一律不算；能報卻要直接打牌或按「不報」時，會再問一次。</p>
     <h4>眼牌</h4><p>${c.eye ? '' : '（這桌沒有開眼牌功能）'}聽牌時報知各家，就可以看其他三家的牌面。報了之後不能換聽；自己胡牌時不算眼牌台，別人胡牌時要多付胡牌者 1 台。</p>
     <h4>門清的特殊情形</h4><p>咪幾、嚦咕嚦咕一定是門清，所以不另計門清（也不算門清自摸 3 台），自摸照加 1 台。</p>
     <h4>槓上開花</h4><p>暗槓、加槓或補花之後，從牌尾補到的牌自摸，加 1 台（明槓補牌不能自摸）。</p>
     <h4>沒有天胡、地胡、天聽、地聽</h4><p>天胡、地胡、人胡、天聽、地聽都不另外算，一律算咪幾 8 台。</p>
     <h4>花胡</h4><p>一家湊齊八張花＝八仙過海；有七張花、別人有一張＝七搶一，都是 8 台。配牌補完花就已經湊齊的，要等輪到自己摸牌（手牌 17 張）才能胡，另加「配牌花胡」4 台。</p>
     <h4>胡牌牌型</h4><p>五組（順子 123 或刻子 111）＋一對眼睛。${c.lilgu ? '另有嚦咕嚦咕：七對加一組刻子。' : ''}</p>`,
    c.south ? `<p class="sub">南部（無花，台數和北部相同）：牌型台數最多 ${c.cap || '無限'}${c.cap ? ' 台滿' : ''}，莊家、連莊拉莊另外加。</p><table>${[['莊家', 1], ['自摸', 1], ['門清', 1], ['獨聽', 1], ['搶槓', 1], ['眼牌', 1], ['三元台', 1], ['圈風台', 1], ['門風台', 1], ['槓上開花', 1], ['海底撈月', 1], ['海底撈魚', 1], ['平胡', 2], ['全求', 2], ['三暗坎', 2], ['門清自摸', 3], ['小三元', 4], ['碰碰胡', 4], ['混一色', 4], ['四暗坎', 5], ['五暗坎', 8], ['清一色', 8], ['字一色', 8], ['大三元', 8], ['小四喜', 8], ['咪幾（8 張內報聽）', 8], ['嚦咕嚦咕', 8], ['大四喜', 16], ['連莊（連N拉N）', '2N']].map(([n, t]) => row(n, t)).join('')}</table>` :
    `<table>${[['莊家', 1], ['自摸', 1], ['門清', 1], ['花牌（自己位置的花）', 1], ['獨聽', 1], ['搶槓', 1], ['眼牌', 1], ['三元台', 1], ['圈風台', 1], ['門風台', 1], ['槓上開花', 1], ['海底撈月', 1], ['海底撈魚', 1], ['花槓', 2], ['平胡', 2], ['全求', 2], ['三暗坎', 2], ['門清自摸', 3], ['碰碰胡', 4], ['混一色', 4], ['小三元', 4], ['配牌花胡', 4], ['四暗坎', 5], ['咪幾（8 張內報聽）', 8], ['五暗坎', 8], ['清一色', 8], ['字一色', 8], ['大三元', 8], ['小四喜', 8], ['七搶一', 8], ['嚦咕嚦咕', 8], ['八仙過海', 8], ['大四喜', 16], ['連莊（連N拉N）', '2N']].map(([n, t]) => row(n, t)).join('')}</table>`,
    `<h4>行牌禁制</h4>
     <p>1. 吃牌或碰牌之後，不能槓牌。</p>
     <p>2. 明槓（碰槓）補牌之後，不能自摸胡牌；補到花牌再補也不能胡。</p>
     <p>3. 明槓補牌之後，可以暗槓。</p>
     <p>4. 吃上家的牌後，不能打出吃牌（例：2345，上家打 2，吃了之後不能打 2、5）。</p>
     <p>5. 海底剩 4 張以內不能吃、碰、明槓，但可以暗槓或加槓。</p>
     <p>6. 上家打出的牌不能明槓。</p>
     <p>7. 過水：放過可以吃、碰的牌，要自己摸過牌後，才能再吃、碰同一張；放過胡牌也要摸牌後才能再胡。</p>
     <p>8. 優先順序：胡 ＞ 碰、槓 ＞ 吃；同時有人胡，照打牌者的下家、對家、上家順序。先問能胡、碰、槓的玩家，大家都不要了，只能吃的下家才會出現「吃」。</p>`,
    `<h4>胡牌計算</h4><p>每家付：底 ＋ 台 × 台數（這桌：底 ${c.base}、每台 ${c.per}${c.cap ? `、${c.cap} 台封頂` : ''}）。</p>
     <p>放槍由放槍的人付；自摸三家都付。莊家胡牌或莊家付錢時，加「莊家 1 台」與連莊台。</p>
     <p>報了眼牌的人，別人胡牌時再多付胡牌者 1 台。</p>
     <p>每局結束要四家都按「同意」才開下一局。</p>`,
    `<h4>洗牌完全隨機</h4><p>每局用電腦的加密等級亂數洗牌，跟網路銀行產生安全碼用的是同一種，沒有人（包括開房的人）能事先知道或安排牌的順序。</p>
     <h4>流程跟真牌桌一樣</h4><p>洗好的牌砌成四面牌牆，莊家擲骰子決定從哪一家、第幾墩開門；配牌一家一次抓四張、輪四圈，莊家多拿一張。一般摸牌從牌頭，補花、補槓從牌尾。</p>
     <h4>看不到別人的牌</h4><p>連線時洗牌、發牌都在伺服器上，每支手機只收到自己的手牌，牌牆的順序不會傳出去，所以沒辦法偷看別人的牌或下一張要摸什麼。</p>
     <h4>電腦不作弊</h4><p>單機的電腦玩家只看得到桌面上公開的資訊（打出來的牌、碰出來的牌、剩幾張），不會偷看你的手牌或牌牆。</p>`
  ];
  return `<h2>遊戲規則</h2><p class="sub">${c.south ? '南部麻將' : '北部麻將'}</p><div class="htabs">${tabs.map((t, i) => `<button type="button" data-htab="${i}" class="${i ? '' : 'on'}">${t}</button>`).join('')}</div>${sec.map((h, i) => `<div class="hbody" data-hsec="${i}" ${i ? 'hidden' : ''}>${h}</div>`).join('')}`;
};
function showModal(html, buttons, list = false) {
  return new Promise(res => {
    $('card').innerHTML = html + `<div class="btns ${list === 'grid' ? 'grid' : list ? 'list' : ''}">${buttons.map((b, i) => `<button type="button" data-m="${i}" class="${i < buttons.length - 1 ? 'alt' : ''}">${b}</button>`).join('')}</div>`;
    $('modal').className = 'open';
    $('card').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; $('modal').className = ''; $('card').onclick = null; res(+b.dataset.m); };
  });
}
function poolHTML() {
  // 一局結束時：四家的牌都打開了，算出來的就是牌牆裡剩下、沒人摸到的牌
  const end = G.phase === 'result' || G.phase === 'over', s = mySeat();
  let vis = visibleFor(s);
  if (end) { vis = new Array(34).fill(0); G.players.forEach(pl => { pl.river.forEach(t => vis[t]++); pl.melds.forEach(m => m.tiles.forEach(t => { if (t >= 0 && t < 34) vis[t]++; })); pl.hand.forEach(t => { if (t >= 0 && t < 34) vis[t]++; }); }); }
  const cell = k => `<div class="pc">${tileHTML(k)}<b class="${4 - vis[k] === 0 ? 'z' : ''}">${Math.max(0, 4 - vis[k])}</b></div>`;
  const rows = [[0, 9], [9, 18], [18, 27], [27, 34]].map(([a, b]) => `<div class="prow">${Array.from({ length: b - a }, (_, i) => cell(a + i)).join('')}</div>`).join('');
  // 一局結束：照摸牌順序一張一張排出牌牆裡剩下的牌（最後 16 張是鐵八墩）
  const wl = G.wall || [];
  if (end && wl.length && wl.every(t => t >= 0)) {
    const n = wl.length, ironFrom = Math.max(0, n - LEAVE);
    const tl = wl.map((t, i) => `<div class="pw${i >= ironFrom ? ' iron' : ''}">${tileHTML(t)}</div>`).join('');
    return `<div class="poolw"><h2>牌庫</h2><p class="sub">這一局結束時牌牆裡剩下的牌：共 <b>${n}</b> 張，照牌牆順序排：一般摸牌從最前面拿，補花、補槓從最後面拿；<span class="ironl">紅框</span>是最後的鐵八墩（16 張）。</p><div class="pwall">${tl}</div></div>`;
  }
  return `<h2>牌庫</h2><p class="sub">${end ? '這一局結束時，牌牆裡還沒被摸到的牌（每種還剩幾張）。' : '每種牌還有幾張沒出現（扣掉河裡、明牌和你的手牌）。'}</p>${rows}`;
}

/* ---------- 版面縮放：固定 1280×720 橫式，直式手機自動轉向 ---------- */
function fit() {
  const st = $('stage'), Wd = innerWidth, Hd = innerHeight, port = Hd > Wd * 1.05;
  let il = 0, ir = 0, it = 0, ib = 0;
  const pr = $('safe'); if (pr && !port) { const cs = getComputedStyle(pr); il = parseFloat(cs.paddingLeft) || 0; ir = parseFloat(cs.paddingRight) || 0; ib = parseFloat(cs.paddingBottom) || 0; }
  // 橫向 iPhone：最下面一條是系統手勢區（輕點兩下會叫出 Siri、往上滑會回主畫面），手牌整個往上避開
  if (!port && /iPhone/i.test(navigator.userAgent)) ib = Math.max(ib, 20) + 8;
  // iPhone 橫放（沒開直向鎖定）：底部手勢區會在手牌正下方，網頁鎖不了方向 → 提醒一次去開「直向鎖定」（使用者 2026-12-06 要的）
  if (!port && /iPhone/i.test(navigator.userAgent) && !lsGet('mj_rotTip', 0) && !window.__SRVTEST) setTimeout(() => {
    if (innerHeight > innerWidth || lsGet('mj_rotTip', 0) || $('modal').className === 'open') return;
    lsSet('mj_rotTip', 1);
    showModal('<h2>小提醒</h2><p>手機橫放時，最下面那條「回主畫面」的手勢區會剛好在手牌下面，容易誤觸。</p><p>建議打開<b>控制中心 →「直向鎖定」🔒</b>，手機一樣橫著拿，遊戲會自己轉過來，底部就不會誤觸。</p>', ['知道了']);
  }, 1500);
  const w = (port ? Hd : Wd) - il - ir, h = (port ? Wd : Hd) - it - ib;
  // 很寬的橫向畫面（上方被 App 工具列吃掉高度）改用較矮的設計高度，所有東西等比放大
  const H0 = w / h > 2.15 ? 640 : 720, s = Math.min(w / 1280, h / H0);
  const SW = Math.max(1280, w / s), SH = Math.max(H0, h / s);
  st.classList.toggle('compact', H0 < 720);
  st.style.setProperty('--sw', SW + 'px'); st.style.setProperty('--sh', SH + 'px');
  // 橫向時牌桌留在瀏海安全範圍內（跟直向一樣），兩側留深色邊，不再延伸到瀏海底下
  const fw = SW, bh = SH - 118;
  st.style.setProperty('--il', '0px'); st.style.setProperty('--ir', '0px');
  st.style.setProperty('--fw', fw + 'px'); st.style.setProperty('--bh', bh + 'px'); UI.fw = fw; UI.bh = bh; UI.sw = SW;
  if (G && G.players && MODE !== 'home') setTimeout(render, 0);
  st.style.setProperty('--hw', Math.min(84, Math.floor((SW - (H0 < 720 ? 120 : 150)) / 17.4)) + 'px');
  st.style.transform = port ? `translate(${Wd}px,0) rotate(90deg) scale(${s})` : `translate(${il}px,${it}px) scale(${s})`;
}

// ---- 互動小道具：點對手頭像，丟玫瑰／乾杯／番茄／雞蛋／拖鞋／炸彈（線上四家都看得到） ----
const ZONGZI = '<svg class="festsvg" viewBox="0 0 64 64"><path d="M32 4 L60 56 Q32 64 4 56 Z" fill="#3f9b3a" stroke="#1f5e1c" stroke-width="3" stroke-linejoin="round"/><path d="M32 4 L22 58 M32 4 L44 58" stroke="#7fcf6a" stroke-width="3" fill="none"/><path d="M9 44 Q32 52 55 44" stroke="#c9a15a" stroke-width="5" fill="none"/></svg>';
const PROPS = [['rose', '🌹', '送花'], ['beer', '🍻', '乾杯'], ['tomato', '🍅', '番茄'], ['egg', '🥚', '雞蛋'], ['slipper', '🩴', '拖鞋'], ['bomb', '💣', '炸彈'], ['hongbao', '🧧', '紅包'], ['zongzi', ZONGZI, '粽子'], ['mooncake', '🥮', '月餅'], ['gift', '🎁', '禮物'], ['champagne', '🍾', '香檳']];
const PROP_UPRIGHT = new Set(['rose', 'beer', 'hongbao', 'gift', 'champagne']);
const FEST_PROPS = new Set(['hongbao', 'zongzi', 'mooncake', 'gift', 'champagne']);   // 節慶專屬道具：開了那個節慶主題才能丟
const propList = () => PROPS.filter(p => !FEST_PROPS.has(p[0]) || (theme() && THEMES[theme()].prop === p[0]));   // 紅包只有開新春主題才能丟（別人照樣看得到）   // 飛過去不旋轉
let propCool = 0;
function stageXY(el) {
  // 用版面位置算（不受整個畫面旋轉、縮放影響；手機直拿時畫面會轉 90 度）
  let x = el.offsetWidth / 2, y = el.offsetHeight / 2, e = el;
  while (e && e.id !== 'stage') { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
  return [x, y];
}
function avEl(seat) { const r = (seat - Math.max(0, mySeat()) + 4) % 4, a = $('av' + r); return a && (a.querySelector('.avb') || a); }
function propPick(r) {
  const view = Math.max(0, mySeat()), to = (view + r) % 4;
  let box = $('propPick'); if (!box) { box = document.createElement('div'); box.id = 'propPick'; $('stage').appendChild(box); }
  const el = avEl(to); if (!el) return;
  const [x, y] = stageXY(el);
  box.innerHTML = `<div class="pp-name">${esc(nameOf(to))}</div><div class="pp-row">${propList().map(([k, e, n]) => `<button type="button" data-prop="${k}"><i>${e}</i><small>${n}</small></button>`).join('')}</div>`;
  const half = (propList().length > 6 ? 330 : 250) / 2 + 12;   // 挑選框一半寬：靠邊的頭像也不會被切掉
  box.style.left = Math.max(half, Math.min($('stage').offsetWidth - half, x)) + 'px';
  box.style.top = (r === 2 ? y + 70 : y - 10) + 'px';
  box.className = 'on' + (r === 2 ? ' below' : '');
  box.onclick = e => {
    const b = e.target.closest('[data-prop]'); if (!b) return;
    box.className = '';
    if (now() < propCool) return; propCool = now() + 1500;
    const me = mySeat(); if (me < 0) return;
    if (troom && troom.srv && troom.sendProp) troom.sendProp(to, b.dataset.prop);
    else { propFly(me, to, b.dataset.prop); if (MODE === 'solo' && G.seats[to] && G.seats[to].type === 'ai' && Math.random() < .35) setTimeout(() => propFly(to, me, PROPS[Math.floor(Math.random() * 6)][0]), 1600 + Math.random() * 900); }
  };
  clearTimeout(propPick.t); propPick.t = setTimeout(() => { box.className = ''; }, 4000);
}
// ===== 單機電腦自己講話（2026-12-08，使用者給的台詞）：看牌局發生什麼事挑台詞，桌面看得到時才冒泡泡，不會講太多 =====
const BANTER = {
  open: ['人品好，牌品自然就會好。', '只是打麻將而已，不用賭身家。', '贏要衝，輸要縮。'],
  bad: ['越爛的牌，越要用心打，發脾氣是沒有用的。', '爛牌有爛牌的打法，愈爛的牌愈要用心打。'],
  lose: ['打牌哪有不輸的，輸了再贏回來就是了。', '我這個人最講道理的，你們不跟我講道理，我就跟你們講物理。'],
  win: ['好欸～好運還沒跑！'],
  claim: ['保安！可以讓人這樣打了又打、打了又打的嗎？！'],
  sea: ['你該不會是海底撈月十三么吧？'],
  p5: ['這是五筒扮四筒。'],
  skit1: [[0, '我要替我兒子報仇！'], [1, '我要替我婆婆報仇！']],
  skit2: [[0, '我要替我兒子報仇！'], [1, '婆婆，妳剛才就已經來過了！'], [0, '我剛才來過了嗎？那我有沒有報仇啊？'], [1, '如果妳沒有報仇，妳媳婦就不會幫妳報仇了啊！'], [0, '那我媳婦有沒有幫我報仇啊？']],
};
const BT = { q: [], next: 0, last: 0, hand: -1, prev: null, flags: {}, winStreak: { w: -1, n: 0 }, skit: 0 };
const btPick = a => a[Math.floor(Math.random() * a.length)];
const aiSeats = () => G && G.seats ? G.seats.map((x, i) => x && x.type === 'ai' ? i : -1).filter(i => i >= 0) : [];
function btSay(seat, text, gap = 2600) { if (seat >= 0) BT.q.push({ seat, text, gap }); }
function banterWatch() {
  if (MODE !== 'solo' || !G || !G.players || UI.replay || G.phase === 'lobby') return;
  const ai = aiSeats(); if (!ai.length) return;
  const snap = { phase: G.phase, hand: G.S.hands, melds: G.players.map(p => p.melds.length), river: G.players.map(p => p.river.length), wall: G.wall.length, res: !!G.result };
  const pv = BT.prev; BT.prev = snap;
  if (!pv) return;
  const now = Date.now(), quiet = now - BT.last > 20000;   // 一般台詞至少隔 20 秒
  // 新的一局
  if (snap.hand !== BT.hand && G.phase !== 'result' && G.phase !== 'over' && G.players.every(p => p.hand.length >= 16 || p.melds.length)) {
    BT.hand = snap.hand; BT.flags = {};
    const bad = ai.filter(s => { try { return shanten(counts(G.players[s].hand), 5 - G.players[s].melds.length) >= 5; } catch (e) { return false; } });
    if (bad.length && Math.random() < .5) btSay(btPick(bad), btPick(BANTER.bad));
    else if (Math.random() < .35) btSay(btPick(ai), btPick(BANTER.open));
  }
  // 有人吃碰到第 3 組
  for (let s = 0; s < 4; s++) if (snap.melds[s] > pv.melds[s] && snap.melds[s] >= 3 && !BT.flags.claim) {
    const who = ai.filter(x => x !== s); if (who.length && Math.random() < .6) { BT.flags.claim = 1; btSay(btPick(who), BANTER.claim[0]); }
  }
  // 電腦打出五筒
  for (const s of ai) if (snap.river[s] > pv.river[s] && G.players[s].river[G.players[s].river.length - 1] === 13 && !BT.flags.p5 && quiet && Math.random() < .3) { BT.flags.p5 = 1; btSay(s, BANTER.p5[0]); }
  // 快海底了
  if (snap.wall <= LEAVE + 6 && pv.wall > LEAVE + 6 && !BT.flags.sea && Math.random() < .5) { BT.flags.sea = 1; btSay(btPick(ai), BANTER.sea[0]); }
  // 結算：贏的電腦開心、輸的電腦嘴硬；同一個人連胡兩把，兩個電腦演「報仇」
  if (snap.res && !pv.res && G.result) {
    const r = G.result;
    if (r.draw) return;
    BT.winStreak = BT.winStreak.w === r.w ? { w: r.w, n: BT.winStreak.n + 1 } : { w: r.w, n: 1 };
    const losers = ai.filter(x => x !== r.w);
    if (BT.winStreak.n >= 2 && losers.length >= 2 && BT.skit < 2) {
      const fem = x => ['綺夢', '阿珍'].includes(nameOf(x)); losers.sort((x, y) => fem(y) - fem(x));   // 婆婆、媳婦盡量讓女生演
      const [a, b] = losers, sk = BT.skit === 0 ? BANTER.skit1 : BANTER.skit2; BT.skit++;
      BT.pend = sk.map(([k, t]) => ({ seat: k ? b : a, text: t, gap: 2300 }));
    } else if (ai.includes(r.w) && Math.random() < .7) BT.pend = [{ seat: r.w, text: BANTER.win[0], gap: 2600 }];
    else { const pay = r.payer != null && ai.includes(r.payer) ? r.payer : btPick(losers); if (pay != null && pay >= 0 && Math.random() < .6) BT.pend = [{ seat: pay, text: btPick(BANTER.lose), gap: 2600 }]; }
  }
}
function banterFlush() {
  if (MODE !== 'solo' || !G || !G.players || UI.replay) { BT.q = []; return; }
  // 結算的台詞等下一局桌面出來再講（結算畫面會擋住泡泡）
  if (BT.pend && G.phase !== 'result' && G.phase !== 'over' && !(typeof winShowOn === 'function' && winShowOn())) { BT.q.push(...BT.pend); BT.pend = null; BT.next = Date.now() + 1800; }
  if (!BT.q.length || G.phase === 'result' || G.phase === 'over' || UI.deal || Date.now() < BT.next) return;
  const it = BT.q.shift(); BT.last = Date.now(); BT.next = Date.now() + it.gap;
  try { const pi = PHRASES.indexOf(it.text); if (pi >= 0) chatShow(it.seat, 'p', pi); else chatShow(it.seat, 't', 0, it.text); } catch (e) { }
}
if (!HEADLESS) setInterval(() => { try { banterWatch(); banterFlush(); } catch (e) { } }, 500);
// ===== 等待秒數＋催一下（2026-12-07，有人睡著牌局停住）：輪到某人超過 20 秒沒動作，他頭像旁跳秒數，別人可以按「催」，他的手機會響、會震 =====
const WAIT_SHOW = 20;
function waitWho() {
  if (!G || !G.wait || !(MODE === 'host' || MODE === 'client') || G.phase === 'over' || UI.replay) return [];
  const w = G.wait; if (!['turn', 'claim', 'rob', 'ting', 'ting0'].includes(w.kind)) return [];
  return w.seats.filter(x => !w.ans[x] && G.seats[x] && G.seats[x].type === 'human' && x !== mySeat());
}
function waitTick() {
  let box = $('waitTags'); const st = $('stage'); if (!st) return;
  if (!box) { box = document.createElement('div'); box.id = 'waitTags'; st.appendChild(box); }
  const w = G && G.wait, who = waitWho();
  if (!w || !who.length) { if (box.innerHTML) box.innerHTML = ''; UI.wsince = null; return; }
  if (!UI.wsince || UI.wsince.id !== w.id) UI.wsince = { id: w.id, t: Date.now() };
  const sec = Math.floor((Date.now() - UI.wsince.t) / 1000);
  if (sec < WAIT_SHOW) { if (box.innerHTML) box.innerHTML = ''; return; }
  const off = new Set(offSeats(w));
  box.innerHTML = who.map(x => {
    const a = avEl(x); if (!a) return ''; const [cx, cy] = stageXY(a);
    return `<div class="wtag" style="left:${cx}px;top:${cy + 70}px"><span>⏳ ${sec} 秒</span>${off.has(x) ? '' : Date.now() - (UI.nudgeAt || 0) < 8000 ? '<button type="button" disabled>已催</button>' : `<button type="button" data-nudge="${x}">催一下</button>`}</div>`;
  }).join('');
}
if (!HEADLESS) setInterval(() => { try { waitTick(); } catch (e) { } }, 1000);
if (!HEADLESS) document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-nudge]'); if (!b || !troom || !troom.sendProp) return;
  const to = +b.dataset.nudge, t = Date.now(); if (t - (UI.nudgeAt || 0) < 8000) { toastShow(-1, '剛催過了', '等幾秒再催'); return; }
  UI.nudgeAt = t; troom.sendProp(to, 'nudge'); b.textContent = '已催'; b.disabled = true;
});
function nudgeRecv(m) {
  if (m.to === mySeat()) {
    toastShow(-1, '輪到你囉！', `${nameOf(m.from)} 在催你`);
    try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) { }
    sfx('clink') || tones([1318, 1760, 1318, 1760], .1, 'triangle', .2, .05);
  } else toastShow(-1, '催一下', `${nameOf(m.from)} 催了 ${nameOf(m.to)}`);
}
function propRecv(m) { if (!G || !G.players) return; if (m.kind === 'nudge') return nudgeRecv(m); if ([m.from, m.to].every(x => x >= 0 && x < 4) && PROPS.some(p => p[0] === m.kind)) propFly(m.from, m.to, m.kind); }
function propFly(from, to, kind) {
  const a = avEl(from), b = avEl(to), st = $('stage'); if (!a || !b || !st) return;
  const P = PROPS.find(p => p[0] === kind); if (!P) return;
  const [x1, y1] = stageXY(a), [x2, y2] = stageXY(b);
  const f = document.createElement('div'); f.className = 'pfly'; f.innerHTML = P[1]; st.appendChild(f);
  const mx = (x1 + x2) / 2, my = Math.max(40, Math.min(y1, y2) - 120 - Math.abs(x2 - x1) * .08);
  const anim = f.animate([
    { transform: `translate(${x1}px,${y1}px) translate(-50%,-50%) rotate(0deg) scale(.8)` },
    { transform: `translate(${mx}px,${my}px) translate(-50%,-50%) rotate(${PROP_UPRIGHT.has(kind) ? 0 : 360}deg) scale(1.3)` },
    { transform: `translate(${x2}px,${y2}px) translate(-50%,-50%) rotate(${PROP_UPRIGHT.has(kind) ? 0 : 720}deg) scale(1)` }
  ], { duration: 700, easing: 'cubic-bezier(.3,.1,.5,1)', fill: 'forwards' });
  try { tones([660, 880], .08, 'sine', .08, .05); } catch (e) { }
  anim.onfinish = () => {
    f.remove();
    const hit = document.createElement('div'); hit.className = 'phit ' + kind; hit.style.left = x2 + 'px'; hit.style.top = y2 + 'px';
    if (kind === 'rose') hit.innerHTML = '<b>🌹</b>' + [0, 1, 2, 3, 4, 5].map(i => `<i style="--dx:${(i - 2.5) * 22}px;--d:${i * 60}ms">💗</i>`).join('');
    if (kind === 'tomato') hit.innerHTML = '<s></s><b>🍅</b>';
    if (kind === 'bomb') hit.innerHTML = '<s></s><b>💥</b>';
    if (kind === 'egg') hit.innerHTML = '<s></s><b>🥚</b><u>🍳</u>';
    if (kind === 'slipper') hit.innerHTML = '<b>🩴</b><u>💫</u>';
    if (kind === 'hongbao') hit.innerHTML = '<b>🧧</b><em>恭喜發財</em>' + [0, 1, 2, 3, 4, 5].map(i => `<i style="--dx:${(i - 2.5) * 22}px;--d:${150 + i * 60}ms">🪙</i>`).join('');
    if (kind === 'zongzi') hit.innerHTML = `<b>${ZONGZI}</b><em>端午安康</em>`;
    if (kind === 'mooncake') hit.innerHTML = '<b>🥮</b><em>中秋快樂</em>' + [0, 1, 2, 3, 4].map(i => `<i style="--dx:${(i - 2) * 22}px;--d:${150 + i * 70}ms">✨</i>`).join('');
    if (kind === 'gift') hit.innerHTML = '<b>🎁</b><em>聖誕快樂</em>' + [0, 1, 2, 3, 4, 5].map(i => `<i style="--dx:${(i - 2.5) * 22}px;--d:${150 + i * 60}ms">⭐</i>`).join('');
    if (kind === 'champagne') hit.innerHTML = '<b>🍾</b><em>新年快樂</em>' + [0, 1, 2, 3, 4, 5].map(i => `<i style="--dx:${(i - 2.5) * 22}px;--d:${120 + i * 60}ms">🎉</i>`).join('');
    if (kind === 'beer') hit.innerHTML = '<b>🍻</b>' + [0, 1, 2, 3, 4].map(i => `<i style="--dx:${(i - 2) * 20}px;--d:${120 + i * 70}ms">🫧</i>`).join('');
    st.appendChild(hit); setTimeout(() => hit.remove(), 1800);
    if (kind === 'bomb' || kind === 'slipper') { b.classList.remove('pshake'); void b.offsetWidth; b.classList.add('pshake'); setTimeout(() => b.classList.remove('pshake'), 700); }
    try {
      if (kind === 'rose') sfx('flower', .8) || tones([784, 988, 1175, 1568], .14, 'sine', .14, .08);
      else if (kind === 'tomato') sfx('splat') || (clack(1, .55), clack(.6, .4));
      else if (kind === 'egg') sfx('egg') || sfx('splat', .8, 1.3) || (clack(1, .5), clack(.7, .35));
      else if (kind === 'slipper') sfx('slap') || sfx('slam', .9, 1.4) || clack(1, .7);
      else if (kind === 'hongbao') sfx('coins') || tones([1568, 2093, 2637], .12, 'triangle', .14, .07);
      else if (kind === 'zongzi') tones([392, 523, 659], .14, 'triangle', .14, .08);
      else if (kind === 'mooncake') tones([784, 988, 1175, 1568], .16, 'sine', .12, .09);
      else if (kind === 'gift') tones([1319, 1568, 1976, 2637], .14, 'triangle', .12, .08);
      else if (kind === 'champagne') sfx('clink') || tones([180, 2350, 2480], .3, 'sine', .12, .09);
      else if (kind === 'beer') sfx('clink') || tones([2350, 2480], .5, 'sine', .12, .11);
      else sfx('boom') || (tones([110, 82, 65], .25, 'sawtooth', .22, .06), clack(1, .3));
    } catch (e) { }
  };
}
if (!HEADLESS) document.addEventListener('click', e => {
  const av = e.target.closest('#av1,#av2,#av3');
  if (!av || !G || !G.players || G.phase === 'lobby' || UI.replay || mySeat() < 0) return;
  if (MODE === 'client' && !(troom && troom.srv)) return;
  propPick(+av.id.slice(2));
});
// ---- 震動提醒 ----
function buzz(p) { if (SND.vib && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) { } } }
function vibCheck() {
  const w = G && G.wait, me = mySeat();
  if (!w || me < 0 || UI.replay || !w.seats || !w.seats.includes(me) || UI.vibW === w.id || UI.deal) return;
  UI.vibW = w.id;
  if (w.kind === 'claim') { const o = w.opts && w.opts[me]; buzz(o && o.win ? [90, 60, 90] : [40, 50, 40]); }
  else if (w.kind === 'turn') buzz(35);
}
// ---- 背景音樂：輕鬆鋼琴，寫好的固定曲子（16 小節）循環播放 ----
// 開啟時用 OfflineAudioContext 先把整首「彈」成一段音檔（約 55 秒，含殘響），之後無縫循環，不用下載音檔
const BGM = { on: false, gain: null, src: null, buf: null, making: null };
const BGM_SONG = (() => {
  const B = 60 / 70;   // 每拍秒數（70 BPM）
  // 和弦：低音根音（MIDI）＋分解和弦（從根音算起的半音）
  const MAJ7 = [0, 7, 11, 16, 19, 16, 11, 7], MIN7 = [0, 7, 10, 15, 19, 15, 10, 7], SIX = [0, 7, 9, 16, 19, 16, 9, 7], SUS = [0, 7, 10, 17, 19, 17, 10, 7], DOM = [0, 7, 10, 16, 19, 16, 10, 7];
  const ch = [[48, MAJ7], [48, MAJ7], [45, MIN7], [45, MIN7], [41, MAJ7], [41, MAJ7], [43, SIX], [43, SIX], [40, MIN7], [40, MIN7], [45, MIN7], [45, MIN7], [38, MIN7], [38, MIN7], [43, SUS], [43, DOM]];
  // 旋律：每小節 [音高, 拍數]
  const mel = [[[76, 1], [79, 1], [71, 2]], [[72, 3], [74, 1]], [[76, 1], [72, 1], [69, 2]], [[67, 2], [69, 1], [72, 1]],
    [[69, 1], [72, 1], [76, 2]], [[77, 1], [76, 1], [72, 2]], [[74, 3], [76, 1]], [[74, 4]],
    [[79, 1], [76, 1], [71, 2]], [[74, 1], [76, 1], [79, 2]], [[81, 2], [79, 1], [76, 1]], [[72, 4]],
    [[77, 1], [76, 1], [74, 1], [72, 1]], [[69, 2], [72, 2]], [[74, 2], [71, 1], [74, 1]], [[67, 4]]];
  const notes = [];
  ch.forEach(([r, arp], bar) => {
    const t0 = bar * 4 * B;
    arp.forEach((iv, i) => notes.push([t0 + i * B / 2, r + iv, B * (i === 0 ? 3.5 : 1.2), i === 0 ? .34 : .2]));
  });
  mel.forEach((m, bar) => { let t = bar * 4 * B; for (const [k, d] of m) { notes.push([t + .012, k, d * B * 1.05, .5]); t += d * B; } });
  return { notes, len: 16 * 4 * B };
})();
function bgmRender() {
  if (BGM.making) return BGM.making;
  const SR = 32000, TAIL = 3, L = BGM_SONG.len;
  const oc = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, Math.ceil((L + TAIL) * SR), SR);
  // 殘響：衰減的雜訊脈衝
  const ir = oc.createBuffer(2, Math.floor(2.4 * SR), SR);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2); }
  const conv = oc.createConvolver(); conv.buffer = ir;
  const dry = oc.createGain(), wet = oc.createGain(); dry.gain.value = .8; wet.gain.value = .3;
  const bus = oc.createBiquadFilter(); bus.type = 'lowpass'; bus.frequency.value = 3800;
  bus.connect(dry); bus.connect(conv); conv.connect(wet); dry.connect(oc.destination); wet.connect(oc.destination);
  for (const [t, k, dur, v] of BGM_SONG.notes) {
    const f = 440 * Math.pow(2, (k - 69) / 12), decay = Math.min(4, 2.2 * Math.pow(220 / f, .45));
    const g = oc.createGain(); g.connect(bus);
    const end = t + dur, off = end + .35;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006);
    g.gain.setTargetAtTime(0, t + .006, decay / 3);
    g.gain.setTargetAtTime(0, end, .09);
    // 鋼琴音色：幾個泛音，越高越小聲、越快消失，頻率稍微拉開（弦的不諧和）
    for (let n = 1; n <= 7; n++) {
      const fn = f * n * Math.sqrt(1 + .00035 * n * n); if (fn > 9000) break;
      const o = oc.createOscillator(), a = oc.createGain();
      o.type = 'sine'; o.frequency.value = fn;
      a.gain.setValueAtTime(.55 / Math.pow(n, 1.35), t); a.gain.setTargetAtTime(0, t, decay / (1 + n * .9));
      o.connect(a); a.connect(g); o.start(t); o.stop(off + .1);
    }
  }
  BGM.making = oc.startRendering().then(rb => {
    const ac = SND.ctx, n = Math.ceil(L * SR), src = rb.getChannelData(0);
    const out = ac.createBuffer(1, n, SR), d = out.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = src[i];
    for (let i = n; i < src.length; i++) d[i - n] += src[i];   // 結尾的殘響接回開頭，循環時不會斷
    let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i]));
    const sc = pk > 0 ? .9 / pk : 1; for (let i = 0; i < n; i++) d[i] *= sc;
    BGM.buf = out; return out;
  }).catch(e => { BGM.making = null; throw e; });
  return BGM.making;
}
function bgmStart() {
  if (BGM.on || !SND.bgm || !SND.on || HEADLESS) return;
  const ac = SND.ctx; if (!ac) return;
  BGM.on = true;
  bgmRender().then(buf => {
    if (!BGM.on || BGM.src) return;
    const s = ac.createBufferSource(); s.buffer = buf; s.loop = true;
    BGM.gain = ac.createGain(); BGM.gain.gain.value = 0; BGM.gain.gain.linearRampToValueAtTime(.32, ac.currentTime + 2);
    s.connect(BGM.gain); BGM.gain.connect(ac.destination); s.start(); BGM.src = s;
  }).catch(() => { BGM.on = false; });
}
function bgmStop() {
  BGM.on = false; const s = BGM.src, g = BGM.gain; BGM.src = null;
  try { const ac = SND.ctx; if (g) g.gain.linearRampToValueAtTime(0, ac.currentTime + .8); setTimeout(() => { try { s && s.stop(); g && g.disconnect(); } catch (e) { } }, 900); } catch (e) { }
}
if (!HEADLESS) document.addEventListener('visibilitychange', () => { if (document.hidden) { if (BGM.on) { bgmStop(); BGM.resume = true; } } else if (BGM.resume) { BGM.resume = false; setTimeout(bgmStart, 400); } });
// 名字牌：紅緞帶金邊、金色書法字，頭像金框（胡牌演出、大牌特效、上方橫條共用）
function nplate(seat, small) {
  let pic = ''; try { const st = G.seats[seat] || {}; if (st.pic && picOk(st.pic)) pic = `<span class="np-av"><img src="${esc(st.pic)}" alt=""></span>`; } catch (e) { }
  return `<span class="nplate${small ? ' sm' : ''}"><i class="orn">✦</i>${pic}<span class="np-nm">${esc(nameOf(seat))}</span><i class="orn">✦</i></span>`;
}
// ---- 胡牌／自摸演出：誰胡、誰放槍、胡哪一張，大大地秀出來，停一下讓大家看清楚攤開的牌，再進小計（點一下可跳過） ----
const WS = { key: '', until: 0, t: [] };
const winShowOn = () => !!(WS.key && Date.now() < WS.until);
function winShowEnd() {
  WS.t.forEach(clearTimeout); WS.t = []; WS.until = 0;
  const el = $('winShow'); if (el) { el.className = ''; el.innerHTML = ''; }
  document.querySelectorAll('.avb.wsWin,.avb.wsPay').forEach(x => x.classList.remove('wsWin', 'wsPay'));
  const bw = $('bigWin'); if (bw && bw.className) { clearTimeout(bigWinCheck.t); bw.className = ''; bw.innerHTML = ''; }
  try { render(); } catch (e) { }
}
function winShowCheck() {
  const r = G && G.result;
  if (!r || r.draw || G.phase !== 'result' || UI.replay || HEADLESS) return;
  const key = G.mid + '-' + G.S.hands; if (WS.key === key) return;
  WS.key = key; UI.bigKey = key;   // 大牌特效改由演出裡接著放
  const tsumo = r.payer === null || r.payer === undefined || r.payer < 0;
  // 大牌（使用者選 A）：不另外跳大牌特效，大字下面直接出牌型和台數、彩帶、光環、閃光
  const bi = bigInfo(r), merge = !!bi, dur = bi ? (bi.big ? 4800 : 4200) : 3200;
  WS.until = Date.now() + dur;
  let el = $('winShow'); if (!el) { el = document.createElement('div'); el.id = 'winShow'; $('stage').appendChild(el); }
  const word = r.special ? r.res.items[0][0] : tsumo ? '自摸' : '胡';
  const tags = ((r.res && r.res.items) || []).map(x => x[0]).filter(n => /^(槓上開花|海底撈月|河底撈魚|搶槓|天胡|地胡|人胡|一炮雙響)$/.test(n));
  { const b0 = bigInfo(r); if (b0) for (let i = tags.length - 1; i >= 0; i--) if (b0.name.includes(tags[i])) tags.splice(i, 1); }   // 牌型名稱已經寫在下面的就不再當標籤
  const pic = (() => { try { const st = G.seats[r.w] || {}; return st.pic && picOk(st.pic) ? `<span class="av"><img src="${esc(st.pic)}" alt=""></span>` : ''; } catch (e) { return ''; } })();
  const sparks = Array.from({ length: 26 }, (_, i) => { const a = i / 26 * Math.PI * 2, d = 160 + Math.random() * 200; return `<b class="spark" style="--dx:${Math.round(Math.cos(a) * d)}px;--dy:${Math.round(Math.sin(a) * d * .7)}px;--c:${['#ffd76a', '#fff3c4', '#ff8a3c', '#ffe066'][i % 4]}"></b>`; }).join('');
  const sum = `${nplate(r.w, true)}<b class="wd">${esc(word)}</b>`;   // 誰放槍只看頭像紅框
  el.innerHTML = `<div class="ws-bg"></div><div class="ws-rays"></div><div class="ws-flash"></div>${sparks}
    <div class="ws-box"><div class="ws-who">${nplate(r.w)}</div>
      <b class="ws-big">${esc(word)}</b>
      ${r.special ? '' : `<div class="ws-row"><span class="ws-tile">${tileHTML(r.winTile)}</span></div>`}
      ${tags.map(t => `<span class="ws-tag">${esc(t)}</span>`).join('')}
      ${merge ? `<div class="ws-hand">${r.special ? '' : `<b>${esc(bi.name)}</b>`}<em>${bi.tai} 台</em></div>` : ''}</div>
    ${merge ? '<div class="ws-ring"></div><div class="ws-ring r2"></div>' : ''}<div class="ws-skip">點一下看結算</div>`;
  el.className = 'on' + (tsumo ? ' ts' : ' ron') + (r.special ? ' sp' : '');
  el.onclick = () => { if (Date.now() > WS.until - dur + 700) winShowEnd(); };
  try { const a = avEl(r.w); if (a) a.classList.add('wsWin'); if (!tsumo && r.payer >= 0) { const b = avEl(r.payer); if (b) b.classList.add('wsPay'); } } catch (e) { }
  try { const f = $('felt'); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); } catch (e) { }
  buzz(bi && bi.big ? [120, 60, 120] : [90, 50, 60]);
  if (theme()) WS.t.push(setTimeout(() => { try { theme() === 'cny' ? cnyFirecracker() : festWin(theme()); } catch (e) { } }, 500));
  if (merge) {
    el.classList.add('merge'); if (bi.big) el.classList.add('huge');
    const glints = Array.from({ length: bi.big ? 22 : 14 }, () => `<u class="gl" style="--x:${Math.round(-280 + Math.random() * 560)}px;--y:${Math.round(-150 + Math.random() * 300)}px;--d:${(.6 + Math.random() * 1.8).toFixed(2)}s;--s:${(.6 + Math.random() * .9).toFixed(2)}">✦</u>`).join('');
    el.insertAdjacentHTML('beforeend', glints + Array.from({ length: bi.big ? 44 : 26 }, (_, i) => `<i class="cf" style="--x:${Math.round(Math.random() * 100)}%;--d:${(.7 + Math.random() * .9).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${['#ffd76a', '#ff5a4d', '#7be3b3', '#8fc3ff', '#fff'][i % 5]}"></i>`).join(''));
    WS.t.push(setTimeout(() => { try { sfx('bigwin', .8) || tones(bi.big ? [523, 659, 784, 1047, 1319, 1568] : [523, 659, 784, 1047], .16, 'triangle', .2, .09); } catch (e) { } buzz(bi.big ? [100, 60, 100, 60, 200] : [80, 60, 80]); }, 750));
  }
  WS.t.push(setTimeout(winShowEnd, dur));
  try { $('rp').className = ''; } catch (e) { }
}
// 新春主題：胡牌時放鞭炮（紅紙片＋火花＋劈哩啪啦）
function cnyFirecracker() {
  let el = $('cnyFire'); if (!el) { el = document.createElement('div'); el.id = 'cnyFire'; $('stage').appendChild(el); }
  const bits = Array.from({ length: 46 }, (_, i) => `<i style="--x:${Math.round(Math.random() * 100)}%;--d:${(Math.random() * 1.1).toFixed(2)}s;--t:${(1.8 + Math.random()).toFixed(2)}s;--r:${Math.round(Math.random() * 900 - 450)}deg;--c:${['#e3231a', '#c4120d', '#ff4a3a', '#ffd76a'][i % 4]}"></i>`).join('');
  const pops = Array.from({ length: 16 }, () => `<u style="--x:${Math.round(10 + Math.random() * 80)}%;--y:${Math.round(10 + Math.random() * 60)}%;--d:${(Math.random() * 1.3).toFixed(2)}s"></u>`).join('');
  el.innerHTML = bits + pops;
  sfx('fire', .9) || tones([200, 180, 220, 160], .04, 'square', .06, .05);
  clearTimeout(cnyFirecracker.t); cnyFirecracker.t = setTimeout(() => { el.innerHTML = ''; }, 3200);
}
// 其他節慶胡牌特效：端午水花＋鼓聲、中秋孔明燈＋桂花、聖誕雪花＋鈴鐺、跨年煙火
function festWin(k) {
  let el = $('festFx'); if (!el) { el = document.createElement('div'); el.id = 'festFx'; $('stage').appendChild(el); }
  const R = (a, b) => a + Math.random() * (b - a), f = v => v.toFixed(2);
  let h = '';
  if (k === 'ny') {   // 煙火：5 團，每團 18 顆往外散
    h += Array.from({ length: 5 }, (_, n) => `<u class="fw" style="--x:${f(R(15, 85))}%;--d:${f(n * .35)}s"></u>`).join('');
    for (let n = 0; n < 5; n++) { const x = R(15, 85), y = R(12, 45), d = n * .35, c = ['#ffd76a', '#ff5a8a', '#7fd3ff', '#9dff8a', '#d59bff'][n];
      for (let j = 0; j < 24; j++) { const a = j / 24 * Math.PI * 2, r = R(120, 190); h += `<i style="--x:${f(x)}%;--y:${f(y)}%;--c:${c};--d:${f(d)}s;--t:1.7s;--w:11px;--h:11px;--dx:${f(Math.cos(a) * r)}px;--dy:${f(Math.sin(a) * r + 30)}px"></i>`; } }
    [0, .35, .7, 1.05, 1.4].forEach(d => setTimeout(() => { try { tones([90, 70], .25, 'sawtooth', .12, .04); tones([2400, 1800, 2600], .05, 'square', .03, .03); } catch (e) { } }, d * 1000));
  } else if (k === 'xmas') {
    h = Array.from({ length: 40 }, (_, i) => `<b style="--x:${f(R(0, 100))}%;--d:${f(R(0, 1.2))}s;--t:${f(R(2, 3.2))}s;--r:${Math.round(R(-360, 360))}deg;--s:${Math.round(R(18, 36))}px">${i % 6 ? '❄️' : '⭐'}</b>`).join('');
    tones([1319, 1568, 1319, 1568, 2093], .22, 'sine', .14, .16);
  } else if (k === 'moon') {
    h = Array.from({ length: 7 }, () => `<em style="--x:${f(R(8, 88))}%;--d:${f(R(0, 1))}s;--t:${f(R(2.6, 3.4))}s;--dx:${Math.round(R(-40, 40))}px;--s:${Math.round(R(30, 46))}px">🏮</em>`).join('')
      + Array.from({ length: 30 }, () => `<b style="--x:${f(R(0, 100))}%;--d:${f(R(0, 1.4))}s;--t:${f(R(2.2, 3.2))}s;--r:${Math.round(R(-300, 300))}deg;--s:${Math.round(R(12, 20))}px;color:#ffcf4a">✿</b>`).join('');
    tones([523, 659, 784, 1047, 1319], .3, 'sine', .12, .14);
  } else if (k === 'dw') {   // 水花往上噴再落下＋咚咚鼓聲
    h += '<em style="--x:44%;--d:0s;--t:3s;--dx:0px;--s:90px">🐉</em>';
    for (let j = 0; j < 46; j++) { const x = R(8, 92); h += `<i style="--x:${f(x)}%;--y:96%;--c:${j % 3 ? '#9fe6ff' : '#ffffff'};--d:${f(R(0, .9))}s;--t:1.6s;--w:14px;--h:18px;--dx:${Math.round(R(-60, 60))}px;--dy:-${Math.round(R(160, 300))}px"></i>`; }
    [0, .3, .6, .75, 1.05].forEach(d => setTimeout(() => { try { tones([110, 70], .18, 'sine', .3, .02); } catch (e) { } }, d * 1000));
  }
  el.innerHTML = h;
  clearTimeout(festWin.t); festWin.t = setTimeout(() => { el.innerHTML = ''; }, 4000);
}
// ---- 大牌胡牌特效 ----
const BIG_SET = new Set(['清一色', '字一色', '大三元', '小四喜', '大四喜', '五暗坎', '四暗坎', '天胡', '地胡', '人胡', '天聽', '地聽', '咪幾', '八仙過海', '七搶一', '嚦咕嚦咕', '碰碰胡', '混一色', '小三元', '全求', '槓上開花', '海底撈月', '海底撈魚', '搶槓']);
function bigInfo(r) {
  const items = (r.res && r.res.items || []).filter(x => BIG_SET.has(x[0])).sort((a, b) => b[1] - a[1]);
  const tai = Math.max(0, ...(r.pays || []).map(x => x.tai));
  if (!items.length && tai < 8) return null;
  return { items, tai, name: items.length ? items.slice(0, 2).map(x => x[0]).join('・') : `${tai} 台大牌`, big: !!(r.special || tai >= 8 || (items[0] && items[0][1] >= 8)) };
}
function bigWinCheck() {
  const r = G && G.result; if (!r || r.draw || G.phase !== 'result' || UI.replay) return;
  const key = G.mid + '-' + G.S.hands; if (UI.bigKey === key) return; UI.bigKey = key;
  const bi = bigInfo(r); if (!bi) return;
  const { items, tai, name, big } = bi;
  let el = $('bigWin'); if (!el) { el = document.createElement('div'); el.id = 'bigWin'; $('stage').appendChild(el); }
  const conf = Array.from({ length: big ? 36 : 20 }, (_, i) => `<i style="--x:${Math.round(Math.random() * 100)}%;--d:${(Math.random() * .6).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${['#ffd76a', '#ff5a4d', '#7be3b3', '#8fc3ff', '#fff'][i % 5]}"></i>`).join('');
  const glints = Array.from({ length: big ? 22 : 14 }, () => `<u style="--x:${Math.round(-260 + Math.random() * 520)}px;--y:${Math.round(-120 + Math.random() * 240)}px;--d:${(Math.random() * 1.6).toFixed(2)}s;--s:${(.6 + Math.random() * .9).toFixed(2)}">✦</u>`).join('');
  el.innerHTML = `<div class="bw-flash"></div><div class="bw-rays"></div>${big ? '<div class="bw-rays r2"></div>' : ''}<div class="bw-ring"></div><div class="bw-ring r2"></div><div class="bw-box">${nplate(r.w)}<b>${esc(name)}</b><em>${tai} 台</em><span class="bw-glints">${glints}</span></div>${conf}`;
  try { const f = $('felt'); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); } catch (e) { }
  el.className = 'on' + (big ? ' big' : '');
  clearTimeout(bigWinCheck.t); bigWinCheck.t = setTimeout(() => { el.className = ''; el.innerHTML = ''; }, big ? 3200 : 2500);
  try { sfx('bigwin', .8) || tones(big ? [523, 659, 784, 1047, 1319, 1568] : [523, 659, 784, 1047], .16, 'triangle', .2, .09); } catch (e) { }
  buzz(big ? [100, 60, 100, 60, 200] : [80, 60, 80]);
}
// ---- 戰績排行（雲端記錄每個人打過的每一局；可選日期區間看加總） ----
const twDate = (t = Date.now()) => new Date(t + 8 * 3600e3).toISOString().slice(0, 10);   // 台灣日期 YYYY-MM-DD
const twShift = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
function statsRange(k) {   // 快選 → [從, 到]；'all' 回 null
  const t = twDate(), mo = t.slice(0, 8) + '01', dow = (new Date(t + 'T00:00:00Z').getUTCDay() + 6) % 7;
  if (k === 'today') return [t, t];
  if (k === 'yest') { const y = twShift(t, -1); return [y, y]; }
  if (k === 'week') return [twShift(t, -dow), t];
  if (k === 'd7') return [twShift(t, -6), t];
  if (k === 'month') return [mo, t];
  if (k === 'lmonth') { const e = twShift(mo, -1); return [e.slice(0, 8) + '01', e]; }
  if (k === 'd30') return [twShift(t, -29), t];
  return null;
}
const STAT_QK = [['all', '全部'], ['today', '今天'], ['yest', '昨天'], ['week', '本週'], ['d7', '近 7 天'], ['month', '本月'], ['lmonth', '上個月'], ['d30', '近 30 天']];
async function statsShow(sel) {
  const first = !sel || !$('stq');   // 從大廳按：重開視窗（沿用上次選的區間）
  sel = sel || statsShow.sel || { k: 'all' }; statsShow.sel = sel;
  const rng = sel.k === 'custom' ? [sel.from, sel.to] : statsRange(sel.k);
  if (first) showModal('<h2>戰績排行</h2><p class="sub">讀取中…</p>', ['關閉']);
  else { $('stq').classList.add('busy'); }
  let list = [], d0 = '';
  const fail = msg => { if ($('stq')) { $('stq').classList.remove('busy'); $('stb').innerHTML = `<p class="note">${msg}</p>`; } else if ($('card')) $('card').querySelector('.sub').textContent = msg; };
  try {
    const t = window.__SRVTEST;
    const o = await srvPost('/stats', { session: srvSession(), ...(rng ? { from: rng[0], to: rng[1] } : {}), ...(t ? { test: t.key, uid: t.uid, name: t.name } : {}) });
    if (o && o.e === 'member') return fail('線上對戰開放後，就能看到戰績排行。');
    if (!o || !o.ok) throw 0; list = (o.list || []).filter(x => x.h || x.m); d0 = o.d0 || '';
  } catch (e) { return fail('讀不到戰績，請確認網路後再試一次。'); }
  if (statsShow.sel !== sel) return;   // 讀取中又換了區間
  list.sort((a, b) => b.sc - a.sc);
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
  const rows = list.map((x, i) => `<tr class="${x.me ? 'me' : ''}"><td class="rk">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</td><td class="pn"><span>${x.p ? `<img src="${esc(x.p)}" alt="" referrerpolicy="no-referrer">` : ''}<b>${esc(x.n || '玩家')}</b></span></td><td class="sc ${x.sc >= 0 ? 'pos' : 'neg'}">${x.sc > 0 ? '+' : ''}${x.sc}</td><td>${x.m}<small>（第一 ${x.f}）</small></td><td>${x.h}</td><td>${pct(x.w, x.h)}</td><td>${x.z}</td><td>${pct(x.d, x.h)}</td><td>${x.mt ? `${x.mt} 台<small>${esc(x.mtn || '')}</small>` : '—'}</td></tr>`).join('');
  const md = d => d ? +d.slice(5, 7) + '/' + +d.slice(8) : '';
  const lbl = rng ? (rng[0] === rng[1] ? md(rng[0]) : `${rng[0].slice(0, 4) !== rng[1].slice(0, 4) ? rng[0].slice(0, 4) + '/' : ''}${md(rng[0])} ～ ${md(rng[1])}`) : '全部時間';
  const early = rng && (!d0 || rng[0] < d0) ? `<span class="stw">每日紀錄從 ${d0 ? md(d0) : '今天'} 開始，更早的只算在「全部」。</span>` : '';
  const table = list.length ? `<div class="stt"><table><thead><tr><th></th><th>玩家</th><th>${rng ? '輸贏' : '總輸贏'}</th><th>將數</th><th>局數</th><th>胡牌率</th><th>自摸</th><th>放槍率</th><th>最大台數</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="note">${rng ? '這段期間沒有打牌紀錄。' : '還沒有紀錄，打完一局就會出現。'}</p>`;
  const body = `<p class="sub"><b>${lbl}</b>　依輸贏排名${early ? '　' + early : ''}</p>${table}`;
  if (first) {
    const t = twDate(), cf = sel.k === 'custom' ? sel : { from: (rng || [twShift(t, -6)])[0], to: (rng || [0, t])[1] };
    $('card').innerHTML = `<div class="statw"><h2>戰績排行</h2><div id="stq" class="stq">${STAT_QK.map(([k, n]) => `<button type="button" data-k="${k}" class="${sel.k === k ? 'on' : ''}">${n}</button>`).join('')}<span class="stc"><input type="date" id="stf" value="${cf.from}" max="${t}"><i>～</i><input type="date" id="stt2" value="${cf.to}" max="${t}"><button type="button" data-k="custom" class="${sel.k === 'custom' ? 'on' : ''}">查詢</button></span></div><div id="stb">${body}</div><div class="btns"><button type="button" onclick="document.getElementById('modal').className=''">關閉</button></div></div>`;
    $('stq').onclick = e => {
      const k = e.target.closest('button') && e.target.closest('button').dataset.k; if (!k) return;
      let s2 = { k };
      if (k === 'custom') { let f = $('stf').value, g = $('stt2').value; if (!f || !g) return; if (f > g) [f, g] = [g, f]; $('stf').value = f; $('stt2').value = g; s2 = { k, from: f, to: g }; }
      else { const r = statsRange(k); if (r) { $('stf').value = r[0]; $('stt2').value = r[1]; } }
      $('stq').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === k));
      statsShow(s2);
    };
    // 改了日期就直接查（不用再按查詢）
    ['stf', 'stt2'].forEach(id => $(id).onchange = () => { const f = $('stf').value, g = $('stt2').value; if (f && g) $('stq').querySelector('[data-k="custom"]').click(); });
  } else { $('stq').classList.remove('busy'); $('stb').innerHTML = body; }
}
// ---- 快捷語、表情、聊天（同桌四家都看得到；快捷語會唸出來） ----
const PHRASES = ['快點啦～', '等我一下', '好牌！', '又放槍了', '運氣真好', '我要胡了喔', '不好意思', '謝謝大家', '牌好爛喔', '穩了穩了', '手氣好背', '你在聽什麼', '別放槍喔', '大牌來了', '恭喜恭喜', '再來一將',
  '人品好，牌品自然就會好。', '越爛的牌，越要用心打，發脾氣是沒有用的。', '爛牌有爛牌的打法，愈爛的牌愈要用心打。', '只是打麻將而已，不用賭身家。', '打牌哪有不輸的，輸了再贏回來就是了。', '這是五筒扮四筒。', '你該不會是海底撈月十三么吧？', '好欸～好運還沒跑！', '我要替我兒子報仇！', '我要替我婆婆報仇！', '婆婆，妳剛才就已經來過了！', '我剛才來過了嗎？那我有沒有報仇啊？', '如果妳沒有報仇，妳媳婦就不會幫妳報仇了啊！', '那我媳婦有沒有幫我報仇啊？', '保安！可以讓人這樣打了又打、打了又打的嗎？！', '我這個人最講道理的，你們不跟我講道理，我就跟你們講物理。', '贏要衝，輸要縮。',
  '你明知輸定了還跟我賭，所以說每個賭徒都有他們的藉口。', '我這裡有一張瑞士銀行的本票。', '跟我賭，是你的不幸。', '年輕人終究是年輕人，太衝動了。', '小賭可以養家糊口，大賭可以創業致富。', '高義，你他媽雜碎！', '公海到了沒？', '不行，我笑得好難看的。', '賭神怎麼還不變超級賽亞人？', '要殺我？沒那麼容易，我已經買了三千萬美金的人壽保險！', '他好像永遠對著你笑，笑得你心裡發寒。', '龍五的手上只要有槍，誰都沒有辦法殺他的。', '同花打不打得過Full house？那除非你爸變成了兔子！', '我老爸不只變成了兔子，還跟你老媽結婚生子，所以才生下你這個獨眼龍的兒子！', '抄下我的聯絡電話是香港3345678，十點鐘以後不要打來，因為我睡啦！', '這裡有張A士，只要我輕輕一搓，就立刻變成一張皺了的A士！', '投降輸一半！', '我要驗牌！', '今晚打老虎！', '小弟三歲到澳門，四歲進葡京，五歲賭到變成精，六歲學人不正經，怎知七歲就輸得亮晶晶，今年二十七歲還是無事一身輕。'];   // 新的加在最後（線上用編號傳，舊的編號不能動）；16 之後是賭神台詞（2026-12-08）
// 對話框實際列出來的：常用（拿掉幾句重複的）＋經典台詞
const CHAT_COMMON = [0, 1, 2, 6, 7, 12, 5, 14, 15], CHAT_CLASSIC = Array.from({ length: 17 }, (_, i) => 16 + i); const CHAT_GOD = Array.from({ length: 20 }, (_, i) => 33 + i);   // 第三頁「賭神語錄」（2026-12-08）
let CHATV = 'c';   // 對話框版型：C 右半邊側欄＋右邊分類（使用者 2026-12-08 選）
const EMOJIS = ['😀', '😂', '😭', '😡', '👍', '🙏', '😱', '🤑'];
let chatCool = 0;
function chatOpen(tab) {
  try { if (SND.on) { const id = vpId(SND.gender || 'f'); if (id) vpLoadQ(id); } } catch (e) { }   // 打開對話框就先下載自己的台詞包
  let box = $('chatBox'); if (!box) { box = document.createElement('div'); box.id = 'chatBox'; $('stage').appendChild(box); }
  const log = (UI.chatLog || []).slice(-6).map(c => `<div class="cl"><b>${esc(c.n)}</b>${c.k === 'e' ? `<span class="ce">${c.v}</span>` : esc(c.v)}</div>`).join('');
  const btn = i => `<button type="button" data-cp="${i}"${PHRASES[i].length > 9 ? ' class="lng"' : ''}>${PHRASES[i]}</button>`;
  const emo = `<div class="cbx-e">${EMOJIS.map((t, i) => `<button type="button" data-ce="${i}">${t}</button>`).join('')}</div>`;
  const form = `<form class="cbx-t"><input maxlength="40" placeholder="輸入文字（最多 40 字）" autocomplete="off"><button type="submit">送出</button></form>`;
  const head = t => `<div class="cbx-h">${t}<button type="button" data-cx="close">✕</button></div>`;
  tab = tab || UI.chatTab || 'common'; if (tab === 'emo') tab = 'common'; UI.chatTab = tab;
  if (CHATV === 'a') {   // A：加大一頁，常用在上、經典台詞在下（兩欄，可捲動）
    box.innerHTML = head('聊天') + `<div class="cbx-log">${log || '<div class="cl none">還沒有人說話</div>'}</div><div class="cbx-sc"><div class="cbx-sub">常用</div><div class="cbx-p">${CHAT_COMMON.map(btn).join('')}</div><div class="cbx-sub">經典台詞</div><div class="cbx-p two">${CHAT_CLASSIC.map(btn).join('')}</div></div>` + emo + form;
  } else if (CHATV === 'b') {   // B：分頁（常用／經典台詞／表情）
    const tb = (k, n) => `<button type="button" data-ct="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`;
    const body = tab === 'classic' ? `<div class="cbx-p two">${CHAT_CLASSIC.map(btn).join('')}</div>` : tab === 'emo' ? emo.replace('cbx-e', 'cbx-e big') : `<div class="cbx-p">${CHAT_COMMON.map(btn).join('')}</div>`;
    box.innerHTML = head(`<div class="cbx-tabs">${tb('common', '常用')}${tb('classic', '經典台詞')}${tb('emo', '表情')}</div>`) + `<div class="cbx-log">${log || '<div class="cl none">還沒有人說話</div>'}</div><div class="cbx-sc">${body}</div>` + form;
  } else {   // C：右半邊整片（像側邊欄），左邊聊天紀錄、右邊台詞一條一條
    const tb = (k, n) => `<button type="button" data-ct="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`;
    box.innerHTML = head('聊天') + `<div class="cbx-cols"><div class="cbx-left"><div class="cbx-log">${log || '<div class="cl none">還沒有人說話</div>'}</div>${emo}${form}</div><div class="cbx-right"><div class="cbx-tabs">${tb('common', '常用')}${tb('classic', '經典台詞')}${tb('god', '賭神語錄')}</div><div class="cbx-sc list">${(tab === 'classic' ? CHAT_CLASSIC : tab === 'god' ? CHAT_GOD : CHAT_COMMON).map(btn).join('')}</div></div></div>`;
  }
  box.className = 'on v' + CHATV;
  box.onclick = e => {
    const b = e.target.closest('[data-cx],[data-cp],[data-ce],[data-ct]'); if (!b) return;
    if (b.dataset.ct) { chatOpen(b.dataset.ct); return; }
    if (b.dataset.cx) { box.className = ''; return; }
    if (b.dataset.cp) chatSend('p', +b.dataset.cp, '');
    if (b.dataset.ce) chatSend('e', +b.dataset.ce, '');
    box.className = '';
  };
  box.querySelector('form').onsubmit = e => { e.preventDefault(); const inp = box.querySelector('input'), v = inp.value.trim(); if (!v) return; chatSend('t', 0, v); inp.value = ''; box.className = ''; };
}
function chatSend(k, i, v) {
  if (now() < chatCool) return; chatCool = now() + 1000;
  const me = mySeat(); if (me < 0) return;
  if (troom && troom.srv && troom.sendChat) troom.sendChat(k, i, v);
  else chatShow(me, k, i, v);
}
function chatRecv(m) { if (!G || !G.players || !(m.from >= 0 && m.from < 4)) return; chatShow(m.from, m.k, m.i, m.v); }
function chatShow(seat, k, i, v) {
  const txt = k === 'p' ? PHRASES[i] : k === 'e' ? EMOJIS[i] : String(v || '').slice(0, 40);
  if (!txt) return;
  (UI.chatLog = UI.chatLog || []).push({ n: nameOf(seat), k, v: txt }); if (UI.chatLog.length > 30) UI.chatLog.shift();
  const el = avEl(seat), st = $('stage'); if (!el || !st) return;
  const [x, y] = stageXY(el), W = st.offsetWidth, H = st.offsetHeight;
  const old = st.querySelector(`.cbub[data-s="${seat}"]`); if (old) old.remove();
  const b = document.createElement('div'); b.className = 'cbub' + (k === 'e' ? ' emo' : ''); b.dataset.s = seat; b.textContent = txt;
  const r = (seat - Math.max(0, mySeat()) + 4) % 4;
  // 泡泡往桌子中間那一側冒出來，不擋頭像
  if (r === 1) { b.style.right = (W - x + 62) + 'px'; b.style.top = (y - 20) + 'px'; b.classList.add('tr'); }
  else if (r === 2) { b.style.left = (x - 40) + 'px'; b.style.top = (y + 58) + 'px'; b.classList.add('tt'); }
  else { b.style.left = (x + 62) + 'px'; b.style.top = (y - 20) + 'px'; b.classList.add('tl'); }
  st.appendChild(b); setTimeout(() => b.classList.add('out'), k === 'e' ? 2200 : 3200); setTimeout(() => b.remove(), k === 'e' ? 2600 : 3600);
  try { if (k === 'p') say(txt.replace(/[～！!。？?]/g, '，'), voiceOf(seat)); else sfx('tap', .6) || tones([880, 1320], .06, 'sine', .07, .05); } catch (e) { }
}
// ---- 外觀設定：桌布顏色、牌背顏色（存在這支手機上） ----
const LOOK_FELT = [['teal', '青綠', '#1f9a92', '#137a73', '#0b5a55'], ['green', '墨綠', '#2f8f4e', '#1c6a36', '#0e3f20'], ['blue', '寶藍', '#2d6db0', '#1b4c88', '#0d2a52'], ['red', '酒紅', '#a13a45', '#7a2330', '#47101a'], ['purple', '紫羅蘭', '#7448a6', '#523083', '#2c164e'], ['dark', '深灰', '#4c5355', '#33393b', '#1b1f20']];
const LOOK_BACK = [['green', '綠', '#23a95d', '#12773d', [.10, .58, .31], 'none', '#7be3b3'], ['blue', '藍', '#2f7fd8', '#17509a', [.10, .36, .74], 'hue-rotate(70deg)', '#8fc3ff'], ['red', '紅', '#e0413a', '#a3201c', [.74, .14, .12], 'hue-rotate(215deg) saturate(1.3)', '#ff9b8f'], ['gold', '金', '#e3ac2f', '#a8740c', [.86, .62, .14], 'hue-rotate(255deg) saturate(1.2) brightness(1.15)', '#ffe08a'], ['purple', '紫', '#9a5ad6', '#62309a', [.46, .22, .68], 'hue-rotate(125deg)', '#d2a8ff'], ['black', '黑', '#4a4d52', '#25272b', [.15, .16, .18], 'saturate(0) brightness(.62)', '#8a8e95']];
const LOOK = (() => { try { return JSON.parse(localStorage.getItem('mj2_look') || '{}'); } catch (e) { return {}; } })();
const lookF = () => LOOK_FELT.find(x => x[0] === LOOK.felt) || LOOK_FELT[0];
const lookB = () => LOOK_BACK.find(x => x[0] === LOOK.back) || LOOK_BACK[0];
function lookBack3() { return lookB()[4]; }
let CMP = 'wind';   // 牌桌正中間：圈風大字（使用者 2026-12-06 選；剩牌數 2D/3D 都在左下）
const LOOK_BTN = [['a', '描邊'], ['b', '白底'], ['c', '霓虹'], ['d', '扁平'], ['e', '金框']];   // 吃碰槓胡按鈕樣式，使用者 2026-12-06 選 A 當預設
const CNY_FELT = ['cny', '新春紅', '#c42a24', '#951512', '#560605'];
// 節慶主題：k、名稱、圖示、桌布、說明（設定頁小字）、專屬道具
const THEMES = {
  cny: { n: '新春', i: '🧧', felt: CNY_FELT, note: '紅桌布、燈籠、鞭炮、紅包', prop: 'hongbao' },
  dw: { n: '端午', i: '🐉', felt: ['dw', '端午綠', '#1f9a7e', '#0f6b55', '#063a2e'], note: '龍舟、艾草、划龍舟鼓聲、粽子', prop: 'zongzi' },
  moon: { n: '中秋', i: '🥮', felt: ['moon', '中秋夜', '#2b4a8f', '#1a2d63', '#0a1433'], note: '滿月、玉兔、孔明燈、月餅', prop: 'mooncake' },
  xmas: { n: '聖誕', i: '🎄', felt: ['xmas', '聖誕綠', '#2a8a4a', '#17602f', '#0a3519'], note: '下雪、鈴鐺、聖誕樹、禮物', prop: 'gift' },
  ny: { n: '跨年', i: '🎆', felt: ['ny', '跨年夜', '#4a2a8a', '#2b175c', '#120830'], note: '星空、煙火、香檳', prop: 'champagne' },
};
// 農曆節日的國曆日期（春節初一、端午、中秋），「自動」照日期換主題用
const FEST_DAYS = { cny: ['2026-02-17', '2027-02-06', '2028-01-26', '2029-02-13', '2030-02-03'], dw: ['2026-06-19', '2027-06-09', '2028-05-28', '2029-06-16', '2030-06-05'], moon: ['2026-09-25', '2027-09-15', '2028-10-03', '2029-09-22', '2030-09-12'] };
function festAuto(d = new Date()) {
  const day = 864e5, t = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const near = (k, before, after) => FEST_DAYS[k].some(x => { const [y, m, dd] = x.split('-').map(Number), f = new Date(y, m - 1, dd).getTime(); return t >= f - before * day && t <= f + after * day; });
  if (near('cny', 7, 15)) return 'cny';   // 除夕前一週到元宵
  if (near('dw', 7, 2)) return 'dw';
  if (near('moon', 7, 2)) return 'moon';
  const m = d.getMonth() + 1, dd = d.getDate();
  if (m === 12 && dd >= 15 && dd <= 26) return 'xmas';
  if ((m === 12 && dd >= 27) || (m === 1 && dd <= 3)) return 'ny';
  return '';
}
const theme = () => LOOK.theme === 'auto' ? festAuto() : (THEMES[LOOK.theme] ? LOOK.theme : '');
function festDecoHTML(k) {
  const ln = (e, x, d = 0, fs = 44) => `<span class="ln" style="${x};animation-delay:${d}s;font-size:${fs}px">${e}</span>`;
  if (k === 'cny') return ln('🏮', 'left:15%') + ln('🏮', 'left:24%', .5, 34) + ln('🏮', 'right:24%', .8, 34) + ln('🏮', 'right:15%', .3);
  if (k === 'dw') return ln('🌿', 'left:15%') + ln('🌿', 'right:15%', .4) + '<span class="boat">🛶</span>';
  if (k === 'moon') return '<span class="moon"></span>' + [[12, 20], [22, 50], [30, 14], [70, 44], [78, 18], [40, 60]].map(([x, y], i) => `<span class="tw" style="left:${x}%;top:${y}px;animation-delay:${i * .4}s">✦</span>`).join('') + ln('🏮', 'left:15%', .2, 36);
  if (k === 'xmas') return ln('🔔', 'left:15%') + ln('🔔', 'right:15%', .5) + Array.from({ length: 18 }, (_, i) => `<span class="sn" style="left:${(i * 5.7 + 3) % 100}%;font-size:${10 + (i * 7) % 12}px;--t:${7 + (i % 5)}s;--d:${(i * .45).toFixed(2)}s;--x2:${(i % 2 ? 1 : -1) * (20 + i * 2)}px">❄</span>`).join('');
  if (k === 'ny') { const y = new Date().getMonth() === 11 ? new Date().getFullYear() + 1 : new Date().getFullYear(); return `<span class="yr">${y}</span>` + [[10, 24], [20, 60], [32, 16], [68, 18], [80, 56], [90, 22]].map(([x, yy], i) => `<span class="tw" style="left:${x}%;top:${yy}px;animation-delay:${i * .35}s">✦</span>`).join(''); }
  return '';
}
function applyLook() {
  if (HEADLESS) return;
  const th = theme(), cny = th === 'cny', H = document.documentElement.classList;
  H.toggle('cny', cny); H.toggle('fest', !!th); for (const k in THEMES) H.toggle('th-' + k, th === k);
  for (const [k] of LOOK_BTN) document.documentElement.classList.toggle('abs-' + k, k !== 'a' && (LOOK.btn || 'a') === k);
  if ($('felt')) { let e = $('festDeco'); if (!e) { e = document.createElement('div'); e.id = 'festDeco'; $('felt').appendChild(e); } if (e.dataset.k !== th) { e.dataset.k = th; e.innerHTML = festDecoHTML(th); } }
  const d = document.documentElement.style, f = th ? THEMES[th].felt : lookF(), b = lookB();
  d.setProperty('--felt1', f[2]); d.setProperty('--felt2', f[3]); d.setProperty('--felt3', f[4]);
  d.setProperty('--bkL', b[2]); d.setProperty('--bkD', b[3]); d.setProperty('--bkF', b[5]); d.setProperty('--bkHi', b[6]);
  if ((LOOK.face || 'orig') !== FACE.set) faceSet(LOOK.face || 'orig');
  try { localStorage.setItem('mj2_look', JSON.stringify(LOOK)); } catch (e) { }
  try { if (R3D.on && G && G.players) R3D.update(Math.max(0, mySeat()), false); } catch (e) { }
}
function lookSettings() {
  let festOpen = false;   // 節慶主題：平常只顯示目前的，按「換主題」才展開
  let btnOpen = false;   // 按鈕樣式：平常只顯示目前這款，按「換樣式」才展開 5 款
  return new Promise(done => {
    const draw = () => {
      // 一個畫面放得下：標題列放「完成」，下面左右兩欄（左：桌布、牌背；右：牌面、新春、畫面）
      $('card').innerHTML = `<div class="setp look"><div class="lhead"><h2>外觀設定</h2><button type="button" class="ldone" data-done="1">完成</button></div>
        <div class="lgrid"><div>
          <div class="lrow"><span class="lb">桌布</span><div class="swr">${LOOK_FELT.map(([k, n, a, b, c]) => `<button type="button" class="lsw ${!theme() && lookF()[0] === k ? 'on' : ''}" data-felt="${k}"><i style="background:radial-gradient(ellipse at 50% 45%,${a},${b} 55%,${c})"></i>${n}</button>`).join('')}</div></div>
          <div class="lrow"><span class="lb">牌背</span><div class="swr">${LOOK_BACK.map(([k, n, a, b]) => `<button type="button" class="lsw tb ${lookB()[0] === k ? 'on' : ''}" data-back="${k}"><i style="background:linear-gradient(180deg,${a},${b})"></i>${n}</button>`).join('')}</div></div>
        </div><div>
          <div class="lrow"><span class="lb">牌面</span><div class="swr">${LOOK_FACE.map(([k, n]) => `<button type="button" class="lsw fc ${(LOOK.face || 'orig') === k ? 'on' : ''}" data-face="${k}"><i class="fcp">${k === 'orig' ? `<span class="fco" style="background-image:url(${PHOTO_FACES[31]})"></span>` : tileHTML(31, 'fcprev')}</i>${n}</button>`).join('')}</div></div>
          <div class="lrow"><span class="lb">按鈕</span>${btnOpen ? `<div class="abopts">${LOOK_BTN.map(([k, n]) => `<button type="button" class="abpv v-${k} ${(LOOK.btn || 'a') === k ? 'on' : ''}" data-btn="${k}"><i class="ab win">胡</i>${n}</button>`).join('')}</div>` : `<span class="abpv v-${LOOK.btn || 'a'} on"><i class="ab win">胡</i>${(LOOK_BTN.find(x => x[0] === (LOOK.btn || 'a')) || LOOK_BTN[0])[1]}</span><button type="button" class="abmore" data-btnopen="1">換樣式 ›</button>`}</div>
          <div class="lrow"><span class="lb">節慶</span>${festOpen ? `<div class="festopts">${[['', '關'], ['auto', '自動']].concat(Object.keys(THEMES).map(k => [k, THEMES[k].i + ' ' + THEMES[k].n])).map(([k, n]) => `<button type="button" data-theme="${k}" class="${(LOOK.theme || '') === k ? 'on' : ''}">${n}</button>`).join('')}</div>` : `<span class="festcur">${LOOK.theme === 'auto' ? '自動' + (theme() ? `（現在：${THEMES[theme()].i} ${THEMES[theme()].n}）` : '（現在沒有節日）') : theme() ? THEMES[theme()].i + ' ' + THEMES[theme()].n : '關'}</span><button type="button" class="abmore" data-festopen="1">換主題 ›</button>`}${festOpen ? '' : `<small>${LOOK.theme === 'auto' ? '過年、端午、中秋、聖誕、跨年前後自動換' : theme() ? THEMES[theme()].note : ''}</small>`}</div>
          <div class="lrow"><span class="lb">畫面</span><div class="seg"><button type="button" data-lite="0" class="${!LOOK.lite ? 'on' : ''}">3D 精緻</button><button type="button" data-lite="1" class="${LOOK.lite ? 'on' : ''}">2D 省電</button></div><small>手機會燙選 2D</small></div>
        </div></div>
        <p class="note">只改這支手機的畫面。新牌面取自 KDE 開源麻將牌組（GPL）。</p></div>`;
    };
    draw(); $('modal').className = 'open';
    $('card').onclick = e => {
      const b = e.target.closest('[data-felt],[data-back],[data-face],[data-lite],[data-done],[data-theme],[data-btn],[data-btnopen],[data-festopen]'); if (!b) return;
      if (b.dataset.btnopen) { btnOpen = true; draw(); return; }
      if (b.dataset.festopen) { festOpen = true; draw(); return; }
      if (b.dataset.btn) { LOOK.btn = b.dataset.btn; btnOpen = false; }
      if (b.dataset.theme !== undefined) { LOOK.theme = b.dataset.theme || undefined; festOpen = false;
        try { if (G && G.players) render(); } catch (e) { } }
      if (b.dataset.lite) { LOOK.lite = b.dataset.lite === '1'; try { if (LOOK.lite) R3D.stop(); else if (!R3D.on) { R3D.init(); fit(); } if (G && G.players) render(); } catch (e) { } }
      if (b.dataset.face) LOOK.face = b.dataset.face;
      if (b.dataset.done) { $('modal').className = ''; $('card').onclick = null; done(); return; }
      if (b.dataset.felt) { LOOK.felt = b.dataset.felt; LOOK.theme = undefined; }   // 自己選了桌布顏色就關掉節慶主題
      if (b.dataset.back) LOOK.back = b.dataset.back;
      applyLook(); draw();
    };
  });
}
// 自動更新：LINE 會暫存舊版網頁。在大廳時發現有新版就自動重新載入（打牌中不打斷，回到大廳再更新）
const BUILD_ID = '20261209081228';
let updWant = false;
async function checkUpdate() {
  if (BUILD_ID.startsWith('__')) return;
  try {
    const t = await (await fetch(location.href, { cache: 'reload' })).text();
    const m = t.match(/const BUILD_ID = '([^']+)'/);
    if (m && m[1] !== BUILD_ID && !m[1].startsWith('__')) { updWant = true; updMaybe(); }
  } catch (e) { }
}
function updMaybe() { if (updWant && MODE === 'home' && !document.hidden) { updWant = false; location.reload(); } }
function boot() {
  // 離線快取（第二次打開秒開）：在 claude.ai 預覽、本機測試（除非測試要求）不啟用
  try { if ('serviceWorker' in navigator && !window.claude && (!window.__SRVTEST || window.__SWTEST) && (location.protocol === 'https:' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('/sw.js').catch(() => { }); } catch (e) { }
  applyLook();
  setTimeout(checkUpdate, 2500); setInterval(updMaybe, 3000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
  buildFaces(); try { if (!/[?&]flat\b/.test(location.search) && !LOOK.lite) R3D.init(); } catch (e) { } fit(); addEventListener('resize', fit);
  // 切到別的 App 再回來（或轉向、網址列收合）時，畫面尺寸會晚一點才穩定：歸位捲動並重新排版幾次
  const refit = () => { try { scrollTo(0, 0); document.documentElement.scrollTop = 0; document.body.scrollTop = 0; } catch (e) { } fit(); };
  const refitSoon = () => { refit(); [80, 250, 600, 1200, 2000].forEach(t => setTimeout(refit, t)); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refitSoon(); });
  addEventListener('pageshow', refitSoon); addEventListener('focus', refitSoon); addEventListener('orientationchange', refitSoon);
  if (window.visualViewport) { visualViewport.addEventListener('resize', refitSoon); visualViewport.addEventListener('scroll', refit); }
  addEventListener('scroll', () => { if (scrollY || scrollX) refit(); }, { passive: true });
  addEventListener('pointerdown', audioUnlock, true); addEventListener('keydown', audioUnlock, true); setTimeout(fit, 300);
  const de = document.documentElement, fsOK = document.fullscreenEnabled || document.webkitFullscreenEnabled;
  if (fsOK) { $('bFull').hidden = false; $('bFull').onclick = () => { try { const on = document.fullscreenElement || document.webkitFullscreenElement; if (on) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else { const r = (de.requestFullscreen || de.webkitRequestFullscreen).call(de); if (r && r.then) r.then(() => { try { screen.orientation.lock('landscape').catch(() => { }); } catch (e) { } }).catch(() => { }); } } catch (e) { } }; }
  $('screen').addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act;
    const nk = $('nick'); if (nk) lsSet(NICK_KEY, cleanNick(nk.value));
    if (act === 'solo') return showSetup('solo');
    if (act === 'replays') return histList();
    if (act === 'resume') { const s = lsGet(SOLO_KEY, null); if (s) { MODE = 'solo'; myKey = 'local'; G = unpack(s); busyUntil = 0; aiAt = 0; hideScreen(); render(); } return; }
    if (act === 'create') return showSetup('create');
    if (act === 'help') return showModal(HELP(), ['知道了']);
    if (act === 'looks') return lookSettings();
    if (act === 'stats') return statsShow();
    if (act === 'members') return membersShow();
    if (act === 'a2hs') { if (inLineApp()) return a2hsOpen(); a2hsManifest(true); return a2hsGuide(); }
    if (act === 'sharecode' && G) {
      const link = !window.claude && LIFF_ID ? `https://liff.line.me/${LIFF_ID}` : location.origin + location.pathname, txt = `來打麻將！房號 ${G.code}\n${link}`;
      try { if (navigator.share) { await navigator.share({ title: '台灣十六張麻將', text: txt }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(txt); toastShow(-1, '已複製', '貼到 LINE 傳給朋友'); } catch (e) { showModal(`<h2>傳給朋友</h2><p style="white-space:pre-line;font-size:20px">${esc(txt)}</p>`, ['知道了']); }
      return;
    }
    if (act === 'linelogin') {
      if (isStandalone()) {   // 主畫面捷徑：開登入頁、等配對
        let p = lsGet('mj_pair', null); if (!p || now() - p.t > 10 * 60e3) { const u = new Uint32Array(1); crypto.getRandomValues(u); p = { code: String(100000 + u[0] % 900000), t: now() }; lsSet('mj_pair', p); }
        if (!UI.pairC) pairListen(p.code);
        window.open(`https://liff.line.me/${LIFF_ID}${BASE_PATH.replace(/\/$/, '')}?pair=${p.code}`, '_blank'); lineGate(); return;
      }
      try { await loadLiff(); if (!liff.isLoggedIn()) liff.login({ redirectUri: location.href }); else location.reload(); } catch (e) { LINE.err = String(e); lineGate(); } return;
    }
    if (act === 'pairstay') { location.replace(location.pathname); return; }
    if (act === 'pairmenu') {
      const i = await showModal(`<h2>連結主畫面捷徑</h2><p class="sub">手機主畫面的麻將捷徑如果登入不了，在這裡輸入捷徑上顯示的 6 位數配對碼。</p><input id="pairin" inputmode="numeric" maxlength="6" style="font-size:28px;text-align:center;letter-spacing:.3em;width:100%;padding:10px;border-radius:12px;border:2px solid #0a3a26">`, ['取消', '連結']);
      const v = (document.getElementById('pairin') || {}).value || UI.pairVal || '';
      if (i === 1 && /^\d{6}$/.test(v)) { await pairPublish(v); toastShow(-1, '已送出', '回到主畫面的麻將遊戲看看'); }
      return;
    }
    if ((act === 'join' || act === 'create') && UI.gate) return;
    if (act === 'join') { const code = ($('code').value || '').trim(); if (!CODE_RE.test(code)) { $('code').focus(); return; } UI.cfg = null; return enterRoom(code, false); }
    if (act === 'home') {
      if (MODE === 'host' || MODE === 'client') {
        const own = isRoomOwner();
        await leaveRoom(own);
      }
      return showHome();
    }
    if (UI.setup) {
      const c = UI.cfg;
      if (act === 'base-' || act === 'base+') { const i = BASES.indexOf(c.base); c.base = BASES[Math.max(0, Math.min(BASES.length - 1, (i < 0 ? 4 : i) + (act === 'base+' ? 1 : -1)))]; }
      if (act === 'per-' || act === 'per+') { const i = PERS.indexOf(c.per); c.per = PERS[Math.max(0, Math.min(PERS.length - 1, (i < 0 ? 2 : i) + (act === 'per+' ? 1 : -1)))]; }
      if (act === 'set') { c[b.dataset.k] = +b.dataset.v; if (b.dataset.k === 'south') { c.cap = c.south ? 4 : 0; c.lilgu = !c.south; } }
      if (act === 'tog' && !(b.dataset.k === 'lilgu' && c.south)) c[b.dataset.k] = !c[b.dataset.k];
      if (act === 'confirm') { lsSet(CFG_KEY, c); const kind = UI.setup; UI.setup = null; if (kind === 'solo') return startSolo({ ...c }); const code = newCode(); return enterRoom(code, true); }
      return showScreen(setupHTML());
    }
    if (act === 'lready' && troom) { UI.lready = !UI.lready; UI.lid = G && G.lid; troom.presence({ ready: UI.lready && G ? G.lid : false }).catch(() => { }); $('screen')._h = ''; render(); return; }
    if (isOwner() && G.phase === 'lobby' && (act === 'addai' || act === 'rm' || act === 'start')) { troom.presence({ cmd: { n: now() + Math.random(), op: act, s: +b.dataset.s || 0 } }).catch(() => { }); return; }
    if (MODE === 'host' && G && G.phase === 'lobby') {
      const i = +b.dataset.s;
      if (act === 'addai') { G.seats[i] = { type: 'ai', nick: AINAMES[i] }; commit(); }
      if (act === 'rm') { G.seats[i] = null; commit(); lobbySeats(); }
      if (act === 'start') { const seats = G.seats.map((s, j) => s || { type: 'ai', nick: AINAMES[j] }); newMatch(G.cfg, seats); busyUntil = 0; commit(); }
    }
  });
  const subHandler = e => { const b = e.target.closest('[data-sub]'); if (!b || MODE !== 'host' || !G) return false; return true; };
  $('pauseBar').addEventListener('click', subHandler);
  $('rp').addEventListener('click', async e => {
    if (subHandler(e)) return;
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act;
    if (act === 'ready') { if (isFinalHand()) { UI.showOver = G.mid + '-' + G.S.hands; $('rp')._h = ''; } answer({ type: 'ready' }); render(); }
    if (act === 'replay') startReplay(b.dataset.k);
    if (act === 'replays') { if (G && G.mid && G.phase === 'over') histDetail(G.mid); else histList(); }
    if (act === 'shot' || act === 'share') overShot(act === 'share');
    if (act === 'pool' && G && G.players) { showModal(poolHTML(), ['關閉']); return; }
    if (act === 'peek' || act === 'unpeek') { UI.peek = act === 'peek'; $('rp')._h = ''; render(); }
    if (act === 'again' && MODE !== 'client') { if (G.server) { mkLobby(G.code, G.cfg, true); commit(); lobbySeats(); } else { const seats = G.seats; newMatch(G.cfg, seats); busyUntil = 0; commit(); } }
    if (act === 'home') { if (MODE === 'host' || MODE === 'client') await leaveRoom(isRoomOwner()); if (MODE === 'solo') lsSet(SOLO_KEY, null); showHome(); }
  });
  $('rbar').addEventListener('click', e => {
    const b = e.target.closest('[data-r]'); const R = UI.replay; if (!b || !R) return;
    const r = b.dataset.r;
    if (r === 'ff') R.speed = R.speed >= 4 ? 1 : R.speed * 2;
    if (r === 'pp') { if (!R.playing && R.i >= R.frames.length - 1) R.i = 0; R.playing = !R.playing; }
    if (r === 're') { R.i = 0; R.playing = true; }
    if (r === 'op') { R.op = ((R.op || 0) + 1) % 3; try { localStorage.setItem('mj_rpop', String(R.op)); } catch (x) { } }
    if (r === 'pool') { R.pool = !R.pool; try { localStorage.setItem('mj_rpool', R.pool ? '1' : ''); } catch (x) { } }
    if (r === 'x') return stopReplay();
    render(); replayLoop();
  });
  $('rbar').addEventListener('input', e => { const R = UI.replay; if (!R || e.target.id !== 'rslide') return; R.i = +e.target.value; R.playing = false; clearTimeout(UI.rt); render(); });
  $('hand').addEventListener('click', e => {
    if (UI.replay || UI.deal) return;
    const el = e.target.closest('[data-i]'); const w = myWait(); if (!el || !w || w.kind !== 'turn') return;
    const i = +el.dataset.i, list = handView(mySeat());
    if (forbidFor(w, mySeat()).includes(list[i].k)) { toastShow(-1, '不能打這張', '吃牌後不能打出吃進的牌'); return; }
    if (UI.sel === i) discardAsk(list[i].k); else { UI.sel = i; render(); }
  });
  $('actions').addEventListener('click', e => {
    const b = e.target.closest('button'); const w = myWait(); if (!b || !w || UI.replay) return;
    if (b.dataset.discard) { const list = handView(mySeat()); if (UI.sel >= 0) discardAsk(list[UI.sel].k); return; }
    if (b.dataset.ting) { const list = handView(mySeat()); if (UI.sel >= 0) { audioUnlock(); answer({ type: 'discard', k: list[UI.sel].k, ting: b.dataset.ting }); } return; }
    if (b.dataset.o !== undefined) { const o = w.opts[+b.dataset.o]; audioUnlock(); say(o.type === 'tsumo' ? '自摸' : '槓'); answer(o); return; }
    if (b.dataset.c === 'pass' && w.kind === 'ting0') { tingSkipAsk(); return; }
    if (b.dataset.c) { const c = b.dataset.c; const SAYC = { pong: '碰', chi: '吃', gang: '槓', win: '胡了' }; if (SAYC[c]) { audioUnlock(); say(SAYC[c]); } answer(c === 'chi' ? { type: 'chi', s0: +b.dataset.s } : { type: c }); }
  });
  $('bAuto').onclick = () => {
    const s = mySeat(); if (!G || s < 0 || UI.replay) return;
    const on = !G.seats[s].auto;
    if (MODE === 'client') { G.seats[s].auto = on; if (troom) troom.presence({ auto: on }).catch(() => { }); render(); }
    else { G.seats[s].auto = on; aiAt = 0; commit(); }
  };
  $('bSpeed').onclick = () => { SPEED = SPEED === 1 ? 2.5 : 1; render(); };
  $('bHelp').onclick = () => showModal(HELP(), ['知道了']);
  $('card').addEventListener('click', e => { const b = e.target.closest('[data-htab]'); if (!b) return; const i = b.dataset.htab; $('card').querySelectorAll('[data-htab]').forEach(x => x.classList.toggle('on', x === b)); $('card').querySelectorAll('[data-hsec]').forEach(x => x.hidden = x.dataset.hsec !== i); });
  $('bPool').onclick = () => { if (G && G.players) showModal(poolHTML(), ['關閉']); };
  $('bChat').onclick = () => { if (!G || !G.players || G.phase === 'lobby' || mySeat() < 0) return; const b = $('chatBox'); if (b && b.className === 'on') b.className = ''; else chatOpen(); };
  $('bMenu').onclick = async () => {
    if (!G || !G.players) return;
    const online = MODE === 'host' || MODE === 'client';
    const i = await showModal(`<h2>選單</h2><p class="sub">${online ? `房號 ${esc(G.code)}　` : ''}${W[roundWind()]}風圈，已打 ${G.S.hands} 局。</p>`, ['<i>📜</i><b>牌局紀錄</b><small>小計・重播</small>', SND.on ? '<i>🔊</i><b>聲音：開</b><small>點一下關閉</small>' : '<i>🔇</i><b>聲音：關</b><small>點一下開啟</small>', '<i>⚙️</i><b>聲音設定</b><small>音樂・喊牌</small>', online ? '<i>🚪</i><b>離開房間</b><small>可再回來</small>' : '<i>🏠</i><b>回大廳</b><small>單機會存檔</small>', '<i>🎨</i><b>外觀設定</b><small>桌布・牌背</small>', '<i>▶️</i><b>繼續</b><small>回到牌局</small>'], 'grid');
    if (i === 0) return G.mid ? histDetail(G.mid) : histList();
    if (i === 1) { SND.on = !SND.on; try { localStorage.setItem('mj2_snd', SND.on ? '1' : '0'); } catch (e) { } if (SND.on) { audioUnlock(); clack(1, 1); say('聲音開啟'); } else { try { speechSynthesis.cancel(); } catch (e) { } try { bgmStop(); } catch (e) { } } return; }
    if (i === 2) { await voiceSettings(); return; }
    if (i === 4) { await lookSettings(); return; }
    if (i === 3) { if (online) { const own = isRoomOwner(); if (!own) { const j = await showModal(`<h2>確定離開？</h2><p class="sub">離開後牌局會暫停，等你回來才繼續（不會由電腦代打）。用同一個房號可以再回來。</p>`, ['取消', '離開']); if (j !== 1) return; } if (UI.server) lsSet(SERVER_KEY, null); await leaveRoom(own); } showHome(); }
  };
  addEventListener('keydown', e => {
    const w = G && G.players && !UI.replay && myWait(); if (!w || w.kind !== 'turn' || $('modal').className === 'open') return;
    const list = handView(mySeat());
    if (e.key === 'ArrowLeft') { UI.sel = Math.max(0, (UI.sel < 0 ? list.length : UI.sel) - 1); render(); }
    else if (e.key === 'ArrowRight') { UI.sel = Math.min(list.length - 1, UI.sel + 1); render(); }
    else if ((e.key === 'Enter' || e.key === ' ') && UI.sel >= 0) { e.preventDefault(); discardAsk(list[UI.sel].k); }
  });
  showHome();
  (async () => {
    try { userCap = window.claude ? await claude.use('user') : null; } catch (e) { }
    if (userCap && !lsGet(NICK_KEY, '')) { try { const me = await userCap.me(); const n = me && me.name; if (n) { lsSet(NICK_KEY, cleanNick(n)); const el = $('nick'); if (el && !el.value) el.value = cleanNick(n); } } catch (e) { } }
    if (!(await lineInit())) { lineGate(); return; }
    await afterLogin();
  })();
}
async function sessionRefresh() {   // 每次打開都把登入憑證續期，主畫面圖示就不會過期
  try {
    const t = srvSession(), ti = tokInfo(t); if (!t || !ti || window.__SRVTEST) return;
    if (ti.e - Date.now() > 300 * 864e5) return;   // 剛換過的不用再換
    const o = await srvPost('/auth', { session: t });
    if (o && o.ok && o.session) { lsSet('mj_tok', o.session); a2hsManifest(/[?&]tk=/.test(location.search)); }
  } catch (e) { }
}
// iPhone 在 LINE 裡：開 Safari、帶著登入憑證，讓使用者在 Safari 按「加入主畫面」
function a2hsOpen() {
  const url = location.origin + BASE_PATH + '?a2hs=1&tk=' + encodeURIComponent(srvSession());
  try { if (window.liff && liff.openWindow) { liff.openWindow({ url, external: true }); return; } } catch (e) { }
  location.href = url + '&openExternalBrowser=1';
}
// 加入主畫面時 iPhone 會記下目前網址／manifest 的起始網址：兩個都帶上登入憑證
function a2hsManifest(urlToo) {
  if (HEADLESS || window.claude || isStandalone() || inLineApp() || !srvSession()) return;
  try {
    const u = new URL(location.href); u.searchParams.set('tk', srvSession()); u.searchParams.delete('a2hs'); u.searchParams.delete('openExternalBrowser');
    // 網址列只有在「加到主畫面」流程裡才帶憑證（平常複製網址分享出去也不會洩漏登入）
    if (urlToo) history.replaceState(null, '', u.pathname + u.search); else if (/[?&]tk=/.test(location.search)) { const c = new URL(location.href); c.searchParams.delete('tk'); history.replaceState(null, '', c.pathname + c.search); }
    const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform || ''));
    if (ios && urlToo) {
      // iPhone：拿掉 manifest，讓「加入主畫面」直接記住目前網址（帶登入憑證），再用 Apple 自己的標籤開成全螢幕
      document.querySelectorAll('link[rel=manifest]').forEach(l => l.remove());
      [['apple-mobile-web-app-capable', 'yes'], ['mobile-web-app-capable', 'yes'], ['apple-mobile-web-app-status-bar-style', 'black-translucent'], ['apple-mobile-web-app-title', '麻將']].forEach(([n, v]) => {
        let m = document.querySelector(`meta[name="${n}"]`); if (!m) { m = document.createElement('meta'); m.name = n; document.head.appendChild(m); } m.content = v;
      });
      UI.a2hsIOS = true; return;
    }
    fetch('manifest.webmanifest').then(r => r.json()).then(m => {
      m.start_url = u.pathname + u.search; m.scope = u.pathname;
      const link = document.querySelector('link[rel=manifest]') || document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'manifest' }));
      link.href = 'data:application/manifest+json,' + encodeURIComponent(JSON.stringify(m));
    }).catch(() => { });
  } catch (e) { }
}
function a2hsGuide() {
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform || ''));
  showModal(`<h2>加到主畫面</h2>
    ${ios ? `<ol class="a2l"><li>點 Safari 下方（或上方）的 <b>分享</b> 按鈕 <span class="a2i">⬆︎</span></li><li>往下滑，選 <b>「加入主畫面」</b></li><li>按右上角 <b>「新增」</b></li></ol>` : `<ol class="a2l"><li>點瀏覽器右上角的 <b>⋮</b> 選單</li><li>選 <b>「加到主畫面」</b>或<b>「安裝應用程式」</b></li></ol>`}
    <p class="sub">之後從主畫面的「麻將」圖示打開，會自動用你的 LINE 身分登入、全螢幕橫向，不用再開 LINE。</p>`, ['知道了']);
}
async function afterLogin() {
  {
    if (UI.booted) return; UI.booted = true;
    if (SRV.on) { sessionRefresh(); const a2 = /[?&]a2hs=1\b/.test(location.search) && !isStandalone() && !inLineApp(); a2hsManifest(a2); if (a2) setTimeout(a2hsGuide, 600); }
    if (UI.paired) pairedScreen();
    if (SRV.on) {   // 雲端裁判：大廳不廣播任何東西
      room = { srv: true, peers: () => [], onPeers: () => () => { }, presence: async () => { } };
      if (UI.paired) return;
      if (MODE === 'home' && !UI.replay) { $('screen')._h = ''; showHome(); }
      const rep = new URLSearchParams(location.search).get('rep');   // 朋友分享的重播連結
      if (rep && /^[A-Za-z0-9]{6,16}$/.test(rep)) { openShared(rep); return; }
      if (!(await memGate())) return;   // 好友名單：房主還沒同意就停在大廳等（同意後自動繼續）
      autoRejoin(); return;
    }
    // claude.ai 裡沒有雲端連線：只能單機
    room = null;
    if (MODE === 'home' && !UI.replay) { $('screen')._h = ''; showHome(); }
  }
}
// 重新打開遊戲：回到還沒打完的那一桌
async function autoRejoin() {
  const saved = lsGet(ROOM_KEY, null);
  if (saved && CODE_RE.test(saved.code) && now() - saved.t < 6 * 3600e3 && MODE === 'home') { enterRoom(saved.code, false); return; }
  try {   // 換了手機或瀏覽器：問伺服器我還有沒有沒打完的那一桌
    const t = window.__SRVTEST, o = await srvPost('/mine', t ? { test: t.key, uid: t.uid } : { session: srvSession() });
    if (o && o.ok && CODE_RE.test(o.code || '') && now() - o.t < 6 * 3600e3 && MODE === 'home') enterRoom(o.code, false);
  } catch (e) { }
}
/* ---------- 好友名單：陌生人要等房主在 LINE 按同意 ---------- */
const meBody = () => { const t = window.__SRVTEST; return { session: srvSession(), ...(t ? { test: t.key, uid: t.uid, name: t.name } : {}) }; };
async function memGate() {
  let o = null;
  try { o = await srvPost('/me', meBody()); } catch (e) { }
  if (!o || !o.ok) { UI.gate = ''; return true; }   // 問不到（網路、伺服器）就不擋，進房時伺服器還會再檢查
  UI.isOwner = !!o.owner;
  const was = UI.gate;
  UI.gate = o.st === 'pend' || o.st === 'no' ? o.st : '';
  if (UI.gate) {
    if (MODE === 'home' && !UI.replay && $('modal').className !== 'open') { $('screen')._h = ''; showHome(); }
    clearTimeout(UI.gateT); if (UI.gate === 'pend') UI.gateT = setTimeout(async () => { if (await memGate()) { if (MODE === 'home') { $('screen')._h = ''; showHome(); } } }, 5000);
    return false;
  }
  if ((was || UI.isOwner) && MODE === 'home' && !UI.replay) { $('screen')._h = ''; showHome(); if (was) toastShow(-1, '房主已同意', '可以開始玩了'); }
  return true;
}
async function membersShow() {
  showModal('<h2>好友審核</h2><p class="sub">讀取中…</p>', ['關閉']);
  let list = [];
  try { const o = await srvPost('/members', { ...meBody(), op: 'list' }); if (!o || !o.ok) throw 0; list = o.list || []; }
  catch (e) { if ($('card')) $('card').querySelector('.sub').textContent = '讀不到名單（LINE 通知還沒設定好，或網路有問題）。'; return; }
  const ST = { pend: '等待同意', ok: '已同意', no: '已拒絕' };
  const row = x => `<div class="mrow"><span class="mpic">${picOk(x.p) ? `<img src="${esc(x.p)}" alt="" referrerpolicy="no-referrer">` : ''}</span><b>${esc(x.n || 'LINE 玩家')}</b><i class="mst ${x.s}">${ST[x.s] || ''}</i>
    ${x.s !== 'ok' ? `<button class="wbtn" data-mem="ok" data-u="${esc(x.u)}">同意</button>` : ''}${x.s === 'pend' ? `<button class="wbtn" data-mem="no" data-u="${esc(x.u)}">拒絕</button>` : ''}${x.s === 'ok' ? `<button class="wbtn" data-mem="no" data-u="${esc(x.u)}">移除</button>` : ''}</div>`;
  const order = { pend: 0, ok: 1, no: 2 };
  list.sort((a, b) => order[a.s] - order[b.s] || b.t - a.t);
  $('card').innerHTML = `<div class="memw"><h2>好友審核</h2><p class="sub">陌生人用 LINE 登入後，會傳到你的 LINE 問你要不要同意；也可以在這裡直接處理。被移除的人就不能再開房、進房。</p>
    <div class="mlist">${list.length ? list.map(row).join('') : '<p class="sub">名單是空的。</p>'}</div></div><div class="btns"><button type="button" data-mclose="1">關閉</button></div>`;
  $('card').onclick = async e => {
    if (e.target.closest('[data-mclose]')) { $('modal').className = ''; $('card').onclick = null; return; }
    const b = e.target.closest('[data-mem]'); if (!b) return;
    b.disabled = true;
    try { await srvPost('/members', { ...meBody(), op: 'set', who: b.dataset.u, st: b.dataset.mem }); } catch (x) { }
    membersShow();
  };
}

if (!HEADLESS) {   // 不要連點兩下放大、不要兩指縮放（打牌常常快速連點）
  document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
  ['gesturestart', 'gesturechange'].forEach(n => document.addEventListener(n, e => e.preventDefault(), { passive: false }));
}
if (!HEADLESS) { addEventListener('error', e => { try { const sc = document.getElementById('screen'); if (sc && !sc.className.includes('open')) { sc.className = 'open'; sc.innerHTML = `<div style="color:#fff;padding:30px;font-size:18px">載入時發生問題，請關掉重開。<br><small>${String(e.message || e).replace(/</g, '&lt;')}</small></div>`; } } catch (x) { } }); }
// 主畫面捷徑：Android 加到主畫面後一打開就是橫向全螢幕；iPhone 用這個圖示
if (!HEADLESS && !window.claude && /github\.io$/.test(location.hostname) && !(/[?&]a2hs=1\b/.test(location.search) && /iPhone|iPad|iPod|Macintosh/i.test(navigator.userAgent))) try {
  [['link', { rel: 'manifest', href: 'manifest.webmanifest' }], ['link', { rel: 'apple-touch-icon', href: 'data:image/png;base64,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' }], ['meta', { name: 'theme-color', content: '#0e4842' }], ['meta', { name: 'apple-mobile-web-app-title', content: '麻將' }]]
    .forEach(([t, a]) => { const el = document.createElement(t); for (const k in a) el.setAttribute(k, a[k]); document.head.appendChild(el); });
} catch (e) { }
/* ---------- 3D 牌桌（WebGL2 自繪）：立體圓角牌、光影、陰影 ---------- */
const R3D = (() => {
  const HX = .5, HY = .66, HZ = .39, RAD = .1, SPLIT = -HZ + 2 * HZ * .42;
  const ATC = 8, ATR = 6;
  let gl = null, cv = null, prog = null, gprog = null, sprog = null, tileGeo = null, cmpGeo = null, groundBuf = null;
  let atlasTex = null, cmpTex = null, cmpCanvas = null, shadowFB = null, shadowTex = null, instBuf = null, cmpInst = null;
  // 陰影貼圖：手機用 1024（看起來幾乎一樣，GPU 少算 3/4，比較不燙、省電）；電腦用 2048
  const SHS = (() => { try { return matchMedia('(pointer: coarse)').matches ? 1024 : 2048; } catch (e) { return 2048; } })();
  let inst = new Float32Array(0), nInst = 0, cmpData = new Float32Array(20);
  let VP = null, LVP = null, eye = [0, 0, 0], raf = 0, needHL = false, hlKey = '', hlStart = 0, lastMyRect = null, marks = [], mkBox = null, cone = null, dealBusy = false;
  // 對手吃碰槓的小箭頭：投影到螢幕上，用 HTML 疊在 3D 上
  function drawMarks() {
    if (!mkBox) { mkBox = document.createElement('div'); mkBox.id = 'r3dmk'; cv.parentNode.appendChild(mkBox); }
    const w = cv.clientWidth, h = cv.clientHeight; let html = '';
    for (const m of marks) {
      const o = [0, 0, 0, 0]; for (let r = 0; r < 4; r++) o[r] = VP[r] * m.x + VP[4 + r] * m.y + VP[8 + r] * m.z + VP[12 + r];
      const x = (o[0] / o[3] * .5 + .5) * w, y = (.5 - o[1] / o[3] * .5) * h;
      html += `<i class="ma d${m.d}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px"></i>`;
    }
    if (cone) {
      const P = v => { const o = [0, 0, 0, 0]; for (let r = 0; r < 4; r++) o[r] = VP[r] * v[0] + VP[4 + r] * v[1] + VP[8 + r] * v[2] + VP[12 + r]; return [(o[0] / o[3] * .5 + .5) * w, (.5 - o[1] / o[3] * .5) * h]; };
      // 錐體固定大小（同鬥陣，四家都一樣大），只用 3D 位置決定擺哪裡、朝哪個方向
      const [x1, y1] = P(cone.tip), [x2, y2] = P(cone.base), L = 40, a = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
      html += `<div class="cone" style="left:${x1.toFixed(1)}px;top:${y1.toFixed(1)}px;width:${L.toFixed(1)}px;height:${(L * .72).toFixed(1)}px;transform:rotate(${a.toFixed(1)}deg)"><i></i></div>`;
    }
    if (mkBox._h !== html) { mkBox._h = html; mkBox.innerHTML = html; }
  }
  const st = { prevLen: [0, 0, 0, 0], anim: [], hold: false, holdLen: -1, last: null, cmpKey: '', dl: 0 };
  const api = { on: false, faces() { if (api.on) try { buildAtlas(); } catch (e) { } },
    stop() { if (!api.on) return; api.on = false; try { cancelAnimationFrame(raf); } catch (e) { } try { gl.getExtension('WEBGL_lose_context').loseContext(); } catch (e) { } try { cv.remove(); } catch (e) { } document.getElementById('stage').classList.remove('r3d'); const mk = document.getElementById('r3dmk'); if (mk) mk.innerHTML = ''; } };

  // ---- 矩陣 ----
  const m4 = () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; };
  function mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
  function persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), m = new Float32Array(16); m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f); return m; }
  function ortho(l, r, b, t, n, f) { const m = m4(); m[0] = 2 / (r - l); m[5] = 2 / (t - b); m[10] = -2 / (f - n); m[12] = -(r + l) / (r - l); m[13] = -(t + b) / (t - b); m[14] = -(f + n) / (f - n); return m; }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function lookAt(e, c, u) { const z = norm(sub(e, c)), x = norm(cross(u, z)), y = cross(z, x), m = m4(); m[0] = x[0]; m[4] = x[1]; m[8] = x[2]; m[1] = y[0]; m[5] = y[1]; m[9] = y[2]; m[2] = z[0]; m[6] = z[1]; m[10] = z[2]; m[12] = -dot(x, e); m[13] = -dot(y, e); m[14] = -dot(z, e); return m; }
  // 牌的模型矩陣：位置 + 繞Y轉(座位) + 繞X轉(躺/立) + 縮放
  function tileM(x, y, z, ry, rx, s) {
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
    // R = Ry * Rx
    const m = new Float32Array(16);
    m[0] = cy * s; m[1] = 0; m[2] = -sy * s;
    m[4] = sy * sx * s; m[5] = cx * s; m[6] = cy * sx * s;
    m[8] = sy * cx * s; m[9] = -sx * s; m[10] = cy * cx * s;
    m[12] = x; m[13] = y; m[14] = z; m[15] = 1; return m;
  }

  // ---- 圓角方塊幾何 ----
  function rbox(hx, hy, hz, r, k) {
    const ax = h => { const a = []; for (let i = k; i >= 1; i--) a.push(-(h - r) - r * Math.sin(i / k * Math.PI / 2)); a.push(-(h - r), h - r); for (let i = 1; i <= k; i++) a.push((h - r) + r * Math.sin(i / k * Math.PI / 2)); return a; };
    const H = [hx, hy, hz], pos = [], nor = [], idx = [];
    const faces = [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]]; // u軸,v軸,法線軸,符號
    for (const [u, v, w, sg] of faces) {
      const U = ax(H[u]), V = ax(H[v]), base = pos.length / 3;
      for (const vv of V) for (const uu of U) {
        const p = [0, 0, 0]; p[u] = uu; p[v] = vv; p[w] = sg * H[w];
        const inn = p.map((c, i) => Math.max(-(H[i] - r), Math.min(H[i] - r, c)));
        let n = sub(p, inn); const l = Math.hypot(...n);
        if (l < 1e-6) { n = [0, 0, 0]; n[w] = sg; } else n = n.map(c => c / l);
        pos.push(inn[0] + n[0] * r, inn[1] + n[1] * r, inn[2] + n[2] * r); nor.push(...n);
      }
      const nu = U.length;
      for (let j = 0; j < V.length - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = base + j * nu + i; idx.push(a, a + 1, a + nu + 1, a, a + nu + 1, a + nu); }
    }
    return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint16Array(idx) };
  }

  // ---- 著色器 ----
  const VS = `#version 300 es
  in vec3 aPos; in vec3 aNor; in vec4 aM0; in vec4 aM1; in vec4 aM2; in vec4 aM3; in vec4 aX;
  uniform mat4 uVP; uniform mat4 uLVP;
  out vec3 vW; out vec3 vN; out vec3 vL; out vec4 vX; out vec4 vLS;
  void main(){ mat4 M=mat4(aM0,aM1,aM2,aM3); vec4 w=M*vec4(aPos,1.); w.y+=aX.z; vW=w.xyz; vN=normalize(mat3(M)*aNor); vL=aPos; vX=aX; vLS=uLVP*w; gl_Position=uVP*w; }`;
  const FS = `#version 300 es
  precision highp float;
  in vec3 vW; in vec3 vN; in vec3 vL; in vec4 vX; in vec4 vLS;
  uniform sampler2D uTex; uniform highp sampler2D uSh; uniform vec3 uBack; uniform vec3 uHalf; uniform float uSplit; uniform int uMode; uniform float uTime; uniform vec3 uLd; uniform vec3 uEye;
  out vec4 o;
  float shadow(){ vec3 p=vLS.xyz/vLS.w*.5+.5; if(p.x<0.||p.x>1.||p.y<0.||p.y>1.) return 0.; float s=0.; vec2 ts=1./vec2(textureSize(uSh,0));
    for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ float d=texture(uSh,p.xy+vec2(i,j)*ts).r; s+= (p.z-.0015>d)?1.:0.; } return s/9.; }
  void main(){
    vec3 N=normalize(vN); vec3 base; float sp=.3; float shin=50.;
    if(uMode==0){
      base = vL.z>uSplit ? vec3(.975,.965,.93) : uBack;
      if(vL.z<=uSplit){ sp=.22; shin=36.; }
      float fx=uHalf.x*.9, fy=uHalf.y*.92;
      if(vX.x>=0. && vL.z>uHalf.z-.03 && abs(vL.x)<fx && abs(vL.y)<fy){
        vec2 uv=vec2(vL.x/fx*.5+.5, .5-vL.y/fy*.5); float c=mod(vX.x,8.), r=floor(vX.x/8.);
        vec3 t=texture(uTex,(vec2(c,r)+uv)/vec2(8.,6.),-.9).rgb; base*=t;
      }
    } else {
      base=vec3(.20,.22,.22); sp=.25;
      if(vL.z>uHalf.z-.03 && abs(vL.x)<uHalf.x*.94 && abs(vL.y)<uHalf.y*.94){ vec2 uv=vec2(vL.x/(uHalf.x*.94)*.5+.5,.5-vL.y/(uHalf.y*.94)*.5); base=texture(uTex,uv).rgb; }
    }
    vec3 L=normalize(uLd), V=normalize(uEye-vW), Hh=normalize(L+V);
    float lit=1.-.6*shadow();
    float dif=max(dot(N,L),0.);
    float amb=mix(.5,.72,N.y*.5+.5);
    float spc=pow(max(dot(N,Hh),0.),shin)*sp;
    vec3 col=base*(amb+dif*.55*lit)+spc*lit;
    if(vX.y>.5){ float pl=.5+.5*sin(uTime*5.);
      bool edge=vL.z>uHalf.z-.03 && (abs(vL.x)>uHalf.x-.07||abs(vL.y)>uHalf.y-.07);
      col = edge ? mix(col, mix(vec3(.9,.1,.08),vec3(1.,.75,.15),pl), .85) : col; }
    o=vec4(col,1.);
  }`;
  const SVS = `#version 300 es
  in vec3 aPos; in vec4 aM0; in vec4 aM1; in vec4 aM2; in vec4 aM3; in vec4 aX; uniform mat4 uLVP;
  void main(){ mat4 M=mat4(aM0,aM1,aM2,aM3); vec4 w=M*vec4(aPos,1.); w.y+=aX.z; gl_Position=uLVP*w; }`;
  const SFS = `#version 300 es
  precision mediump float; out vec4 o; void main(){ o=vec4(1.); }`;
  const GVS = `#version 300 es
  in vec3 aPos; uniform mat4 uVP; uniform mat4 uLVP; out vec4 vLS; void main(){ vec4 w=vec4(aPos,1.); vLS=uLVP*w; gl_Position=uVP*w; }`;
  const GFS = `#version 300 es
  precision highp float; in vec4 vLS; uniform highp sampler2D uSh; out vec4 o;
  void main(){ vec3 p=vLS.xyz/vLS.w*.5+.5; float s=0.; vec2 ts=1./vec2(textureSize(uSh,0));
    if(p.x>0.&&p.x<1.&&p.y>0.&&p.y<1.) for(int i=-2;i<=2;i++) for(int j=-2;j<=2;j++){ float d=texture(uSh,p.xy+vec2(i,j)*ts*1.5).r; s+=(p.z-.002>d)?1.:0.; }
    float a=.42*s/25.; o=vec4(0.,0.,0.,a); }`;

  function compile(vs, fs) {
    const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p;
  }
  function geoVAO(g, p) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const b = (data, loc, n) => { if (loc < 0) return; const bf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); };
    b(g.pos, gl.getAttribLocation(p, 'aPos'), 3); b(g.nor, gl.getAttribLocation(p, 'aNor'), 3);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.idx, gl.STATIC_DRAW);
    return { vao, n: g.idx.length };
  }
  function bindInst(p, buf) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    ['aM0', 'aM1', 'aM2', 'aM3', 'aX'].forEach((nm, i) => { const l = gl.getAttribLocation(p, nm); if (l < 0) return; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 80, i * 16); gl.vertexAttribDivisor(l, 1); });
  }

  function init() {
    try {
      const felt = document.getElementById('felt'); if (!felt) return false;
      cv = document.createElement('canvas'); cv.id = 'r3d';
      gl = cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
      if (!gl) return false;
      prog = compile(VS, FS); sprog = compile(SVS, SFS); gprog = compile(GVS, GFS); st.uloc = null;
      const tg = rbox(HX, HY, HZ, RAD, 4), cg = rbox(1.6, 1.6, .26, .18, 4);
      tileGeo = { main: geoVAO(tg, prog), sh: geoVAO(tg, sprog) }; cmpGeo = { main: geoVAO(cg, prog), sh: geoVAO(cg, sprog) };
      instBuf = gl.createBuffer(); cmpInst = gl.createBuffer();
      for (const g of [tileGeo.main, tileGeo.sh]) { gl.bindVertexArray(g.vao); bindInst(g === tileGeo.main ? prog : sprog, instBuf); }
      for (const g of [cmpGeo.main, cmpGeo.sh]) { gl.bindVertexArray(g.vao); bindInst(g === cmpGeo.main ? prog : sprog, cmpInst); }
      // 地面（只畫陰影）
      const gv = gl.createVertexArray(); gl.bindVertexArray(gv); const gb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, gb);
      const S = 40; gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-S, 0, -S, S, 0, -S, S, 0, S, -S, 0, -S, S, 0, S, -S, 0, S]), gl.STATIC_DRAW);
      const gl0 = gl.getAttribLocation(gprog, 'aPos'); gl.enableVertexAttribArray(gl0); gl.vertexAttribPointer(gl0, 3, gl.FLOAT, false, 0, 0); groundBuf = gv;
      // 陰影貼圖
      shadowTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, shadowTex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHS, SHS);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      shadowFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFB); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      // 牌面貼圖集
      atlasTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, atlasTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
      buildAtlas();
      cmpCanvas = document.createElement('canvas'); cmpCanvas.width = cmpCanvas.height = 512; cmpTex = gl.createTexture();
      felt.appendChild(cv);
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); api.on = false; document.getElementById('stage').classList.remove('r3d'); });
      api.on = true; document.getElementById('stage').classList.add('r3d');
      return true;
    } catch (e) { try { console.warn('3D off', e); } catch (_) { } api.on = false; if (cv) cv.remove(); return false; }
  }
  function buildAtlas() {
    const c = document.createElement('canvas'); c.width = 216 * ATC; c.height = 288 * ATR; const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    if (FACE.img) { x.drawImage(FACE.img, 0, 0, c.width, c.height); upload(); }
    else {
      let left = PHOTO_FACES.length;
      PHOTO_FACES.forEach((u, k) => { const im = new Image(); im.onload = im.onerror = () => { try { x.drawImage(im, (k % ATC) * 216, Math.floor(k / ATC) * 288, 216, 288); } catch (e) { } if (--left === 0) upload(); }; im.src = u; });
    }
    function upload() {
      gl.bindTexture(gl.TEXTURE_2D, atlasTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      draw();
    }
  }

  // ---- 羅盤貼圖 ----
  function drawCompass(view, rep) {
    const left = G.wall.length;
    const dl = !rep && G.wait && G.wait.dl && (G.wait.kind === 'turn' || G.wait.seats.includes(mySeat())) ? G.wait.dl : 0;
    const secsLeft = dl ? Math.max(0, Math.ceil((dl - now()) / 1000)) : -1;
    const key = [view, CMP, G.cur, left, secsLeft, G.S && G.S.moves].join('|'); if (key === st.cmpKey) return; st.cmpKey = key; st.dl = dl;
    const x = cmpCanvas.getContext('2d'), S = 512;
    x.clearRect(0, 0, S, S);
    const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#3b4241'); g.addColorStop(1, '#1f2423'); x.fillStyle = g; x.fillRect(0, 0, S, S);
    const cols = ['#3a7bd5', '#c0392b', '#2f9e55', '#e0b020'];
    // 四邊色條 + 目前輪到的那一邊亮金色三角
    for (let r = 0; r < 4; r++) {
      const s = (view + r) % 4; x.save(); x.translate(S / 2, S / 2); x.rotate(-r * Math.PI / 2);
      x.fillStyle = cols[s]; x.fillRect(-S / 2, S / 2 - 16, S, 16);
      if (G.cur === s) { const gg = x.createLinearGradient(0, 40, 0, S / 2); gg.addColorStop(0, 'rgba(255,210,60,.15)'); gg.addColorStop(1, 'rgba(255,200,40,.95)'); x.fillStyle = gg; x.beginPath(); x.moveTo(-S / 2 + 16, S / 2 - 16); x.lineTo(S / 2 - 16, S / 2 - 16); x.lineTo(0, 30); x.closePath(); x.fill(); }
      x.fillStyle = G.cur === s ? '#3a2400' : '#e8ecea'; x.font = '900 70px "Noto Serif TC",serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(W[seatWind(s)], 0, S / 2 - 70); x.restore();
    }
    x.beginPath(); x.arc(S / 2, S / 2, 118, 0, Math.PI * 2); const cg = x.createRadialGradient(S / 2 - 20, S / 2 - 30, 10, S / 2, S / 2, 118); cg.addColorStop(0, '#4a5352'); cg.addColorStop(1, '#151a19'); x.fillStyle = cg; x.fill();
    x.lineWidth = 5; x.strokeStyle = '#7e8686'; x.stroke();
    x.fillStyle = secsLeft >= 0 ? '#6ef0ff' : '#ff3b2f'; x.font = 'bold 120px Arial,sans-serif'; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 6; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (CMP === 'num' || secsLeft >= 0) {
      x.fillText(String(secsLeft >= 0 ? secsLeft : left), S / 2, S / 2 - 12);
      x.shadowBlur = 0; x.font = 'bold 38px sans-serif'; x.fillStyle = secsLeft >= 0 ? '#ff6a5f' : '#d8e0de'; x.fillText(secsLeft >= 0 ? `剩 ${left}` : '剩牌', S / 2, S / 2 + 70);
    } else if (CMP === 'wind') {
      x.fillStyle = '#ffd86a'; x.font = '900 130px "Noto Serif TC",serif'; x.fillText(W[roundWind()], S / 2, S / 2 - 14);
      x.shadowBlur = 0; x.font = 'bold 36px sans-serif'; x.fillStyle = '#d8e0de'; x.fillText('風圈', S / 2, S / 2 + 74);
    } else { x.fillStyle = '#c9a14a'; x.font = '900 140px "Noto Serif TC",serif'; x.fillText('麻', S / 2, S / 2 + 4); }
    gl.bindTexture(gl.TEXTURE_2D, cmpTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cmpCanvas);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }

  // ---- 版面 ----
  const ZH = [8.6, 12.6, 8.9, 12.6];      // 各家手牌離中心的距離
  const C = 1.85, RS = .97, COLS = 8;       // 羅盤半寬、海底牌縮放、每排張數
  function layout(view, rep) {
    const out = []; let myLast = null; needHL = false; marks = []; cone = null; dealBusy = !!UI.deal;
    const me0 = mySeat(), eyeT = me0 >= 0 && G.players[me0].ting === 'eye';
    const push = (M, face, hl, yo) => { out.push(M, face, hl ? 1 : 0, yo || 0, 0); };
    for (let r = 0; r < 4; r++) {
      const s = (view + r) % 4, pl = G.players[s], ry = r * Math.PI / 2, c = Math.cos(ry), sn = Math.sin(ry);
      const W2 = (lx, lz) => [lx * c + lz * sn, -lx * sn + lz * c];
      // 海底
      const rv = pl.river; const len = rv.length;
      if (len > st.prevLen[s]) st.anim.push({ s, i: len - 1, t0: performance.now(), big: !(r === 0 && st.hold) });
      st.prevLen[s] = len;
      const cw = RS * 1.03, ch = RS * 1.34;
      // 學鬥陣：每家的海底排在自己正前方，一排 10 張、從自己的左手邊排起，第一排靠自己，往桌子中央一排一排疊
      const cols = len <= 20 ? 10 : Math.max(12, Math.ceil(len / 3)), D0 = [3.95, 8.55, 5.2, 8.55][r];
      for (let i = 0; i < len; i++) {
        const col = i % cols, row = Math.floor(i / cols);
        const [wx, wz] = W2(-cols * cw / 2 + (col + .5) * cw, D0 - row * ch);
        const isLast = G.last && G.last.p === s && i === len - 1;
        if (r === 0 && isLast && st.hold) { myLast = [wx, wz]; continue; }
        let yo = 0; for (const a of st.anim) if (a.s === s && a.i === i) { const t = Math.min(1, (performance.now() - a.t0) / 300); yo = t < .7 ? (1 - t / .7) ** 2 * (a.big ? 2.2 : .9) : Math.sin((t - .7) / .3 * Math.PI) * .12; }
        if (isLast) {
          needHL = true; if (r === 0) myLast = [wx, wz];
          { const k = s + ':' + len; if (k !== hlKey) { hlKey = k; hlStart = performance.now(); } }   // 新打出的牌：外框閃 4 秒，之後停在亮黃色（省電：畫面不用一直重畫）
          // 黃色錐體（同鬥陣）：浮在這張牌靠桌子中央那一側（下一排還沒放牌的空位），尖端指著這張牌、也就是指向打出它的那一家
          const lx = -cols * cw / 2 + (col + .5) * cw, lz = D0 - row * ch;
          const [tx, tz] = W2(lx, lz - ch * .5 - .04), [bx, bz] = W2(lx, lz - ch * .5 - 1.15);
          cone = { tip: [tx, .45, tz], base: [bx, .45, bz] };
        }
        push(tileM(wx, HZ * RS, wz, ry, -Math.PI / 2, RS), rv[i], isLast, yo);
      }
      if (r === 0) continue;   // 自己的手牌和吃碰在下方畫面上
      // 手牌 + 吃碰槓
      const show = rep || G.phase === 'result' || G.phase === 'over' || eyeT;
      const hs = .98, sp = hs * 1.02, ms = r === 2 ? 1 : 1.12, msp = ms * 1.02;
      const n = show ? pl.hand.length : dealVisible(pl.hand.length, s), mw = pl.melds.reduce((a, m) => a + Math.min(3, m.tiles.length) * msp + .35, 0);
      const total = n * sp + (pl.melds.length ? .5 + mw : 0);
      // 吃碰槓：排在該家手牌前面（靠桌子中央那一排），整排看得清楚、不會被頭像擋住
      const shift = r === 1 ? .4 : r === 3 ? -.4 : 0;
      const mz = show ? ZH[r] - 2 * HY * hs - .25 - HY * ms : ZH[r] - HZ * hs - .22 - HY * ms;
      let mx = -mw / 2 + shift + .175;
      for (const md of pl.melds) {
        const ci = claimIdx(md);
        // 槓：三張排底下、第四張疊在中間那張上面（同鬥陣）
        if (ci >= 0) { const top = ci === 3, [ax, az] = W2(mx + ((top ? 1 : ci) + .5) * msp, mz - HY * ms * .42); marks.push({ x: ax, y: HZ * ms * (top ? 4.05 : 2.05), z: az, d: (md.from - view + 4) % 4 }); }
        meldShow(md).forEach((t, j) => {
          const hide = md.type === 'agang' && !show, up = j === 3;
          const [wx, wz] = W2(mx + ((up ? 1 : j) + .5) * msp, mz);
          push(tileM(wx, HZ * ms * (up ? 3.02 : 1), wz, ry, hide ? Math.PI / 2 : -Math.PI / 2, ms), hide ? -1 : t);
        });
        mx += Math.min(3, md.tiles.length) * msp + .35;
      }
      const x0 = -n * sp / 2 + shift;
      for (let i = 0; i < n; i++) {
        const lx = x0 + (i + .5) * sp;
        if (show) { const [wx, wz] = W2(lx, ZH[r] - HY * hs); push(tileM(wx, HZ * hs, wz, ry, -Math.PI / 2, hs), pl.hand[i]); }
        else {
          // 抓牌中：剛抓進來的四張從桌子中央那邊落下來
          let lift = 0, dz = 0;
          if (UI.deal) { const t = (now() - UI.deal.t0 - dealGrabAt(s, i)) / 180; if (t >= 0 && t < 1) { lift = (1 - t) ** 2 * 1.6; dz = -((1 - t) ** 2) * 2.2; dealBusy = true; } }
          const [wx, wz] = W2(lx, ZH[r] + dz); push(tileM(wx, HY * hs + lift, wz, ry, 0, hs), -1);
        }
      }
    }
    st.anim = st.anim.filter(a => performance.now() - a.t0 < 320);
    const N = out.length / 5; const buf = new Float32Array(N * 20);
    for (let i = 0; i < N; i++) { buf.set(out[i * 5], i * 20); buf[i * 20 + 16] = out[i * 5 + 1]; buf[i * 20 + 17] = out[i * 5 + 2]; buf[i * 20 + 18] = out[i * 5 + 3]; buf[i * 20 + 19] = 0; }
    inst = buf; nInst = N; lastMyRect = myLast;
  }

  // ---- 鏡頭 ----
  function camera(w, h) {
    const asp = w / h;
    eye = [0, 26, 19.5];
    const P = persp(31 * Math.PI / 180, asp, 1, 80), V = lookAt(eye, [0, 0, .7], [0, 1, 0]);
    VP = mul(P, V);
    const ld = norm([-.45, 1, .55]), lp = [ld[0] * 30, ld[1] * 30, ld[2] * 30];
    LVP = mul(ortho(-17, 17, -17, 17, 1, 70), lookAt(lp, [0, 0, 0], [0, 1, 0]));
    return ld;
  }
  function size() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);   // 高解析手機（3 倍）也用原生解析度畫 3D，牌面不糊
    const w = Math.max(1, Math.round(cv.clientWidth * dpr * (r.width / (cv.clientWidth || 1)))), h = Math.max(1, Math.round(cv.clientHeight * dpr * (r.height / (cv.clientHeight || 1))));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  }

  let curView = 0, curRep = false;
  // 重播時畫重播的那一格，不是現場牌局（3D 是在下一個畫面才畫，那時全域的 G 已經換回現場了）
  function draw() {
    const live = G; if (curRep && UI.replay) G = UI.replay.frames[UI.replay.i];
    try { drawNow(); } finally { G = live; }
  }
  function drawNow() {
    if (!api.on || !G || !G.players) return;
    size(); layout(curView, curRep); drawCompass(curView, curRep);
    const w = cv.width, h = cv.height; const ld = camera(cv.clientWidth, cv.clientHeight);
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); gl.bufferData(gl.ARRAY_BUFFER, inst, gl.DYNAMIC_DRAW);
    const cm = tileM(0, .26, 0, 0, -Math.PI / 2, 1); cmpData.set(cm, 0); cmpData[16] = -1; cmpData[17] = 0; cmpData[18] = 0; cmpData[19] = 0;
    gl.bindBuffer(gl.ARRAY_BUFFER, cmpInst); gl.bufferData(gl.ARRAY_BUFFER, cmpData, gl.DYNAMIC_DRAW);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    // 1) 陰影
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFB); gl.viewport(0, 0, SHS, SHS); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(sprog); gl.uniformMatrix4fv(gl.getUniformLocation(sprog, 'uLVP'), false, LVP);
    gl.bindVertexArray(tileGeo.sh.vao); if (nInst) gl.drawElementsInstanced(gl.TRIANGLES, tileGeo.sh.n, gl.UNSIGNED_SHORT, 0, nInst);
    gl.bindVertexArray(cmpGeo.sh.vao); gl.drawElementsInstanced(gl.TRIANGLES, cmpGeo.sh.n, gl.UNSIGNED_SHORT, 0, 1);
    // 2) 畫面
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    // 地面陰影
    gl.useProgram(gprog); gl.uniformMatrix4fv(gl.getUniformLocation(gprog, 'uVP'), false, VP); gl.uniformMatrix4fv(gl.getUniformLocation(gprog, 'uLVP'), false, LVP); gl.uniform1i(gl.getUniformLocation(gprog, 'uSh'), 1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.bindVertexArray(groundBuf); gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.depthMask(true); gl.disable(gl.BLEND);
    gl.useProgram(prog);
    const U = n => (st.uloc || (st.uloc = {}))[n] || (st.uloc[n] = gl.getUniformLocation(prog, n));   // 每一格不用重新查一次
    gl.uniformMatrix4fv(U('uVP'), false, VP); gl.uniformMatrix4fv(U('uLVP'), false, LVP); gl.uniform1i(U('uSh'), 1); gl.uniform1i(U('uTex'), 0);
    gl.uniform3fv(U('uLd'), ld); gl.uniform3fv(U('uEye'), eye); gl.uniform3fv(U('uBack'), lookBack3()); gl.uniform1f(U('uTime'), performance.now() - hlStart < HL_MS ? performance.now() / 1000 : Math.PI / 10);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, cmpTex); gl.uniform1i(U('uMode'), 1); gl.uniform3f(U('uHalf'), 1.6, 1.6, .26); gl.uniform1f(U('uSplit'), -9);
    gl.bindVertexArray(cmpGeo.main.vao); gl.drawElementsInstanced(gl.TRIANGLES, cmpGeo.main.n, gl.UNSIGNED_SHORT, 0, 1);
    gl.bindTexture(gl.TEXTURE_2D, atlasTex); gl.uniform1i(U('uMode'), 0); gl.uniform3f(U('uHalf'), HX, HY, HZ); gl.uniform1f(U('uSplit'), SPLIT);
    gl.bindVertexArray(tileGeo.main.vao); if (nInst) gl.drawElementsInstanced(gl.TRIANGLES, tileGeo.main.n, gl.UNSIGNED_SHORT, 0, nInst);
    gl.bindVertexArray(null);
    try { drawMarks(); } catch (e) { }
    loop();
  }
  let lastFrame = 0;
  const HL_MS = 4000;
  function loop() {
    if (raf) return;
    const busy = st.anim.length || needHL && performance.now() - hlStart < HL_MS || st.dl || dealBusy;
    if (!busy) return;
    raf = requestAnimationFrame(t => { raf = 0; if (st.anim.length || dealBusy || t - lastFrame > 45) { lastFrame = t; draw(); } else loop(); });
  }

  api.init = init;
  api.update = (view, rep) => { if (!api.on) return; curView = view; curRep = rep; draw(); };
  // 自己剛打出的那張在螢幕上的位置（給出牌飛行動畫）
  api.myLastRect = () => {
    if (!api.on || !lastMyRect || !VP) return null;
    const p = [lastMyRect[0], .4, lastMyRect[1], 1], o = [0, 0, 0, 0];
    for (let r = 0; r < 4; r++) o[r] = VP[r] * p[0] + VP[4 + r] * p[1] + VP[8 + r] * p[2] + VP[12 + r];
    const nx = o[0] / o[3], ny = o[1] / o[3], b = cv.getBoundingClientRect();
    const cx = b.left + (nx * .5 + .5) * b.width, cy = b.top + (.5 - ny * .5) * b.height;
    const q = [p[0] + RS, p[1], p[2], 1], o2 = [0, 0, 0, 0];
    for (let r = 0; r < 4; r++) o2[r] = VP[r] * q[0] + VP[4 + r] * q[1] + VP[8 + r] * q[2] + VP[12 + r];
    const wpx = Math.abs((o2[0] / o2[3] - nx) * .5 * b.width);
    return { left: cx - wpx / 2, top: cy - wpx * .66, width: wpx, height: wpx * 1.32 };
  };
  api.setHold = on => { st.hold = on; };
  api.hold = on => { st.hold = on; if (!on) { for (const a of st.anim) if (a.s === mySeat()) a.t0 = performance.now(); } draw(); };
  return api;
})();

if (!HEADLESS) boot();
else globalThis.__MJ = { get G() { return G; }, set G(v) { G = v; }, newMatch, stepPhase, resolveWait, aiAnswer, pack, unpack, canWin, tingOption, claimOpts, turnOptions, validAns, settle, setMode(m){MODE=m;},
  // 雲端裁判用：伺服器每一桌各自保存一份執行環境，處理前換進來、處理完換出去
  hostTick, pullRemote, lobbySeats, serverHousekeep, mkLobby, cleanNick, picOk, CODE_RE,
  // 先給槓牌的補牌：現在能槓的那一家，先拿到牌尾接下來幾張（含可能的花），按槓時手機立刻補上，不用等伺服器
  kongPeek() {
    const w = G && G.wait; if (!w || !G.wall) return null;
    let s = -1;
    if (w.kind === 'turn' && (w.opts || []).some(o => o.type === 'ankong' || o.type === 'jiakong')) s = w.seats[0];
    else if (w.kind === 'claim' && w.seats.length === 1 && w.opts && w.opts[w.seats[0]] && w.opts[w.seats[0]].gang) s = w.seats[0];
    if (s < 0) return null;
    const t = []; for (let i = 1; i <= 4 && G.wall.length - i >= LEAVE; i++) t.push(G.wall[G.wall.length - i]);
    return { s, t: enc(t) };
  },
  ctx: {
    get() { return { G, MODE, myKey, troom, room, busyUntil, aiAt, SPEED, UI: { ...UI } }; },
    set(c) { G = c.G; MODE = c.MODE; myKey = c.myKey; troom = c.troom; room = c.room; busyUntil = c.busyUntil; aiAt = c.aiAt; SPEED = c.SPEED || 1; for (const k of Object.keys(UI)) delete UI[k]; Object.assign(UI, c.UI || {}); }
  } };
}

// ============================================================================
// 雲端裁判（Cloudflare Worker + Durable Object）
// 上面是從 index.html 原封不動取出的規則引擎；這裡是伺服器的部分。
// 每一桌是一個 Durable Object：洗牌、發牌、判斷、計分都在這裡做，
// 每位玩家只收到自己看得到的牌。
// ============================================================================
const M = globalThis.__MJ;
M.setMode('host');

const LINE_CHANNEL = '2012937827';
const SESSION_DAYS = 365;
const MAX_SOCKS = 12;
const enc8 = new TextEncoder();

/* ---------- 小工具 ---------- */
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64uStr = s => b64u(enc8.encode(s));
const unb64u = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
const twDay = t => new Date(t + 8 * 3600e3).toISOString().slice(0, 10);   // 台灣日期 YYYY-MM-DD
async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', enc8.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', k, enc8.encode(data)));
}
function safeEq(a, b) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
// 登入憑證：伺服器簽發，內容是 LINE 帳號、名稱、頭像和到期時間
// 簽發通行證用的金鑰：第一次使用時由伺服器自己產生，存在伺服器上，不經過任何人手
let SKEY = '';
async function sessionKey(env) {
  if (env.SESSION_KEY) return env.SESSION_KEY;
  if (SKEY) return SKEY;
  const r = await env.ROOM.get(env.ROOM.idFromName('config:session-key')).fetch('https://do/key');
  SKEY = (await r.json()).k; return SKEY;
}
async function makeSession(env, prof) {
  const body = b64uStr(JSON.stringify({ u: prof.uid, n: prof.name, p: prof.pic || '', e: Date.now() + SESSION_DAYS * 864e5 }));
  return body + '.' + await hmac(await sessionKey(env), body);
}
async function readSession(env, tok) {
  if (typeof tok !== 'string' || tok.length > 2000) return null;
  const [body, sig] = tok.split('.'); if (!body || !sig) return null;
  if (!safeEq(sig, await hmac(await sessionKey(env), body))) return null;
  try { const o = JSON.parse(unb64u(body)); if (!o.u || !(o.e > Date.now())) return null; return { uid: o.u, name: o.n, pic: o.p }; } catch (e) { return null; }
}
/* ---------- 好友名單：陌生人登入時用 LINE 官方帳號通知房主，房主在 LINE 按同意／拒絕 ---------- */
// 啟用條件：Cloudflare 設好 LINE_BOT_TOKEN、LINE_BOT_SECRET，而且已經知道房主是誰（OWNER_UID 或第一個加官方帳號好友的人）。
// 沒設好之前一律開放，跟以前一樣。
const botOn = env => !!(env.LINE_BOT_TOKEN && env.LINE_BOT_SECRET);
const LINE_API = env => env.LINE_API || 'https://api.line.me';
const memStub = env => env.ROOM.get(env.ROOM.idFromName('members'));
async function memCall(env, body) {
  const r = await memStub(env).fetch('https://do/mem', { method: 'POST', body: JSON.stringify(body) });
  return r.json();
}
// 這個帳號能不能玩：ok 可以／pend 等房主同意／no 房主拒絕／open 沒啟用名單
async function memberCheck(env, prof) {
  if (!botOn(env) || !prof) return { st: 'open', owner: false };
  try { return await memCall(env, { op: 'check', uid: prof.uid, n: prof.name || '', p: prof.pic || '' }); }
  catch (e) { return { st: 'open', owner: false }; }   // 名單服務出錯時不擋人（寧可放行，也不要讓大家都進不來）
}
async function linePost(env, path, body) {
  try {
    const r = await fetch(LINE_API(env) + path, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + env.LINE_BOT_TOKEN }, body: JSON.stringify(body) });
    return r.ok;
  } catch (e) { return false; }
}
async function lineSigOk(env, body, sig) {
  if (!sig || !env.LINE_BOT_SECRET) return false;
  const k = await crypto.subtle.importKey('raw', enc8.encode(env.LINE_BOT_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', k, enc8.encode(body)))));
  return safeEq(mac, sig);
}
const clip = (s, n) => [...String(s || '')].slice(0, n).join('');
function askMsg(uid, name, pic) {
  const nm = clip(name || 'LINE 玩家', 20);
  const t = { type: 'buttons', title: '麻將：有新朋友想加入', text: clip(`${nm} 用 LINE 登入了麻將，要讓他一起玩嗎？`, 60),
    actions: [
      { type: 'postback', label: '同意', data: 'mj=ok&u=' + uid, displayText: '同意 ' + nm },
      { type: 'postback', label: '拒絕', data: 'mj=no&u=' + uid, displayText: '拒絕 ' + nm }
    ] };
  if (/^https:\/\//.test(pic || '')) { t.thumbnailImageUrl = pic; t.imageAspectRatio = 'square'; t.imageSize = 'cover'; }
  return { type: 'template', altText: nm + ' 想加入麻將，請打開 LINE 回覆同意或拒絕', template: t };
}

// 向 LINE 確認登入（ID token 必須是我們這個 LINE 頻道發的、而且還沒過期）
async function verifyLine(idToken) {
  if (typeof idToken !== 'string' || idToken.length > 4000) return null;
  const r = await fetch('https://api.line.me/oauth2/v2.1/verify', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ id_token: idToken, client_id: LINE_CHANNEL }) });
  if (!r.ok) return null;
  const o = await r.json();
  if (!o.sub || o.aud !== LINE_CHANNEL) return null;
  return { uid: 'L' + o.sub, name: String(o.name || 'LINE 玩家').slice(0, 20), pic: o.picture || '' };
}
// 測試用身分：只有設定了 TEST_KEY 的環境才接受（正式上線不設定）
function testIdentity(env, msg) {
  if (!env.TEST_KEY || !msg.test || !safeEq(String(msg.test), env.TEST_KEY)) return null;
  const uid = String(msg.uid || ''); if (!/^[A-Za-z0-9_]{2,40}$/.test(uid)) return null;
  return { uid: 'T' + uid, name: String(msg.name || uid).slice(0, 20), pic: '' };
}
function allowOrigin(env, req) {
  const o = req.headers.get('Origin') || '';
  const list = (env.ALLOW_ORIGINS || 'https://tw-mahjong.github.io').split(',').map(x => x.trim()).filter(Boolean);
  return list.includes(o) ? o : '';
}
function cors(env, req, res) {
  const o = allowOrigin(env, req); const h = new Headers(res.headers);
  if (o) { h.set('Access-Control-Allow-Origin', o); h.set('Vary', 'Origin'); h.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS'); h.set('Access-Control-Allow-Headers', 'content-type'); }
  return new Response(res.body, { status: res.status, headers: h });
}
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

/* ---------- 差異更新：只送跟上一次不一樣的地方 ---------- */
// 回傳 [[路徑, 新值]]（設定）或 [[路徑]]（刪除）；陣列長度不同就整個換掉
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
function diffOps(a, b, path = [], ops = []) {
  if (a === b) return ops;
  if (isObj(a) && isObj(b)) {
    for (const k in b) { if (!(k in a)) ops.push([[...path, k], b[k]]); else diffOps(a[k], b[k], [...path, k], ops); }
    for (const k in a) if (!(k in b)) ops.push([[...path, k]]);
    return ops;
  }
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) { for (let i = 0; i < b.length; i++) diffOps(a[i], b[i], [...path, i], ops); return ops; }
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null || JSON.stringify(a) !== JSON.stringify(b)) ops.push([path, b]);
  return ops;
}

/* ---------- 每位玩家看得到的牌 ---------- */
const HID = '/';   // 編碼後代表「蓋著的牌」(-1)
function viewFor(base, seat) {
  const o = JSON.parse(JSON.stringify(base));
  delete o.code;
  const reveal = o.phase === 'result' || o.phase === 'over';
  const me = seat >= 0 && o.players[seat] ? o.players[seat] : null;
  const eye = !!(me && me.t === 'eye' && !reveal);   // 報眼牌：看得到另外三家的手牌
  o.wall = reveal ? (base.wall || '') : HID.repeat((base.wall || '').length);   // 一局結束才公開牌牆（牌庫要攤開剩下的牌墩）
  o.players.forEach((p, i) => {
    if (i === seat) return;
    if (!reveal && !eye) p.h = HID.repeat((p.h || '').length);
    if (!reveal) p.m = p.m.map(m => m[0] === 'agang' ? [m[0], HID.repeat(m[1].length), m[2]] : m);
    p.pw = 0; p.pc = '';
  });
  if (o.lastDraw) o.lastDraw = o.lastDraw.map((t, i) => (i === seat || reveal) ? t : null);
  if (o.drawn && o.drawn.p !== seat && !reveal) o.drawn = { p: o.drawn.p, t: -1 };
  if (o.wait) {
    const w = o.wait, mine = seat >= 0 && w.seats.includes(seat);
    if (w.kind === 'claim' || w.kind === 'rob' || w.kind === 'ting0') {
      o.wait = { ...w, seats: mine ? [seat] : [], opts: mine && w.opts ? { [seat]: w.opts[seat] } : {}, ans: mine && w.ans[seat] ? { [seat]: w.ans[seat] } : {} };
    } else if (w.kind === 'turn') {
      o.wait = { ...w, opts: mine ? w.opts : [], ans: {}, forbid: mine ? w.forbid : [] };
    } else {
      o.wait = { ...w };
    }
    delete o.wait.chiLater;
  }
  if (o.ctx) o.ctx = { lingshang: !!o.ctx.lingshang };
  if (o.nxBy) { if (o.nxBy.s === seat) o.nx = o.nxBy.t; delete o.nxBy; }   // 牌尾補牌只給現在能槓的那一家
  return o;
}

/* ---------- 一桌 ---------- */
const RESET_AT = 1796298415796;   // 這個時間點之前的牌桌全部清除（2026-12-03 清除所有牌局）
export class Room {
  constructor(state, env) {
    this.state = state; this.env = env;
    this.socks = new Map();      // id -> { ws, key, name, pic, pres }
    this.c = null;               // 這一桌的規則引擎執行環境
    this.owner = '';
    this.code = '';
    this.timer = 0; this.hk = 0; this.sid = 0;
    this.frames = {}; this.full = {};   // 每局的完整紀錄（打完才給大家看）
    this.nl = null; this.nlI = 0; this.nlLast = 0; this.nlRound = null; this.bootAt = Date.now(); this.bootMid = false;   // 連線品質紀錄（找卡頓原因）
    this.lastAct = Date.now();   // 最後一次有人動作（出牌、按鈕、進出房間、聊天）：太久沒動作就暫停連線
    this.loaded = this.state.blockConcurrencyWhile(() => this.load());
  }
  async load() {
    const s = await this.state.storage.get('st');
    // 清除牌局：RESET_AT 之前存下的牌桌一律清空（重新部署後生效）
    if (s && !(s.sv >= RESET_AT)) { await this.state.storage.delete('st'); return; }
    if (s && s.g) {
      this.owner = s.owner || ''; this.code = s.code || '';
      this.c = this.freshCtx(M.unpack(JSON.parse(s.g)));
      if (this.c.G && this.c.G.phase !== 'lobby' && this.c.G.phase !== 'over') this.bootMid = true;   // 牌局打到一半伺服器重新啟動（會卡幾秒）
      this.c.UI = { ...this.c.UI, ...(s.ui || {}) };
      this.frames = s.fr || {};   // 舊版存檔：重播紀錄整包放在 st 裡
      if (s.frK && s.frN > 0) { const arr = await this.loadFrames(s.frK, s.frN); if (arr.length) this.frames[s.frK] = arr; this.frSaved = { k: s.frK, n: arr.length }; }
    }
  }
  // 重播紀錄一格一個 key（f:局:第幾格），每次只寫新增的那一格，不用每一步重寫整局
  async loadFrames(k, n) {
    const out = [];
    for (let i = 0; i < n; i += 128) {
      const keys = []; for (let j = i; j < Math.min(n, i + 128); j++) keys.push('f:' + k + ':' + j);
      const got = await this.state.storage.get(keys);
      for (const key of keys) { const v = got.get(key); if (typeof v !== 'string') return out; out.push(v); }
    }
    return out;
  }
  freshCtx(G) {
    return { G, MODE: 'host', myKey: 'srv', troom: this.fakeRoom(), room: null, busyUntil: 0, aiAt: 0, SPEED: 1, UI: { server: true, code: this.code, lid: '' } };
  }
  fakeRoom() {
    const self = this;
    return {
      peers() {
        const by = new Map();
        for (const [id, s] of self.socks) {
          if (!s.key || s.left) continue;
          const prev = by.get(s.key);
          const presence = { ...(prev ? prev.presence : {}), ...s.pres, nick: s.name, pic: s.pic || null };
          by.set(s.key, { peer: id, by: s.key, isMe: false, sameTab: false, kind: 'viewer', guest: false, presence, updatedAt: Date.now() });
        }
        return [...by.values()];
      },
      presence: async () => { }, onPeers: () => () => { }, leave: async () => { }, connected: () => true
    };
  }
  // 在這一桌的執行環境裡跑規則引擎（同步執行，跑完換出去，不會和別桌混在一起）
  run(fn) {
    M.ctx.set(this.c);
    try { return fn(); }
    finally { this.c = M.ctx.get(); this.c.troom = this.fakeRoom(); if (this.c.G && this.owner && this.c.G.owner !== this.owner) this.c.G.owner = this.owner; }
  }
  async fetch(req) {
    await this.loaded;
    const url = new URL(req.url);
    if (url.pathname === '/pair') return this.pairReq(req, url);
    if (url.pathname === '/key') {   // 只供本伺服器內部呼叫（外部網址沒有這個入口）
      let k = await this.state.storage.get('k');
      if (!k) { const a = new Uint8Array(32); crypto.getRandomValues(a); k = b64u(a); await this.state.storage.put('k', k); }
      return json({ k });
    }
    if (url.pathname === '/rep') {   // 分享的重播（每個分享一個實例）
      if (req.method === 'POST') { const b = await req.json(); await this.state.storage.put('rep', { fr: b.fr, label: b.label || '', by: b.by || '', t: Date.now() }); return json({ ok: true }); }
      const r = await this.state.storage.get('rep'); return json(r ? { ok: true, fr: r.fr, label: r.label } : { ok: false });
    }
    if (url.pathname === '/stats') {   // 戰績（只在名為 stats 的那一個實例裡用）
      const all = (await this.state.storage.get('stats')) || {};
      if (req.method === 'POST') {
        const b = await req.json();
        for (const e of (b.hand || [])) {
          const r = all[e.uid] || (all[e.uid] = { n: '', p: '', h: 0, w: 0, z: 0, d: 0, mt: 0, mtn: '', sc: 0, m: 0, f: 0 });
          r.n = e.n || r.n; r.p = e.p || r.p; r.h++; r.w += e.win; r.z += e.zimo; r.d += e.deal; r.sc += e.dx;
          if (e.win && e.tai > r.mt) { r.mt = e.tai; r.mtn = e.best || ''; }
          r.t = Date.now();
        }
        for (const e of (b.match || [])) { const r = all[e.uid]; if (!r) continue; r.m++; if (e.first) r.f++; }
        // 每天一份（台灣日期），選日期區間時加總用
        const day = twDay(Date.now()), dk = 'sd:' + day, dd = (await this.state.storage.get(dk)) || {};
        for (const e of (b.hand || [])) {
          const r = dd[e.uid] || (dd[e.uid] = { h: 0, w: 0, z: 0, d: 0, mt: 0, mtn: '', sc: 0, m: 0, f: 0 });
          r.h++; r.w += e.win; r.z += e.zimo; r.d += e.deal; r.sc += e.dx;
          if (e.win && e.tai > r.mt) { r.mt = e.tai; r.mtn = e.best || ''; }
        }
        for (const e of (b.match || [])) { if (!all[e.uid]) continue; const r = dd[e.uid] || (dd[e.uid] = { h: 0, w: 0, z: 0, d: 0, mt: 0, mtn: '', sc: 0, m: 0, f: 0 }); r.m++; if (e.first) r.f++; }
        const puts = { stats: all, [dk]: dd };
        if (!(await this.state.storage.get('sd0'))) puts.sd0 = day;
        await this.state.storage.put(puts);
        return json({ ok: true });
      }
      const from = url.searchParams.get('from'), to = url.searchParams.get('to'), d0 = (await this.state.storage.get('sd0')) || '';
      if (from && to) {   // 區間加總
        const days = await this.state.storage.list({ prefix: 'sd:', start: 'sd:' + from, end: 'sd:' + to + '~' }), sum = {};
        for (const dd of days.values()) for (const [uid, v] of Object.entries(dd)) {
          const r = sum[uid] || (sum[uid] = { h: 0, w: 0, z: 0, d: 0, mt: 0, mtn: '', sc: 0, m: 0, f: 0 });
          r.h += v.h; r.w += v.w; r.z += v.z; r.d += v.d; r.sc += v.sc; r.m += v.m; r.f += v.f;
          if (v.mt > r.mt) { r.mt = v.mt; r.mtn = v.mtn; }
        }
        return json({ ok: true, d0, list: Object.entries(sum).map(([uid, v]) => ({ ...v, n: (all[uid] && all[uid].n) || '', p: (all[uid] && all[uid].p) || '', uid })) });
      }
      return json({ ok: true, d0, list: Object.entries(all).map(([uid, v]) => ({ ...v, uid })) });
    }
    if (url.pathname === '/netlog') {   // 連線報告（只在名為 netlog 的那一個實例裡用，留最近 60 將）
      const list = (await this.state.storage.get('nl')) || [];
      if (req.method === 'POST') { const b = await req.json(); list.unshift(b); await this.state.storage.put('nl', list.slice(0, 60)); return json({ ok: true }); }
      return json({ ok: true, list });
    }
    if (url.pathname === '/errlog') return this.errReq(req);   // 錯誤回報（只在名為 errlog 的那一個實例裡用）
    if (url.pathname === '/mem') return this.memReq(req);   // 好友名單（只在名為 members 的那一個實例裡用）
    if (url.pathname === '/user') {   // 這個帳號最近在哪一桌（換手機時自動接回）
      if (req.method === 'POST') { const b = await req.json(); await this.state.storage.put('mine', { code: b.code, t: Date.now() }); return json({ ok: true }); }
      let m = await this.state.storage.get('mine'); if (m && !(m.t >= RESET_AT)) m = null; return json({ ok: !!m, code: m && m.code, t: m && m.t });
    }
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    if (!allowOrigin(this.env, req)) return new Response('forbidden', { status: 403 });
    if (this.socks.size >= MAX_SOCKS) return new Response('room full', { status: 429 });
    this.code = this.code || url.searchParams.get('room') || '';
    const pair = new WebSocketPair(); const [client, server] = Object.values(pair);
    server.accept();
    const id = 's' + (++this.sid);
    const s = { ws: server, key: '', name: '', pic: '', pres: {}, n: 0, t0: Date.now(), last: Date.now(), colo: (req.cf && req.cf.colo) || '' };
    this.socks.set(id, s);
    server.addEventListener('message', ev => this.onMsg(id, ev.data).catch(e => this.send(s, { t: 'err', e: 'server' })));
    const bye = () => { if (this.socks.delete(id)) this.changed(true); };
    server.addEventListener('close', bye); server.addEventListener('error', bye);
    setTimeout(() => { if (this.socks.has(id) && !s.key) { try { server.close(4001, 'auth timeout'); } catch (e) { } this.socks.delete(id); } }, 15000);
    return new Response(null, { status: 101, webSocket: client });
  }
  send(s, o) { try { s.ws.send(JSON.stringify(o)); } catch (e) { } }
  chat(s, m) {
    const G = this.c && this.c.G; if (!G || !G.seats) return;
    const from = G.seats.findIndex(x => x && x.key === s.key); if (from < 0) return;
    const t = Date.now(); if (t - (s.chatAt || 0) < 800) return; s.chatAt = t;
    const k = m.k, i = Math.floor(+m.i) || 0;
    let o;
    if (k === 'p' && i >= 0 && i < 80) o = { t: 'chat', from, k, i };
    else if (k === 'e' && i >= 0 && i < 8) o = { t: 'chat', from, k, i };
    else if (k === 't' && typeof m.v === 'string') { const v = m.v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 40); if (v) o = { t: 'chat', from, k, i: 0, v }; }
    if (!o) return;
    const str = JSON.stringify(o);
    for (const x of this.socks.values()) if (x.key) { try { x.ws.send(str); } catch (e) { } }
  }
  prop(s, m) {
    const G = this.c && this.c.G; if (!G || !G.seats || G.phase === 'lobby') return;
    const from = G.seats.findIndex(x => x && x.key === s.key), to = +m.to;
    if (from < 0 || !(to >= 0 && to < 4) || to === from || !['rose', 'tomato', 'bomb', 'beer', 'egg', 'slipper', 'hongbao', 'zongzi', 'mooncake', 'gift', 'champagne', 'nudge'].includes(m.kind)) return;
    if (m.kind === 'nudge') {   // 催一下：只能催「正在等他、他還沒動作」的人，每人 8 秒最多一次
      const w = G.wait; if (!w || !w.seats.includes(to) || (w.ans && w.ans[to])) return;
      const t = Date.now(); if (t - (s.nudgeAt || 0) < 8000) return; s.nudgeAt = t;
    } else { const t = Date.now(); if (t - (s.propAt || 0) < 1200) return; s.propAt = t; }
    const v = JSON.stringify({ t: 'prop', from, to, kind: m.kind });
    for (const x of this.socks.values()) if (x.key) { try { x.ws.send(v); } catch (e) { } }
  }
  async onMsg(id, data) {
    const s = this.socks.get(id); if (!s) return;
    if (typeof data !== 'string' || data.length > 16000) return;
    s.last = Date.now();
    if (++s.n > 20000) { try { s.ws.close(4008, 'too many'); } catch (e) { } return; }
    let m; try { m = JSON.parse(data); } catch (e) { return; }
    if (m.t === 'hello') return this.hello(s, m);
    if (!s.key) return;
    if (m.t === 'pres' && m.p && typeof m.p === 'object') {
      const p = m.p;
      if (p.leave === true && p.dissolve === true && s.key === this.owner) return this.dissolve(s);   // 房主按「離開房間」：整個房間解散
      // 線上一律不讓電腦代打：「托管」只在本機測試環境（測試身分）可用
      const keys = ['ans', 'ready']; if (this.env.TEST_KEY && s.key[0] === 'T') keys.push('auto');   // 線上沒有「再來一將」：一個房間只打一將
      if (keys.some(k => k in p) || p.leave === true || p.cmd) this.lastAct = Date.now();
      // 同一個等待只認第一個回答（連點、重送都不會把已經送出的出牌換掉）
      if (p.ans && s.pres.ans && p.ans.id === s.pres.ans.id) delete p.ans;
      for (const k of keys) if (k in p) { if (p[k] === null) delete s.pres[k]; else s.pres[k] = p[k]; }
      if (p.leave === true) this.leaveSeat(s.key);
      const did = p.cmd && typeof p.cmd === 'object' ? this.cmd(s, p.cmd) : false;
      // 喊牌聲音：每個人選的聲音傳給同桌，大家聽到這個人出牌、碰牌時都用他的聲音
      let vcChanged = false;
      if (typeof p.vc === 'string' && /^(f|f2|m1|m2|m3|m4|d1|d2|dev)$/.test(p.vc) && s.vc !== p.vc) { s.vc = p.vc; vcChanged = true; }
      this.changed(!!did || vcChanged);
    }
    if (m.t === 'rec' && typeof m.k === 'string') {   // 打完的那一局：給完整紀錄（四家的牌都打開）
      const done = this.c && this.c.G && (this.c.G.mid + '-' + this.c.G.S.hands !== m.k || this.c.G.phase === 'result' || this.c.G.phase === 'over');
      const fr = this.frames[m.k];
      if (done && fr && fr.length) {
        if (!s.dz) this.send(s, { t: 'rec', k: m.k, fr });
        else {   // 新網頁：第一格完整，後面每格只送跟前一格不一樣的地方（重播下載量少八成以上）
          const d = []; let prev = JSON.parse(fr[0]);
          for (let i = 1; i < fr.length; i++) { const cur = JSON.parse(fr[i]); d.push(diffOps(prev, cur)); prev = cur; }
          this.send(s, { t: 'rec', k: m.k, f0: fr[0], d });
        }
      }
    }
    if (m.t === 'prop' || m.t === 'chat') this.lastAct = Date.now();
    if (m.t === 'prop') this.prop(s, m);
    if (m.t === 'chat') this.chat(s, m);   // 快捷語／表情／文字：轉播給同桌   // 丟小道具：只轉播給同桌的人看，不影響牌局
    if (m.t === 'ping') this.send(s, { t: 'pong' });
    if (m.t === 'spr') this.nlPong(s, m);
    if (m.t === 'nlrep' && this.env.TEST_KEY) this.nlReport(true);   // 測試用：馬上出一份連線報告
    if (m.t === 'full') { s.lv = null; this.broadcast(); }   // 手機的狀態對不上：重送一次完整狀態
  }
  async hello(s, m) {
    if (s.key) return;
    let prof = testIdentity(this.env, m) || await readSession(this.env, m.session);
    if (!prof) { this.send(s, { t: 'err', e: 'auth' }); try { s.ws.close(4003, 'auth'); } catch (e) { } return; }
    // 好友名單：房主還沒同意的人不能開房、不能進房
    const mc = await memberCheck(this.env, prof);
    if (mc.st === 'pend' || mc.st === 'no') { this.send(s, { t: 'err', e: mc.st === 'no' ? 'denied' : 'pending' }); try { s.ws.close(4006, 'member'); } catch (e) { } return; }
    const code = String(m.room || '');
    if (!M.CODE_RE.test(code)) { this.send(s, { t: 'err', e: 'code' }); return; }
    if (m.create) {
      if (this.c && this.c.G) { this.send(s, { t: 'err', e: 'exists' }); try { s.ws.close(4009, 'exists'); } catch (e) { } return; }
      const cfg = sanitizeCfg(m.create);
      this.code = code; this.owner = prof.uid;
      this.c = this.freshCtx(null);
      this.run(() => { M.mkLobby(code, cfg, true); M.G.owner = prof.uid; });
    } else if (!this.c || !this.c.G) {
      this.send(s, { t: 'err', e: 'notfound' }); try { s.ws.close(4004, 'notfound'); } catch (e) { } return;
    } else if (this.c.G.phase === 'over' && !(this.c.G.seats || []).some(x => x && x.key === prof.uid)) {
      // 一將打完房間就結束：不讓新的人進來（同桌的人還可以回來看總成績）
      this.send(s, { t: 'err', e: 'ended' }); try { s.ws.close(4005, 'ended'); } catch (e) { } return;
    }
    s.dz = m.dz === 1; s.dn = 0; s.lv = null;   // dz：這支手機的網頁看得懂差異更新（舊網頁一律送完整狀態）
    s.key = prof.uid; s.name = M.cleanNick(prof.name || '玩家'); s.pic = M.picOk(prof.pic) ? prof.pic : '';
    this.send(s, { t: 'welcome', key: s.key, name: s.name, pic: s.pic });
    this.nlSeen(s);
    this.lastAct = Date.now();
    // 記下這個帳號在哪一桌（換手機自動接回）；已經打完的房間不用再接回
    const done = this.c.G.phase === 'over';
    try { await this.env.ROOM.get(this.env.ROOM.idFromName('user:' + s.key)).fetch('https://do/user', { method: 'POST', body: JSON.stringify({ code: done ? '' : this.code }) }); } catch (e) { }
    if (!this.hk) this.hk = setInterval(() => {
      // 手機切到背景、網路斷掉時連線可能不會馬上關閉：太久沒收到訊息就當作離線
      const stale = +this.env.STALE_MS || 35000; let gone = false;
      for (const [id, x] of this.socks) if (Date.now() - x.last > stale) { try { x.ws.close(4000, 'stale'); } catch (e) { } this.socks.delete(id); gone = true; }
      if (!this.socks.size) { clearInterval(this.hk); this.hk = 0; }
      this.changed(gone);
      this.idleCheck();
      this.nlTick();
    }, 5000);
    this.changed(true);
  }
  // 太久沒人動作：暫停連線（斷開大家，房號、座位、牌局都保留，按一下就回來），省免費額度
  // 等待室、打完的總成績畫面 6 分鐘；牌局中 10 分鐘（照樣等人，不會代打）
  idleCheck() {
    const G = this.c && this.c.G; if (!G || !this.socks.size) return;
    const lobby = G.phase === 'lobby' || G.phase === 'over';
    const lim = lobby ? (+this.env.IDLE_LOBBY_MS || 6 * 60e3) : (+this.env.IDLE_GAME_MS || 10 * 60e3);
    if (Date.now() - this.lastAct < lim) return;
    const p = G.phase === 'lobby' ? 'lobby' : G.phase === 'over' ? 'over' : 'game';
    for (const x of this.socks.values()) { this.send(x, { t: 'idle', p }); try { x.ws.close(4010, 'idle'); } catch (e) { } }
    this.socks.clear(); clearInterval(this.hk); this.hk = 0; clearTimeout(this.timer); this.timer = 0;
  }
  // 房主按「離開房間」：通知其他人房間已解散、斷開大家、清掉這個房間（房號之後可以重新開）
  dissolve(s) {
    const by = s.name || '房主';
    for (const x of this.socks.values()) { if (x !== s) this.send(x, { t: 'closed', by }); try { x.ws.close(4011, 'closed'); } catch (e) { } }
    this.socks.clear(); clearInterval(this.hk); this.hk = 0; clearTimeout(this.timer); this.timer = 0;
    this.c = this.freshCtx(null); this.owner = ''; this.frames = {}; this.frSaved = { k: '', n: 0 }; this.nl = null;
    this.state.storage.deleteAll().catch(() => { });
  }
  // 按「離開房間」：等待室裡才讓出座位（牌局中離開，座位保留、牌局等他回來）
  leaveSeat(key) {
    this.run(() => {
      const G = M.G; if (!G || G.phase !== 'lobby') return;
      const i = G.seats.findIndex(x => x && x.key === key); if (i >= 0) { G.seats[i] = null; G.seq++; }
    });
    for (const x of this.socks.values()) if (x.key === key) x.left = true;
  }
  ownerKey() {
    // 房主不在線上時，由在線上、坐最前面的玩家代理（只管等待室的設定）
    const G = this.c && this.c.G; if (!G) return '';
    const on = new Set([...this.socks.values()].map(x => x.key));
    if (on.has(this.owner)) return this.owner;
    const s = (G.seats || []).find(x => x && x.type === 'human' && on.has(x.key));
    return s ? s.key : '';
  }
  cmd(s, c) {
    if (!c || typeof c.op !== 'string' || c.n === s.lastCmd) return false; s.lastCmd = c.n;
    if (s.key !== this.ownerKey()) return false;
    return this.run(() => {
      const G = M.G; if (!G || G.phase !== 'lobby') return;
      const i = +c.s;
      // 線上不補電腦：四個真人到齊才能開始
      if (c.op === 'start' && G.seats.filter(x => x && x.type === 'human').length === 4) {
        const seats = G.seats.map(x => ({ ...x, ready: false }));
        M.newMatch(G.cfg, seats); M.G.seq++;
      }
      return true;
    });
  }
  // 狀態可能變了：推進牌局、存檔、通知大家
  changed(conn) {
    if (!this.c || !this.c.G) return;
    clearTimeout(this.timer); this.timer = 0;
    const seq0 = this.c.G.seq, mid0 = this.c.G.mid;
    let wake = Infinity; const pt0 = Date.now();
    this.run(() => {
      const G = M.G;
      if (G.phase === 'lobby') M.lobbySeats();
      else for (let i = 0; i < 400; i++) { const q = M.G.seq; M.hostTick(); if (M.G.seq === q) break; }
      M.serverHousekeep();
      if (M.G.phase === 'lobby') M.lobbySeats();
      const c = M.ctx.get(), t = Date.now(), g = M.G;
      if (g.phase !== 'lobby' && g.phase !== 'over') {
        if (c.busyUntil > t) wake = c.busyUntil;
        else if (g.wait) { const w = g.wait; if (w.minAt > t) wake = Math.min(wake, w.minAt); if (w.dl) wake = Math.min(wake, w.dl); if (c.aiAt > t) wake = Math.min(wake, c.aiAt); }
      }
    });
    { const d = Date.now() - pt0; if (this.nl && d > (this.nl.srv.proc || 0)) this.nl.srv.proc = d; }
    const G = this.c.G;
    if (G.seq !== seq0 || G.mid !== mid0) { this.lastAct = Date.now(); this.record(); this.save(); try { this.statHook(); } catch (e) { } }
    if (G.seq !== seq0 || G.mid !== mid0 || conn) this.broadcast();
    if (wake < Infinity) this.timer = setTimeout(() => this.changed(false), Math.max(15, wake - Date.now() + 5));
  }
  // 每局結束、每將結束：把戰績送到戰績資料庫（重開伺服器也不會重複記）
  statHook() {
    const G = this.c && this.c.G; if (!G || !G.seats || !G.S) return;
    const U = this.c.UI, post = body => { try { this.env.ROOM.get(this.env.ROOM.idFromName('stats')).fetch('https://do/stats', { method: 'POST', body: JSON.stringify(body) }).catch(() => { }); } catch (e) { } };
    if (G.phase === 'result' && G.result) {
      const key = G.mid + '-' + G.S.hands; if (U.statKey === key) return; U.statKey = key;
      const h = (G.S.hist || [])[G.S.hist.length - 1], r = G.result; if (!h) return;
      const best = !r.draw && r.res && r.res.items ? (r.res.items.slice().sort((a, b) => b[1] - a[1])[0] || [''])[0] : '';
      post({ hand: G.seats.map((st, i) => st && st.type === 'human' ? { uid: st.key, n: st.nick, p: st.pic || '', dx: (h.x && h.x[i]) || 0, win: !r.draw && r.w === i ? 1 : 0, zimo: !r.draw && r.w === i && (r.payer === null || r.payer === undefined) ? 1 : 0, deal: !r.draw && r.payer === i && !r.special ? 1 : 0, tai: !r.draw && r.w === i ? (h.t || 0) : 0, best: !r.draw && r.w === i ? best : '' } : null).filter(Boolean) });
      this.save();
    }
    if (G.phase === 'over' && U.statOver !== G.mid) {
      U.statOver = G.mid;
      this.nlReport();
      // 房間打完就結束：大家的「自動接回」清掉，下次打開遊戲回到大廳
      for (const st of G.seats || []) if (st && st.type === 'human') { try { this.env.ROOM.get(this.env.ROOM.idFromName('user:' + st.key)).fetch('https://do/user', { method: 'POST', body: JSON.stringify({ code: '' }) }).catch(() => { }); } catch (e) { } }
      const sc = G.S.scores || [0, 0, 0, 0], top = Math.max(...sc);
      post({ match: G.seats.map((st, i) => st && st.type === 'human' ? { uid: st.key, first: sc[i] === top ? 1 : 0 } : null).filter(Boolean) });
      this.save();
    }
  }
  /* ---------- 連線品質紀錄：每 5 秒問一次每位玩家（伺服器量來回時間），一將打完整理成報告，有卡頓就用 LINE 告訴房主 ---------- */
  nlOn() { const G = this.c && this.c.G; return !!(G && G.seats && G.phase !== 'lobby' && G.phase !== 'over'); }
  nlGet() {
    const G = this.c.G;
    if (!this.nl || this.nl.mid !== G.mid) this.nl = { mid: G.mid, t0: Date.now(), per: {}, srv: { boot: this.bootMid, lagN: 0, lagMax: 0, proc: 0, tog: 0, colo: '' } };
    this.bootMid = false;
    return this.nl;
  }
  nlPer(s) {
    const nl = this.nlGet(), k = s.key;
    return nl.per[k] || (nl.per[k] = { n: s.name, arr: [], slow: 0, lost: 0, hid: 0, rc: 0, bg: 0, rd: 0, net: {}, colo: {} });
  }
  nlSeen(s) {
    if (!this.nlOn()) return;
    const had = this.nl && this.nl.mid === this.c.G.mid && this.nl.per[s.key];
    const p = this.nlPer(s); if (had) p.rc++;
    if (s.colo) p.colo[s.colo] = (p.colo[s.colo] || 0) + 1;
  }
  nlTick() {
    if (!this.nlOn()) { this.nlLast = 0; return; }
    const nl = this.nlGet(), t = Date.now(), G = this.c.G;
    if (this.nlLast) { const drift = t - this.nlLast - 5000; if (drift > 400) { nl.srv.lagN++; nl.srv.lagMax = Math.max(nl.srv.lagMax, drift); } }
    this.nlLast = t;
    const seated = new Set(G.seats.filter(x => x && x.type === 'human').map(x => x.key));
    // 上一輪：同時有兩個人以上變慢 → 多半是伺服器或中間線路，不是某一個人的網路
    const r = this.nlRound;
    for (const x of this.socks.values()) if (x.key && seated.has(x.key) && x.pp && t - x.pp.t > 4800) { this.nlPer(x).lost++; if (r && x.pp.r === r.i) r.slow.add(x.key); x.pp = null; }
    if (r && r.slow.size >= 2 && seated.size >= 3) nl.srv.tog++;
    this.nlRound = { i: ++this.nlI, slow: new Set() };
    for (const x of this.socks.values()) if (x.key && seated.has(x.key) && !x.pp) { x.pp = { i: this.nlI, r: this.nlI, t }; this.send(x, { t: 'sp', i: this.nlI }); }
  }
  nlPong(s, m) {
    if (!s.pp || m.i !== s.pp.i || !this.nlOn()) return;
    const rtt = Date.now() - s.pp.t, r = s.pp.r; s.pp = null;
    const p = this.nlPer(s);
    const net = typeof m.net === 'string' && /^[a-z0-9-]{1,12}$/.test(m.net) ? m.net : '?'; p.net[net] = (p.net[net] || 0) + 1;
    for (const k of ['bg', 'rd']) { const v = +m[k]; if (v >= 0 && v < 1e5) { const b = 'b' + k; if (s[b] === undefined) s[b] = v; if (v > s[b]) { p[k] += v - s[b]; s[b] = v; } } }
    // 聲音診斷：這個人選的聲音、他手機上每一家實際用哪個聲音喊
    if (typeof m.vc === 'string' && /^(f|f2|m1|m2|m3|m4|d1|d2|dev)$/.test(m.vc)) p.vc = m.vc;
    if (m.vs && typeof m.vs === 'object') { const vs = {}; for (const st of ['0', '1', '2', '3']) { const o = m.vs[st]; if (!o || typeof o !== 'object') continue; const q = {}; let n = 0; for (const k in o) { if (n++ > 12) break; const c = +o[k]; if (/^[a-z0-9]{1,4}~?$/.test(k) && c > 0 && c < 1e5) q[k] = c; } vs[st] = q; } p.vs = vs; }
    if (m.vis === 0) { p.hid++; return; }   // 手機在背景：瀏覽器會放慢，不算網路慢
    if (p.arr.length < 3000) p.arr.push(rtt);
    if (rtt > 600) { p.slow++; if (this.nlRound && this.nlRound.i === r) this.nlRound.slow.add(s.key); }
  }
  async nlColo() {
    if (this.env.TEST_KEY) return '';   // 本機測試沒有外網
    try { const t = await Promise.race([fetch('https://www.cloudflare.com/cdn-cgi/trace').then(r => r.text()), new Promise((_, no) => setTimeout(() => no(0), 2000))]); const m = t.match(/colo=([A-Z]{3})/); return m ? m[1] : ''; } catch (e) { return ''; }
  }
  nlReport(force) {
    const nl = this.nl; if (!nl || (!force && nl.done)) return; nl.done = true;
    const pct = (a, q) => { if (!a.length) return 0; const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(q * b.length))]; };
    const top = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(x => x[0])[0] || '';
    const netName = { '4g': '4G 或 Wi-Fi', '3g': '3G（慢）', '2g': '2G（很慢）', 'slow-2g': '很慢的網路', '?': '' };
    const per = Object.values(nl.per).map(p => ({ n: p.n, k: p.arr.length, med: pct(p.arr, .5), p95: pct(p.arr, .95), max: p.arr.length ? Math.max(...p.arr) : 0, slow: p.slow, lost: p.lost, rc: p.rc, bg: p.bg, hid: p.hid, rd: p.rd, net: top(p.net), colo: top(p.colo) }));
    const S = nl.srv, why = [];
    if (S.boot) why.push('伺服器在牌局中途重新啟動過（那一下會卡幾秒，Cloudflare 偶爾會這樣）');
    if (S.tog >= 2) why.push(`有 ${S.tog} 次是好幾個人同時變慢 → 問題在伺服器或中間線路，不是某個人的網路`);
    if (S.lagN) why.push(`伺服器本身忙不過來 ${S.lagN} 次（最久慢了 ${(S.lagMax / 1000).toFixed(1)} 秒）`);
    for (const p of per) {
      const bad = p.slow + p.lost;
      if (bad < 3 && p.rc < 2 && !(p.p95 > 500 && p.k >= 10)) continue;
      const bits = [];
      if (bad) bits.push(`變慢 ${bad} 次`); if (p.rc) bits.push(`斷線重連 ${p.rc} 次`); if (p.bg) bits.push(`切到背景 ${p.bg} 次`);
      let guess = '網路偶爾不穩（訊號弱或 Wi-Fi／行動網路切換）';
      if (p.bg >= Math.max(2, p.rc) && p.bg >= bad / 2) guess = '多半是切到別的 App 或螢幕關掉';
      else if (p.med > 250) guess = '這支手機的網路本身就慢';
      if (S.tog >= 2 && bad <= S.tog * 2) guess = '和其他人同時變慢，應該不是他的網路';
      why.push(`${p.n}：${bits.join('、')}，平常延遲 ${p.med} 毫秒${netName[p.net] ? '（' + netName[p.net] + '）' : ''} → ${guess}`);
    }
    // 聲音診斷：每個人選的聲音 vs 同桌（含自己）手機實際喊出來的聲音，對不上就寫進報告
    const VN = { f: '欣然', f2: '小晴', m1: '安辰', m2: '柏文', m3: '志明', m4: '家豪', d1: '怡君', d2: '怡君', dev: '怡君' };
    const voice = [];
    try {
      const seats = (this.c && this.c.G && this.c.G.seats) || [];
      seats.forEach((st, i) => {
        if (!st || !st.key) return; const me = nl.per[st.key]; if (!me || !me.vc) return;
        const want = me.vc === 'dev' || me.vc === 'd2' ? 'd1' : me.vc, bad = [];
        for (const k in nl.per) { const hp = nl.per[k], h = hp.vs && hp.vs[String(i)]; if (!h) continue;
          for (const v in h) { const base = v.replace('~', ''); if (base !== want || v.endsWith('~')) bad.push(`${hp.n}${k === st.key ? '(自己)' : ''}聽到${VN[base] || base}${v.endsWith('~') ? '（還沒下載好，用手機語音）' : ''}×${h[v]}`); } }
        voice.push(`${me.n} 選 ${VN[me.vc] || me.vc}` + (bad.length ? `，但 ${bad.join('、')}` : '，大家聽到的都對'));
        if (bad.length) why.push(`喊牌聲音對不上：${me.n} 選 ${VN[me.vc] || me.vc}，但 ${bad.join('、')}`);
      });
    } catch (e) { }
    const rec = { t: Date.now(), code: this.code, min: Math.round((Date.now() - nl.t0) / 60000), per, srv: S, why, voice };
    const env = this.env;
    (async () => {
      S.colo = await this.nlColo(); rec.srv = S;
      try { await env.ROOM.get(env.ROOM.idFromName('netlog')).fetch('https://do/netlog', { method: 'POST', body: JSON.stringify(rec) }); } catch (e) { }
      if (!why.length || !botOn(env)) return;
      const ppl = per.map(p => `${p.n} ${p.med}ms`).join('、');
      const text = clip(`麻將連線報告（房號 ${this.code}，打了 ${rec.min} 分鐘）\n有狀況：\n・${why.join('\n・')}\n\n平常延遲：${ppl}${S.colo ? `\n伺服器位置：${S.colo}` : ''}`, 1900);
      try { await memCall(env, { op: 'notify', text }); } catch (e) { }
    })();
    return rec;
  }
  record() {
    const G = this.c.G;
    if (!G.players || G.phase === 'lobby' || G.phase === 'deal' || G.phase === 'over' || !G.players[0].hand.length) return;
    const key = G.mid + '-' + G.S.hands;
    const p = this.run(() => M.pack()); const wallN = G.wall.length; delete p.wall; p.wait = null; p.wallN = wallN; delete p.code;
    const str = JSON.stringify(p);
    const arr = this.frames[key] || (this.frames[key] = []);
    if (arr[arr.length - 1] !== str) arr.push(str);
    const ks = Object.keys(this.frames); while (ks.length > 3) delete this.frames[ks.shift()];
  }
  save() {
    const g = JSON.stringify(this.run(() => M.pack()));
    const ks = Object.keys(this.frames), last = ks[ks.length - 1], arr = last ? this.frames[last] : [];
    const sv = this.frSaved || { k: '', n: 0 }, from = sv.k === last && sv.n <= arr.length ? sv.n : 0;
    const add = {}; let cnt = 0;
    const st = this.state.storage;
    for (let i = from; i < arr.length; i++) {
      add['f:' + last + ':' + i] = arr[i];
      if (++cnt === 120) { st.put(add).catch(() => { }); for (const k in add) delete add[k]; cnt = 0; }
    }
    add.st = { sv: Date.now(), g, owner: this.owner, code: this.code, frK: last || '', frN: arr.length, ui: { srvSeen: this.c.UI.srvSeen || 0, overAt: this.c.UI.overAt || 0, statKey: this.c.UI.statKey || '', statOver: this.c.UI.statOver || '' } };
    st.put(add).catch(() => { });
    // 換到新的一局：上一局存在伺服器上的重播格子清掉（記憶體裡仍保留最近 3 局）
    if (sv.k && sv.k !== last && sv.n) for (let i = 0; i < sv.n; i += 128) { const d = []; for (let j = i; j < Math.min(sv.n, i + 128); j++) d.push('f:' + sv.k + ':' + j); st.delete(d).catch(() => { }); }
    this.frSaved = { k: last || '', n: arr.length };
  }
  broadcast() {
    const G = this.c.G;
    // 進行中：牌牆只送排序過、而且會被蓋住的版本；一局結束（牌庫要攤開）才送真正的摸牌順序
    const reveal = G.phase === 'result' || G.phase === 'over';
    const base = this.run(() => { const o = M.pack(true); if (reveal) o.wall = M.pack(false).wall; const k = !reveal && M.kongPeek(); if (k) o.nxBy = k; return o; });
    const own = this.ownerKey();
    const others = [...new Map([...this.socks.values()].filter(x => x.key).map(x => [x.key, { by: x.key, presence: { nick: x.name, pic: x.pic || null, ...(x.vc ? { vc: x.vc } : {}) } }])).values()];
    const views = new Map();
    for (const s of this.socks.values()) {
      if (!s.key) continue;
      let v = views.get(s.key);
      if (!v) {
        const seat = (G.seats || []).findIndex(x => x && x.key === s.key);
        const st = viewFor(base, seat); st.ownerNow = own;
        const o = others.filter(x => x.by !== s.key);
        const full = JSON.stringify({ t: 'peers', peers: [{ by: 'srv', presence: { st } }, ...o] });
        v = { st, o, oj: JSON.stringify(o), full };
        views.set(s.key, v);
      }
      let out = '';
      if (s.dz && s.lv) {   // lv：上一次送給這支手機的狀態（s.last 是最後收到訊息的時間，不能混用）
        const msg = { t: 'pd', b: s.dn, n: s.dn + 1, p: diffOps(s.lv.st, v.st) };
        if (v.oj !== s.lv.oj) msg.o = v.o;
        if (!msg.p.length && !msg.o) continue;   // 什麼都沒變：不用送
        out = JSON.stringify(msg);
        if (out.length >= v.full.length) out = '';   // 差異比完整還大：直接送完整
      }
      if (!out) out = s.dz ? v.full.slice(0, -1) + ',"n":' + (s.dn + 1) + '}' : v.full;
      try { s.ws.send(out); s.dn++; s.lv = v; } catch (e) { }   // dn：已送幾則（s.n 是收到幾則，防灌爆用）
    }
  }
  /* ---------- 錯誤回報：同一種錯誤合併計數，第一次出現時用 LINE 通知房主 ---------- */
  async errReq(req) {
    const st = this.state.storage;
    if (!this.errC) this.errC = (await st.get('errs')) || {};
    const E = this.errC;
    if (req.method !== 'POST') return json({ ok: true, list: Object.values(E).sort((a, b) => b.last - a.last) });
    const b = await req.json(), t = Date.now();
    // 太多回報（一分鐘超過 30 筆）就先不收，避免被灌爆
    if (!this.errW || t - this.errW.t > 60000) this.errW = { t, n: 0 };
    if (++this.errW.n > 30) return json({ ok: false, e: 'busy' });
    const sig = (b.msg + '|' + b.src + ':' + b.line + ':' + b.col).slice(0, 400);
    let e = E[sig], isNew = false;
    if (!e) {
      const keys = Object.keys(E); if (keys.length >= 200) { const old = keys.sort((x, y) => E[x].last - E[y].last)[0]; delete E[old]; }
      e = E[sig] = { sig, msg: b.msg, src: b.src, line: b.line, col: b.col, n: 0, first: t, last: t, who: {} }; isNew = true;
    }
    e.n++; e.last = t; e.stack = b.stack; e.bid = b.bid; e.mode = b.mode; e.phase = b.phase; e.ua = b.ua;
    if (b.name && Object.keys(e.who).length < 10) e.who[b.name] = (e.who[b.name] || 0) + 1;
    await st.put('errs', E);
    return json({ ok: true, isNew });
  }
  /* ---------- 好友名單 ---------- */
  async memReq(req) {
    const b = await req.json(), st = this.state.storage, env = this.env;
    // 放在記憶體裡共用：同時來的兩個請求看到的是同一份名單（不會同一個人通知兩次）
    if (!this.memC) this.memC = { mem: await st.get('mem'), meta: (await st.get('meta')) || {} };
    let { mem, meta } = this.memC;
    const ownerOf = () => env.OWNER_UID ? (env.OWNER_UID[0] === 'L' || env.OWNER_UID[0] === 'T' ? env.OWNER_UID : 'L' + env.OWNER_UID) : meta.owner || '';
    if (!mem) {   // 第一次啟用：打過牌、有戰績的人全部先放進名單，不用再問
      mem = {};
      try { const o = await (await env.ROOM.get(env.ROOM.idFromName('stats')).fetch('https://do/stats')).json(); for (const x of o.list || []) if (x.uid) mem[x.uid] = { s: 'ok', n: x.n || '', p: x.p || '', t: Date.now(), by: 'auto' }; } catch (e) { }
      this.memC.mem = mem; await st.put('mem', mem);
    }
    const save = () => st.put({ mem, meta });
    const owner = ownerOf();
    if (b.op === 'owner') {   // 有人加官方帳號好友：還沒有房主就把他設成房主
      if (owner) return json({ ok: true, owner, set: false });
      meta.owner = b.uid; mem[b.uid] = { ...(mem[b.uid] || {}), s: 'ok', t: Date.now(), by: 'owner' }; await save();
      return json({ ok: true, owner: b.uid, set: true });
    }
    if (b.op === 'check') {
      if (!owner) return json({ st: 'open', owner: false });   // 還沒設定房主：先不擋人
      if (b.uid === owner) { if (!mem[b.uid] || mem[b.uid].s !== 'ok' || (b.n && mem[b.uid].n !== b.n)) { mem[b.uid] = { ...(mem[b.uid] || {}), s: 'ok', n: b.n || '', p: b.p || '', t: Date.now() }; await save(); } return json({ st: 'ok', owner: true }); }
      let e = mem[b.uid];
      if (e && (b.n && e.n !== b.n || b.p && e.p !== b.p)) { e.n = b.n || e.n; e.p = b.p || e.p; await save(); }
      if (e) return json({ st: e.s, owner: false });
      // 新面孔：記成等待中，通知房主（同一個人只通知一次；一天最多通知 30 個人，避免被灌爆免費額度）
      e = mem[b.uid] = { s: 'pend', n: b.n || '', p: b.p || '', t: Date.now() };
      const day = new Date().toISOString().slice(0, 10);
      if (meta.day !== day) { meta.day = day; meta.sent = 0; }
      const go = meta.sent < 30; if (go) meta.sent++;
      await save();
      if (go) { e.told = await linePost(env, '/v2/bot/message/push', { to: owner.slice(1), messages: [askMsg(b.uid, b.n, b.p)] }); await save(); }
      return json({ st: 'pend', owner: false });
    }
    if (b.op === 'set') {   // 房主同意／拒絕／移除
      if (!owner || b.by !== owner || b.uid === owner || !['ok', 'no', 'del'].includes(b.st)) return json({ ok: false });
      const e = mem[b.uid]; if (!e) return json({ ok: false });
      if (b.st === 'del') delete mem[b.uid]; else { e.s = b.st; e.t = Date.now(); }
      await save();
      return json({ ok: true, n: e.n });
    }
    if (b.op === 'notify') {   // 連線報告：一天最多 6 則，避免吃掉 LINE 免費額度
      if (!owner) return json({ ok: false });
      const day = new Date().toISOString().slice(0, 10);
      if (meta.nday !== day) { meta.nday = day; meta.nsent = 0; }
      if (meta.nsent >= 6) return json({ ok: false, e: 'cap' });
      meta.nsent++; await save();
      return json({ ok: await linePost(env, '/v2/bot/message/push', { to: owner.slice(1), messages: [{ type: 'text', text: String(b.text || '').slice(0, 2000) }] }) });
    }
    if (b.op === 'list') {
      if (!owner || b.by !== owner) return json({ ok: false });
      return json({ ok: true, list: Object.entries(mem).filter(([u]) => u !== owner).map(([u, e]) => ({ u, s: e.s, n: e.n, p: e.p, t: e.t })).sort((a, z) => z.t - a.t) });
    }
    return json({ ok: false });
  }
  /* ---------- 主畫面捷徑配對 ---------- */
  async pairReq(req, url) {
    if (req.method === 'POST') {
      let b; try { b = await req.json(); } catch (e) { return json({ ok: false }, 400); }
      const prof = await readSession(this.env, b.session); if (!prof) return json({ ok: false, e: 'auth' }, 403);
      await this.state.storage.put('pair', { session: b.session, t: Date.now() });
      return json({ ok: true });
    }
    const p = await this.state.storage.get('pair');
    if (!p || Date.now() - p.t > 10 * 60e3) return json({ ok: false });
    await this.state.storage.delete('pair');
    const prof = await readSession(this.env, p.session);
    return json({ ok: !!prof, session: p.session, uid: prof && prof.uid, name: prof && prof.name, pic: prof && prof.pic });
  }
}

function sanitizeCfg(c) {
  const n = (v, lo, hi, d) => { v = +v; return Number.isFinite(v) && v >= lo && v <= hi ? Math.round(v) : d; };
  return {
    base: n(c.base, 0, 100000, 100), per: n(c.per, 0, 100000, 20), rounds: n(c.rounds, 1, 4, 4), cap: n(c.cap, 0, 64, 0),
    south: c.south ? 1 : 0, lilgu: !!c.lilgu && !c.south, eye: !!c.eye, forceWin: !!c.forceWin, hint: !!c.hint, manual: false
  };
}

/* ---------- 入口 ---------- */
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return cors(env, req, new Response(null, { status: 204 }));
    try {
      if (url.pathname === '/auth' && req.method === 'POST') {
        if (!allowOrigin(env, req)) return new Response('forbidden', { status: 403 });
        let b; try { b = await req.json(); } catch (e) { return cors(env, req, json({ ok: false }, 400)); }
        let prof = null;
        if (b.idToken) prof = await verifyLine(b.idToken);
        else if (b.session) prof = await readSession(env, b.session);
        if (!prof) return cors(env, req, json({ ok: false, e: 'auth' }, 403));
        return cors(env, req, json({ ok: true, session: await makeSession(env, prof), uid: prof.uid, name: prof.name, pic: prof.pic }));
      }
      if (url.pathname === '/me' && req.method === 'POST') {   // 我能不能玩、我是不是房主（陌生人第一次問的時候會通知房主）
        if (!allowOrigin(env, req)) return new Response('forbidden', { status: 403 });
        let b; try { b = await req.json(); } catch (e) { return cors(env, req, json({ ok: false }, 400)); }
        const prof = testIdentity(env, b) || await readSession(env, b.session);
        if (!prof) return cors(env, req, json({ ok: false, e: 'auth' }, 403));
        const mc = await memberCheck(env, prof);
        return cors(env, req, json({ ok: true, st: mc.st, owner: !!mc.owner }));
      }
      if (url.pathname === '/members' && req.method === 'POST') {   // 房主在遊戲裡看名單、同意／拒絕／移除
        if (!allowOrigin(env, req)) return new Response('forbidden', { status: 403 });
        let b; try { b = await req.json(); } catch (e) { return cors(env, req, json({ ok: false }, 400)); }
        const prof = testIdentity(env, b) || await readSession(env, b.session);
        if (!prof) return cors(env, req, json({ ok: false, e: 'auth' }, 403));
        if (!botOn(env)) return cors(env, req, json({ ok: false, e: 'off' }));
        const op = b.op === 'set' ? 'set' : 'list';
        return cors(env, req, json(await memCall(env, { op, by: prof.uid, uid: String(b.who || ''), st: b.st })));   // who＝要審核的人（uid 欄位在測試身分裡代表登入的人）
      }
      if (url.pathname === '/err' && req.method === 'POST') {   // 手機畫面出錯的自動回報（沒登入也收，房主會收到 LINE 通知）
        if (!allowOrigin(env, req)) return new Response('forbidden', { status: 403 });
        const raw = await req.text(); if (raw.length > 4000) return cors(env, req, json({ ok: false }, 413));
        let b; try { b = JSON.parse(raw); } catch (e) { return cors(env, req, json({ ok: false }, 400)); }
        const prof = testIdentity(env, b) || await readSession(env, b.session).catch(() => null);
        const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, n);
        const rec = { msg: str(b.msg, 300), src: str(b.src, 120), line: +b.line || 0, col: +b.col || 0, stack: str(b.stack, 900).replace(/ {2,}/g, ' '), bid: str(b.bid, 20), mode: str(b.mode, 10), phase: str(b.phase, 10), ua: str(b.ua, 160), name: prof ? str(prof.name || '玩家', 20) : '沒登入的人' };
        if (!rec.msg) return cors(env, req, json({ ok: false }, 400));
        const r = await (await env.ROOM.get(env.ROOM.idFromName('errlog')).fetch('https://do/errlog', { method: 'POST', body: JSON.stringify(rec) })).json();
        if (r.isNew && botOn(env)) {
          const dev = /iPhone|iPad/.test(rec.ua) ? 'iPhone' : /Android/.test(rec.ua) ? 'Android' : /Windows|Macintosh/.test(rec.ua) ? '電腦' : '手機';
          const text = clip(`麻將畫面出錯了（新的錯誤）\n誰：${rec.name}（${dev}）\n在：${rec.mode === 'client' ? '連線牌局' : rec.mode === 'solo' ? '單機' : rec.mode === 'home' ? '大廳' : rec.mode || '不明'}${rec.phase ? '・' + rec.phase : ''}\n錯誤：${rec.msg}\n位置：${rec.src || '網頁'} 第 ${rec.line} 行\n版本：${rec.bid}\n\n把這則轉給 Claude 就能修；同一種錯誤之後不會再通知。`, 1900);
          try { await memCall(env, { op: 'notify', text }); } catch (e) { }
        }
        return cors(env, req, json({ ok: true }));
      }
      if (url.pathname === '/errlog' && req.method === 'POST') {   // 房主看錯誤紀錄
        if (!allowOrigin(env, req)) return new Response('forbidden', { status: 403 });
        let b; try { b = await req.json(); } catch (e) { return cors(env, req, json({ ok: false }, 400)); }
        const prof = testIdentity(env, b) || await readSession(env, b.session);
        if (!prof) return cors(env, req, json({ ok: false, e: 'auth' }, 403));
        const mc = await memberCheck(env, prof);
        if (!mc.owner) return cors(env, req, json({ ok: false, e: 'owner' }, 403));
        return cors(env, req, await env.ROOM.get(env.ROOM.idFromName('errlog')).fetch('https://do/errlog'));
      }
      if (url.pathname === '/netlog' && req.method === 'POST') {   // 房主看連線報告
        if (!allowOrigin(env, req)) return new Response('forbidden', { status: 403 });
        let b; try { b = await req.json(); } catch (e) { return cors(env, req, json({ ok: false }, 400)); }
        const prof = testIdentity(env, b) || await readSession(env, b.session);
        if (!prof) return cors(env, req, json({ ok: false, e: 'auth' }, 403));
        const mc = await memberCheck(env, prof);
        if (!mc.owner) return cors(env, req, json({ ok: false, e: 'owner' }, 403));
        return cors(env, req, await env.ROOM.get(env.ROOM.idFromName('netlog')).fetch('https://do/netlog'));
      }
      if (url.pathname === '/line/webhook' && req.method === 'POST') {   // LINE 官方帳號：房主按的同意／拒絕、加好友
        const body = await req.text();
        if (!botOn(env) || !(await lineSigOk(env, body, req.headers.get('x-line-signature')))) return new Response('bad signature', { status: 401 });
        let o; try { o = JSON.parse(body); } catch (e) { return new Response('ok'); }
        for (const ev of o.events || []) {
          const uid = ev.source && ev.source.userId ? 'L' + ev.source.userId : '';
          if (!uid) continue;
          const reply = text => ev.replyToken ? linePost(env, '/v2/bot/message/reply', { replyToken: ev.replyToken, messages: [{ type: 'text', text }] }) : null;
          if (ev.type === 'follow') {
            const r = await memCall(env, { op: 'owner', uid });
            await reply(r.set ? '已經把你設定為麻將的房主。以後有新朋友用 LINE 登入麻將，會在這裡問你要不要同意。' : r.owner === uid ? '你是麻將的房主，有新朋友登入時會在這裡通知你。' : '這是台灣十六張麻將的通知帳號。');
          } else if (ev.type === 'postback' && ev.postback && typeof ev.postback.data === 'string') {
            const q = new URLSearchParams(ev.postback.data), a = q.get('mj'), who = q.get('u') || '';
            if (a !== 'ok' && a !== 'no') continue;
            const r = await memCall(env, { op: 'set', by: uid, uid: who, st: a });
            await reply(r.ok ? (a === 'ok' ? `已同意 ${r.n || '這位朋友'}，他現在可以玩了。` : `已拒絕 ${r.n || '這位朋友'}。`) : '這個操作沒有成功（只有房主可以審核）。');
          }
        }
        return new Response('ok');
      }
      if (url.pathname === '/mine' && req.method === 'POST') {
        if (!allowOrigin(env, req)) return new Response('forbidden', { status: 403 });
        let b; try { b = await req.json(); } catch (e) { return cors(env, req, json({ ok: false }, 400)); }
        const prof = testIdentity(env, b) || await readSession(env, b.session);
        if (!prof) return cors(env, req, json({ ok: false, e: 'auth' }, 403));
        const r = await env.ROOM.get(env.ROOM.idFromName('user:' + prof.uid)).fetch('https://do/user');
        return cors(env, req, r);
      }
      if (url.pathname === '/share' && req.method === 'POST') {   // 產生重播分享連結
        if (!allowOrigin(env, req)) return new Response('forbidden', { status: 403 });
        let b; try { b = await req.json(); } catch (e) { return cors(env, req, json({ ok: false }, 400)); }
        const prof = testIdentity(env, b) || await readSession(env, b.session);
        if (!prof) return cors(env, req, json({ ok: false, e: 'auth' }, 403));
        if (!Array.isArray(b.fr) || b.fr.length < 2 || b.fr.length > 2000 || !b.fr.every(x => typeof x === 'string')) return cors(env, req, json({ ok: false }, 400));
        if (b.fr.reduce((a, x) => a + x.length, 0) > 1800000) return cors(env, req, json({ ok: false, e: 'big' }, 413));
        const a = new Uint8Array(8); crypto.getRandomValues(a);
        const id = [...a].map(x => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'[x % 56]).join('') + 'r';
        await env.ROOM.get(env.ROOM.idFromName('rep:' + id)).fetch('https://do/rep', { method: 'POST', body: JSON.stringify({ fr: b.fr, label: String(b.label || '').slice(0, 60), by: prof.uid }) });
        return cors(env, req, json({ ok: true, id }));
      }
      if (url.pathname === '/rep' && req.method === 'GET') {   // 看分享的重播（拿到連結的人都能看；牌局已經結束）
        const id = url.searchParams.get('id') || '';
        if (!/^[A-Za-z0-9]{6,16}$/.test(id)) return cors(env, req, json({ ok: false }, 400));
        return cors(env, req, await env.ROOM.get(env.ROOM.idFromName('rep:' + id)).fetch('https://do/rep'));
      }
      if (url.pathname === '/stats' && req.method === 'POST') {   // 戰績排行：登入的玩家才看得到
        if (!allowOrigin(env, req)) return new Response('forbidden', { status: 403 });
        let b; try { b = await req.json(); } catch (e) { return cors(env, req, json({ ok: false }, 400)); }
        const prof = testIdentity(env, b) || await readSession(env, b.session);
        if (!prof) return cors(env, req, json({ ok: false, e: 'auth' }, 403));
        // 房主還沒同意（或拒絕）的陌生人：看不到朋友的名字、頭像和戰績
        const mc = await memberCheck(env, prof);
        if (mc.st === 'pend' || mc.st === 'no') return cors(env, req, json({ ok: false, e: 'member' }, 403));
        const isD = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v), rng = isD(b.from) && isD(b.to) && b.from <= b.to;
        const o = await (await env.ROOM.get(env.ROOM.idFromName('stats')).fetch('https://do/stats' + (rng ? `?from=${b.from}&to=${b.to}` : ''))).json();
        return cors(env, req, json({ ok: true, d0: o.d0 || '', list: (o.list || []).map(x => ({ n: x.n, p: x.p, h: x.h, w: x.w, z: x.z, d: x.d, mt: x.mt, mtn: x.mtn, sc: x.sc, m: x.m, f: x.f, me: x.uid === prof.uid })) }));
      }
      if (url.pathname === '/pair') {
        if (!allowOrigin(env, req)) return new Response('forbidden', { status: 403 });
        const code = url.searchParams.get('code') || '';
        if (!/^\d{6}$/.test(code)) return cors(env, req, json({ ok: false }, 400));
        const stub = env.ROOM.get(env.ROOM.idFromName('pair:' + code));
        return cors(env, req, await stub.fetch(req));
      }
      if (url.pathname === '/ws') {
        const code = url.searchParams.get('room') || '';
        if (!/^\d{6}$/.test(code)) return new Response('bad room', { status: 400 });
        const stub = env.ROOM.get(env.ROOM.idFromName('room:' + code));
        return stub.fetch(req);
      }
      if (url.pathname === '/') return new Response('tw-mahjong ok', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
      return new Response('not found', { status: 404 });
    } catch (e) {
      return cors(env, req, json({ ok: false, e: 'server' }, 500));
    }
  }
};
