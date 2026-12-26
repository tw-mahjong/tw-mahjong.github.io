// 本機模擬 Cloudflare：用真正的 server/dist/worker.js，模擬 Durable Object 和 WebSocket
// 用法：node tests/server_harness.mjs <port> [加速倍數]
// 給 tests/server_test.py 使用；不需要安裝任何套件。
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PORT = +process.argv[2] || 8790;
const FAST = +process.argv[3] || 1;
const ORIGIN = `http://127.0.0.1:${PORT}`;

// ---- 加速時間（只影響伺服器，用來快速打完一整將）----
if (FAST > 1) {
  const real = Date.now.bind(Date), t0 = real();
  Date.now = () => t0 + (real() - t0) * FAST;
  const st = globalThis.setTimeout, si = globalThis.setInterval;
  globalThis.setTimeout = (f, ms, ...a) => st(f, Math.max(0, (ms || 0) / FAST), ...a);
  globalThis.setInterval = (f, ms, ...a) => si(f, Math.max(1, (ms || 0) / FAST), ...a);
}

// ---- Cloudflare 的 WebSocketPair ----
class End {
  constructor() { this.l = { message: [], close: [], error: [] }; this.peer = null; this.readyState = 1; this.q = []; this.accepted = false; }
  accept() { this.accepted = true; const q = this.q; this.q = []; q.forEach(d => this.emit('message', { data: d })); }
  addEventListener(t, f) { (this.l[t] || (this.l[t] = [])).push(f); }
  emit(t, e) { (this.l[t] || []).forEach(f => { try { f(e); } catch (x) { console.error(x); } }); }
  send(d) { if (this.readyState !== 1) throw new Error('closed'); if (this.muted) return; const p = this.peer; setImmediate(() => { if (p.accepted || p.isClient) p.emit('message', { data: d }); else p.q.push(d); }); }
  close(code, reason) { if (this.readyState !== 1) return; this.readyState = 3; const p = this.peer; p.readyState = 3; setImmediate(() => { p.emit('close', { code, reason }); this.emit('close', { code, reason }); }); }
}
globalThis.WebSocketPair = function () { const a = new End(), b = new End(); a.peer = b; b.peer = a; a.isClient = true; return { 0: a, 1: b }; };
const OrigResponse = globalThis.Response;
globalThis.Response = class extends OrigResponse {
  constructor(body, init = {}) {
    if (init && init.status === 101) { super(null, { status: 200 }); this._ws = init.webSocket; this._101 = true; }
    else super(body, init);
  }
  get status() { return this._101 ? 101 : super.status; }
  get webSocket() { return this._ws; }
};

// ---- Durable Object 模擬 ----
const W = await import(pathToFileURL(path.join(HERE, '..', 'server', 'dist', 'worker.js')).href + '?t=' + Date.now());
const stores = new Map();
const storeFor = id => {
  if (!stores.has(id)) stores.set(id, new Map());
  const m = stores.get(id);
  return {
    // 跟 Cloudflare 一樣：get/delete 可以一次給多個 key，put 可以一次給一個物件
    get: async k => Array.isArray(k) ? new Map(k.filter(x => m.has(x)).map(x => [x, structuredClone(m.get(x))])) : m.has(k) ? structuredClone(m.get(k)) : undefined,
    put: async (k, v) => { if (typeof k === 'object') { const e = Object.entries(k); if (e.length > 128) throw new Error('too many keys'); for (const [a, b] of e) m.set(a, structuredClone(b)); } else m.set(k, structuredClone(v)); },
    list: async (o = {}) => new Map([...m.keys()].filter(k => (!o.prefix || k.startsWith(o.prefix)) && (!o.start || k >= o.start) && (!o.end || k < o.end)).sort().map(k => [k, structuredClone(m.get(k))])),
    delete: async k => Array.isArray(k) ? k.filter(x => m.delete(x)).length : m.delete(k)
  };
};
const insts = new Map();
const env = { SESSION_KEY: process.env.NO_SKEY ? undefined : 'harness-session-key', TEST_KEY: 'harness-test-key', ALLOW_ORIGINS: ORIGIN, STALE_MS: String(20000 * FAST), IDLE_LOBBY_MS: process.env.IDLE_LOBBY_MS, IDLE_GAME_MS: process.env.IDLE_GAME_MS };
// 好友名單測試：設定假的 LINE 官方帳號金鑰，LINE 的 API 改送到本機（記錄下來給測試檢查）
if (process.env.BOT) { env.LINE_BOT_TOKEN = 'harness-bot-token'; env.LINE_BOT_SECRET = 'harness-bot-secret'; env.LINE_API = ORIGIN + '/__lineapi'; if (process.env.OWNER_UID) env.OWNER_UID = process.env.OWNER_UID; if (process.env.OWNER_HASH) env.OWNER_HASH = process.env.OWNER_HASH; if (process.env.DAILY_BASE) env.DAILY_BASE = process.env.DAILY_BASE; }
const lineLog = [];
env.ROOM = {
  idFromName: n => n,
  get: id => ({ fetch: (req, init) => inst(id).fetch(req instanceof Request ? req : new Request(req, init)) })
};
const sockets = new Map();   // DO id -> Set(node socket)
function inst(id) {
  if (!insts.has(id)) insts.set(id, new W.Room({ storage: storeFor(id), blockConcurrencyWhile: f => f() }, env));
  return insts.get(id);
}
// 模擬伺服器重啟：丟掉記憶體裡的那一桌、切斷所有連線，只留下存檔
function restart(id) {
  const r = insts.get(id); insts.delete(id);
  if (r) { clearTimeout(r.timer); clearInterval(r.hk); }
  for (const s of sockets.get(id) || []) { try { s.destroy(); } catch (e) { } }
  sockets.delete(id);
}

