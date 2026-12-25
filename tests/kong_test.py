# 槓牌立刻補牌驗收測試：python3 tests/kong_test.py
# 網路單程延遲 0.3 秒。輪到阿明時把他的手牌改成能暗槓／能明槓：
# 按下槓後，他自己的畫面不用等伺服器就已經補上牌，而且跟伺服器最後給的一模一樣；別家拿不到牌尾的牌。
import asyncio, json, os, subprocess, sys, urllib.request
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
PORT = 8930 + (os.getpid() % 20)
URL = f'http://127.0.0.1:{PORT}/'
R = []
def rec(ok, name, detail=''):
    R.append(('PASS' if ok else 'FAIL', name)); print(f"{'PASS' if ok else 'FAIL':4} {name}" + (f'  ({detail})' if detail else ''), flush=True)
def ev(code, js):
    req = urllib.request.Request(URL + '__eval?room=' + code, data=js.encode(), method='POST')
    with urllib.request.urlopen(req, timeout=10) as r: return json.loads(r.read().decode())

# 把某一家的手牌改成有 4 張一樣的牌（暗槓），重新算出這一手能做的事
RIG_AN = """
const s = G.wait.seats[0], pl = G.players[s], k = pl.hand.find(x => x < 34);
const rest = pl.hand.filter(x => x !== k).slice(0, pl.hand.length - 4);
pl.hand = [k, k, k, k, ...rest].sort((a, b) => a - b); pl.ting = null;
G.wait.opts = M.turnOptions(s, true); G.seq++;
return { k, back: G.wall.slice(-4).reverse(), opts: G.wait.opts };
"""

