# 等待秒數＋催一下驗收測試：輪到某人超過 20 秒沒動作，別人頭像旁出現秒數和「催一下」，按了被催的人收到提醒：python3 tests/kong_test.py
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
            sa = await A.evaluate("__T.seat()")
            async def my_turn(pg, s):
                for _ in range(120):
                    ok = await pg.evaluate(f"(() => {{ const G = __T.G(), w = G && G.wait; return !!(w && w.kind === 'turn' && w.seats[0] === {s} && !(G.players[{s}].ting)); }})()")
                    if ok: return True
                    # 不是自己要出牌時，有人問吃碰就跳過
                    await pg.evaluate(f"(() => {{ const G = __T.G(), w = G && G.wait; if (w && w.kind !== 'turn' && w.seats.includes({s})) __T.act({{ type: 'pass' }}); }})()")
                    await pg.wait_for_timeout(150)
                return False
            PG=[A]+others
            seat={}
            for pg in PG: seat[pg]=await pg.evaluate("__T.seat()")
            # 其他人照常打，等到輪到 A 出牌就停住不動
            for _ in range(300):
                w=await A.evaluate("(()=>{const w=__T.G().wait;return w&&{k:w.kind,s:w.seats,a:Object.keys(w.ans||{})}})()")
                if w and w['k']=='turn' and w['s']==[seat[A]]: break
                for pg in PG:
                    s=seat[pg]
                    await pg.evaluate(f"(()=>{{const G=__T.G(),w=G.wait;if(!w||!w.seats.includes({s})||w.ans[{s}])return;if(w.kind==='turn'){{const h=G.players[{s}].hand;__T.act({{type:'discard',k:h[h.length-1]}})}}else __T.act({{type:'pass'}})}})()")
                await A.wait_for_timeout(200)
            B=others[0]
            await B.wait_for_timeout(5000)
            n0=await B.locator('#waitTags .wtag').count()
            rec(n0==0, '輪到別人不到 20 秒：不顯示秒數', str(n0))
            await B.wait_for_timeout(17000)
            txt=await B.evaluate("document.getElementById('waitTags').innerText")
            rec('秒' in txt and '催一下' in txt, '超過 20 秒：等待那家頭像旁出現秒數和「催一下」', txt.replace('\n',' '))
            ta=await A.evaluate("(document.getElementById('waitTags')||{}).innerText||''")
            rec('催一下' not in ta, '自己被等的時候，自己畫面不出現催自己的按鈕', ta)
            await B.screenshot(path='/tmp/nudge_B.png')
            await B.locator('#waitTags [data-nudge]').first.click()
            await A.wait_for_timeout(1200)
            toast=await A.evaluate("document.getElementById('toast')?document.getElementById('toast').innerText:''")
            rec('輪到你囉' in toast, '被催的人看到「輪到你囉！」提醒', toast.replace('\n',' '))
            await A.screenshot(path='/tmp/nudge_A.png')
            ctoast=await others[1].evaluate("document.getElementById('toast')?document.getElementById('toast').innerText:''")
            rec('催了' in ctoast, '同桌其他人看到誰催了誰', ctoast.replace('\n',' '))
            await B.wait_for_timeout(1200)
            dis=await B.evaluate("document.getElementById('waitTags').innerText")
            rec('已催' in dis and '催一下' not in dis, '按過之後按鈕變「已催」', str(dis))
            # 伺服器擋：催不是正在等的人
            got=[]
            await others[1].evaluate("window.__np=0;const o=window.WebSocket;")
            await B.evaluate(f"__T.troom().sendProp({seat[others[1]]},'nudge')")
            await A.wait_for_timeout(1500)
            ctoast2=await others[1].evaluate("document.getElementById('toast')?document.getElementById('toast').innerText:''")
            rec('輪到你囉' not in ctoast2, '伺服器不讓催「沒在等他」的人', ctoast2.replace('\n',' '))
            # A 出牌之後秒數消失
            await A.evaluate(f"(()=>{{const h=__T.G().players[{seat[A]}].hand;__T.act({{type:'discard',k:h[h.length-1]}})}})()")
            await B.wait_for_timeout(1800)
            t2=await B.evaluate("document.getElementById('waitTags').innerText")
            rec('催一下' not in t2, '他動作之後秒數和按鈕消失', t2)
    finally:
        hp.kill()
    print(f"結果：通過 {sum(r[0]=='PASS' for r in R)}、失敗 {sum(r[0]=='FAIL' for r in R)}")
asyncio.run(main())
