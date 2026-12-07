# 連線品質紀錄驗收測試：python3 tests/netlog_test.py
# 四個人連線打牌，其中「小華」的手機回應故意慢 0.9 秒；
# 檢查伺服器每 5 秒量到每個人的延遲、出報告、用 LINE 推給房主，只有房主看得到報告。
import asyncio, json, os, subprocess, sys, urllib.request
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
PORT = 8960 + (os.getpid() % 30)
URL = f'http://127.0.0.1:{PORT}/'
R = []
def rec(ok, name, detail=''):
    k = 'PASS' if ok else 'FAIL'
    R.append((k, name)); print(f'{k:4} {name}' + (f'  ({detail})' if detail else ''), flush=True)
def http(path, data=None):
    req = urllib.request.Request(URL.rstrip('/') + path, data=json.dumps(data).encode() if data is not None else None, headers={'content-type': 'application/json', 'origin': URL.rstrip('/')}, method='POST' if data is not None else 'GET')
    try:
        with urllib.request.urlopen(req, timeout=10) as r: return r.status, r.read().decode()
    except urllib.error.HTTPError as e: return e.code, e.read().decode()

# 包住 WebSocket：記下連線（測試用來送 nlrep）；慢手機的延遲回答晚 0.9 秒才送出
WRAP = """
(() => { const S = WebSocket.prototype.send;
  WebSocket.prototype.send = function (d) { window.__WS = this;
    if (window.__SLOW && typeof d === 'string' && d.includes('"spr"')) { setTimeout(() => S.call(this, d), 900); return; }
    return S.call(this, d); }; })();
"""