async def main():
    subprocess.run([sys.executable, os.path.join(HERE, '..', 'server', 'build.py')], check=True, stdout=subprocess.DEVNULL)
    hp = subprocess.Popen(['node', os.path.join(HERE, 'server_harness.mjs'), str(PORT), '1'], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env={**os.environ, 'LAT_MS': '300'})
    hp.stdout.readline()
    errs = []
    try:
        async with async_playwright() as p:
            exe = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
            b = await (p.chromium.launch(executable_path=exe) if exe else p.chromium.launch())
            async def player(uid, nick):
                ctx = await b.new_context(viewport={'width': 844, 'height': 390})
                await ctx.add_init_script(f"window.__SRVTEST={{key:'harness-test-key',uid:'{uid}',name:'{nick}'}};")
                pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(f'{nick}: {e}'))
                await pg.goto(URL + '?flat'); await pg.wait_for_timeout(1200); return pg
            A = await player('ka', '阿明')
            await A.locator('[data-act=create]').dispatch_event('click'); await A.wait_for_timeout(300)
            await A.locator('[data-act=confirm]').dispatch_event('click'); await A.wait_for_timeout(2000)
            code = (await A.locator('.wcode b').inner_text()).strip()
            others = []
            for uid, nick in [('kb', '小華'), ('kc', '阿美'), ('kd', '大雄')]:
                pg = await player(uid, nick); await pg.fill('#code', code); await pg.locator('[data-act=join]').dispatch_event('click'); others.append(pg)
            B = others[0]
            await A.wait_for_timeout(3000)
            await A.evaluate("__T.troom().presence({cmd:{n:30,op:'start',s:0}})"); await A.wait_for_timeout(3000)
            for pg in others: await pg.evaluate("__T.troom().presence({auto:true})")   # 其他三家托管
            sa = await A.evaluate("__T.seat()")
            async def my_turn(pg, s):
                for _ in range(120):
                    ok = await pg.evaluate(f"(() => {{ const G = __T.G(), w = G && G.wait; return !!(w && w.kind === 'turn' && w.seats[0] === {s} && !(G.players[{s}].ting)); }})()")
                    if ok: return True
                    # 不是自己要出牌時，有人問吃碰就跳過
                    await pg.evaluate(f"(() => {{ const G = __T.G(), w = G && G.wait; if (w && w.kind !== 'turn' && w.seats.includes({s})) __T.act({{ type: 'pass' }}); }})()")
                    await pg.wait_for_timeout(150)
                return False
            # ---- 暗槓 ----
            ok = await my_turn(A, sa)
            rec(ok, '輪到阿明出牌', '' if ok else await A.evaluate("(() => { const G = __T.G(); return JSON.stringify({ seat: __T.seat(), ph: G && G.phase, w: G && G.wait, seats: G && G.seats }) })()"))
            if not ok: raise SystemExit(1)
            await A.wait_for_timeout(800)
            rig = ev(code, RIG_AN)
            await A.wait_for_timeout(1200)
            nx = await A.evaluate("__T.G().nx || null")
            nxB = await B.evaluate("__T.G().nx || null")
            rec(nx is not None and nx == rig['back'][:len(nx)], '能槓時，阿明先拿到牌尾的牌', f'{nx} vs {rig["back"]}')
            rec(nxB is None, '別家拿不到牌尾的牌', str(nxB))
            k = rig['k']
            t0 = await A.evaluate(f"(() => {{ __T.act({{ type: 'ankong', k: {k} }}); const G = __T.G(), pl = G.players[{sa}]; return {{ m: pl.melds.map(m => m.type), d: G.drawn, h: pl.hand.slice(), f: pl.flowers.slice() }}; }})()")
            first = next((t for t in rig['back'] if t < 34), None)
            rec('agang' in t0['m'] and t0['d'] and t0['d']['t'] == first, '按下暗槓：畫面立刻變成槓、而且已經補上牌（不用等伺服器）', json.dumps(t0)[:200])
            await A.wait_for_timeout(1800)
            srv = ev(code, f"const pl = G.players[{sa}]; return {{ h: pl.hand.slice(), f: pl.flowers.slice(), m: pl.melds.map(m => m.type), d: G.drawn }};")
            loc = await A.evaluate(f"(() => {{ const G = __T.G(), pl = G.players[{sa}]; return {{ h: pl.hand.slice(), f: pl.flowers.slice(), rv: __T.UI().optRevert || 0, w: G.wall.length }}; }})()")
            rec(srv['h'] == t0['h'] and srv['f'] == t0['f'], '伺服器最後的手牌、花，和先補上的一模一樣', f"srv={srv['h']} opt={t0['h']}")
            rec(loc['h'] == srv['h'] and loc['rv'] == 0, '畫面跟伺服器一致，沒有退回', str(loc))
            # 槓完還能正常出牌
            await A.evaluate(f"(() => {{ const G = __T.G(); const h = G.players[{sa}].hand; __T.act({{ type: 'discard', k: h[h.length - 1] }}); }})()")
            await A.wait_for_timeout(1500)
            q = ev(code, f"const p = G.players[{sa}]; return {{ r: p.river.length, h: p.hand.length + 3 * p.melds.length, cur: G.cur, ph: G.phase, m: G.players.map(x => x.melds.length) }};")
            # 打出的牌可能馬上被別人吃碰走（河裡就沒有那張），所以看手牌少了一張、換別人
            rec(q['h'] == 16 or q['ph'] == 'result' or (q['cur'] == sa and q['r'] > 0), '槓完補牌後照常出牌，牌局繼續', json.dumps(q))
            # ---- 暗槓、牌尾第一張是花：先補花再補牌 ----
            ok = await my_turn(A, sa); await A.wait_for_timeout(800)
            if ok:
                rig = ev(code, RIG_AN.replace("return {", "const fl = [34,35,36,37,38,39,40,41].find(f => !G.players.some(q => q.flowers.includes(f)) && !G.wall.slice(-1).includes(f)); const wi = G.wall.indexOf(fl); if (wi >= 0) G.wall.splice(wi, 1); G.wall.push(fl);\nreturn {"))
                await A.wait_for_timeout(1200)
                k = rig['k']
                t0 = await A.evaluate(f"(() => {{ __T.act({{ type: 'ankong', k: {k} }}); const G = __T.G(), pl = G.players[{sa}]; return {{ m: pl.melds.map(m => m.type), d: G.drawn, h: pl.hand.slice(), f: pl.flowers.slice() }}; }})()")
                await A.wait_for_timeout(1800)
                srv = ev(code, f"const pl = G.players[{sa}]; return {{ h: pl.hand.slice(), f: pl.flowers.slice() }};")
                rec(rig['back'][0] >= 34 and t0['m'].count('agang') == 2 and srv['h'] == t0['h'] and srv['f'] == t0['f'], '牌尾是花：立刻補花再補牌，結果和伺服器一樣', f"back={rig['back']} opt={t0['h']},{t0['f']} srv={srv['h']},{srv['f']}")
            else:
                rec(False, '第二次輪到阿明')
            rec(not errs, '沒有網頁錯誤', str(errs[:3]))
            await b.close()
    finally:
        hp.kill()
    f = sum(1 for k, _ in R if k == 'FAIL')
    print(f'結果：通過 {len(R) - f}、失敗 {f}')
    sys.exit(1 if f else 0)

asyncio.run(main())
