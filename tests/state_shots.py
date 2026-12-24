# 罕見狀態截圖（報聽、自摸大牌、放槍胡、搶槓、一炮雙響、流局，2D＋3D）：python3 tests/state_shots.py → 圖在 /tmp/state_shots，逐張看有沒有重疊、看不清楚
import os; os.makedirs('/tmp/state_shots', exist_ok=True)
import asyncio, subprocess, json, sys
from playwright.async_api import async_playwright
R='/home/claude/tw-mahjong.github.io'
ERR=[]
async def newgame(b, flat, look=None, eye=True):
    ctx=await b.new_context(viewport={'width':844,'height':390})
    await ctx.add_init_script(("localStorage.setItem('mj2_look', %s);" % json.dumps(json.dumps(look))) if look else '' + "window.__SRVTEST={key:'harness-test-key',uid:'m',name:'測試員'};")
    await ctx.add_init_script("window.__SRVTEST={key:'harness-test-key',uid:'m',name:'測試員'};")
    pg=await ctx.new_page(); pg.on('pageerror', lambda e: ERR.append(str(e)[:200]))
    await pg.goto('http://127.0.0.1:9889/'+('?flat' if flat else '')); await pg.wait_for_timeout(1500)
    await pg.locator('[data-act=solo]').dispatch_event('click'); await pg.wait_for_timeout(400)
    for t in ['眼牌功能']:
        loc=pg.locator(f'.setup .ck:has-text("{t}")')
        on='on' in (await loc.first.get_attribute('class') or '')
        if on!=eye: await loc.first.dispatch_event('click')
    await pg.locator('[data-act=confirm]').dispatch_event('click'); await pg.wait_for_timeout(3500)
    return ctx,pg
async def E(pg,js): return await pg.evaluate('s=>__T.ev(s)', js)
async def wait_turn(pg, rel):
    for _ in range(400):
        ok=await E(pg,f"(()=>{{const w=G&&G.wait,me=mySeat();if(w&&w.kind==='claim'&&w.seats.includes(me)){{answer({{type:'pass'}});return false}}return !!(w&&w.kind==='turn'&&w.seats[0]===(me+{rel})%4&&G.phase==='turn')}})()")
        if ok: return True
        if _%50==0: print('wait',rel,await E(pg,"(()=>{const w=G&&G.wait;return JSON.stringify({ph:G&&G.phase,k:w&&w.kind,s:w&&w.seats,me:mySeat()})})()"),flush=True)
        await pg.wait_for_timeout(100)
    return False
async def shot(pg,n,ms=500):
    print('shot',n,flush=True)
    await pg.wait_for_timeout(ms); await pg.screenshot(path=f'/tmp/state_shots/{n}.png')
