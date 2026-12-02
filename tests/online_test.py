# 連線與安全測試：python3 tests/online_test.py
# 需要 playwright（pip install playwright）和 Chrome。用本機假的連線伺服器（mqmock.py），不會連到外面。
# 每一項標示：PASS 通過／FAIL 失敗／OPEN 已知問題，排在後續階段修。
import asyncio, json, os, re, sys, threading, http.server, functools, tempfile, shutil
HERE = os.path.dirname(os.path.abspath(__file__))
# 本機假的 MQTT 連線伺服器（同一個瀏覽器裡的分頁互相傳訊息）
MOCK = r"""
(()=>{
const RK='mockret';const getR=()=>{try{return JSON.parse(localStorage.getItem(RK)||'{}')}catch(e){return {}}};
const setR=(t,p)=>{const r=getR(); if(p) r[t]=p; else delete r[t]; localStorage.setItem(RK,JSON.stringify(r));};
window.mqtt={connect(url,o){const h={};const bc=new BroadcastChannel('mockmq');let pats=[];
 const c={connected:false,on(e,f){(h[e]=h[e]||[]).push(f);return c;},emit(e,...a){(h[e]||[]).forEach(f=>f(...a));},
 subscribe(p){pats.push(p.replace('+',''));const r=getR();for(const t in r) if(t.startsWith(p.replace('+',''))) setTimeout(()=>c.deliver(t,r[t],true),0);},
 deliver(t,pl,ret){if(!c.connected)return; if(pats.some(x=>t.startsWith(x))) c.emit('message',t,{toString:()=>pl},{retain:ret});},
 publish(t,pl,op){if(!c.connected)return; if(op&&op.retain) setR(t,pl); bc.postMessage({t,pl}); c.deliver(t,pl,false);},
 end(){c.connected=false;bc.close();}};
 bc.onmessage=e=>c.deliver(e.data.t,e.data.pl,false);
 addEventListener('pagehide',()=>{if(c.connected&&o.will){setR(o.will.topic,o.will.payload);bc.postMessage({t:o.will.topic,pl:o.will.payload});}});
 setTimeout(()=>{c.connected=true;c.emit('connect');},30);return c;}};
})();
"""

from playwright.async_api import async_playwright

def prepare():
    d = tempfile.mkdtemp()
    s = open(os.path.join(HERE, '..', 'index.html'), encoding='utf8').read()
    s = re.sub(r"const LIFF_ID = '[^']*';", "const LIFF_ID = '';", s)   # 測試不走 LINE 登入
    s = s.replace("function devId() { if (LINE.uid) return LINE.uid;", "function devId() { if (LINE.uid) return LINE.uid; if (window.__BY) return window.__BY;")
    s = s.replace("if (!HEADLESS) boot();", "window.__toRes=()=>{let n=0;while(G.phase!=='result'&&G.phase!=='over'&&n++<30000){if(G.wait){for(const x of G.wait.seats)if(!G.wait.ans[x])G.wait.ans[x]=aiAnswer(G.wait,x);G.wait.minAt=0;resolveWait();}else stepPhase(); if(n%7==0) commit();}busyUntil=0;commit();return G.phase;};window.__next=()=>{if(G.wait){for(const x of G.wait.seats)G.wait.ans[x]=G.wait.ans[x]||{type:'ready'};G.wait.minAt=0;resolveWait();}busyUntil=0;commit();return G.phase;};\nif (!HEADLESS) boot();")
    open(os.path.join(d, 'index.html'), 'w', encoding='utf8').write(s)
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Q, directory=d)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return d, srv, f'http://127.0.0.1:{srv.server_address[1]}/index.html'

R = []
def rec(kind, name, detail=''):
    R.append((kind, name)); print(f'{kind:4} {name}' + (f'  ({detail})' if detail else ''))

