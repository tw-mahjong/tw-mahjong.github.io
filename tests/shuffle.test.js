// 洗牌均勻性測試（卡方檢定）：node tests/shuffle.test.js [index.html]
// 也會由 tests/run_rules.js 自動執行，CI 每次推送都跑。
//
// 檢查三件事：
//  1. 洗牌本身：洗 20,000 次，每個位置出現每種牌的次數要平均（144 個位置 × 42 種牌）。
//  2. 完整流程（洗牌＋擲骰開門＋一次抓四張＋莊家跳牌）：每一家拿到每種牌的次數要平均、
//     牌頭第一張（下一個摸到的）和牌尾最後一張（補花補槓）也要平均。北部、南部各跑一次。
//  3. 測試本身有沒有用：拿一個已知有偏差的洗法（排序加隨機比較）跑同樣的檢定，一定要被抓到。
//
// 判定門檻是 p < 0.0001（正常的洗牌每一萬次才會誤報一次），所以平常不會亂報。
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'index.html'), 'utf8');
const js = html.match(/<script>\n\{([\s\S]*)<\/script>/)[1];
// 把引擎裡的 shuffle 拿出來（引擎整段包在一個區塊裡，所以在區塊結尾掛到 globalThis 上）
eval('{' + js.replace(/\}\s*$/, ';globalThis.__shuffle = shuffle;}'));
const M = globalThis.__MJ, shuffle = globalThis.__shuffle;
const P = (ok, n, d = '') => console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (d ? '  (' + d + ')' : ''));

// 卡方臨界值（Wilson–Hilferty 近似），z = 3.719 對應單尾 p = 0.0001
const crit = df => df * Math.pow(1 - 2 / (9 * df) + 3.719 * Math.sqrt(2 / (9 * df)), 3);
// obs[i][j]：第 i 列、第 j 種牌的次數；exp(i,j)：期望次數
function chi(obs, exp) {
  let x = 0, cells = 0;
  obs.forEach((row, i) => row.forEach((o, j) => { const e = exp(i, j); if (e > 0) { x += (o - e) * (o - e) / e; cells++; } }));
  return { x, cells };
}
const KINDS = 42, copies = (k, south) => k < 34 ? 4 : (south ? 0 : 1);
const baseWall = south => { const w = []; for (let k = 0; k < 34; k++) for (let j = 0; j < 4; j++) w.push(k); if (!south) for (let f = 34; f < 42; f++) w.push(f); return w; };

// 1. 位置 × 牌種 ------------------------------------------------------------
function positionTest(shuf, N) {
  const n = 144, obs = Array.from({ length: n }, () => new Array(KINDS).fill(0)), base = baseWall(false);
  for (let t = 0; t < N; t++) { const w = shuf(base.slice()); for (let p = 0; p < n; p++) obs[p][w[p]]++; }
  const r = chi(obs, (p, k) => N * copies(k, false) / n);
  const df = (n - 1) * (KINDS - 1);   // 列聯表自由度
  return { ...r, df, lim: crit(df), ok: r.x < crit(df) };
}
const N1 = 20000;
const a = positionTest(shuffle, N1);
P(a.ok, `洗牌：${N1} 次，每個位置出現每種牌的機率一樣`, `卡方 ${a.x.toFixed(0)}，門檻 ${a.lim.toFixed(0)}`);

// 2. 完整發牌流程 ------------------------------------------------------------
function dealTest(south, N) {
  const seats = [0, 1, 2, 3].map(i => ({ type: 'ai', nick: 'P' + i }));
  const hand = Array.from({ length: 4 }, () => new Array(KINDS).fill(0));   // 以「相對莊家的位置」統計（莊家 17 張）
  const head = new Array(KINDS).fill(0), tail = new Array(KINDS).fill(0);
  const total = south ? 136 : 144;
  for (let t = 0; t < N; t++) {
    M.newMatch({ ai: 2, rounds: 1, south: south ? 1 : 0 }, seats); M.stepPhase();
    const G = M.G, d = G.S.dealer;
    for (let r = 0; r < 4; r++) { const pl = G.players[(d + r) % 4]; for (const k of pl.hand.concat(pl.flowers)) hand[r][k]++; }
    const w = G.wall0 || G.wall; head[w[0]]++; tail[w[w.length - 1]]++;
  }
  const sz = r => r === 0 ? 17 : 16;
  const h = chi(hand, (r, k) => N * copies(k, south) * sz(r) / total);
  const kinds = south ? 34 : 42;
  const hdf = 4 * kinds - 4;   // 每列總數固定，扣掉 4
  const hd = chi([head], (_, k) => N * copies(k, south) / total), tl = chi([tail], (_, k) => N * copies(k, south) / total);
  return {
    hand: { ...h, df: hdf, ok: h.x < crit(hdf) },
    head: { ...hd, df: kinds - 1, ok: hd.x < crit(kinds - 1) },
    tail: { ...tl, df: kinds - 1, ok: tl.x < crit(kinds - 1) },
  };
}
for (const south of [false, true]) {
  const N2 = 10000, r = dealTest(south, N2), nm = south ? '南部' : '北部';
  P(r.hand.ok, `${nm}完整發牌 ${N2} 局：莊家和三家拿到每種牌的機率一樣`, `卡方 ${r.hand.x.toFixed(0)}，門檻 ${crit(r.hand.df).toFixed(0)}`);
  P(r.head.ok && r.tail.ok, `${nm}：牌頭第一張、牌尾最後一張每種牌機率一樣`, `牌頭 ${r.head.x.toFixed(0)}／牌尾 ${r.tail.x.toFixed(0)}，門檻 ${crit(r.head.df).toFixed(0)}`);
}

// 3. 測試有沒有效：已知有偏差的洗法一定要被抓到 -----------------------------------
const biased = a => a.sort(() => Math.random() - 0.5);
const b = positionTest(biased, N1);
P(!b.ok, '對照組：故意用有偏差的洗法（排序加隨機比較），測試會抓到', `卡方 ${b.x.toFixed(0)}，門檻 ${b.lim.toFixed(0)}`);
