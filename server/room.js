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
