# 房主解散房間驗收測試：python3 tests/dissolve_test.py
# 一般玩家按「離開房間」只是讓出座位；房主按「離開房間」（確認後）整個房間解散，其他人回到大廳並看到說明，房號再也進不去。
import asyncio, json, os, subprocess, sys, urllib.request
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
PORT = 8975 + (os.getpid() % 15)
URL = f'http://127.0.0.1:{PORT}/'
R = []
def rec(ok, name, detail=''):
    R.append(('PASS' if ok else 'FAIL', name)); print(f"{'PASS' if ok else 'FAIL':4} {name}" + (f'  ({detail})' if detail else ''), flush=True)
def state(code):
    with urllib.request.urlopen(URL + '__state?room=' + code, timeout=10) as r: return json.loads(r.read().decode() or 'null')

async def main():
    subprocess.run([sys.executable, os.path.join(HERE, '..', 'server', 'build.py')], check=True, stdout=subprocess.DEVNULL)
    hp = subprocess.Popen(['node', os.path.join(HERE, 'server_harness.mjs'), str(PORT), '1'], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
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
            A = await player('da', '阿明')
            await A.locator('[data-act=create]').dispatch_event('click'); await A.wait_for_timeout(300)
            await A.locator('[data-act=confirm]').dispatch_event('click'); await A.wait_for_timeout(1500)
            code = (await A.locator('.wcode b').inner_text()).strip()
            B = await player('db', '小華'); await B.fill('#code', code); await B.locator('[data-act=join]').dispatch_event('click')
            C = await player('dc', '阿美'); await C.fill('#code', code); await C.locator('[data-act=join]').dispatch_event('click')
            await A.wait_for_timeout(2000)
            st = state(code)
            rec(sum(1 for x in st['seats'] if x) == 3, '三個人進到等待室')
            # 一般玩家離開：只讓出座位，房間還在
            await C.locator('[data-act=home]').first.dispatch_event('click'); await C.wait_for_timeout(1500)
            st = state(code)
            rec(st and sum(1 for x in st['seats'] if x) == 2 and await B.locator('.wcode b').count() == 1, '一般玩家離開：只讓出座位，房間還在', str(st and st['seats']))
            # 房主解散：先問一次；取消就什麼都不變
            await A.locator('[data-act=home]').first.dispatch_event('click'); await A.wait_for_timeout(500)
            rec('確定解散房間' in await A.inner_text('#card'), '房主按解散：先問一次')
            await A.locator('#card [data-m="0"]').dispatch_event('click'); await A.wait_for_timeout(800)
            rec(state(code) and await A.locator('.wcode b').count() == 1 and await B.locator('.wcode b').count() == 1, '按取消：房間還在，大家都沒事')
            await A.locator('[data-act=home]').first.dispatch_event('click'); await A.wait_for_timeout(400); await A.locator('#card [data-m="1"]').dispatch_event('click'); await A.wait_for_timeout(2000)
            btxt = await B.inner_text('body')
            rec('房間已解散' in btxt and await B.locator('[data-act=join]').count() > 0, '房主確定解散：其他人回到大廳，看到「房間已解散」', btxt[:80])
            rec(await A.locator('[data-act=create]').count() > 0, '房主自己回到大廳')
            # 房號再也進不去
            await C.fill('#code', code); await C.locator('[data-act=join]').dispatch_event('click'); await C.wait_for_timeout(2000)
            ctxt = await C.inner_text('body')
            rec('找不到房號' in ctxt, '解散後房號進不去', ctxt[:80])
            # 同一個房號可以重新開房（不會卡著舊房間）
            await B.wait_for_timeout(2500)
            rec(not await B.evaluate("!!(__T.troom() && __T.troom().ok)"), '被解散的人不會自己又連回去')
            # 牌局中：選單寫「解散房間」，會先問；最後一局打完後改成「離開房間」，不會解散
            await A.locator('[data-act=create]').dispatch_event('click'); await A.wait_for_timeout(300); await A.locator('[data-act=confirm]').dispatch_event('click'); await A.wait_for_timeout(1500)
            code = (await A.locator('.wcode b').inner_text()).strip(); D = await player('dd', '阿國')
            for g in (B, C, D): await g.fill('#code', code); await g.locator('[data-act=join]').dispatch_event('click'); await g.wait_for_timeout(700)
            await A.wait_for_timeout(800); await A.locator('[data-act=start]').dispatch_event('click'); await A.wait_for_timeout(5000)
            await A.evaluate("document.getElementById('bMenu').click()"); await A.wait_for_timeout(300); rec('解散房間' in await A.inner_text('#card'), '牌局中房主的選單寫「解散房間」')
            await A.locator('#card [data-m="3"]').dispatch_event('click'); await A.wait_for_timeout(300); rec('不能接著打' in await A.inner_text('#card'), '牌局中解散：先問，並說明牌局會沒有')
            await A.locator('#card [data-m="0"]').dispatch_event('click'); await A.wait_for_timeout(600); rec(bool(state(code)['seats'][0]) and await B.evaluate("!!__T.G()&&__T.G().phase!=='lobby'"), '按取消：牌局繼續')
            ev = lambda js: urllib.request.urlopen(urllib.request.Request(URL + '__eval?room=' + code, data=js.encode()), timeout=10).read()
            ev("G.phase='over';G.wait=null;G.S.t1=Date.now();G.seq++;"); await B.evaluate("__T.troom().presence({ready:false})"); await A.wait_for_timeout(1500)
            await A.locator('#rp [data-act=home]').first.dispatch_event('click'); await A.wait_for_timeout(1500)
            rec(await A.locator('[data-act=create]').count() > 0 and '總成績' in (await B.inner_text('body')).replace(' ', '') and state(code), '總成績畫面房主返回大廳：不用問，其他人還看得到總成績')
            rec(not errs, '沒有網頁錯誤', str(errs[:3]))
            await b.close()
    finally:
        hp.kill()
    f = sum(1 for k, _ in R if k == 'FAIL')
    print(f'結果：通過 {len(R) - f}、失敗 {f}')
    sys.exit(1 if f else 0)

asyncio.run(main())