async def main():
    subprocess.run([sys.executable, os.path.join(HERE, '..', 'server', 'build.py')], check=True, stdout=subprocess.DEVNULL)
    hp = subprocess.Popen(['node', os.path.join(HERE, 'server_harness.mjs'), str(PORT), '1'], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env={**os.environ, 'BOT': '1', 'OWNER_UID': 'Tua'})
    hp.stdout.readline()
    errs = []
    try:
        async with async_playwright() as p:
            exe = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
            b = await (p.chromium.launch(executable_path=exe) if exe else p.chromium.launch())
            async def player(uid, nick, slow=False):
                ctx = await b.new_context(viewport={'width': 844, 'height': 390})
                await ctx.add_init_script(f"window.__SRVTEST={{key:'harness-test-key',uid:'{uid}',name:'{nick}'}};" + ("window.__SLOW=1;" if slow else "") + WRAP)
                pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(f'{nick}: {e}'))
                await pg.goto(URL + '?flat'); await pg.wait_for_timeout(1200); return pg
            # 房主先同意三位朋友（有設 LINE 官方帳號時，新朋友要房主同意才能玩）
            for uid, nick in [('ub', '小華'), ('uc', '阿美'), ('ud', '大雄')]:
                http('/me', {'test': 'harness-test-key', 'uid': uid, 'name': nick})
                http('/members', {'test': 'harness-test-key', 'uid': 'ua', 'name': '阿明', 'op': 'set', 'who': 'T' + uid, 'st': 'ok'})
            http('/me', {'test': 'harness-test-key', 'uid': 'ua', 'name': '阿明'})
            A = await player('ua', '阿明')
            await A.locator('[data-act=create]').dispatch_event('click'); await A.wait_for_timeout(300)
            await A.locator('[data-act=confirm]').dispatch_event('click'); await A.wait_for_timeout(1500)
            code = (await A.locator('.wcode b').inner_text()).strip()
            PGS = [A]
            for uid, nick, slow in [('ub', '小華', True), ('uc', '阿美', False), ('ud', '大雄', False)]:
                pg = await player(uid, nick, slow); PGS.append(pg); await pg.fill('#code', code); await pg.locator('[data-act=join]').dispatch_event('click')
            await A.wait_for_timeout(2000)
            await A.evaluate("__T.troom().presence({cmd:{n:12,op:'start',s:0}})")
            await A.wait_for_timeout(23000)   # 約 4 輪量測
            # 聲音診斷：阿明選柏文；小華的手機聽阿明卻是欣然（模擬換聲音沒傳到）
            sa = await A.evaluate("__T.seat()")
            await A.evaluate("s=>__T.ev(s)", "SND.gender='m2'")
            for pg in PGS: await pg.evaluate("([s,v])=>{window.NETSTAT.vs={[s]:{[v]:3}}}", [sa, 'f' if pg is PGS[1] else 'm2'])
            await A.wait_for_timeout(6000)   # 等下一次量測把聲音資料帶回伺服器
            await A.evaluate("window.__WS.send(JSON.stringify({t:'nlrep'}))")
            await A.wait_for_timeout(2500)
            st, body = http('/netlog', {'test': 'harness-test-key', 'uid': 'ua', 'name': '阿明'})
            o = json.loads(body) if st == 200 else {}
            lst = o.get('list') or []
            r0 = lst[0] if lst else {}
            per = {x['n']: x for x in r0.get('per', [])}
            rec(st == 200 and len(per) == 4, '房主拿得到報告，四個人都有量到', f'{st} {list(per)}')
            hb, am = per.get('小華', {}), per.get('阿美', {})
            rec(hb.get('k', 0) >= 2 and hb.get('med', 0) >= 850, '慢的手機：量到延遲約 0.9 秒', str(hb))
            rec(am.get('k', 0) >= 2 and am.get('med', 99) < 300, '正常的手機：延遲很小', str(am))
            rec(any('小華' in w for w in r0.get('why', [])) and not any('阿美' in w for w in r0.get('why', [])), '報告只點名慢的那個人', str(r0.get('why')))
            lg = json.loads(http('/__linelog')[1])
            push = [x for x in lg if x['path'] == '/v2/bot/message/push' and '連線報告' in json.dumps(x['body'], ensure_ascii=False)]
            push = [x for x in push if x['body']['to'] == 'ua']
            rec(len(push) == 1 and push[0]['body']['to'] == 'ua', '用 LINE 推一則報告給房主', str(push[:1])[:200])
            vo = r0.get('voice') or []
            rec(any('阿明 選 柏文' in v and '小華聽到欣然' in v for v in vo) and any('喊牌聲音對不上' in w for w in r0.get('why', [])), '聲音診斷：選的聲音和別人手機實際喊的對不上會寫進報告', str(vo))
            st2, _ = http('/netlog', {'test': 'harness-test-key', 'uid': 'ub', 'name': '小華'})
            rec(st2 == 403, '不是房主看不到報告', str(st2))
            # ---- 錯誤自動回報 ----
            for pg in (A,):
                await pg.evaluate("setTimeout(() => { throw new Error('測試錯誤 boom-1') }, 0)")
            await A.wait_for_timeout(1500)
            await A.evaluate("setTimeout(() => { throw new Error('測試錯誤 boom-1') }, 0)")   # 同一支手機同一個錯誤：不重送
            await A.evaluate("__errReport('測試錯誤 boom-1', '/x.js', 5, 7, '')")
            await A.evaluate("__errReport('測試錯誤 boom-1', '/x.js', 5, 7, '')")
            await A.evaluate("setTimeout(() => Promise.reject(new Error('測試錯誤 promise-2')), 0)")
            await A.wait_for_timeout(1500)
            for _ in range(2): http('/err', {'test': 'harness-test-key', 'uid': 'uc', 'name': '阿美', 'msg': '測試錯誤 boom-1', 'src': '/x.js', 'line': 5, 'col': 7})   # 別支手機遇到同一種錯誤
            lg = json.loads(http('/__linelog')[1])
            ep = [x for x in lg if x['path'] == '/v2/bot/message/push' and '畫面出錯' in json.dumps(x['body'], ensure_ascii=False)]
            txt = json.dumps([x['body'] for x in ep], ensure_ascii=False)
            rec(len(ep) == 3 and 'boom-1' in txt and 'promise-2' in txt and '阿明' in txt, '畫面出錯：每種新錯誤用 LINE 通知房主一次（含是誰、在哪裡）', f'{len(ep)} {txt[:160]}')
            st, body = http('/errlog', {'test': 'harness-test-key', 'uid': 'ua', 'name': '阿明'})
            el = json.loads(body).get('list', []) if st == 200 else []
            rec(st == 200 and len(el) == 3 and sorted(x['n'] for x in el) == [1, 1, 3], '房主看得到錯誤紀錄（同一種錯誤合併計數）', f'{st} {[(x["msg"], x["n"]) for x in el]}')
            st3, _ = http('/errlog', {'test': 'harness-test-key', 'uid': 'ub', 'name': '小華'})
            rec(st3 == 403, '不是房主看不到錯誤紀錄', str(st3))
            errs[:] = [e for e in errs if '測試錯誤' not in e]
            rec(not errs, '沒有網頁錯誤', str(errs[:3]))
            await b.close()
    finally:
        hp.kill()
    f = sum(1 for k, _ in R if k == 'FAIL')
    print(f'結果：通過 {len(R) - f}、失敗 {f}')
    sys.exit(1 if f else 0)

asyncio.run(main())
