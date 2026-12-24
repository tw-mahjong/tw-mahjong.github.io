# 離線快取驗收測試：python3 tests/sw_test.py
# 第一次打開後，第二次打開不用再下載（斷網也打得開）；語音、音效有快取；檢查新版時一定會上網拿最新的。
import asyncio, os, subprocess, sys
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
PORT = 8995 + (os.getpid() % 3)
URL = f'http://127.0.0.1:{PORT}/'
R = []
def rec(ok, name, detail=''):
    R.append(('PASS' if ok else 'FAIL', name)); print(f"{'PASS' if ok else 'FAIL':4} {name}" + (f'  ({detail})' if detail else ''), flush=True)

async def main():
    hp = subprocess.Popen(['node', os.path.join(HERE, 'server_harness.mjs'), str(PORT), '1'], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    hp.stdout.readline()
    try:
        async with async_playwright() as p:
            exe = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
            b = await (p.chromium.launch(executable_path=exe) if exe else p.chromium.launch())
            ctx = await b.new_context(viewport={'width': 844, 'height': 390})
            await ctx.add_init_script("window.__SRVTEST={key:'harness-test-key',uid:'sw',name:'快取'};window.__SWTEST=1;")
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(URL + '?flat'); await pg.wait_for_timeout(1500)
            ok = await pg.evaluate("navigator.serviceWorker.ready.then(r => !!r.active)")
            rec(ok, '離線快取啟用')
            await pg.reload(); await pg.wait_for_timeout(1500)
            ctl = await pg.evaluate("!!navigator.serviceWorker.controller")
            rec(ctl, '第二次打開由快取接手')
            # 載入一個語音檔與音效（會帶 ?v=）
            await pg.evaluate("(() => { const a = __T.audio(); a.audioUnlock(); a.vpLoad('f'); a.sfxLoad(); })()"); await pg.wait_for_timeout(1500)
            keys = await pg.evaluate("caches.open('mj-v1').then(c => c.keys()).then(k => k.map(r => r.url.replace(location.origin, '')))")
            rec(any(k.startswith('/voice/zh-f.mp3?v=') for k in keys) and any(k.startswith('/sfx.mp3?v=') for k in keys) and '/' in keys, '網頁、語音、音效都存進快取', str(keys)[:200])
            await ctx.set_offline(True)
            await pg.reload(); await pg.wait_for_timeout(1500)
            title = await pg.title(); has = await pg.locator('#stage').count()
            rec(has > 0, '斷網也打得開（第二次打開不用下載）', title)
            await ctx.set_offline(False)
            # 檢查新版：cache:'reload' 一定上網，並更新快取
            n = await pg.evaluate("fetch(location.href, { cache: 'reload' }).then(r => r.text()).then(t => /const BUILD_ID = '/.test(t))")
            rec(n, '檢查新版時會上網拿最新網頁')
            rec(not errs, '沒有網頁錯誤', str(errs[:3]))
            await b.close()
    finally:
        hp.kill()
    f = sum(1 for k, _ in R if k == 'FAIL')
    print(f'結果：通過 {len(R) - f}、失敗 {f}')
    sys.exit(1 if f else 0)

asyncio.run(main())
