# 選項組合巡檢：5 組設定（2D/3D、北部/南部、封頂、電腦強度、牌背牌面、新春）真的點 UI 打牌並截圖：python3 tests/matrix_shots.py → /tmp/matrix_shots
import os; os.makedirs('/tmp/matrix_shots', exist_ok=True)
import asyncio, subprocess, json, random, time, sys
from playwright.async_api import async_playwright
R='/home/claude/tw-mahjong.github.io'
CONF=[
 ('c1_3d_north', {}, False, ['嚦咕嚦咕','眼牌功能','練習提示'], ['北部（有花）','無限台','普通','4圈']),
 ('c2_2d_south', {'lite':True}, True, ['強制胡牌','練習提示'], ['南部（無花）','4台滿','新手','1圈']),
 ('c3_2d_cap8', {'lite':True,'back':'gold','face':'color'}, True, ['眼牌功能'], ['8台滿','高手','2圈']),
 ('c4_3d_cny', {'theme':'cny','back':'red','face':'lacquer'}, False, ['練習提示','嚦咕嚦咕'], ['北部（有花）','無限台','高手','1圈']),
 ('c5_2d_cny', {'lite':True,'theme':'cny','back':'blue','face':'elegant'}, True, ['練習提示','眼牌功能','強制胡牌'], ['南部（無花）','8台滿','普通','1圈']),
]
BOT = """(() => {
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const ws = document.getElementById('winShow'); if (ws && ws.className) return 'winshow';
  const rd = [...document.querySelectorAll('#rp [data-act=ready]')].filter(vis)[0]; if (rd) return 'result';
  const card = document.getElementById('modal'); if (card && card.className === 'open') { const b = card.querySelector('#card button'); if (b) { b.click(); return 'modal'; } }
  const abs = [...document.querySelectorAll('button.ab')].filter(b => vis(b) && !b.dataset.discard);
  if (abs.length) return 'acts:' + abs.map(b => b.textContent.trim().slice(0, 6)).join('|');
  const G = __T.G(), w = G && G.wait, s = __T.seat();
  if (w && w.kind === 'turn' && w.seats[0] === s) return 'turn';
  return '';
})()"""
async def run(b, name, look, flat, checks, radios):
    errs=[]; shots=0; events={}
    ctx=await b.new_context(viewport={'width':748,'height':370})
    await ctx.add_init_script("localStorage.setItem('mj2_look', %s);window.__SRVTEST={key:'harness-test-key',uid:'m',name:'測試員'};" % json.dumps(json.dumps(look)))
    pg=await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pg.goto('http://127.0.0.1:9888/' + ('?flat' if flat else '')); await pg.wait_for_timeout(1500)
    await pg.locator('[data-act=solo]').dispatch_event('click'); await pg.wait_for_timeout(400)
    for t in radios:
        loc=pg.locator(f'.setup .rd:has-text("{t}")')
        if await loc.count(): await loc.first.dispatch_event('click'); await pg.wait_for_timeout(100)
    for t in ['嚦咕嚦咕','眼牌功能','強制胡牌','練習提示']:
        loc=pg.locator(f'.setup .ck:has-text("{t}")')
        if not await loc.count(): continue
        on = 'on' in (await loc.first.get_attribute('class') or '')
        if on != (t in checks): await loc.first.dispatch_event('click'); await pg.wait_for_timeout(100)
    await pg.screenshot(path=f'/tmp/matrix_shots/{name}_00_setup.png')
    await pg.locator('[data-act=confirm]').dispatch_event('click'); await pg.wait_for_timeout(4000)
    t0=time.time(); last=0; seen=set(); k=0
    while time.time()-t0 < 170:
        st = await pg.evaluate(BOT)
        key = st.split(':')[0]
        if st and st.startswith('acts') and st not in seen:
            seen.add(st); k+=1; await pg.screenshot(path=f'/tmp/matrix_shots/{name}_a{k:02d}.png'); events[st]=events.get(st,0)+1
        if st=='result':
            k+=1; await pg.wait_for_timeout(300); await pg.screenshot(path=f'/tmp/matrix_shots/{name}_r{k:02d}.png')
            await pg.locator('#rp [data-act=ready]').first.click(); events['result']=events.get('result',0)+1
        elif st.startswith('acts'):
            btns = pg.locator('button.ab:not([data-discard])')
            n = await btns.count()
            if n:
                i = random.randrange(n)
                try: await btns.nth(i).click(timeout=2000)
                except Exception as e: pass
                # 出現吃的選擇或報聽，接著打一張
        elif st=='turn':
            coach = pg.locator('#hand .t.coach')
            tiles = pg.locator('#hand .t:not(.forbid)')
            n = await tiles.count()
            tgt = coach.first if (await coach.count() and random.random()<.7) else (tiles.nth(random.randrange(n)) if n else None)
            if tgt is not None:
                try:
                    await tgt.click(timeout=2000); await pg.wait_for_timeout(120)
                    if time.time()-last > 6: last=time.time(); k+=1; await pg.screenshot(path=f'/tmp/matrix_shots/{name}_t{k:02d}.png')
                    go = pg.locator('button.ab.go[data-discard]')
                    if await go.count(): await go.first.click(timeout=2000)
                    else: await tgt.click(timeout=2000)
                except Exception: pass
        await pg.wait_for_timeout(250)
    hands = await pg.evaluate("__T.G().S.hands")
    print(name, 'hands', hands, 'events', events, 'errors', errs[:5], flush=True)
    await ctx.close()
async def main():
    hp=subprocess.Popen(['node',R+'/tests/server_harness.mjs','9888','1'],stdout=subprocess.PIPE,text=True); hp.stdout.readline()
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
            for c in CONF: await run(b,*c)
            await b.close()
    finally: hp.kill()
asyncio.run(main())
