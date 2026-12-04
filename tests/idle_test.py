# 房間自動暫停與「一個房間只打一將」：python3 tests/idle_test.py
# 用本機模擬 Cloudflare，四個瀏覽器實際連線。等待時間縮短測試（等待室 20 秒、牌局 30 秒，實際設定是 6 分鐘、10 分鐘）。
import asyncio, json, os, re, subprocess, sys, time, urllib.request
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
PORT = 8700 + (os.getpid() % 80)
FAST = 6
URL = f'http://127.0.0.1:{PORT}/'
R = []
def rec(ok, name, detail=''):
    k = 'PASS' if ok is True else ('FAIL' if ok is False else ok)
    R.append((k, name)); print(f'{k:4} {name}' + (f'  ({detail})' if detail else ''), flush=True)
def state(code):
    with urllib.request.urlopen(URL + '__state?room=' + code, timeout=10) as r: return json.loads(r.read().decode())

async def main():
    subprocess.run([sys.executable, os.path.join(HERE, '..', 'server', 'build.py')], check=True, stdout=subprocess.DEVNULL)
    env = dict(os.environ, IDLE_LOBBY_MS=str(20000 * FAST), IDLE_GAME_MS=str(30000 * FAST))
    hp = subprocess.Popen(['node', os.path.join(HERE, 'server_harness.mjs'), str(PORT), str(FAST)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env=env)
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
                await pg.goto(URL + '?flat'); await pg.wait_for_timeout(1200); pg.uid = uid; return pg
            A = await player('ua', '阿明')
            await A.locator('[data-act=create]').dispatch_event('click'); await A.wait_for_timeout(300)
            await A.evaluate('__T.UI().cfg && (__T.UI().cfg.rounds = 1)')
            await A.locator('[data-act=confirm]').dispatch_event('click'); await A.wait_for_timeout(1500)
            code = (await A.locator('.wcode b').inner_text()).strip()
            pages = [A]
            for uid, nick in [('ub', '小華'), ('uc', '阿美'), ('ud', '大雄')]:
                pg = await player(uid, nick); await pg.fill('#code', code); await pg.locator('[data-act=join]').dispatch_event('click'); pages.append(pg)
            await A.wait_for_timeout(2000)
            modal = "(document.getElementById('modal').className === 'open' ? document.getElementById('card').innerText : '')"
            # 1. 等待室太久沒動作：自動暫停，座位保留，不會自己一直重連
            await A.wait_for_timeout(27000)
            txt = await A.evaluate(modal)
            rec('房間已暫停' in txt and '等待室' in txt, '等待室沒人動作：自動暫停並顯示說明', txt[:30].replace('\n', ' '))
            st = state(code)
            rec(sum(1 for x in st['seats'] if x) == 4, '暫停後四個座位都保留')
            await A.wait_for_timeout(4000)
            rec(not await A.evaluate("__T.troom().connected()"), '暫停後不會自己一直重連')
            # 2. 按「回到房間」：接回來
            for pg in pages: await pg.evaluate("document.querySelector('#card [data-m=\"0\"]') && document.querySelector('#card [data-m=\"0\"]').click()")
            await A.wait_for_timeout(2500)
            ok = all([await pg.evaluate("__T.troom().connected() && __T.G() && __T.G().phase === 'lobby'") for pg in pages])
            rec(ok, '按「回到房間」：四個人都接回等待室')
            # 3. 牌局中太久沒動作：暫停，牌局保留；回來接著打
            await A.locator('[data-act=start]').dispatch_event('click'); await A.wait_for_timeout(3000)
            s0 = state(code)
            await A.wait_for_timeout(37000)
            txt = await A.evaluate(modal)
            s1 = state(code)
            rec('房間已暫停' in txt and '牌局' in txt, '牌局中沒人動作：自動暫停並顯示說明', txt[:30].replace('\n', ' '))
            rec(s1['phase'] not in ('lobby', 'over') and s1['handsBy'] == s0['handsBy'], '暫停後牌局完整保留（手牌沒變、沒有被代打）')
            for pg in pages: await pg.evaluate("document.querySelector('#card [data-m=\"0\"]') && document.querySelector('#card [data-m=\"0\"]').click()")
            await A.wait_for_timeout(2500)
            me = [i for i, x in enumerate(state(code)['seats']) if x and x['key'] == 'Tua'][0]
            cnt = await A.locator('#hand > *').count()
            rec(cnt == len(state(code)['handsBy'][me]) and cnt > 0, '回到房間：原座位、原手牌接著打', f'{cnt} 張')
            # 4. 打完一將：沒有「再來一將」，房間結束
            for pg in pages: await pg.evaluate("__T.troom().presence({auto:true})")
            t0 = time.time()
            while time.time() - t0 < 300:
                await A.wait_for_timeout(1500)
                if state(code)['phase'] == 'over': break
            await A.wait_for_timeout(2500)
            rec(state(code)['phase'] == 'over', '一將打完到總成績')
            rp = await A.evaluate("document.getElementById('rp').innerText")
            rec(await A.locator('[data-act=again]').count() == 0 and '房間已經結束' in rp, '總成績沒有「再來一將」，提示要開新房間')
            mine = await A.evaluate("fetch('/mine', {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({test:'harness-test-key', uid:'ua'})}).then(r => r.json())")
            rec(not re.fullmatch(r'\d{6}', str(mine.get('code') or '')), '打完後重開遊戲不會再自動進到這個房間', str(mine.get('code')))
            E = await player('ue', '路人')
            await E.fill('#code', code); await E.locator('[data-act=join]').dispatch_event('click'); await E.wait_for_timeout(2500)
            body = await E.evaluate("document.body.innerText")
            rec('已經打完' in body, '別人用這個房號加入：告訴他房間已經打完', '')
            await pages[1].reload(); await pages[1].wait_for_timeout(1500)
            if await pages[1].locator('#code').count(): await pages[1].fill('#code', code); await pages[1].locator('[data-act=join]').dispatch_event('click')
            await pages[1].wait_for_timeout(2500)
            rec(await pages[1].evaluate("!!(__T.G() && __T.G().phase === 'over')"), '同桌的人重新整理：還能回來看總成績')
            rec(not errs, '頁面沒有程式錯誤', '; '.join(errs[:3]))
            await b.close()
    finally:
        hp.terminate()
    f = sum(1 for k, _ in R if k == 'FAIL')
    print(f"\n結果：通過 {sum(1 for k,_ in R if k=='PASS')}、失敗 {f}")
    sys.exit(1 if f else 0)

asyncio.run(main())
