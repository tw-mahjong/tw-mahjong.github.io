# 四人連線壓力測試：python3 tests/stress_test.py
# 本機模擬 Cloudflare＋手機網路延遲（單程 40ms±40ms），四個瀏覽器自動出牌，逐一製造壞情況：
# 四人同時斷線、吃碰等待中斷線、連點／重送出牌、網路忽好忽壞、同帳號兩支手機、長時間離線、伺服器重啟。
# 每個情境做完都檢查：四家畫面和伺服器一致（seq、自己的手牌）、牌局能繼續、頁面沒有程式錯誤。
import asyncio, json, os, random, subprocess, sys, time, urllib.request
from playwright.async_api import async_playwright
REPO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
PORT = 9400 + (os.getpid() % 200)
URL = f'http://127.0.0.1:{PORT}/'
WRAP = r"""
(() => {
  if (window.__wrapped) return; window.__wrapped = 1;
  window.__sent = window.__sent || [];
  const meKey = 'T' + window.__SRVTEST.uid;
  window.__drv = setInterval(() => {
    const G = __T.G(); if (!G || !G.wait || !G.players) return;
    const me = G.seats.findIndex(s => s && s.key === meKey); const w = G.wait;
    if (me < 0 || !w.seats.includes(me) || (w.ans && w.ans[me])) return;
    if (window.__pend === w.id) return; window.__pend = w.id;
    setTimeout(() => {
      if (window.__hold) { window.__pend = -1; return; }   // 測試要他先別回答
      if (window.__skipTurn && w.kind === 'turn') { window.__pend = -1; return; }   // 測試要自己出這張牌
      const G2 = __T.G(); if (!G2 || !G2.wait || G2.wait.id !== w.id) return;
      let a;
      if (w.kind === 'turn') {
        if ((w.opts || []).some(o => o.type === 'tsumo')) a = { type: 'tsumo' };
        else { const h = G2.players[me].hand; const fb = w.forbid || []; let k = h.includes(G2.lastDraw[me]) ? G2.lastDraw[me] : h[h.length - 1]; if (fb.includes(k)) k = h.find(x => !fb.includes(x)) ?? k; a = { type: 'discard', k }; }
      } else if (w.kind === 'claim') {
        const o = (w.opts && w.opts[me]) || {};
        // 一半機會吃碰槓（測試「按下去立刻反應」），一半略過
        if (o.win) a = { type: 'win' };
        else if (Math.random() < .5 && o.gang) a = { type: 'gang' };
        else if (Math.random() < .5 && o.pong) a = { type: 'pong' };
        else if (Math.random() < .5 && o.chis && o.chis.length) a = { type: 'chi', s0: o.chis[0] };
        else a = { type: 'pass' };
        window.__claims = (window.__claims || 0) + (a.type !== 'pass' && a.type !== 'win' ? 1 : 0);
      }
      else if (w.kind === 'rob') a = { type: 'pass' };
      else a = { type: 'ready' };
      window.__sent.push([w.id, Date.now(), w.kind, a.type]);
      if (typeof answer === 'function') answer(a); else __T.troom().presence({ ans: { id: w.id, a } });
    }, 400);
  }, 40);
})();
"""

R = []
def rec(ok, name, detail=''):
    k = 'PASS' if ok is True else ('FAIL' if ok is False else ok)
    R.append((k, name)); print(f'{k:4} {name}' + (f'  ({detail})' if detail else ''), flush=True)
def http(p):
    with urllib.request.urlopen(URL.rstrip('/') + p, timeout=10) as r: return r.read().decode()
def state(code): return json.loads(http('/__state?room=' + code))

