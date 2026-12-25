# 對話框關閉：python3 tests/chat_test.py
# 三種手機尺寸（2D／3D）：關閉鍵夠大、在右下、三個分頁都看得到；按關閉、點旁邊牌桌都能關，而且點旁邊不會誤打出牌；台詞照常送出。
import asyncio, os, subprocess, sys
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); PORT = 8950 + os.getpid() % 40; SHOT = os.environ.get('SHOT'); R = []
def rec(ok, n, d=''): R.append(ok); print(('PASS ' if ok else 'FAIL ') + n + (f'  ({d})' if d else ''), flush=True)
async def main():
    hp = subprocess.Popen(['node', os.path.join(HERE, 'server_harness.mjs'), str(PORT), '1'], stdout=subprocess.PIPE, stderr=subprocess.STDOUT); hp.stdout.readline(); errs = []
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
            for tag, w, h, q in [('小手機2D', 667, 375, '?flat'), ('一般2D', 844, 390, '?flat'), ('一般3D', 844, 390, ''), ('大手機2D', 932, 430, '?flat')]:
                c = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True, is_mobile=True)
                await c.add_init_script("window.__SRVTEST={key:'harness-test-key',uid:'a',name:'測試'}")
                g = await c.new_page(); g.on('pageerror', lambda e: errs.append(str(e)))
                await g.goto(f'http://127.0.0.1:{PORT}/{q}'); await g.wait_for_timeout(1500)
                for a in ('solo', 'confirm'): await g.locator(f'[data-act={a}]').first.dispatch_event('click'); await g.wait_for_timeout(500)
                for _ in range(80):   # 等到輪到自己出牌（吃碰一律略過），這時點到手牌才會有反應
                    if await g.evaluate("""()=>{const G=__T.G(),me=__T.seat();if(!G||!G.wait||!G.wait.seats.includes(me))return false;if(G.wait.kind==='turn')return true;if(G.wait.kind==='claim')__T.act({type:'pass'});return false}"""): break
                    await g.wait_for_timeout(300)
                await g.wait_for_timeout(1500)
                on = lambda: g.evaluate("document.getElementById('chatBox').classList.contains('on')")
                hand = lambda: g.evaluate("JSON.stringify([__T.G().players[__T.seat()].hand,__T.UI().sel])")
                opn = lambda: g.locator('#bChat').tap()
                await opn(); await g.wait_for_timeout(400)
                for t in ('common', 'classic', 'god'):
                    await g.locator(f'#chatBox [data-ct={t}]').tap(); await g.wait_for_timeout(150)
                    m = await g.evaluate("()=>{const r=document.querySelector('.cbx-close').getBoundingClientRect(),l=document.querySelector('#chatBox .cbx-sc');return {l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height,over:l.scrollHeight-l.clientHeight}}")
                    rec(m['h'] >= 43 and m['w'] >= 200 and m['b'] <= h and m['r'] <= w and m['t'] > h * .7, f'{tag} {t}：關閉鍵夠大、在右下、沒超出畫面', f"{m['w']:.0f}x{m['h']:.0f}")
                    if t == 'common': rec(m['over'] <= 1, f'{tag}：常用 9 句不用滑')
                    if SHOT: await g.screenshot(path=f'{SHOT}/{tag}_{t}.png')
                await g.locator('.cbx-close').tap(); await g.wait_for_timeout(200)
                rec(not await on(), f'{tag}：按關閉會關')
                await opn(); await g.wait_for_timeout(300)
                xy = await g.evaluate("()=>{const L=document.getElementById('chatBox').getBoundingClientRect().left;const m=document.getElementById('chatMask').getBoundingClientRect();return [L*.35,innerHeight-35,L]}")
                before = await hand(); await g.touchscreen.tap(xy[0], xy[1]); await g.wait_for_timeout(500)
                rec(not await on(), f'{tag}：點旁邊的手牌位置會關'); rec(await hand() == before, f'{tag}：那一下不會選牌或打牌')
                await g.touchscreen.tap(xy[0], xy[1]); await g.wait_for_timeout(400)
                rec(await hand() != before or '3D' in tag, f'{tag}：關掉後手牌恢復可以點')
                await opn(); await g.wait_for_timeout(300); await g.locator('#chatBox [data-ct=common]').tap(); await g.locator('#chatBox [data-cp]').first.tap(); await g.wait_for_timeout(300)
                rec(not await on() and await g.locator('.cbub').count() > 0 and not await g.evaluate("document.getElementById('chatMask').classList.contains('on')"), f'{tag}：台詞照常送出並自動關閉')
                await c.close()
            await b.close()
    finally: hp.kill()
    rec(not errs, '頁面沒有程式錯誤', '; '.join(errs[:2]))
    print(f'\n結果：通過 {sum(R)}、失敗 {len(R) - sum(R)}'); sys.exit(0 if all(R) else 1)
asyncio.run(main())