async def main():
    d, srv, URL = prepare()
    async with async_playwright() as p:
        exe = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
        b = await p.chromium.launch(executable_path=exe) if exe else await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 844, 'height': 390})
        errs = []
        async def page(by, nick):
            pg = await ctx.new_page()
            await pg.add_init_script(f"localStorage.removeItem('mj2_room');window.__BY='{by}';localStorage.setItem('mj2_nick',JSON.stringify('{nick}'));" + MOCK)
            pg.on('pageerror', lambda e: errs.append(f'{by}: {e}'))
            await pg.goto(URL); await pg.wait_for_timeout(1500); return pg
        retained = lambda pg: pg.evaluate("JSON.parse(localStorage.getItem('mockret')||'{}')")

        A = await page('uaPlayerA', '阿明')
        await A.locator('[data-act=create]').dispatch_event('click'); await A.wait_for_timeout(300)
        await A.locator('[data-act=confirm]').dispatch_event('click'); await A.wait_for_timeout(2500)
        code = (await A.locator('.wcode b').inner_text()).strip()
        rec('PASS' if re.fullmatch(r'\d{6}', code) else 'FAIL', '房號是 6 位數', code)
        B = await page('ubPlayerB', '小華'); await B.fill('#code', code); await B.locator('[data-act=join]').dispatch_event('click'); await B.wait_for_timeout(3000)
        await A.locator('[data-act=start]').dispatch_event('click'); await A.wait_for_timeout(4000)

        ret = await retained(A)
        alltxt = json.dumps(ret, ensure_ascii=False)
        lobby = {t: v for t, v in ret.items() if '/lobby/' in t and v}
        rec('PASS' if lobby and not any(code in t + v for t, v in lobby.items()) else 'FAIL', '大廳頻道看不到房號', f'{len(lobby)} 則大廳訊息')
        rec('PASS' if not any(k in json.dumps(lobby) for k in ['uaPlayerA', 'ubPlayerB']) else 'FAIL', '大廳頻道看不到玩家身分')
        rec('PASS' if not any(code in t for t in ret) else 'FAIL', '連線伺服器上的頻道名稱看不出房號')
        room = {t: v for t, v in ret.items() if '/lobby/' not in t and v}
        rec('PASS' if room and not any(code in v for v in room.values()) else 'FAIL', '牌局訊息內容不帶房號')

        st = None
        for t, v in room.items():
            o = json.loads(v)
            if o['p'].get('st'): st = o['p']['st']; topic = t
        others = [len(pl['h']) for i, pl in enumerate(st['players'])]
        rec('OPEN' if sum(1 for n in others if n) > 1 else 'PASS', '只拿得到自己的手牌（第二階段第 3 項）', f'訊息裡各家手牌張數 {others}')

        # 換一個分頁、同一個帳號：應該自動接回原座位（換手機接回）
        B2 = await page('ubPlayerB', '小華'); await B2.wait_for_timeout(5000)
        rec('PASS' if await B2.locator('#hand > *').count() >= 16 else 'FAIL', '同一個帳號換裝置會自動接回牌局')
        rec('OPEN', '冒用別人的身分可以接手座位（第二階段第 4 項）', '同上：身分目前沒有鑰匙保護')

        # 偽造狀態
        st2 = dict(st); st2['seq'] = st['seq'] + 100000; st2['S'] = dict(st['S']); st2['S']['scores'] = [99999, -33333, -33333, -33333]; st2['host'] = 'evil'
        E = await ctx.new_page(); await E.add_init_script(MOCK); await E.goto(URL); await E.wait_for_timeout(500)
        await E.evaluate("([t,pl])=>{const c=mqtt.connect('x',{});setTimeout(()=>c.publish(t,pl,{retain:true}),100)}", [topic.rsplit('/', 1)[0] + '/cEVIL', json.dumps({'by': 'evil', 'p': {'st': st2}, 't': 0})])
        await A.wait_for_timeout(2500)
        forged = '+99999' in await A.locator('.scb').all_inner_texts()
        rec('OPEN' if forged else 'PASS', '偽造的牌局狀態不會被接受（第二階段第 4 項）')
        rec('PASS' if not errs else 'FAIL', '頁面沒有程式錯誤', '; '.join(errs[:3]))
        await b.close()
    srv.shutdown(); shutil.rmtree(d, ignore_errors=True)
    f = sum(1 for k, _ in R if k == 'FAIL'); o = sum(1 for k, _ in R if k == 'OPEN')
    print(f'\n結果：通過 {sum(1 for k,_ in R if k=="PASS")}、失敗 {f}、已知待修 {o}')
    sys.exit(1 if f else 0)

asyncio.run(main())