async def main():
    subprocess.run([sys.executable, os.path.join(REPO, 'server', 'build.py')], check=True, stdout=subprocess.DEVNULL)
    env = {**os.environ, 'LAT_MS': '40', 'JIT_MS': '40'}
    hp = subprocess.Popen(['node', os.path.join(REPO, 'tests', 'server_harness.mjs'), str(PORT), '1'], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env=env)
    hp.stdout.readline()
    errs = []
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
            pages = []
            async def mk(uid, nick):
                ctx = await b.new_context(viewport={'width': 844, 'height': 390})
                await ctx.add_init_script(f"window.__SRVTEST={{key:'harness-test-key',uid:'{uid}',name:'{nick}'}};")
                pg = await ctx.new_page(); pg.on('pageerror', lambda e, n=nick: errs.append(f'{n}: {e}'))
                await pg.goto(URL + '?flat'); await pg.wait_for_timeout(1500); pg.ctx = ctx; pg.uid = 'T' + uid
                return pg
            for uid, nick in [('sa', '甲'), ('sb', '乙'), ('sc', '丙'), ('sd', '丁')]: pages.append(await mk(uid, nick))
            A = pages[0]
            await A.locator('[data-act=create]').dispatch_event('click'); await A.wait_for_timeout(400)
            await A.locator('[data-act=confirm]').dispatch_event('click'); await A.wait_for_timeout(2000)
            code = (await A.locator('.wcode b').inner_text()).strip()
            for pg in pages[1:]: await pg.fill('#code', code); await pg.locator('[data-act=join]').dispatch_event('click')
            await A.wait_for_timeout(3000)
            await A.locator('[data-act=start]').dispatch_event('click'); await A.wait_for_timeout(1500)
            for pg in pages: await pg.evaluate(WRAP)
            seat = {}
            st = state(code)
            for pg in pages: seat[pg.uid] = [i for i, x in enumerate(st['seats']) if x and x['key'] == pg.uid][0]

            async def consistent(label, timeout=15):
                # 等畫面追上伺服器：四家的 seq 和伺服器一樣、自己的手牌和伺服器一樣
                t0 = time.time(); last = ''
                while time.time() - t0 < timeout:
                    s = state(code); bad = []
                    for pg in pages:
                        g = await pg.evaluate("(() => { const G = __T.G(); return G ? { seq: G.seq, hands: G.players.map(p => p.hand.slice()), phase: G.phase } : null })()")
                        if not g: bad.append(pg.uid + ':noG'); continue
                        me = seat[pg.uid]
                        if g['seq'] != s['seq']: bad.append(f"{pg.uid}:seq{g['seq']}/{s['seq']}")
                        elif sorted(g['hands'][me]) != sorted(s['handsBy'][me]): bad.append(f"{pg.uid}:hand")
                    if not bad: rec(True, label, f"seq {s['seq']}"); return True
                    last = ','.join(bad); await A.wait_for_timeout(500)
                rec(False, label, last); return False
            async def progresses(label, secs=12):
                s0 = state(code)['seq']; await A.wait_for_timeout(secs * 1000); s1 = state(code)['seq']
                rec(s1 > s0, label, f'seq {s0}→{s1}')
            async def wait_kind(kind, who=None, timeout=60):
                t0 = time.time()
                while time.time() - t0 < timeout:
                    s = state(code); w = s['wait']
                    if w and w['kind'] == kind and (who is None or who in w['seats']): return s
                    await A.wait_for_timeout(100)
                return None

            await A.wait_for_timeout(4000)
            await consistent('開局：四家畫面和伺服器一致')
            # 正常打 75 秒（會吃碰槓）：「按下去先動」的出牌、吃碰槓都要跟伺服器一致，一次都不能退回
            await A.wait_for_timeout(75000)
            rv = [await pg.evaluate("(__T.UI().optRevert || 0)") for pg in pages]
            cl = [await pg.evaluate("window.__claims || 0") for pg in pages]
            rec(sum(rv) == 0, '先動的出牌、吃碰槓都和伺服器一致（沒有退回）', f'吃碰槓 {sum(cl)} 次，退回 {sum(rv)} 次')
            await consistent('正常打一段時間後：一致')

            # 1. 四個人同時斷線 10 秒，再回來
            for pg in pages: await pg.ctx.set_offline(True)
            await A.wait_for_timeout(10000)
            s_off = state(code)
            for pg in pages: await pg.ctx.set_offline(False); await pg.evaluate("__T.troom().wake()")
            await A.wait_for_timeout(3000)
            await consistent('四人同時斷線 10 秒後回來：一致')
            await progresses('四人同時斷線後：牌局繼續')

            # 2. 吃碰槓胡等待中，能吃碰的人斷線：不能被自動略過，回來後能繼續
            s = None
            for _ in range(6):   # 找一個還沒回答的吃碰等待，叫那個人先別回答
                s = await wait_kind('claim', timeout=90)
                if not s: break
                q = s['wait']['seats'][0]; qp = [pg for pg in pages if seat[pg.uid] == q][0]
                await qp.evaluate("window.__hold = true")
                s_chk = state(code)
                if s_chk['wait'] and s_chk['wait']['id'] == s['wait']['id']: break
                await qp.evaluate("window.__hold = false"); s = None
            if s:
                await qp.ctx.set_offline(True); await A.wait_for_timeout(40000)   # 超過伺服器 35 秒判定離線
                s2 = state(code)
                rec(s2['wait'] and s2['wait']['id'] == s['wait']['id'], '吃碰等待中斷線 40 秒：牌局停著等他（沒有被自動略過）', f"wait {s['wait']['id']}→{s2['wait'] and s2['wait']['id']}")
                await qp.ctx.set_offline(False); await qp.evaluate("__T.troom().wake()"); await A.wait_for_timeout(2500)
                await qp.evaluate("window.__hold = false; window.__pend = -1")
                await A.wait_for_timeout(3000)
                await consistent('吃碰等待中斷線回來：一致')
                await progresses('吃碰等待中斷線回來：牌局繼續')
            else: rec('OPEN', '這一局沒遇到可以吃碰的情況，略過吃碰斷線測試')

            # 3. 連點出牌兩次（兩張不同的牌）：只能算第一張；舊的出牌再送一次：被忽略
            B = pages[1]; me = seat[B.uid]
            await B.evaluate("window.__skipTurn = true")
            await A.wait_for_timeout(1000)   # 自動出牌剛好已經按下去、還在路上的話，先等它打完，不然會把那一張當成第一張
            s = await wait_kind('turn', me, timeout=90)
            if s:
                h0 = s['handsBy'][me]; wid = s['wait']['id']
                # 第一張選一張合法的牌（聽牌、禁打的牌都要避開），第二張選另一張
                ok = []
                for _ in range(40):   # 等 B 的畫面也輪到他出牌
                    ok = await B.evaluate(f"(() => {{ const G = __T.G(); const w = G && G.wait; if (!w || w.id !== {wid}) return []; return G.players[{me}].hand.filter(k => validAns(w, {me}, {{type:'discard', k}})); }})()")
                    if ok: break
                    await A.wait_for_timeout(100)
                k1 = ok[-1]; k2 = next((x for x in h0 if x != k1), k1)
                await B.evaluate(f"answer({{type:'discard',k:{k1}}}); answer({{type:'discard',k:{k2}}}); __T.troom().presence({{ans:{{id:{wid},a:{{type:'discard',k:{k2}}}}}}})")
                for _ in range(40):
                    s3 = state(code)
                    if len(s3['handsBy'][me]) < len(h0): break
                    await A.wait_for_timeout(50)
                h1 = s3['handsBy'][me]; exp = list(h0); exp.remove(k1)
                gone = [x for x in h0 if h0.count(x) > h1.count(x)]
                rec(sorted(h1) == sorted(exp), '連點出兩張牌：只打出第一張', f'{len(h0)}→{len(h1)}張，打出 {gone}，第一張 {k1}、第二張 {k2}')
                await B.evaluate(f"__T.troom().presence({{ans:{{id:{wid},a:{{type:'discard',k:{h1[0]}}}}}}})")
                await A.wait_for_timeout(700)
                rec(sorted(state(code)['handsBy'][me]) == sorted(h1), '重送舊的出牌：被忽略')
            else: rec(False, '連點測試：等不到 B 出牌')
            await B.evaluate("window.__skipTurn = false; window.__pend = -1")
            await consistent('連點測試後：一致')

            # 4. 網路忽好忽壞 30 秒（一支手機一直斷斷續續）
            C = pages[2]
            t0 = time.time()
            while time.time() - t0 < 30:
                await C.ctx.set_offline(True); await A.wait_for_timeout(random.randint(500, 2500))
                await C.ctx.set_offline(False); await C.evaluate("__T.troom() && __T.troom().wake()"); await A.wait_for_timeout(random.randint(800, 3000))
            await A.wait_for_timeout(3000)
            await consistent('網路忽好忽壞 30 秒後：一致', 25)
            await progresses('網路忽好忽壞後：牌局繼續')

            # 5. 同一個帳號兩支手機同時開
            D2 = await mk('sd', '丁')
            ok2 = False; g2 = None
            for _ in range(30):   # 牌局一直在進行：等第二支手機追上伺服器
                await A.wait_for_timeout(500)
                g2 = await D2.evaluate("(() => { const G = __T.G(); return G && G.players ? { seq: G.seq, h: G.players[%d].hand.slice() } : null })()" % seat['Tsd'])
                s = state(code)
                if g2 and g2['seq'] == s['seq'] and sorted(g2['h']) == sorted(s['handsBy'][seat['Tsd']]): ok2 = True; break
            rec(ok2, '同一帳號第二支手機：自動接回、看到自己的牌', str(g2 and {'seq': g2['seq'], 'n': len(g2['h'])}))
            await D2.ctx.close(); await A.wait_for_timeout(2000)
            await consistent('第二支手機關掉後：原本那支仍一致')
            await progresses('第二支手機關掉後：牌局繼續')

            # 6. 長時間離線（模擬鎖螢幕 1 分鐘，超過伺服器判定離線的 35 秒）
            Dp = pages[3]
            await Dp.ctx.set_offline(True); await A.wait_for_timeout(60000)
            await Dp.ctx.set_offline(False); await Dp.evaluate("__T.troom().wake()"); await A.wait_for_timeout(4000)
            await consistent('鎖螢幕 1 分鐘回來：一致', 20)
            await progresses('鎖螢幕回來後：牌局繼續')

            # 7. 伺服器在吃碰等待中重啟
            s = await wait_kind('claim', timeout=120)
            if s:
                http('/__restart?room=' + code); await A.wait_for_timeout(600)
                for pg in pages: await pg.evaluate("__T.troom().wake()")
                await A.wait_for_timeout(5000)
                s2 = state(code)
                rec(s2 is not None and s2['seq'] >= s['seq'], '吃碰等待中伺服器重啟：牌局從存檔接回', f"seq {s['seq']}→{s2 and s2['seq']}")
                await consistent('伺服器重啟後：一致', 20)
                await progresses('伺服器重啟後：牌局繼續')
            else:
                http('/__restart?room=' + code); await A.wait_for_timeout(600)
                for pg in pages: await pg.evaluate("__T.troom().wake()")
                await A.wait_for_timeout(5000)
                await consistent('伺服器重啟後：一致', 20)
                await progresses('伺服器重啟後：牌局繼續')
            cl = [await pg.evaluate("window.__claims || 0") for pg in pages]
            rec(sum(cl) > 0, '整場測試有實際吃碰槓', f'{sum(cl)} 次')
            await b.close()
    finally:
        hp.kill()
    rec(not errs, '頁面沒有程式錯誤', '; '.join(errs[:4]))
    f = sum(1 for k, _ in R if k == 'FAIL'); ps = sum(1 for k, _ in R if k == 'PASS')
    print(f'\n結果：通過 {ps}、失敗 {f}')
    sys.exit(1 if f else 0)

asyncio.run(main())