TEN = "[0,0,0,1,2,3,9,10,11,18,19,20,27,27,31,31]"
async def main():
    hp=subprocess.Popen(['node',R+'/tests/server_harness.mjs','9889','1'],stdout=subprocess.PIPE,text=True); hp.stdout.readline()
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        for flat in [True, False]:
            tag='2d' if flat else '3d'
            # S1 報聽（眼牌）+ 自摸大牌
            ctx,pg=await newgame(b,flat)
            await wait_turn(pg,0)
            await E(pg,"(()=>{const me=mySeat(),pl=G.players[me];pl.hand=[0,0,0,1,2,3,9,10,11,18,19,20,27,27,27,31,33];G.drawn={p:me,t:33};G.lastDraw[me]=33;G.noClaim=false;G.wait.opts=turnOptions(me,true);G.seq++;render()})()")
            await shot(pg,f'{tag}_01_turn_tenpai')
            await pg.locator('#hand .t').last.click(); await shot(pg,f'{tag}_02_ting_prompt',400)
            await ctx.close()
            ctx,pg=await newgame(b,flat)
            await wait_turn(pg,0)
            await E(pg,"(()=>{const me=mySeat(),pl=G.players[me];pl.hand=[31,31,31,32,32,32,33,33,0,0,0,1,2,3,9,9,33];G.drawn={p:me,t:33};G.lastDraw[me]=33;G.wait.opts=turnOptions(me,true);G.seq++;render()})()")
            await shot(pg,f'{tag}_03_tsumo_prompt')
            await pg.locator('button.ab:has-text("胡")').first.click()
            await shot(pg,f'{tag}_04_winshow_big',1600); await shot(pg,f'{tag}_05_winshow_big_end',1800)
            await shot(pg,f'{tag}_06_result_big',2500)
            await ctx.close()
            # S3 別人放槍：胡＋碰
            ctx,pg=await newgame(b,flat)
            await wait_turn(pg,3)
            await E(pg,f"(()=>{{const me=mySeat(),a=(me+3)%4;G.players[me].hand={TEN};const h=G.players[a].hand;h[0]=31;G.wait.ans[a]={{type:'discard',k:31}}}})()")
            await shot(pg,f'{tag}_07_claim_win',900)
            await pg.locator('button.ab:has-text("胡")').first.click()
            await shot(pg,f'{tag}_08_winshow_ron',1200); await shot(pg,f'{tag}_09_result_ron',4000)
            await ctx.close()
            # S4 搶槓
            ctx,pg=await newgame(b,flat)
            await wait_turn(pg,1)
            await E(pg,"(()=>{const me=mySeat(),a=(me+1)%4;G.players[me].hand=[0,0,0,9,10,11,18,19,20,27,27,27,3,4,31,31];const pl=G.players[a];pl.melds.push({type:'pong',tiles:[5,5,5],from:(a+3)%4,ck:5});pl.hand=pl.hand.slice(3);pl.hand[0]=5;G.wait.ans[a]={type:'jiakong',k:5}})()")
            await shot(pg,f'{tag}_10_rob_prompt',900)
            await pg.locator('button.ab').first.click(); await shot(pg,f'{tag}_11_rob_result',5000)
            await ctx.close()
            # S5 一炮雙響
            ctx,pg=await newgame(b,flat)
            await wait_turn(pg,3)
            await E(pg,f"(()=>{{const me=mySeat(),a=(me+3)%4,o=(me+1)%4;G.players[me].hand={TEN};G.players[o].hand=[4,4,4,5,6,7,12,13,14,21,22,23,28,28,31,31];G.players[o].melds=[];const h=G.players[a].hand;h[0]=31;G.wait.ans[a]={{type:'discard',k:31}}}})()")
            await pg.wait_for_timeout(900)
            await pg.locator('button.ab:has-text("胡")').first.click()
            await shot(pg,f'{tag}_12_double_ws',1200); await shot(pg,f'{tag}_13_double_result',5000)
            # 牌庫 / 查看桌面
            for t,n in [('牌','14_pool'),]:
                loc=pg.locator('#rp [data-act=pool]')
                if await loc.count(): await loc.first.click(); await shot(pg,f'{tag}_{n}',700); await pg.keyboard.press('Escape')
            await ctx.close()
            # S6 流局
            ctx,pg=await newgame(b,flat)
            await wait_turn(pg,0)
            await E(pg,"G.wall.splice(0,G.wall.length-LEAVE-1)")
            for _ in range(60):
                st=await E(pg,"(()=>{const w=G&&G.wait,me=mySeat();if(!w)return '';if(w.kind==='ready')return 'r';if(w.seats.includes(me)){if(w.kind==='turn'){const h=G.players[me].hand;answer({type:'discard',k:h[h.length-1]})}else answer({type:'pass'})}return ''})()")
                if st=='r': break
                await pg.wait_for_timeout(200)
            await shot(pg,f'{tag}_15_liuju',2500)
            await ctx.close()
        # UI 面板
        ctx,pg=await newgame(b,True)
        await shot(pg,'ui_01_table',300)
        acts=['menu']
        await pg.locator('#bMenu, .tb [data-act=menu], button[aria-label*=選單]').first.click(); await shot(pg,'ui_02_menu',500)
        print('menu buttons', await pg.evaluate("[...document.querySelectorAll('button')].filter(b=>b.offsetParent).map(b=>(b.id||b.className)+':'+b.textContent.trim().slice(0,8)).join(' | ')"))
        await ctx.close()
        await b.close()
    hp.kill(); print('ERR', ERR)
asyncio.run(main())