// ---- WebSocket（自己實作，不用套件）----
function wsFrame(str) {
  const p = Buffer.from(str); let h;
  if (p.length < 126) h = Buffer.from([0x81, p.length]);
  else if (p.length < 65536) { h = Buffer.alloc(4); h[0] = 0x81; h[1] = 126; h.writeUInt16BE(p.length, 2); }
  else { h = Buffer.alloc(10); h[0] = 0x81; h[1] = 127; h.writeBigUInt64BE(BigInt(p.length), 2); }
  return Buffer.concat([h, p]);
}
// 模擬手機網路：LAT_MS＝單程延遲、JIT_MS＝隨機抖動（順序不會亂，跟 TCP 一樣）
const LAT = +process.env.LAT_MS || 0, JIT = +process.env.JIT_MS || 0;
function delayer() { let last = 0; return f => { if (!LAT && !JIT) return f(); const t = Math.max(last, Date.now() + LAT + Math.random() * JIT); last = t; setTimeout(f, t - Date.now()); }; }
function wsBridge(sock, end, id) {
  let buf = Buffer.alloc(0), parts = [];
  const down = delayer(), up = delayer();
  if (!sockets.has(id)) sockets.set(id, new Set()); sockets.get(id).add(sock);
  end.addEventListener('message', e => down(() => { try { sock.write(wsFrame(e.data)); } catch (x) { } }));
  end.addEventListener('close', () => { try { sock.end(Buffer.from([0x88, 0])); } catch (x) { } });
  const gone = () => { sockets.get(id) && sockets.get(id).delete(sock); if (end.readyState === 1) { end.readyState = 3; end.peer.readyState = 3; end.peer.emit('close', { code: 1006 }); } };
  sock.on('close', gone); sock.on('error', gone);
  sock.on('data', d => {
    buf = Buffer.concat([buf, d]);
    for (;;) {
      if (buf.length < 2) return;
      const op = buf[0] & 15, fin = buf[0] & 128, masked = buf[1] & 128; let len = buf[1] & 127, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      const mk = masked ? buf.slice(off, off + 4) : null; if (masked) off += 4;
      if (buf.length < off + len) return;
      let pl = buf.slice(off, off + len); buf = buf.slice(off + len);
      if (mk) { pl = Buffer.from(pl); for (let i = 0; i < pl.length; i++) pl[i] ^= mk[i & 3]; }
      if (op === 8) { sock.end(); return; }
      if (op === 9) { sock.write(Buffer.concat([Buffer.from([0x8a, pl.length]), pl])); continue; }
      if (op === 1 || op === 0) { parts.push(pl); if (fin) { const txt = Buffer.concat(parts).toString(); parts = []; up(() => { try { end.send(txt); } catch (x) { } }); } }
    }
  });
}

