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
    if (r.k >= 27) { const val = honorVal(r.k, p); if (c[r.k] === 1) sc += val ? 2 : 6; }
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
  const val = honorVal(k, q);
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
  const sw = seatWind(w), rw = roundWind(), tsumo = !!ctx.tsumo, south = southOn();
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
  const T = south ? TAI_SOUTH : TAI_NORTH;
  const consider = items0 => { const items = items0.map(([n, v]) => [n, T[n.replace(/[ （].*/, '')] ?? v]); const t = sum(items); if (!best || t > best.total) best = { items, total: t }; };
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
    else dp.forEach(s => it.push([(south ? '見字 ' : '三元台 ') + HONC[s.k - 27], 1]));
    const wp = sets.filter(s => s.t === 'p' && s.k >= 27 && s.k <= 30);
    if (wp.length === 4) it.push(['大四喜', 16]);
    else if (wp.length === 3 && d.pair >= 27 && d.pair <= 30) it.push(['小四喜', 8]);
    else if (south) wp.forEach(s => it.push(['見字 ' + W[s.k - 27], 1]));   // 南部見字有台：每組風牌 1 台，不看圈風、門風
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
  return out;
}

/* ---------- 牌局引擎（狀態機，房主電腦是唯一裁判） ---------- */
function southOn() { return !!(G && G.cfg && G.cfg.south); }
// 台數表：南部、北部各自一張（2026-12-25 使用者決定分開），規則說明直接用這兩張表顯示。改其中一邊不會動到另一邊
const TAI_NORTH = { '莊家': 1, '自摸': 1, '門清': 1, '花牌': 1, '獨聽': 1, '搶槓': 1, '眼牌': 1, '三元台': 1, '圈風台': 1, '門風台': 1, '槓上開花': 1, '海底撈月': 1, '海底撈魚': 1, '花槓': 2, '平胡': 2, '全求': 2, '三暗坎': 2, '門清自摸': 3, '碰碰胡': 4, '混一色': 4, '小三元': 4, '配牌花胡': 4, '四暗坎': 5, '咪幾': 8, '五暗坎': 8, '清一色': 8, '字一色': 8, '大三元': 8, '小四喜': 8, '七搶一': 8, '嚦咕嚦咕': 8, '八仙過海': 8, '大四喜': 16 };
const TAI_SOUTH = { '莊家': 1, '自摸': 1, '門清': 1, '獨聽': 1, '見字': 1, '搶槓': 1, '眼牌': 1, '槓上開花': 1, '海底撈月': 1, '海底撈魚': 1, '平胡': 2, '全求': 2, '三暗坎': 2, '門清自摸': 3, '碰碰胡': 4, '混一色': 4, '小三元': 4, '四暗坎': 5, '咪幾': 8, '五暗坎': 8, '清一色': 8, '字一色': 8, '大三元': 8, '小四喜': 8, '大四喜': 16 };
const TAI_NOTE = { '花牌': '花牌（自己位置的花）', '咪幾': '咪幾（8 張內報聽）', '見字': '見字（東南西北中發白，每組刻子或槓）' };
// 有台的字牌：南部每一種都有台；北部只有中發白、自己門風、圈風
const honorVal = (k, p) => k >= 27 && (southOn() || k >= 31 || k === 27 + seatWind(p) || k === 27 + roundWind());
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
  // 自己後來才湊到 7 張、另外那 1 張早就在別人那裡，也算七搶一，由有那 1 張的人付（使用者 2026-12-25）
  if (pl.flowers.length === 7) { const q = G.players.findIndex((x, i) => i !== p && x.flowers.length === 1); if (q >= 0) return { special: 'qqy', winner: p, payer: q }; }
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
  if (w.kind === 'turn') return applyTurn(w.ans[w.seats[0]], w.opts);
  if (w.kind === 'claim') return applyClaim(w);
  if (w.kind === 'rob') return applyRob(w);
  if (w.kind === 'ting0') {
    for (const q of w.seats) if (w.ans[q] && w.ans[q].type === 'ting' && G.noClaim) { G.players[q].ting = 'migi'; fx(q, '咪幾', '報聽'); }
    openTurn(); return PACE(300, 0);
  }
  if (w.kind === 'ready') return nextHand();
  return 0;
}
function applyTurn(a, turnOpts) {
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
  if ((turnOpts || []).some(o => o.type === 'tsumo')) pl.passWin = true;   // 能自摸卻打掉，也算放過胡牌：自己再摸一張才能胡（使用者 2026-12-25）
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
  // 能胡的下家改按「吃」，但還有人能碰／槓沒問到：先記住這個吃，問完沒人要才吃（胡＞碰、槓＞吃）
  let held = w.held || null;
  if (pick && pick.type === 'chi' && later.some(x => !x.stage2)) { held = { q: pick.p, s0: pick.s0 }; pick = null; }
  if (!pick && later.length && !(held && later[0].stage2)) {
    const nx = later[0]; mkWait('claim', nx.seats, { k, from, opts: nx.opts, chiLater: later.slice(1), ...(held ? { held } : {}), ...(nx.stage2 ? { stage2: true } : {}) }); G.wait.minAt = 0; return PACE(100, 0);
  }
  if (!pick && held) pick = { type: 'chi', s0: held.s0, p: held.q };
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
  // 眼牌：報了眼牌的人，別人胡牌時要額外付胡牌者 1 台。南部只封牌型，眼牌一律另外加（放槍的人也一樣）；北部算在封頂裡（使用者 2026-12-25）
  if (!ctx.special) for (let q = 0; q < 4; q++) {
    if (q === w || G.players[q].ting !== 'eye') continue;
    const p0 = pays.find(x => x.q === q);
    if (p0) { p0.extra.push(['眼牌', 1]); if (cfg.south || !(cfg.cap && p0.tai >= cfg.cap)) { p0.tai++; p0.amt += cfg.per; G.S.scores[q] -= cfg.per; G.S.scores[w] += cfg.per; } else p0.capped = true; }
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
  if (!w || w.kind !== 'claim' || w.multi || w.seats.length !== 1 || w.seats[0] !== s || !['pong', 'gang', 'chi'].includes(a.type)) return;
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
  } else if (best && G && best.seq === G.seq && best.mid === G.mid) G.ownerNow = best.ownerNow;   // 房主離線／回來：牌局沒變，只換「誰可以按開始」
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
// 房主離開會不會解散房間：一將已經打完（最後一局結算、總成績）就不會
const willDissolve = () => isRoomOwner() && G.phase !== 'over' && !isFinalHand();
// 解散前先問一次；房間裡只有自己時不用問（使用者 2026-12-25）
async function askDissolve() {
  if (!willDissolve() || !G.seats.some(x => x && x.type === 'human' && x.key !== myKey)) return true;
  return (await showModal(`<h2>確定解散房間？</h2><p class="sub">${G.phase === 'lobby' ? '' : '這一將還沒打完，解散後牌局就沒有了，不能接著打。'}大家都會回到大廳，這個房號不能再用。</p>`, ['取消', '解散'])) === 1;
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
let PHOTO_FACES = [];   // 原版牌面圖（42 張）在 /faces-photo.js（非同步下載，載好才換上，見 photoFacesReady）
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
  if (FACE.img && FACE.url) { st.textContent = Array.from({ length: 42 }, (u, k) => `.t.k${k}:not(.back)::after{background-image:url("${FACE.url}"),linear-gradient(180deg,#ffffff 0%,#fafaf6 72%,#e9e9e2 100%)!important;background-size:800% 600%,100% 100%!important;background-position:${(k % 8) / 7 * 100}% ${Math.floor(k / 8) / 5 * 100}%,0 0!important;background-repeat:no-repeat!important;background-blend-mode:multiply,normal}`).join('\n'); return; }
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
  return [on ? `房號:${G.code}` : '單機', `台灣${c.south ? '南部' : '北部'}麻將`, `${c.rounds}圈`, `底${c.base}／台${c.per}`, c.eye ? '眼牌功能' : '', c.lilgu && !c.south ? '嚦咕嚦咕' : '', c.cap ? `${c.cap}台滿` : '無限台'].filter(Boolean).join('・');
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
  if (!PHOTO_FACES[k]) return Promise.resolve(null);   // 原版牌面還在下載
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
    const numL = v => 'n' + Math.min(8, sign(v).length);   // 分數四位數以上縮小，才不會擠出格子
    const taiNote = s => {
      if (r.draw) return '';
      const zhT = p => p.extra.filter(e => e[0] !== '眼牌').reduce((a, e) => a + e[1], 0);
      const eyT = p => p.extra.filter(e => e[0] === '眼牌').reduce((a, e) => a + e[1], 0);
      if (s === r.w) { const p = r.pays.find(x => zhT(x)); const c = G.cfg, hand = c.south && c.cap ? Math.min(c.cap, r.res.total) : r.res.total;   // 南部只封牌型：小字寫封頂後的牌型台數
        const mp = r.pays.filter(x => !x.eyeOnly).sort((a, b) => b.tai - a.tai)[0], ey = mp && eyT(mp) && (c.south || !c.cap || hand + zhT(mp) < c.cap) ? eyT(mp) : 0;
        return `<small class="tn">牌 ${hand}${p ? `＋莊 ${zhT(p)}` : ''}${ey ? `＋眼 ${ey}` : ''}</small>`; }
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
        <div class="rnum ${r.draw ? '' : cls(tai[s])}">${r.draw ? '0' : sign(tai[s])}${taiNote(s)}</div><div class="rnum gold ${cls(delta[s])} ${numL(delta[s])}">${sign(delta[s])}</div><div class="rnum tot ${cls(G.S.scores[s])} ${numL(G.S.scores[s])}">${sign(G.S.scores[s])}</div></div>`;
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
  setH(rp, `<div class="rpanel ${tone}"><div class="rtitle"><b>${title}</b><small>${en}</small></div><div class="rtable ${(rowsHTML.match(/class="chip/g) || []).length > 8 ? 'many' : ''}">${rowsHTML}</div><div class="rbottom">${bottom}</div><div class="rmeta" style="${G.phase === 'over' ? 'display:none' : ''}">底 ${G.cfg.base}／每台 ${G.cfg.per}${G.cfg.cap ? '　' + G.cfg.cap + '台滿' : ''}　${G.phase === 'over' ? `共打 ${G.S.hands} 局` : `${W[roundWind()]}風${W[G.S.moves % 4]} 第${G.S.hands + 1}局`}</div></div>`);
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
  const rules = [`底 ${c.base}／台 ${c.per}`, `${c.rounds}圈`, c.south ? '南部（無花）' : '北部（有花）', c.cap ? c.cap + '台滿' : '無限台', c.lilgu && !c.south ? '嚦咕嚦咕' : '', c.eye ? '眼牌' : '', c.forceWin ? '強制胡' : '', c.manual ? '手動準備' : ''].filter(Boolean).map(x => `<i>${x}</i>`).join('');
  return `<div class="lobby wroom">
  <div class="ltop"><div class="lbrand"><span class="lseal">麻</span><span>等待室</span></div>
    <button class="lsm" data-act="home">${isRoomOwner() ? '解散房間' : '離開房間'}</button></div>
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
  <span class="lver">版本 ${verText()}</span>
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
  <p class="snote">${c.south ? '南部（無花）＝不打花牌（136 張），見字有台：東南西北中發白每組刻子或槓 1 台，不看圈風、門風；封頂只限牌型台數，莊家、連莊拉莊、眼牌另外加。' : '北部（有花）＝打花牌（144 張），看圈風、門風，自己位置的花有台；封頂是全部台數一起算，莊家、連莊拉莊、眼牌都包含在內。'}4圈＝一將。台數＝每台多少分。眼牌功能＝聽牌時可以報「眼牌」，看得到其他三家的牌，但之後不能換聽，別人胡牌時要多付胡牌者 1 台。強制胡牌＝能胡時自動胡。${kind === 'solo' ? '' : ('手動準備開局＝開局前每位玩家都要按「準備」，房主才能開始。') + '每局結束一律要四家都按「同意」才開下一局（斷線的玩家會等他重新連線）。'}</p></div>`;
}
// 南部以前會自動跳到 4 台滿，手機會記住；預設改成無限台後，把記住的南部 4 台滿清掉一次。之後使用者自己選什麼就記什麼（使用者 2026-12-25）
function savedCfg() {
  const v = { ...lsGet(CFG_KEY, {}) };
  if (!lsGet('mj2_capv', 0)) { if (v.south && v.cap === 4) { v.cap = 0; lsSet(CFG_KEY, v); } lsSet('mj2_capv', 1); }
  if (v.south) v.lilgu = false;   // 南部不玩嚦咕嚦咕
  return v;
}
function showSetup(kind) { UI.setup = kind; UI.cfg = { ...DEF_CFG, ...savedCfg() }; showScreen(setupHTML()); }
function startSolo(cfg) {
  MODE = 'solo'; myKey = 'local'; G = null; UI.lastFx = 0; myAns = {};
  newMatch(cfg, [{ type: 'human', key: 'local', nick: cleanNick(LINE.name || lsGet(NICK_KEY, '') || '你'), pic: LINE.pic || undefined }, { type: 'ai', nick: '高進' }, { type: 'ai', nick: '綺夢' }, { type: 'ai', nick: '阿珍' }]);
  busyUntil = 0; hideScreen(); commit();
}


