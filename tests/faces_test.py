# 牌面圖延遲載入測試：python3 tests/faces_test.py
# 原版牌面（42 張）從 index.html 拆到 /faces-photo.js 非同步下載。檢查：
#  - 網頁本身不再內含牌面圖；faces-photo.js 下載好後 2D、3D 都換上原版牌面
#  - 牌面檔很慢（模擬 3 秒）時：大廳照樣先出來、開局不出錯，載好後自動換上
#  - 牌面檔還沒到就換成其他牌面（雅緻）：其他牌面照常顯示，不會被原版蓋掉
import asyncio, os, subprocess, sys
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
PORT = 8985 + (os.getpid() % 3)
URL = f'http://127.0.0.1:{PORT}/'
SHOTS = os.environ.get('SHOTS')
R = []
def rec(ok, name, detail=''):
    R.append(('PASS' if ok else 'FAIL', name)); print(f"{'PASS' if ok else 'FAIL':4} {name}" + (f'  ({detail})' if detail else ''), flush=True)

START = "startSolo({...DEF_CFG})"
FACE_OF_HAND = """(() => { const t = document.querySelector('#hand .t:not(.back)') || document.querySelector('.t[class*=" k"]:not(.back)');
  return t ? getComputedStyle(t, '::after').backgroundImage.slice(0, 40) : 'no-tile'; })()"""

async def page(b, flat, delay=0):
    ctx = await b.new_context(viewport={'width': 844, 'height': 390})
    await ctx.add_init_script("window.__SRVTEST={key:'harness-test-key',uid:'fc',name:'牌面'};")
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    if delay:
        async def slow(route):
            await asyncio.sleep(delay); await route.continue_()
        await pg.route('**/faces-photo.js*', slow)
    # 不等 load 事件（async 的牌面檔會拖住 load），一開始送出就回來
    await pg.goto(URL + ('?flat' if flat else ''), wait_until='commit')
    return ctx, pg, errs

async def main():
    hp = subprocess.Popen(['node', os.path.join(HERE, 'server_harness.mjs'), str(PORT), '1'], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    hp.stdout.readline()
    try:
        async with async_playwright() as p:
            exe = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
            b = await (p.chromium.launch(executable_path=exe, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader']) if exe else p.chromium.launch())
            html = open(os.path.join(HERE, '..', 'index.html'), encoding='utf8').read()
            rec('data:image/webp;base64' not in html and len(html.encode()) < 520000, '網頁不再內含原版牌面圖', f'{len(html.encode())} bytes')

            # 一般網路：2D
            ctx, pg, errs = await page(b, True)
            await pg.wait_for_function('window.PHOTO_FACES_DATA && window.PHOTO_FACES_DATA.length === 42 && window.__T', timeout=10000)
            await pg.evaluate(f"__T.ev({START!r})"); await pg.wait_for_timeout(2500)
            bg = await pg.evaluate(FACE_OF_HAND)
            rec('data:image/webp' in bg, '2D：手牌顯示原版牌面', bg)
            if SHOTS: await pg.screenshot(path=os.path.join(SHOTS, 'faces-2d.png'))
            rec(not errs, '2D 沒有網頁錯誤', str(errs[:2])); await ctx.close()

            # 一般網路：3D
            ctx, pg, errs = await page(b, False)
            await pg.wait_for_function('window.PHOTO_FACES_DATA && window.__T', timeout=10000)
            await pg.evaluate(f"__T.ev({START!r})"); await pg.wait_for_timeout(3500)
            on3d = await pg.evaluate("__T.ev('R3D.on')")
            if SHOTS: await pg.screenshot(path=os.path.join(SHOTS, 'faces-3d.png'))
            rec(not errs, '3D 沒有網頁錯誤', f'3D={on3d} {errs[:2]}'); await ctx.close()

            # 牌面檔很慢（3 秒）：大廳先出來、開局不出錯、載好自動換上（2D 與 3D）
            for flat in (True, False):
                nm = '2D' if flat else '3D'
                ctx, pg, errs = await page(b, flat, delay=3)
                await pg.wait_for_selector('#screen.open', timeout=4000)
                early = await pg.evaluate("!window.PHOTO_FACES_DATA")
                rec(early, f'{nm} 慢網路：牌面還沒下載完，大廳已經先顯示')
                before0 = await pg.evaluate("__T.ev('PHOTO_FACES.length')")
                await pg.evaluate(f"__T.ev({START!r})"); await pg.wait_for_timeout(600)
                before = await pg.evaluate(FACE_OF_HAND)
                await pg.wait_for_function('window.PHOTO_FACES_DATA', timeout=10000); await pg.wait_for_timeout(1500)
                after = await pg.evaluate(FACE_OF_HAND)
                n = await pg.evaluate("__T.ev('PHOTO_FACES.length')")
                rec(n == 42 and ('data:image/webp' in after or not flat), f'{nm} 慢網路：牌面載好後自動換上', f'開局時 {before0} 張、{before[:20]}／載好後 {after[:20]}')
                if SHOTS and not flat: await pg.screenshot(path=os.path.join(SHOTS, 'faces-3d-slow.png'))
                rec(not errs, f'{nm} 慢網路：沒有網頁錯誤', str(errs[:2])); await ctx.close()

            # 牌面檔還沒到就選雅緻：雅緻照常顯示，原版載好也不會蓋掉
            ctx, pg, errs = await page(b, True, delay=3)
            await pg.wait_for_selector('#screen.open', timeout=4000)
            await pg.evaluate("__T.ev(\"LOOK.face='elegant'; faceSet('elegant')\")")
            await pg.evaluate(f"__T.ev({START!r})"); await pg.wait_for_timeout(1500)
            mid = await pg.evaluate(FACE_OF_HAND)
            await pg.wait_for_function('window.PHOTO_FACES_DATA', timeout=10000); await pg.wait_for_timeout(1200)
            end = await pg.evaluate(FACE_OF_HAND)
            rec('faces-elegant' in mid and 'faces-elegant' in end, '原版還沒到就選雅緻：雅緻正常、不被原版蓋掉', f'{mid[:30]}／{end[:30]}')
            if SHOTS: await pg.screenshot(path=os.path.join(SHOTS, 'faces-elegant.png'))
            await pg.evaluate("__T.ev(\"LOOK.face='orig'; faceSet('orig')\")"); await pg.wait_for_timeout(600)
            back = await pg.evaluate(FACE_OF_HAND)
            rec('data:image/webp' in back, '再換回原版：顯示原版牌面', back[:30])
            rec(not errs, '換牌面沒有網頁錯誤', str(errs[:2])); await ctx.close()
            await b.close()
    finally:
        hp.kill()
    f = sum(1 for k, _ in R if k == 'FAIL')
    print(f'結果：通過 {len(R) - f}、失敗 {f}')
    sys.exit(1 if f else 0)

asyncio.run(main())
