# 玩法說明和開房設定：python3 tests/help_test.py
# 大廳可切換南部／北部；牌桌上先開這桌的規則；南北內容不會混在一起；開房說明跟著選的規則走；記住的南部 4 台滿只清一次。
import asyncio, os, subprocess, sys
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); PORT = 8890 + os.getpid() % 40; SHOT = os.environ.get('SHOT'); R = []
def rec(ok, n, d=''): R.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + n + (f'  ({d})' if d else ''), flush=True)
TXT = "()=>[...document.querySelectorAll('.helpbox .hbody')].map(x=>x.textContent).join('\\n')"
FIT = "()=>{const c=document.getElementById('card').getBoundingClientRect(),b=document.querySelector('#card [data-m]').getBoundingClientRect();return b.bottom<=innerHeight&&c.right<=innerWidth&&c.top>=0}"
def south(t): return all(x in t for x in ('136 張', '見字有台', '沒有天胡')) and not any(x in t for x in ('補花', '花胡', '圈風台', '門風台', '三元台', '嚦咕', '沒有花牌'))
def north(t): return all(x in t for x in ('144 張', '補花', '花胡', '圈風台', '門風台', '三元台', '嚦咕嚦咕')) and '見字' not in t
async def main():
    hp = subprocess.Popen(['node', os.path.join(HERE, 'server_harness.mjs'), str(PORT), '1'], stdout=subprocess.PIPE, stderr=subprocess.STDOUT); hp.stdout.readline(); errs = []
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
            async def page(w, h, cfg=None):
                c = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True, is_mobile=True)
                await c.add_init_script("window.__SRVTEST={key:'harness-test-key',uid:'a',name:'測試'}")
                g = await c.new_page(); g.on('pageerror', lambda e: errs.append(str(e)))
                await g.goto(f'http://127.0.0.1:{PORT}/?flat')
                if cfg: await g.evaluate(f"localStorage.setItem('mj2_cfg','{cfg}')"); await g.reload()
                await g.wait_for_timeout(1500); return c, g
            async def act(g, a): await g.locator(f'[data-act={a}]').first.dispatch_event('click'); await g.wait_for_timeout(400)
            for w, h in ((667, 375), (844, 390), (932, 430)):
                tag = f'{w}x{h}'; c, g = await page(w, h)
                await act(g, 'help'); rec(south(await g.evaluate(TXT)), f'{tag} 大廳：沒開過房，先開南部'); await g.locator('[data-hsou="0"]').tap(); await g.locator('[data-hsou="1"]').tap(); s = await g.evaluate(TXT); rec(south(s), f'{tag} 大廳：切到南部，只有南部的規則'); rec('這桌' not in s, f'{tag} 大廳：不會寫「這桌」')
                await g.locator('[data-htab="1"]').tap()
                if SHOT: await g.screenshot(path=f'{SHOT}/lobby_{w}.png')
                rec(await g.evaluate(FIT), f'{tag} 說明沒有超出畫面、關閉鍵看得到')
                await g.locator('[data-hsou="0"]').tap(); rec(north(await g.evaluate(TXT)), f'{tag} 大廳：切到北部，只有北部的規則')
                rec(await g.evaluate("()=>document.querySelector('.helpbox [data-htab].on').dataset.htab==='1'&&!document.querySelector('.helpbox [data-hsec=\"1\"]').hidden"), f'{tag} 切換後留在同一個分頁')
                await g.locator('#card [data-m]').tap(); await act(g, 'solo')
                note = lambda: g.evaluate("()=>document.querySelector('.snote').textContent")
                for v, yes, no in ((1, '南部（無花）＝', '北部'), (0, '北部（有花）＝', '南部')):
                    await g.locator(f'[data-k=south][data-v="{v}"]').dispatch_event('click'); await g.wait_for_timeout(200); t = await note(); rec(yes in t and no not in t and '托管' not in t, f'{tag} 開房說明跟著選的規則', yes)
                    if SHOT: await g.screenshot(path=f'{SHOT}/setup{v}_{w}.png')
                await g.locator('[data-k=south][data-v="1"]').dispatch_event('click'); await act(g, 'confirm'); await g.wait_for_timeout(3500)
                await g.evaluate("document.getElementById('bHelp').click()"); await g.wait_for_timeout(300); s = await g.evaluate(TXT)
                rec(south(s) and '這桌無限台' in s and '這桌：底 100、每台 20、無限台' in s, f'{tag} 南部牌桌：直接開南部，寫這桌的設定')
                if SHOT: await g.locator('[data-htab="1"]').tap(); await g.evaluate("document.querySelector('.helpbox [data-hsec=\"1\"]').scrollTop=1e4"); await g.screenshot(path=f'{SHOT}/table_{w}.png')
                await g.locator('[data-hsou="0"]').tap(); s = await g.evaluate(TXT); rec(north(s) and '這桌' not in s, f'{tag} 南部牌桌切到北部：不會誤寫成這桌的設定'); await c.close()
            capn = lambda g: g.evaluate("()=>__T.UI().cfg.cap")
            c, g = await page(844, 390, '{"south":1,"cap":4}'); await act(g, 'solo'); rec(await capn(g) == 0, '記住的南部 4 台滿：改成無限台')
            await g.locator('[data-k=cap][data-v="4"]').dispatch_event('click'); await act(g, 'confirm'); await g.reload(); await g.wait_for_timeout(1500); await act(g, 'solo'); rec(await capn(g) == 4, '之後自己選 4 台滿：會記住，不再清掉'); await c.close()
            for cfg, want in (('{"south":1,"cap":8}', 8), ('{"south":0,"cap":4}', 4)):
                c, g = await page(844, 390, cfg); await act(g, 'solo'); rec(await capn(g) == want, '其他記住的封頂不動', cfg); await c.close()
            await b.close()
    finally: hp.kill()
    rec(not errs, '頁面沒有程式錯誤', '; '.join(errs[:2]))
    print(f'結果：通過 {sum(R)}，失敗 {len(R) - sum(R)}'); sys.exit(0 if all(R) else 1)
asyncio.run(main())