/* ---------- 聲音：牌聲用 WebAudio 合成，喊牌用語音 ---------- */
const SND = { on: true, ctx: null, voice: null, lastRiver: -1, lastDrawn: '', lastTurn: 0, lastTick: -1, lastRes: '' };
try { const v = localStorage.getItem('mj2_snd'); if (v !== null) SND.on = v === '1'; SND.rate = 1; SND.callTiles = true; SND.vib = localStorage.getItem('mj2_vib') !== '0'; SND.bgm = localStorage.getItem('mj2_bgm') === '1'; SND.lang = localStorage.getItem('mj2_lang') || 'zh'; SND.gender = localStorage.getItem('mj2_gender') || 'f'; if (/^c_/.test(SND.gender)) { SND.gender = 'f'; localStorage.setItem('mj2_gender', 'f'); } /* 2026-12-20 角色語音拿掉了：選過角色的人換回欣然 */ } catch (e) { SND.rate = 1; SND.callTiles = true; }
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
// 語音檔本來就是 16kHz 單聲道：用 16kHz 解碼（手機的音效晶片是 48kHz，直接解碼會多佔 3 倍記憶體，音質一樣）；不支援就照舊
function decVoice(c, b) {
  const main = cp => new Promise((ok, no) => c.decodeAudioData(cp, ok, no));
  let oc = null; try { const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; oc = O && new O(1, 1, 16000); } catch (e) { }
  if (!oc) return main(b);
  const cp = b.slice(0);
  return new Promise((ok, no) => { try { const p = oc.decodeAudioData(b, ok, no); if (p && p.catch) p.catch(() => { }); } catch (e) { no(e); } }).catch(() => main(cp));
}
function vpLoadQ(id) {
  const c = SND.ctx, k = id + ':q'; if (!c || !VPQ[id] || VPS.buf[k] || VPS.loading[k]) return;
  VPS.loading[k] = true;
  fetch(VPQ[id].file).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(b => decVoice(c, b)).then(buf => { VPS.buf[k] = buf; }).catch(() => { }).finally(() => { VPS.loading[k] = false; });
}
function vpLoad(g) {
  const id = vpId(g), c = SND.ctx; if (!id || !c || VPS.buf[id] || VPS.loading[id]) return;
  VPS.loading[id] = true;
  fetch(VP[id].file).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(b => decVoice(c, b)).then(buf => { VPS.buf[id] = buf; }).catch(() => { }).finally(() => { VPS.loading[id] = false; });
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
// 朋友分享來的重播是外來資料：文字裡會變成網頁程式碼的符號一律拿掉
function plain(v) { return typeof v === 'string' ? v.replace(/[<>"'`&]/g, '') : Array.isArray(v) ? v.map(plain) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [plain(k), plain(x)])) : v; }
function startReplay(key, arr) {
  const fr = (arr || UI.rec[key] || []).map(x => arr ? plain(frameOf(x)) : frameOf(x)); if (fr.length < 2) return;
  UI.replay = { key, frames: fr, i: 0, playing: true, speed: 1, pool: !!lsGet('mj_rpool', ''), op: +lsGet('mj_rpop', 0) || 0, lastFx: fr[0].fx ? fr[0].fx.n : 0 };
  $('rp').className = ''; $('modal').className = ''; hideScreen(); replayLoop(); render();
}
function replayLoop() {
  clearTimeout(UI.rt); const R = UI.replay; if (!R) return;
  if (R.playing && R.i < R.frames.length - 1) UI.rt = setTimeout(() => { if (UI.replay !== R || R.i >= R.frames.length - 1) return; R.i++; const a = R.frames[R.i - 1], b = R.frames[R.i], ra = a.players.reduce((x, p) => x + p.river.length, 0), rb = b.players.reduce((x, p) => x + p.river.length, 0); if (rb > ra) { clack(1, 1); if (SND.callTiles && b.last) { const rv = b.players[b.last.p].river; if (rv.length) say(speakTile(rv[rv.length - 1]) + '\u200b' + R.i); } } render(); replayLoop(); }, 800 / R.speed);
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

// 玩法說明：上面可切換南部／北部。牌桌上先開這桌的規則；大廳先開上次開房選的那種，沒開過房就先開南部（使用者 2026-12-25）
const HELP = want => {
  const tb = G && G.cfg ? G.cfg : null, c0 = tb || { ...DEF_CFG, south: 1, ...lsGet(CFG_KEY, {}) };
  const sou = want === undefined ? !!c0.south : !!want, mine = !!tb && !!tb.south === sou;   // mine＝看的就是這桌的規則，才寫這桌的底分、封頂
  const c = { ...c0, south: sou ? 1 : 0, lilgu: !sou && (mine ? !!c0.lilgu : true), eye: mine ? c0.eye : true };
  const row = (n, t) => `<tr><td>${n}</td><td class="n">${t}台</td></tr>`;
  const tabs = ['基本規則', '基本台數', '特殊規則', '遊戲結算', '公平性'];
  const sec = [
    `<h4>遊戲牌數</h4><p>${c.south ? '共 136 張（南部不打花牌）：萬、筒、條各 1～9 各四張；東南西北各四張；中、發、白各四張。' : '共 144 張：萬、筒、條各 1～9 各四張；東南西北各四張；中、發、白各四張；春夏秋冬、梅蘭菊竹各一張。'}</p>
     <h4>定莊</h4><p>每將第一局由東座擲三顆骰子，從東座起逆時針數到的位子坐莊。莊家胡牌或流局就連莊，否則換下家坐莊。</p>
     <h4>門風</h4><p>莊家是東，下家南、對家西、上家北。${c.south ? '南部只用來看座位，不算台。' : '有自己門風的刻子或槓加 1 台。'}</p>
     <h4>風圈</h4><p>從東風圈開始，四家都當過一次莊就換下一圈（東→南→西→北）。${c.south ? '南部只用來看打到第幾圈，不算台。' : '有本圈風的刻子或槓加 1 台，門風和圈風可以疊加。'}</p>${c.south ? `
     <h4>見字有台</h4><p>東南西北中發白，每一組刻子或槓都算 1 台，不看圈風、門風。湊成大小三元、大小四喜時，裡面的字不再另外加台。</p>` : ''}
${c.south ? '' : `     <h4>補花</h4><p>配牌後由莊家開始依序補花；摸到花牌也要從牌尾補一張。</p>
`}     <h4>聽牌與咪幾</h4><p>只差一張就胡牌稱為聽牌，一般不必報知。咪幾（8 台）＝桌上打出的牌 8 張以內（含自己打的這張）、全場沒有人吃碰槓、自己門清時聽牌，打牌的同時報聽；報了之後不能換牌、不能吃碰槓。閒家配牌${c.south ? '' : '補完花'}就已經聽牌的，開打前會先問要不要報咪幾。莊家配牌${c.south ? '' : '補完花'}就胡（還沒機會報聽），直接算咪幾。沒報聽一律不算；能報卻要直接打牌或按「不報」時，會再問一次。</p>
     <h4>眼牌</h4><p>${c.eye ? '' : '（這桌沒有開眼牌功能）'}聽牌時報知各家，就可以看其他三家的牌面。報了之後不能換聽；能胡、能自摸時會自動胡，不能放棄（剛放過胡牌才報的，要等自己再摸一張）。自己胡牌時不算眼牌台，別人胡牌時要多付胡牌者 1 台。</p>
${mine && c.forceWin ? `     <h4>強制胡牌</h4><p>這桌有開：能胡、能自摸時會自動胡，不能放棄。</p>
` : ''}     <h4>門清的特殊情形</h4><p>咪幾${c.south ? '' : '、嚦咕嚦咕'}一定是門清，所以不另計門清（也不算門清自摸 3 台），自摸照加 1 台。</p>
     <h4>槓上開花</h4><p>暗槓${c.south ? '或加槓' : '、加槓或補花'}之後，從牌尾補到的牌自摸，加 1 台（明槓補牌不能自摸）。</p>
     <h4>沒有天胡、地胡、天聽、地聽</h4><p>天胡、地胡、人胡、天聽、地聽都不另外算，一律算咪幾 8 台。</p>
${c.south ? '' : `     <h4>花胡</h4><p>一家湊齊八張花＝八仙過海；有七張花、另外一張在別人那裡＝七搶一（不管誰先摸到），由有那一張的人付。都是 8 台，只算花胡和莊家、連莊，不加手牌的台。配牌補完花就已經湊齊的，要等輪到自己摸牌（手牌 17 張）才能胡，另加「配牌花胡」4 台。</p>
`}     <h4>胡牌牌型</h4><p>五組（順子 123 或刻子 111）＋一對眼睛。${c.south ? '' : `另有嚦咕嚦咕：七對加一組刻子${c.lilgu ? '' : '（這桌沒有開）'}。`}</p>`,
    `<p class="sub">${c.south ? '南部（無花、見字有台）' : '北部（有花，看圈風、門風）'}：${mine ? (c.cap ? `這桌 ${c.cap} 台滿。` : '這桌無限台。') : ''}${c.south ? '封頂只限牌型台數，莊家、連莊拉莊、眼牌另外加。' : '封頂是全部台數一起算，莊家、連莊拉莊、眼牌都包含在內。'}</p>
     <table>${[...Object.entries(c.south ? TAI_SOUTH : TAI_NORTH), ['連莊（連N拉N）', '2N']].map(([n, t]) => row(TAI_NOTE[n] || n, t)).join('')}</table>
     <h4>怎樣才算</h4>
     <p>平胡：五組都是順子、眼睛不是字牌${c.south ? '' : '、沒有花牌'}、聽兩種以上的牌，而且是胡別人的牌（自摸不算）。</p>
     <p>獨聽：只聽一種牌，例如邊張（一二聽三）、中洞（四六聽五）、單吊眼睛。</p>
     <p>全求：五組都吃、碰、槓出去（有暗槓就不算），只剩一張，胡別人的牌。</p>
     <p>暗坎：三張一樣的牌都是自己摸的，暗槓也算；胡別人那張才湊成三張的不算。</p>
     <p>海底撈月：摸到最後一張牌自摸。海底撈魚：胡最後打出來的那張牌。</p>
     <h4>不重複算</h4>
     <p>全求不再加獨聽；五組都吃碰槓出去但自摸，改算自摸和獨聽。</p>
     <p>三、四、五暗坎只算最大的一個。門清自摸 3 台，不再加門清和自摸。</p>
     <p>大小三元裡的中發白、大小四喜裡的東南西北，不再另外加台。</p>
     <h4>會一起加</h4>
     <p>字一色、五暗坎，都會再加碰碰胡 4 台。五暗坎的門清也照加。</p>
     <p>一副牌有好幾種拆法時，自動算台數最高的那種。</p>`,
    `<h4>行牌禁制</h4>
     <p>1. 吃牌或碰牌之後，不能槓牌。</p>
     <p>2. 明槓（碰槓）補牌之後，不能自摸胡牌${c.south ? '' : '；補到花牌再補也不能胡'}。</p>
     <p>3. 明槓補牌之後，可以暗槓。</p>
     <p>4. 吃上家的牌後，不能打出吃牌（例：2345，上家打 2，吃了之後不能打 2、5）。</p>
     <p>5. 海底剩 4 張以內不能吃、碰、明槓，但可以暗槓或加槓。</p>
     <p>6. 上家打出的牌不能明槓。</p>
     <p>7. 過水：放過可以吃、碰的牌，要自己摸過牌後，才能再吃、碰同一張；放過胡牌（別人打的，或自己能自摸卻打掉）也要再摸一張才能胡。明槓補牌本來就不能自摸，不算放過。</p>
     <p>8. 優先順序：胡 ＞ 碰、槓 ＞ 吃；同時有人胡，照打牌者的下家、對家、上家順序。先問能胡、碰、槓的玩家，大家都不要了，只能吃的下家才會出現「吃」。</p>`,
    `<h4>胡牌計算</h4><p>每家付：底 ＋ 台 × 台數${mine ? `（這桌：底 ${c.base}、每台 ${c.per}、${c.cap ? `${c.cap} 台封頂` : '無限台'}）` : ''}。</p>
     <p>放槍由放槍的人付；自摸三家都付。莊家胡牌或莊家付錢時，加「莊家 1 台」與連莊台。</p>
     <p>封頂：${c.south ? '只限牌型台數，莊家、連莊、眼牌在封頂之後另外加。' : '所有台數加起來不超過封頂，莊家、連莊、眼牌都算在裡面。'}</p>
     <p>報了眼牌的人，別人胡牌時再多付胡牌者 1 台${c.south ? '，不受封頂限制' : ''}${c.south ? '' : '（花胡不用）'}。</p>
     <p>每局結束要四家都按「同意」才開下一局。</p>`,
    `<h4>洗牌完全隨機</h4><p>每局用電腦的加密等級亂數洗牌，跟網路銀行產生安全碼用的是同一種，沒有人（包括開房的人）能事先知道或安排牌的順序。</p>
     <h4>流程跟真牌桌一樣</h4><p>洗好的牌砌成四面牌牆，莊家擲骰子決定從哪一家、第幾墩開門；配牌一家一次抓四張、輪四圈，莊家多拿一張。一般摸牌從牌頭，${c.south ? '補槓' : '補花、補槓'}從牌尾。</p>
     <h4>看不到別人的牌</h4><p>連線時洗牌、發牌都在伺服器上，每支手機只收到自己的手牌，牌牆的順序不會傳出去，所以沒辦法偷看別人的牌或下一張要摸什麼。</p>
     <h4>電腦不作弊</h4><p>單機的電腦玩家只看得到桌面上公開的資訊（打出來的牌、碰出來的牌、剩幾張），不會偷看你的手牌或牌牆。</p>`
  ];
  const sw = [[1, '南部麻將'], [0, '北部麻將']].map(([v, t]) => `<button type="button" data-hsou="${v}" class="${sou === !!v ? 'on' : ''}" aria-pressed="${sou === !!v}">${t}${tb && !!tb.south === !!v ? '（這桌）' : ''}</button>`).join('');
  return `<div class="hhead"><h2>遊戲規則</h2><div class="htabs hsou">${sw}</div></div><div class="htabs">${tabs.map((t, i) => `<button type="button" data-htab="${i}" class="${i ? '' : 'on'}">${t}</button>`).join('')}</div>${sec.map((h, i) => `<div class="hbody" data-hsec="${i}" ${i ? 'hidden' : ''}>${h}</div>`).join('')}`;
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
  let mask = $('chatMask'); if (!mask) { mask = document.createElement('div'); mask.id = 'chatMask'; $('stage').insertBefore(mask, box); }
  const close = () => { box.className = ''; mask.className = ''; };
  mask.className = 'on'; mask.onclick = e => { e.stopPropagation(); close(); };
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
    box.innerHTML = `<div class="cbx-cols"><div class="cbx-left"><div class="cbx-log">${log || '<div class="cl none">還沒有人說話</div>'}</div>${emo}${form}</div><div class="cbx-right"><div class="cbx-tabs">${tb('common', '常用')}${tb('classic', '經典台詞')}${tb('god', '賭神語錄')}</div><div class="cbx-sc list${tab === 'common' ? ' even9' : ''}">${(tab === 'classic' ? CHAT_CLASSIC : tab === 'god' ? CHAT_GOD : CHAT_COMMON).map(btn).join('')}</div><button type="button" class="cbx-close" data-cx="close">✕ 關閉</button></div></div>`;
  }
  box.className = 'on v' + CHATV;
  box.onclick = e => {
    const b = e.target.closest('[data-cx],[data-cp],[data-ce],[data-ct]'); if (!b) return;
    if (b.dataset.ct) { chatOpen(b.dataset.ct); return; }
    if (b.dataset.cx) { close(); return; }
    if (b.dataset.cp) chatSend('p', +b.dataset.cp, '');
    if (b.dataset.ce) chatSend('e', +b.dataset.ce, '');
    close();
  };
  box.querySelector('form').onsubmit = e => { e.preventDefault(); const inp = box.querySelector('input'), v = inp.value.trim(); if (!v) return; chatSend('t', 0, v); inp.value = ''; close(); };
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
const BUILD_ID = '20261225105101';
// 大廳右下角的版本：BUILD_ID（UTC）換成台灣時間，例如 12/24 20:30
function verText() { const m = BUILD_ID.match(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)/); if (!m) return '測試'; const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4] + 8, +m[5])), z = n => String(n).padStart(2, '0'); return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${z(d.getUTCHours())}:${z(d.getUTCMinutes())}`; }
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
    if (act === 'help') return showModal(`<div class="helpbox">${HELP()}</div>`, ['知道了']);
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
        if (!(await askDissolve())) return;
        await leaveRoom(willDissolve());
      }
      return showHome();
    }
    if (UI.setup) {
      const c = UI.cfg;
      if (act === 'base-' || act === 'base+') { const i = BASES.indexOf(c.base); c.base = BASES[Math.max(0, Math.min(BASES.length - 1, (i < 0 ? 4 : i) + (act === 'base+' ? 1 : -1)))]; }
      if (act === 'per-' || act === 'per+') { const i = PERS.indexOf(c.per); c.per = PERS[Math.max(0, Math.min(PERS.length - 1, (i < 0 ? 2 : i) + (act === 'per+' ? 1 : -1)))]; }
      if (act === 'set') { c[b.dataset.k] = +b.dataset.v; if (b.dataset.k === 'south') c.lilgu = !c.south; }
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
    if (act === 'home') { if (MODE === 'host' || MODE === 'client') await leaveRoom(willDissolve()); if (MODE === 'solo') lsSet(SOLO_KEY, null); showHome(); }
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
  $('bHelp').onclick = () => showModal(`<div class="helpbox">${HELP()}</div>`, ['知道了']);
  $('card').addEventListener('click', e => {   // 玩法說明切換南部／北部：留在同一個分頁
    const b = e.target.closest('[data-hsou]'); if (!b) return;
    const box = $('card').querySelector('.helpbox'), on = box.querySelector('[data-htab].on'), i = on ? on.dataset.htab : '0';
    box.innerHTML = HELP(+b.dataset.hsou); const t = box.querySelector(`[data-htab="${i}"]`); if (t) t.click();
  });
  $('card').addEventListener('click', e => { const b = e.target.closest('[data-htab]'); if (!b) return; const i = b.dataset.htab; $('card').querySelectorAll('[data-htab]').forEach(x => x.classList.toggle('on', x === b)); $('card').querySelectorAll('[data-hsec]').forEach(x => x.hidden = x.dataset.hsec !== i); });
  $('bPool').onclick = () => { if (G && G.players) showModal(poolHTML(), ['關閉']); };
  $('bChat').onclick = () => { if (!G || !G.players || G.phase === 'lobby' || mySeat() < 0) return; const b = $('chatBox'); if (b && b.classList.contains('on')) { b.className = ''; $('chatMask').className = ''; } else chatOpen(); };
  $('bMenu').onclick = async () => {
    if (!G || !G.players) return;
    const online = MODE === 'host' || MODE === 'client';
    const i = await showModal(`<h2>選單</h2><p class="sub">${online ? `房號 ${esc(G.code)}　` : ''}${W[roundWind()]}風圈，已打 ${G.S.hands} 局。</p>`, ['<i>📜</i><b>牌局紀錄</b><small>小計・重播</small>', SND.on ? '<i>🔊</i><b>聲音：開</b><small>點一下關閉</small>' : '<i>🔇</i><b>聲音：關</b><small>點一下開啟</small>', '<i>⚙️</i><b>聲音設定</b><small>音樂・喊牌</small>', online ? (willDissolve() ? '<i>🚪</i><b>解散房間</b><small>大家都會離開</small>' : '<i>🚪</i><b>離開房間</b><small>可再回來</small>') : '<i>🏠</i><b>回大廳</b><small>單機會存檔</small>', '<i>🎨</i><b>外觀設定</b><small>桌布・牌背</small>', '<i>▶️</i><b>繼續</b><small>回到牌局</small>'], 'grid');
    if (i === 0) return G.mid ? histDetail(G.mid) : histList();
    if (i === 1) { SND.on = !SND.on; try { localStorage.setItem('mj2_snd', SND.on ? '1' : '0'); } catch (e) { } if (SND.on) { audioUnlock(); clack(1, 1); say('聲音開啟'); } else { try { speechSynthesis.cancel(); } catch (e) { } try { bgmStop(); } catch (e) { } } return; }
    if (i === 2) { await voiceSettings(); return; }
    if (i === 4) { await lookSettings(); return; }
    if (i === 3) { if (online) { if (willDissolve()) { if (!(await askDissolve())) return; } else { const j = await showModal(`<h2>確定離開？</h2><p class="sub">離開後牌局會暫停，等你回來才繼續（不會由電腦代打）。用同一個房號可以再回來。</p>`, ['取消', '離開']); if (j !== 1) return; } if (UI.server) lsSet(SERVER_KEY, null); await leaveRoom(willDissolve()); } showHome(); }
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
// 原版牌面圖下載好（faces-photo.js）：換上圖片，重畫 2D 牌面與 3D 貼圖
function photoFacesReady() {
  if (PHOTO_FACES.length || !window.PHOTO_FACES_DATA) return;
  PHOTO_FACES = window.PHOTO_FACES_DATA;
  if (!FACE.img) { try { buildFaces(); } catch (e) { } for (const k in faceImg) delete faceImg[k]; try { R3D.faces(); } catch (e) { } }
}
if (!HEADLESS) { window.onPhotoFaces = photoFacesReady; photoFacesReady(); }
// 主畫面捷徑：Android 加到主畫面後一打開就是橫向全螢幕；iPhone 用這個圖示
if (!HEADLESS && !window.claude && /github\.io$/.test(location.hostname) && !(/[?&]a2hs=1\b/.test(location.search) && /iPhone|iPad|iPod|Macintosh/i.test(navigator.userAgent))) try {
  [['link', { rel: 'manifest', href: 'manifest.webmanifest' }], ['link', { rel: 'apple-touch-icon', href: '/icon-touch.png' }], ['meta', { name: 'theme-color', content: '#0e4842' }], ['meta', { name: 'apple-mobile-web-app-title', content: '麻將' }]]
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
      let left = PHOTO_FACES.length; if (!left) { upload(); return; }   // 原版牌面還在下載：先放白牌，載好會再呼叫 R3D.faces()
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
    raf = requestAnimationFrame(t => { raf = 0; const gap = t - lastFrame; if ((st.anim.length || dealBusy) ? gap > 14 : gap > 45) { lastFrame = t; draw(); } else loop(); });   // 動畫最多每秒 60 張（120Hz 的 iPhone 不用畫 120 張，GPU 省一半）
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
// 啟用條件：Cloudflare 設好 LINE_BOT_TOKEN、LINE_BOT_SECRET，而且已經知道房主是誰（OWNER_HASH、OWNER_UID，或第一個加官方帳號好友的人）。
// 沒設好之前一律開放，跟以前一樣。
const botOn = env => !!(env.LINE_BOT_TOKEN && env.LINE_BOT_SECRET);
const LINE_API = env => env.LINE_API || 'https://api.line.me';
const sha256hex = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc8.encode(s)))].map(x => x.toString(16).padStart(2, '0')).join('');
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
      // 還有別人也在決定（兩家都能胡，或我吃了還要問別人碰不碰）：告訴手機先不要把吃碰槓畫上去
      if (mine && w.kind === 'claim' && (w.seats.length > 1 || (Array.isArray(w.chiLater) && w.chiLater.some(x => !x.stage2)))) o.wait.multi = 1;
    } else if (w.kind === 'turn') {
      o.wait = { ...w, opts: mine ? w.opts : [], ans: {}, forbid: mine ? w.forbid : [] };
    } else {
      o.wait = { ...w };
    }
    delete o.wait.chiLater; delete o.wait.held;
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
      if (p.leave === true && p.dissolve === true && s.key === this.owner && !this.matchDone()) return this.dissolve(s);   // 房主按「離開房間」：整個房間解散
      // 線上一律不讓電腦代打：「托管」只在本機測試環境（測試身分）可用
      const keys = ['ans', 'ready']; if (this.env.TEST_KEY && s.key[0] === 'T') keys.push('auto');   // 線上沒有「再來一將」：一個房間只打一將
      if (keys.some(k => k in p) || p.leave === true || p.cmd) this.lastAct = Date.now();
      // 同一個等待只認第一個回答（連點、重送都不會把已經送出的出牌換掉）
      // 例外：前一個回答不合規則（沒被採用）就讓新的蓋過去；同一個帳號開兩支手機時，以最後動作的那支為準
      const same = [...this.socks.values()].filter(x => x.key === s.key);
      if (p.ans && same.some(x => x.pres.ans && x.pres.ans.id === p.ans.id && this.ansOk(s.key, x.pres.ans))) delete p.ans;
      for (const k of keys) if (k in p) { for (const x of same) if (x !== s) delete x.pres[k]; if (p[k] === null) delete s.pres[k]; else s.pres[k] = p[k]; }
      const left = p.leave === true && this.leaveSeat(s);
      const did = p.cmd && typeof p.cmd === 'object' ? this.cmd(s, p.cmd) : false;
      // 喊牌聲音：每個人選的聲音傳給同桌，大家聽到這個人出牌、碰牌時都用他的聲音
      let vcChanged = false;
      if (typeof p.vc === 'string' && /^(f|f2|m1|m2|m3|m4|d1|d2|dev)$/.test(p.vc) && s.vc !== p.vc) { s.vc = p.vc; vcChanged = true; }
      this.changed(!!did || vcChanged || left);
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
  leaveSeat(s) {
    const lobby = this.c && this.c.G && this.c.G.phase === 'lobby';
    const gone = !!this.run(() => {
      const G = M.G; if (!G || G.phase !== 'lobby') return false;
      const i = G.seats.findIndex(x => x && x.key === s.key); if (i < 0) return false;
      G.seats[i] = null; G.seq++; return true;
    });
    // 牌局中只有按離開的那支手機離開；同一個帳號的另一支還可以繼續打
    for (const x of this.socks.values()) if (x === s || (lobby && x.key === s.key)) x.left = true;
    if (gone) this.save();   // 馬上存檔，伺服器重新啟動座位才不會又冒出來
    return gone;
  }
  // 這個回答現在合不合規則（不合的不能佔住「第一個回答」）
  ansOk(key, ans) {
    return !!this.run(() => {
      const G = M.G, w = G && G.wait; if (!w || !ans || ans.id !== w.id) return true;
      const i = G.seats.findIndex(x => x && x.key === key);
      return i >= 0 && w.seats.includes(i) && (!!w.ans[i] || M.validAns(w, i, ans.a));
    });
  }
  // 最後一局已經打完（等大家按總結算）或總成績畫面：成績已定，房主離開不解散，其他人才看得到總成績
  matchDone() {
    const G = this.c && this.c.G; if (!G) return false;
    return G.phase === 'over' || (G.phase === 'result' && !!G.result && !G.result.stay && G.S.moves + 1 >= G.cfg.rounds * 4);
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
  // 總結算報告：最後一局一結束，總分就定了，馬上傳（不等四家按完「總結算」，有人直接關掉 LINE 也收得到）；同一將只傳一次
  sumOnce() {
    const G = this.c.G, U = this.c.UI; if (U.sumKey === G.mid) return; U.sumKey = G.mid;
    if (!this.nl || this.nl.mid !== G.mid) this.nlGet();   // 伺服器剛重啟、還沒量到連線：成績照樣要傳
    this.nlReport();
  }
  statHook() {
    const G = this.c && this.c.G; if (!G || !G.seats || !G.S) return;
    const U = this.c.UI, post = body => { try { this.env.ROOM.get(this.env.ROOM.idFromName('stats')).fetch('https://do/stats', { method: 'POST', body: JSON.stringify(body) }).catch(() => { }); } catch (e) { } };
    // 將數、第一名：最後一局一結束就跟著那一局一起記（不等四家按完總結算），同一將只記一次
    const matchOf = () => { if (U.statOver === G.mid) return []; U.statOver = G.mid; const sc = G.S.scores || [0, 0, 0, 0], top = Math.max(...sc); return G.seats.map((st, i) => st && st.type === 'human' ? { uid: st.key, first: sc[i] === top ? 1 : 0 } : null).filter(Boolean); };
    if (G.phase === 'result' && G.result) {
      const key = G.mid + '-' + G.S.hands; if (U.statKey === key) return; U.statKey = key;
      const h = (G.S.hist || [])[G.S.hist.length - 1], r = G.result; if (!h) return;
      const best = !r.draw && r.res && r.res.items ? (r.res.items.slice().sort((a, b) => b[1] - a[1])[0] || [''])[0] : '';
      post({ hand: G.seats.map((st, i) => st && st.type === 'human' ? { uid: st.key, n: st.nick, p: st.pic || '', dx: (h.x && h.x[i]) || 0, win: !r.draw && r.w === i ? 1 : 0, zimo: !r.draw && r.w === i && (r.payer === null || r.payer === undefined) ? 1 : 0, deal: !r.draw && r.payer === i && !r.special ? 1 : 0, tai: !r.draw && r.w === i ? (h.t || 0) : 0, best: !r.draw && r.w === i ? best : '' } : null).filter(Boolean), ...(this.matchDone() ? { match: matchOf() } : {}) });
      if (this.matchDone()) this.sumOnce();
      this.save();
    }
    if (G.phase === 'over' && U.overClr !== G.mid) {
      U.overClr = G.mid;
      this.sumOnce();
      // 房間打完就結束：大家的「自動接回」清掉，下次打開遊戲回到大廳
      for (const st of G.seats || []) if (st && st.type === 'human') { try { this.env.ROOM.get(this.env.ROOM.idFromName('user:' + st.key)).fetch('https://do/user', { method: 'POST', body: JSON.stringify({ code: '' }) }).catch(() => { }); } catch (e) { } }
      const mt = matchOf(); if (mt.length) post({ match: mt });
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
  // 總結算文字（傳到房主的 LINE）：時間、房間設定、名次總分、自摸／胡／放槍
  sumText() {
    const G = this.c && this.c.G; if (!G || !G.S || this.c.UI.sumKey !== G.mid) return '';
    const c = G.cfg || {}, S = G.S, sc = S.scores || [0, 0, 0, 0], st = S.st || [];
    const t1 = S.t1 || Date.now(), h0 = (S.hist || [])[0], t0 = S.t0 || (this.nl && this.nl.t0) || (h0 && h0.tm) || t1;
    const z = n => String(n).padStart(2, '0'), tw = t => new Date(t + 8 * 3600e3), hm = t => `${z(tw(t).getUTCHours())}:${z(tw(t).getUTCMinutes())}`;
    const min = Math.max(1, Math.round((t1 - t0) / 60000)), dur = min >= 60 ? `${Math.floor(min / 60)} 小時${min % 60 ? ` ${min % 60} 分` : ''}` : `${min} 分鐘`;
    const set = [`房號 ${this.code}`, c.south ? '南部' : '北部', `${c.rounds}圈`, `底${c.base}／台${c.per}`, c.cap ? `${c.cap}台滿` : '無限台', c.lilgu ? '嚦咕嚦咕' : '', c.eye ? '眼牌' : '', c.forceWin ? '強制胡牌' : ''].filter(Boolean).join('・');
    const rows = [0, 1, 2, 3].sort((a, b) => sc[b] - sc[a]).map(i => { const x = st[i] || [0, 0, 0]; return `第 ${1 + sc.filter(v => v > sc[i]).length} 名　${(G.seats[i] && G.seats[i].nick) || '玩家'}　${sc[i] > 0 ? '+' : ''}${sc[i]}\n　自摸 ${x[0]}・胡 ${x[1]}・放槍 ${x[2]}`; });
    return `麻將總結算\n${tw(t0).getUTCMonth() + 1}/${tw(t0).getUTCDate()} ${hm(t0)}～${hm(t1)}（${dur}）\n${set}\n\n${rows.join('\n')}`;
  }
  nlReport(force) {
    const nl = this.nl; if (!nl || (!force && nl.done)) return; if (!force) nl.done = true;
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
    let sum = ''; try { sum = this.sumText(); } catch (e) { }
    (async () => {
      S.colo = await this.nlColo(); rec.srv = S;
      try { await env.ROOM.get(env.ROOM.idFromName('netlog')).fetch('https://do/netlog', { method: 'POST', body: JSON.stringify(rec) }); } catch (e) { }
      if (!botOn(env)) return;
      const ppl = per.map(p => `${p.n} ${p.med}ms`).join('、');
      // 一將打完（總結算）：每次都傳成績＋連線狀況，合成一則；其他時候（測試）只有卡頓才傳
      let text = '', kind = '';
      if (sum) {
        text = `${sum}\n\n${why.length ? `連線有狀況：\n・${why.join('\n・')}` : '連線正常'}${ppl ? `\n平常延遲：${ppl}` : ''}${S.colo ? `\n伺服器位置：${S.colo}` : ''}`; kind = 'sum';
      } else if (why.length) text = `麻將連線報告（房號 ${this.code}，打了 ${rec.min} 分鐘）\n有狀況：\n・${why.join('\n・')}\n\n平常延遲：${ppl}${S.colo ? `\n伺服器位置：${S.colo}` : ''}`;
      if (!text) return;
      try { await memCall(env, { op: 'notify', kind, text: clip(text, 1900) }); } catch (e) { }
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
    add.st = { sv: Date.now(), g, owner: this.owner, code: this.code, frK: last || '', frN: arr.length, ui: { srvSeen: this.c.UI.srvSeen || 0, overAt: this.c.UI.overAt || 0, statKey: this.c.UI.statKey || '', statOver: this.c.UI.statOver || '', overClr: this.c.UI.overClr || '', sumKey: this.c.UI.sumKey || '' } };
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
    if (!mem) {   // 第一次啟用：打過牌、有戰績的人全部先放進名單，不用再問
      mem = {};
      try { const o = await (await env.ROOM.get(env.ROOM.idFromName('stats')).fetch('https://do/stats')).json(); for (const x of o.list || []) if (x.uid) mem[x.uid] = { s: 'ok', n: x.n || '', p: x.p || '', t: Date.now(), by: 'auto' }; } catch (e) { }
      this.memC.mem = mem; await st.put('mem', mem);
    }
    const save = () => st.put({ mem, meta });
    // 房主是誰：OWNER_UID 直接指定；OWNER_HASH 只放 SHA-256（公開的設定檔看不到 ID），從名單或正在登入的人裡比對出來，記在 meta.owner
    let owner = env.OWNER_UID ? (env.OWNER_UID[0] === 'L' || env.OWNER_UID[0] === 'T' ? env.OWNER_UID : 'L' + env.OWNER_UID) : meta.owner || '';
    const oh = !env.OWNER_UID && env.OWNER_HASH || '';
    if (oh && meta.oh !== oh) {
      owner = '';
      const cand = new Set([meta.owner, b.op === 'check' || b.op === 'owner' ? b.uid : '', b.by, ...Object.keys(mem)]);
      for (const u of cand) if (u && await sha256hex(u) === oh) { owner = u; break; }
      if (owner) { meta.owner = owner; meta.oh = oh; await save(); }
      else if (b.op === 'owner') return json({ ok: true, owner: '', set: false });   // 指定了房主但還沒對上：別人不能搶當房主
    }
    if (b.op === 'owner') {   // 有人加官方帳號好友：還沒有房主就把他設成房主
      if (owner) return json({ ok: true, owner, set: false });
      meta.owner = b.uid; mem[b.uid] = { ...(mem[b.uid] || {}), s: 'ok', t: Date.now(), by: 'owner' }; await save();
      return json({ ok: true, owner: b.uid, set: true });
    }
    if (b.op === 'check') {
      if (!owner && !oh) return json({ st: 'open', owner: false });   // 還沒設定房主：先不擋人（有指定房主、只是還沒對上時照樣審核）
      if (b.uid === owner) { if (!mem[b.uid] || mem[b.uid].s !== 'ok' || (b.n && mem[b.uid].n !== b.n)) { mem[b.uid] = { ...(mem[b.uid] || {}), s: 'ok', n: b.n || '', p: b.p || '', t: Date.now() }; await save(); } return json({ st: 'ok', owner: true }); }
      let e = mem[b.uid];
      if (e && (b.n && e.n !== b.n || b.p && e.p !== b.p)) { e.n = b.n || e.n; e.p = b.p || e.p; await save(); }
      if (e) return json({ st: e.s, owner: false });
      // 新面孔：記成等待中，通知房主（同一個人只通知一次；一天最多通知 30 個人，避免被灌爆免費額度）
      e = mem[b.uid] = { s: 'pend', n: b.n || '', p: b.p || '', t: Date.now() };
      const day = new Date().toISOString().slice(0, 10);
      if (meta.day !== day) { meta.day = day; meta.sent = 0; }
      const go = !!owner && meta.sent < 30; if (go) meta.sent++;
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
    if (b.op === 'daily') {   // 每日報告：同一個編號只傳一次，一天最多 3 則（另外算，不佔用上面的額度）
      if (!owner) return json({ ok: false, e: 'owner' });
      const day = new Date().toISOString().slice(0, 10);
      if (meta.dday !== day) { meta.dday = day; meta.dsent = 0; }
      const seen = meta.dids || [];
      if (seen.includes(b.id)) return json({ ok: false, e: 'dup' });
      if (meta.dsent >= 3) return json({ ok: false, e: 'cap' });
      const sent = await linePost(env, '/v2/bot/message/push', { to: owner.slice(1), messages: [{ type: 'text', text: String(b.text) }] });
      if (sent) { meta.dsent++; meta.dids = [...seen, b.id].slice(-40); await save(); }
      return json({ ok: sent, e: sent ? undefined : 'line' });
    }
    if (b.op === 'notify') {   // 連線報告、錯誤回報：一天最多 6 則，避免吃掉 LINE 免費額度
      if (!owner) return json({ ok: false });
      const day = new Date().toISOString().slice(0, 10);
      if (meta.nday !== day) { meta.nday = day; meta.nsent = 0; }
      if (b.kind === 'sum') {   // 總結算：另外算，一天最多 20 則，不佔用錯誤回報的 6 則
        if (meta.sday !== day) { meta.sday = day; meta.ssent = 0; }
        if (meta.ssent >= 20) return json({ ok: false, e: 'cap' });
        meta.ssent++;
      } else {
        if (meta.nsent >= 6) return json({ ok: false, e: 'cap' });
        meta.nsent++;
      }
      await save();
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
      if (url.pathname === '/daily' && req.method === 'POST') {   // 房主自己其他專案的每日報告（傳到房主的 LINE）
        // 不用密碼：先把報告內容的 SHA-256 推到本 repo 的 daily 分支（r/<編號>.txt），這裡比對一致才傳。只有能推這個 repo 的人發得出去，內容也不會公開
        const raw = await req.text(); if (raw.length > 6000) return json({ ok: false, e: 'long' }, 413);
        let b; try { b = JSON.parse(raw); } catch (e) { return json({ ok: false }, 400); }
        const id = String(b.id || ''), text = String(b.text || '');
        if (!/^\d{8}-[a-z0-9]{1,12}$/.test(id) || !text || text.length > 4500) return json({ ok: false, e: 'form' }, 400);
        if (!botOn(env)) return json({ ok: false, e: 'off' });
        const h = await fetch((env.DAILY_BASE || 'https://raw.githubusercontent.com/tw-mahjong/tw-mahjong.github.io/refs/heads/daily/r/') + id + '.txt');
        if (!h.ok || !safeEq((await h.text()).trim(), await sha256hex(id + '\n' + text))) return json({ ok: false, e: 'hash' }, 403);
        const r = await memCall(env, { op: 'daily', id, text });
        return json({ ok: !!r.ok, e: r.e });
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
        { const mc = await memberCheck(env, prof); if (mc.st === 'pend' || mc.st === 'no') return cors(env, req, json({ ok: false, e: 'member' }, 403)); }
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
