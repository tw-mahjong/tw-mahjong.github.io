// 同帳號兩支手機、離開、重啟、總結算、房主：node tests/device_test.mjs（約 30 秒）
import { spawn } from 'node:child_process'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const PORT = 8800 + process.pid % 60, B = `http://127.0.0.1:${PORT}`, h = spawn('node', [path.join(path.dirname(fileURLToPath(import.meta.url)), 'server_harness.mjs'), String(PORT), '1']);
await new Promise(r => h.stdout.once('data', r));
const sleep = ms => new Promise(r => setTimeout(r, ms)); let bad = 0, n = 0; const ok = (c, m, d = '') => { n++; if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', m, d); };
const http = async (p, body) => (await fetch(B + p, body !== undefined ? { method: 'POST', body } : {})).text(), ev = (c, js) => http('/__eval?room=' + c, js).then(JSON.parse), st = c => http('/__state?room=' + c).then(JSON.parse);
function client(uid, code, create) {
  const c = { uid, msgs: [] }; c.ws = new WebSocket(B.replace('http', 'ws') + '/ws?room=' + code, { headers: { origin: B } });
  c.ws.onmessage = e => { const m = JSON.parse(e.data); c.msgs.push(m); if (m.t === 'peers') { const s = m.peers.find(p => p.by === 'srv'); if (s) c.st = s.presence.st; } };
  c.p = o => c.ws.send(JSON.stringify({ t: 'pres', p: o }));
  return new Promise(r => { c.ws.onopen = async () => { c.ws.send(JSON.stringify({ t: 'hello', room: code, test: 'harness-test-key', uid, name: uid, create })); await sleep(250); r(c); }; });
}
async function room(code) {
  const cs = []; for (const u of ['a', 'b', 'c', 'd']) cs.push(await client(u + code, code, cs.length ? undefined : { rounds: 1, cap: 0, eye: true }));
  cs[0].p({ cmd: { n: 1, op: 'start' } }); let s;
  for (let i = 0; i < 80; i++) { await sleep(150); s = await st(code); if (s.wait && s.wait.kind === 'turn') break; if (s.wait && s.wait.kind === 'ting0') for (const c of cs) c.p({ ans: { id: s.wait.id, a: { type: 'pass' } } }); }
  return { cs, by: s.seats.map(x => cs.find(c => 'T' + c.uid === x.key)) };
}
const safe = '[0,2,4,6,8,9,11,13,15,17,18,20,22,24,26,27]';
// 每家都換成湊不起來的牌，摸牌也固定，流程才不會被吃碰打斷
const calm = c => ev(c, `G.players.forEach(p=>{p.hand=${safe}.slice();p.melds=[]});G.players[G.cur].hand.push(33);G.lastDraw[G.cur]=33;G.wall=new Array(80).fill(33);`);
const play = async (code, c, seat, k = 33) => { const s = await st(code); c.p({ ans: { id: s.wait.id, a: { type: 'discard', k } } }); await sleep(700); return s.wait.id !== ((await st(code)).wait || {}).id; };
try {
  { const code = '111111', { by } = await room(code); await calm(code); let s = await st(code); const d = s.cur, a2 = await client(by[d].uid, code);
    ok(await play(code, a2, d), '兩支手機：第二支可以出牌'); for (let i = 1; i < 4; i++) await play(code, by[(d + i) % 4], 0); s = await st(code);
    ok(s.cur === d && await play(code, by[d], d), '兩支手機：下一輪換第一支出牌，不會被舊的回答卡住');
    a2.p({ leave: true }); await sleep(200); for (let i = 1; i < 4; i++) await play(code, by[(d + i) % 4], 0); ok(await play(code, by[d], d), '其中一支按離開：另一支照樣能打');
    s = await st(code); const q = s.cur; by[q].p({ ans: { id: s.wait.id, a: { type: 'discard', k: 1 } } }); await sleep(200); ok(await play(code, by[q], q), '不合規則的回答不會佔住位子，馬上可以重送'); }
  { const code = '222222', { by } = await room(code); await ev(code, `const cur=G.cur;G.S.moves=3;G.S.dealer=(cur+1)%4;G.players[cur].hand=[0,0,0,1,1,1,2,2,2,3,3,3,4,4,4,5,5];G.lastDraw[cur]=5;G.wait.ans[cur]={type:'tsumo'};`);
    by[0].p({ x: 1 }); await sleep(2500); let s = await st(code); const list = async () => JSON.parse(await http('/__do?name=stats&path=/stats')).list.filter(x => x.uid.endsWith(code)); let l = await list();
    ok(s.phase === 'result' && l.length === 4 && l.every(x => x.h === 1 && x.m === 1) && l.reduce((a, x) => a + x.f, 0) === 1, '最後一局打完，沒人按總結算也會記將數和第一');
    const own = by.find(c => c.uid === 'a' + code), oth = by.filter(c => c !== own); own.p({ leave: true, dissolve: true }); await sleep(400); ok(oth.every(c => !c.msgs.some(m => m.t === 'closed')), '一將打完後房主離開：其他人不會被踢出總成績');
    s = await st(code); for (const c of oth) c.p({ ans: { id: s.wait.id, a: { type: 'ready' } } }); await sleep(400); const back = await client(own.uid, code); back.p({ ans: { id: s.wait.id, a: { type: 'ready' } } }); await sleep(900);
    ok((await st(code)).phase === 'over', '房主回來按完，進到總成績'); l = await list(); ok(l.every(x => x.h === 1 && x.m === 1), '將數不會重複記'); }
  { const code = '333333', a = await client('oa', code, { rounds: 1 }); await client('ob', code); const c = await client('oc', code); c.p({ leave: true }); await sleep(300); c.ws.close(); await sleep(300); await http('/__restart?room=' + code); await sleep(300); await client('oa', code); await sleep(300);
    ok((await st(code)).seats.filter(Boolean).length === 2, '等待室有人離開，伺服器重啟後座位不會又冒出來'); }
  { const code = '444444', { by } = await room(code); await calm(code); const s = await st(code), d = s.cur, w = [0, 1, 2, 9, 10, 11, 18, 19, 20, 3, 4, 5, 6, 7, 26, 26];   // 兩家都聽 6、9 萬
    await ev(code, `const c=G.cur;G.players[(c+1)%4].hand=[${w}];G.players[(c+2)%4].hand=[${[0, 1, 2, 9, 10, 11, 18, 19, 20, 5, 5, 25, 25, 25, 24, 24]}];G.players[c].hand[0]=5;`);
    by[d].p({ ans: { id: s.wait.id, a: { type: 'discard', k: 5 } } }); await sleep(700); const s2 = await st(code); by[(d + 1) % 4].ws.send(JSON.stringify({ t: 'full' })); by[(d + 2) % 4].ws.send(JSON.stringify({ t: 'full' })); await sleep(300);
    const v1 = by[(d + 1) % 4].st.wait, v2 = by[(d + 2) % 4].st.wait; ok(s2.wait.kind === 'claim' && s2.wait.seats.length === 2 && v1.multi === 1 && v2.multi === 1 && !('chiLater' in v1) && !('held' in v1), '兩家都能胡：手機知道先不要把吃碰畫上去', JSON.stringify(s2.wait.seats)); }
} finally { h.kill(); }
console.log(`結果：通過 ${n - bad}，失敗 ${bad}`); process.exit(bad ? 1 : 0);