// ---- 測試網頁 ----
function testPage() {
  let s = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
  s = s.replace(/const LIFF_ID = '[^']*';/, "const LIFF_ID = '';");
  return s;
}
const readBody = req => new Promise(r => { const a = []; req.on('data', d => a.push(d)); req.on('end', () => r(Buffer.concat(a))); });
const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, ORIGIN);
    if (u.pathname === '/' || u.pathname === '/index.html') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(testPage()); return; }
    // 網站上的靜態檔（語音、音效、牌面圖），跟 GitHub Pages 一樣直接給
    const ST = { '.mp3': 'audio/mpeg', '.webp': 'image/webp', '.png': 'image/png', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json' };
    const ext = path.extname(u.pathname);
    if (ST[ext] && /^\/[\w\-\/.]+$/.test(u.pathname) && !u.pathname.includes('..')) {
      const f = path.join(HERE, '..', u.pathname);
      if (fs.existsSync(f)) { res.writeHead(200, { 'content-type': ST[ext] }); res.end(fs.readFileSync(f)); return; }
    }
    if (u.pathname === '/__mute') {   // 測試用：讓某位玩家的連線變成「看起來還連著、其實收發都不通」（手機切背景、換網路常見）
      const r = insts.get('room:' + u.searchParams.get('room')); let n = 0;
      if (r) for (const x of r.socks.values()) if (x.key === u.searchParams.get('uid')) { x.ws.muted = true; x.ws.peer.muted = true; n++; }
      res.end(String(n)); return;
    }
    if (u.pathname === '/__socks') {   // 測試用：這位玩家在伺服器上有幾條正常的連線
      const r = insts.get('room:' + u.searchParams.get('room')); let live = 0;
      if (r) for (const x of r.socks.values()) if (x.key === u.searchParams.get('uid') && !x.ws.muted) live++;
      res.end(String(live)); return;
    }
    if (u.pathname.startsWith('/__lineapi/')) {   // 假的 LINE API：記下推播／回覆內容
      const body = JSON.parse((await readBody(req)).toString() || '{}');
      lineLog.push({ path: u.pathname.slice('/__lineapi'.length), auth: req.headers.authorization || '', body });
      res.writeHead(200, { 'content-type': 'application/json' }); res.end('{}'); return;
    }
    if (u.pathname === '/__linelog') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(lineLog)); return; }
    if (u.pathname === '/__eval') {   // 測試用：在某一桌的牌局裡執行一段程式（例如把手牌改成能暗槓），執行完廣播新狀態
      const r = insts.get('room:' + u.searchParams.get('room')); if (!r) { res.end('null'); return; }
      const fn = new Function('G', 'M', String(await readBody(req)));
      const out = r.run(() => fn(globalThis.__MJ.G, globalThis.__MJ)); r.broadcast();
      res.end(JSON.stringify(out === undefined ? null : out)); return;
    }
    if (u.pathname === '/__do') {   // 測試用：直接呼叫某個 Durable Object（例如先放戰績）
      const body = req.method === 'POST' ? await readBody(req) : undefined;
      const r = await inst(u.searchParams.get('name')).fetch(new Request('https://do' + u.searchParams.get('path'), { method: req.method, body }));
      res.writeHead(r.status, { 'content-type': 'application/json' }); res.end(Buffer.from(await r.arrayBuffer())); return;
    }
    if (u.pathname === '/__restart') { restart('room:' + u.searchParams.get('room')); res.end('ok'); return; }
    if (u.pathname === '/__wall') {   // 測試用：伺服器上真正的牌牆順序（只有本機模擬有）
      const r = insts.get('room:' + u.searchParams.get('room')); const G = r && r.c && r.c.G;
      res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(G ? { phase: G.phase, wall: G.wall, hands: G.S.hands } : null)); return;
    }
    if (u.pathname === '/__state') {   // 測試用：看伺服器上的完整牌局（只有本機模擬有）
      const r = insts.get('room:' + u.searchParams.get('room'));
      const G = r && r.c && r.c.G;
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(G ? { phase: G.phase, seq: G.seq, hands: G.S.hands, scores: G.S.scores, seats: G.seats.map(x => x && { key: x.key, type: x.type }), handsBy: G.players.map(p => p.hand.slice()), wallN: G.wall.length, owner: G.owner, wait: G.wait && { kind: G.wait.kind, seats: G.wait.seats, id: G.wait.id }, cur: G.cur } : null)); return;
    }
    const body = ['GET', 'HEAD'].includes(req.method) ? undefined : await readBody(req);
    const r = await W.default.fetch(new Request(ORIGIN + req.url, { method: req.method, headers: req.headers, body }), env);
    const h = {}; r.headers.forEach((v, k) => h[k] = v);
    res.writeHead(r.status, h); res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) { console.error(e); res.writeHead(500); res.end(String(e)); }
});
server.on('upgrade', async (req, sock) => {
  const u = new URL(req.url, ORIGIN);
  const r = await W.default.fetch(new Request(ORIGIN + req.url, { headers: { Upgrade: 'websocket', Origin: req.headers.origin || '' } }), env);
  if (r.status !== 101) { sock.end(`HTTP/1.1 ${r.status} No\r\n\r\n`); return; }
  const acc = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${acc}\r\n\r\n`);
  wsBridge(sock, r.webSocket, 'room:' + u.searchParams.get('room'));
});
server.listen(PORT, '127.0.0.1', () => console.log('harness ready', ORIGIN, 'x' + FAST));
