# 雲端裁判驗收測試：python3 tests/server_test.py
# 先自動執行 python3 server/build.py，再用 tests/server_harness.mjs 在本機模擬 Cloudflare，
# 開四個獨立的瀏覽器（四支手機）實際連線打牌，逐項檢查驗收清單。
import asyncio, json, os, re, subprocess, sys, time, urllib.request
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
PORT = 8790 + (os.getpid() % 100)
FAST = 6
URL = f'http://127.0.0.1:{PORT}/'
R = []
def rec(ok, name, detail=''):
    k = 'PASS' if ok is True else ('FAIL' if ok is False else ok)
    R.append((k, name)); print(f'{k:4} {name}' + (f'  ({detail})' if detail else ''), flush=True)
def http(path, data=None):
    req = urllib.request.Request(URL.rstrip('/') + path, data=json.dumps(data).encode() if data is not None else None, headers={'content-type': 'application/json', 'origin': URL.rstrip('/')}, method='POST' if data is not None else 'GET')
    try:
        with urllib.request.urlopen(req, timeout=10) as r: return r.status, r.read().decode()
    except urllib.error.HTTPError as e: return e.code, e.read().decode()
def state(code): return json.loads(http('/__state?room=' + code)[1])

async def main():
    subprocess.run([sys.executable, os.path.join(HERE, '..', 'server', 'build.py')], check=True, stdout=subprocess.DEVNULL)
    hp = subprocess.Popen(['node', os.path.join(HERE, 'server_harness.mjs'), str(PORT), str(FAST)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    hp.stdout.readline()
    errs = []
    try:
        async with async_playwright() as p:
            exe = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
            b = await (p.chromium.launch(executable_path=exe) if exe else p.chromium.launch())
            P = {}
            async def player(uid, nick):
                ctx = await b.new_context(viewport={'width': 844, 'height': 390})
                await ctx.add_init_script(f"window.__SRVTEST={{key:'harness-test-key',uid:'{uid}',name:'{nick}'}};")
                pg = await ctx.new_page()
                pg.frames_in = []; pg.all_in = []   # all_in 不會清空：用來把差異更新還原成完整狀態
                def on_ws(ws):
                    def got(f, pg=pg):
                        t = f if isinstance(f, str) else f.decode() if isinstance(f, bytes) else str(f)
                        pg.frames_in.append(t); pg.all_in.append(t)
                    ws.on('framereceived', got)
                pg.on('websocket', on_ws)
                pg.on('pageerror', lambda e: errs.append(f'{nick}: {e}'))
                await pg.goto(URL + '?flat'); await pg.wait_for_timeout(1200)
                pg.ctx = ctx; pg.uid = 'T' + uid; P[uid] = pg; return pg

            A = await player('ua', '阿明')
            await A.locator('[data-act=create]').dispatch_event('click'); await A.wait_for_timeout(300)
            await A.locator('[data-act=confirm]').dispatch_event('click'); await A.wait_for_timeout(1500)
            code = (await A.locator('.wcode b').inner_text()).strip()
            rec(bool(re.fullmatch(r'\d{6}', code)), '建立房間（6 位數房號）', code)
            await A.evaluate("__T.troom().presence({cmd:{n:11,op:'addai',s:1}})"); await A.wait_for_timeout(600)
            await A.evaluate("__T.troom().presence({cmd:{n:12,op:'start',s:0}})"); await A.wait_for_timeout(600)
            st = state(code)
            rec(st['phase'] == 'lobby' and sum(1 for x in st['seats'] if x) == 1, '線上不能補電腦、不到四人不能開始')
            rec(await A.locator('[data-act=addai]').count() == 0, '等待室沒有「加電腦」按鈕')
            others = []
            for uid, nick in [('ub', '小華'), ('uc', '阿美'), ('ud', '大雄')]:
                pg = await player(uid, nick); await pg.fill('#code', code); await pg.locator('[data-act=join]').dispatch_event('click'); others.append(pg)
            await A.wait_for_timeout(2000)
            st = state(code)
            rec(sum(1 for x in st['seats'] if x and x['type'] == 'human') == 4, '四個人都入座', str([x and x['key'] for x in st['seats']]))
            B = others[0]
            # 等待室切出畫面（斷線）不會離座
            await B.ctx.set_offline(True); await A.wait_for_timeout(26000)
            st = state(code)
            rec(sum(1 for x in st['seats'] if x and x['type'] == 'human') == 4, '等待室有人斷線：座位保留', str([x and x['key'] for x in st['seats']]))
            rec('離線中' in await A.locator('.wroom').inner_text(), '其他人看得到他「離線中」')
            await B.ctx.set_offline(False); await B.evaluate("__T.troom().wake()"); await A.wait_for_timeout(2500)
            # 按「離開房間」才讓出座位；回來會再坐下
            D = others[2]
            await D.evaluate("__T.troom().presence({leave:true})"); await A.wait_for_timeout(1200)
            rec(sum(1 for x in state(code)['seats'] if x) == 3, '按離開房間：讓出座位')
            await D.goto(URL + '?flat'); await D.wait_for_timeout(1500)
            if await D.locator('#code').count(): await D.fill('#code', code); await D.locator('[data-act=join]').dispatch_event('click')
            await A.wait_for_timeout(2500)
            rec(sum(1 for x in state(code)['seats'] if x) == 4, '重新加入：再坐回來')
            # 非房主不能開始
            n_before = state(code)['phase']
            await B.evaluate("__T.troom().presence({cmd:{n:1,op:'start',s:0}})"); await B.wait_for_timeout(800)
            rec(state(code)['phase'] == 'lobby', '不是房主不能開始牌局')
            await A.locator('[data-act=start]').dispatch_event('click'); await A.wait_for_timeout(2500)
            st = state(code)
            rec(st['phase'] not in ('lobby',), '房主按開始，伺服器發牌', st['phase'])
            # 等到有人該出牌
            for _ in range(40):
                st = state(code)
                if st['wait'] and st['wait']['kind'] == 'turn': break
                await A.wait_for_timeout(300)
            pages = [A] + others
            seat_of = {pg.uid: [i for i, x in enumerate(st['seats']) if x and x['key'] == pg.uid][0] for pg in pages}

            # 每個人的喊牌聲音：A 選柏文，B 的手機要知道 A 用柏文
            await A.evaluate("__T.troom().presence({ vc: 'm2' })"); await A.wait_for_timeout(1500)
            vcB = await B.evaluate(f"(() => {{ const p = __T.troom().peers().find(x => x.by === '{A.uid}' && !x.isMe); return p && p.presence && p.presence.vc; }})()")
            vB = await B.evaluate(f"__T.audio().voiceOf({seat_of[A.uid]})")
            rec(vcB == 'm2' and vB == 'm2', '每個人的喊牌聲音：同桌的人聽到 A 出牌是 A 選的聲音（柏文）', f'{vcB} {vB}')
            await A.evaluate("__T.troom().presence({ vc: 'hack<script>' })"); await A.wait_for_timeout(800)
            vcB2 = await B.evaluate(f"(() => {{ const p = __T.troom().peers().find(x => x.by === '{A.uid}' && !x.isMe); return p && p.presence && p.presence.vc; }})()")
            rec(vcB2 == 'm2', '亂填的聲音名稱：伺服器不收', str(vcB2))
            # 驗收 1、2：每支手機收到的所有訊息裡，都沒有別人的手牌和牌牆
            def states(pg):
                # 把完整狀態（peers）和差異更新（pd）都還原成每一次的完整狀態
                cur = None; out = []
                for f in pg.all_in:
                    try: m = json.loads(f)
                    except Exception: continue
                    if m.get('t') == 'peers':
                        p0 = m['peers'][0] if m.get('peers') else None
                        cur = p0.get('presence', {}).get('st') if p0 else None
                        if cur: out.append(cur)
                    elif m.get('t') == 'pd' and cur is not None:
                        cur = json.loads(json.dumps(cur))
                        for op in m['p']:
                            path = op[0]
                            if not path: cur = op[1]; continue
                            o = cur
                            for k in path[:-1]: o = o[k]
                            if len(op) < 2: del o[path[-1]]
                            else: o[path[-1]] = op[1]
                        out.append(cur)
                return out
            def leaks(pg):
                bad = 0; n = 0
                for s in states(pg):
                    if True:
                        n += 1
                        if s.get('phase') in ('result', 'over'): continue
                        if s.get('wall', '').strip('/'): bad += 1
                        for i, pl in enumerate(s['players']):
                            if i == seat_of[pg.uid]: continue
                            if pl['h'].strip('/') and not (s['players'][seat_of[pg.uid]].get('t') == 'eye'): bad += 1
                            for m2 in pl['m']:
                                if m2[0] == 'agang' and m2[1].strip('/'): bad += 1
                        if s.get('lastDraw') and any(t is not None for i, t in enumerate(s['lastDraw']) if i != seat_of[pg.uid]): bad += 1
                        if 'code' in s: bad += 1
                return bad, n
            await A.wait_for_timeout(1500)
            for pg in pages:
                bad, n = leaks(pg)
                rec(bad == 0 and n > 0, f'{"房主" if pg is A else "玩家"} {pg.uid} 只收到自己的手牌', f'{n} 則牌局訊息，外洩 {bad} 則')
            # 互動小道具：A 丟番茄給 B，四支手機都收到
            for pg in pages: pg.frames_in.clear()
            await A.evaluate(f"__T.troom().sendProp({seat_of[others[0].uid]}, 'tomato')"); await A.wait_for_timeout(1200)
            got = sum(1 for pg in pages if any('"t":"prop"' in f and '"tomato"' in f for f in pg.frames_in))
            rec(got == 4, '丟小道具：同桌四家都收到', f'{got}/4')
            await A.evaluate(f"__T.troom().sendProp({seat_of[A.uid]}, 'bomb')"); await A.wait_for_timeout(800)
            rec(not any('"bomb"' in f for f in others[0].frames_in), '不能丟給自己')
            # 手機畫面上的自己手牌 = 伺服器上的真實手牌（等抓牌動畫播完）
            await A.wait_for_timeout(5500)
            st = state(code)
            for pg in pages[:1]:
                cnt = await pg.locator('#hand > *').count()
                rec(cnt == len(st['handsBy'][seat_of[pg.uid]]), '畫面上的手牌和伺服器一致', f'{cnt} 張')

            # 驗收 3：攻擊
            cur = st['cur']; cur_pg = [pg for pg in pages if seat_of[pg.uid] == cur][0]; non = [pg for pg in pages if seat_of[pg.uid] != cur][0]
            wid = st['wait']['id']; seq0 = st['seq']
            k = st['handsBy'][cur][0]
            await non.evaluate(f"__T.troom().presence({{ans:{{id:{wid},a:{{type:'discard',k:{k}}}}}}})"); await non.wait_for_timeout(800)
            st2 = state(code)
            rec(st2['wait'] and st2['wait']['id'] == wid and st2['handsBy'][cur] == st['handsBy'][cur], '替別人出牌：被拒絕')
            notin = [t for t in range(34) if t not in st['handsBy'][cur]][0]
            await cur_pg.evaluate(f"__T.troom().presence({{ans:{{id:{wid},a:{{type:'discard',k:{notin}}}}}}})"); await cur_pg.wait_for_timeout(800)
            st3 = state(code)
            rec(st3['wait'] and st3['wait']['id'] == wid, '打出手上沒有的牌：被拒絕')
            await non.evaluate("__T.troom().presence({st:{seq:999999,S:{scores:[99999,0,0,0]}}, cmd:{n:9,op:'addai',s:0}})"); await non.wait_for_timeout(800)
            rec(state(code)['scores'] == st['scores'], '偽造分數、偽造牌局狀態：被拒絕')
            # 冒用身分：沒有正確憑證連不進去
            res = await B.evaluate("""() => new Promise(r => { const w = new WebSocket(location.origin.replace('http','ws') + '/ws?room=' + G.code0); w.onopen = () => w.send(JSON.stringify({t:'hello', room: G.code0, session: 'eyJ1IjoiVHVhIn0.fake'})); w.onmessage = e => { r(e.data); w.close(); }; setTimeout(() => r('timeout'), 3000); })""".replace('G.code0', f"'{code}'"))
            rec('"auth"' in res, '用偽造的通行證冒充房主：被拒絕', res[:60])
            res = await B.evaluate("""() => new Promise(r => { const w = new WebSocket(location.origin.replace('http','ws') + '/ws?room=' + C); w.onopen = () => w.send(JSON.stringify({t:'hello', room: C, test:'wrong-key', uid:'ua', name:'x'})); w.onmessage = e => { r(e.data); w.close(); }; setTimeout(() => r('timeout'), 3000); })""".replace('C', f"'{code}'"))
            rec('"auth"' in res, '不知道測試金鑰也冒充不了', res[:60])
            # 不存在的房間
            res = await B.evaluate("""() => new Promise(r => { const w = new WebSocket(location.origin.replace('http','ws') + '/ws?room=123456'); w.onopen = () => w.send(JSON.stringify({t:'hello', room:'123456', test:'harness-test-key', uid:'ub', name:'x'})); w.onmessage = e => { r(e.data); w.close(); }; setTimeout(() => r('timeout'), 3000); })""")
            rec('notfound' in res, '加入不存在的房號：回報找不到', res[:60])

            # 驗收 5、6：房主斷線，其他人照常；回來後原座位、原手牌
            # 其他三家先停下（不托管），房主托管到「輪到別人出牌」為止，這時房主斷線，再讓其他三家繼續
            for pg in others: await pg.evaluate("__T.troom().presence({auto:false})")
            await A.evaluate("__T.troom().presence({auto:true})")
            for _ in range(100):
                s = state(code)
                w = s.get('wait') or {}
                if w.get('kind') == 'turn' and w.get('seats') and w['seats'][0] != seat_of[A.uid]: break
                await A.wait_for_timeout(100)
            await A.evaluate("__T.troom().presence({auto:false})"); await A.wait_for_timeout(100)
            await A.ctx.set_offline(True)
            st0 = state(code)
            for pg in others: await pg.evaluate("__T.troom().presence({auto:true})")
            t0 = time.time(); progressed = False
            while time.time() - t0 < 20:
                await B.wait_for_timeout(1000); s = state(code)
                if s['seq'] > st0['seq']: progressed = True
                if s['wait'] and s['wait']['seats'] == [seat_of[A.uid]] and s['wait']['kind'] == 'turn': break
            rec(progressed, '房主斷線：其他人的牌局照常進行', f"seq {st0['seq']} → {state(code)['seq']}" + ('' if progressed else f" 等待{state(code)['wait']} 房主座位{seat_of[A.uid]} cur{state(code)['cur']} phase{state(code)['phase']}"))
            s = state(code)
            waiting_for_A = s['wait'] and seat_of[A.uid] in s['wait']['seats']
            await A.ctx.set_offline(False); await A.evaluate("__T.troom() && __T.troom().wake()"); await A.wait_for_timeout(3000)
            s2 = state(code)
            cnt = await A.locator('#hand > *').count()
            rec(cnt == len(s2['handsBy'][seat_of[A.uid]]) and cnt > 0, '房主重新連線：回到原座位、看到自己的手牌', f'等他時卡在他的回合：{bool(waiting_for_A)}；畫面 {cnt} 張')
            # 換一支手機（新的瀏覽器）用同一個帳號：自動接回
            A2 = await player('ua', '阿明'); await A2.wait_for_timeout(3500)
            cnt2 = await A2.locator('#hand > *').count()
            rec(cnt2 == len(state(code)['handsBy'][seat_of[A.uid]]), '同一個帳號換手機：自動接回原座位', f'{cnt2} 張')
            await A2.ctx.close()
            # 假連線：連線看起來還在、其實不通。切回畫面時（wake）2.5 秒內發現並重連
            C = others[1]
            n_mute = http(f'/__mute?room={code}&uid={C.uid}')[1]
            await C.evaluate("__T.troom().wake()"); await C.wait_for_timeout(4500)
            s = state(code); cseq = await C.evaluate("__T.G() && __T.G().seq")
            live = http(f'/__socks?room={code}&uid={C.uid}')[1]
            rec(n_mute == '1' and live == '1' and cseq == s['seq'], '假連線：切回畫面時自動發現並重連', f'畫面 seq {cseq}／伺服器 {s["seq"]}，正常連線 {live}')
            # 畫面一直開著、網路默默斷掉：最多約 30 秒自己發現並重連
            n_mute = http(f'/__mute?room={code}&uid={C.uid}')[1]
            t0 = time.time(); ok = False
            while time.time() - t0 < 40:
                await C.wait_for_timeout(2000)
                s = state(code); cseq = await C.evaluate("__T.G() && __T.G().seq")
                live = http(f'/__socks?room={code}&uid={C.uid}')[1]
                if live == '1' and cseq == s['seq']: ok = True; break
            rec(n_mute == '1' and ok, '假連線：畫面開著也會自己發現並重連', f'{time.time() - t0:.0f} 秒')

            # 驗收 7：伺服器重啟，牌局不遺失
            s_before = state(code); http('/__restart?room=' + code); await A.wait_for_timeout(500)
            for pg in pages: await pg.evaluate("__T.troom() && __T.troom().wake()")
            await A.wait_for_timeout(4000)
            s_after = state(code)
            rec(s_after is not None and s_after['handsBy'] == s_before['handsBy'] or (s_after and s_after['seq'] >= s_before['seq']), '伺服器重啟：牌局從存檔接回', f"seq {s_before['seq']} → {s_after and s_after['seq']}")
            cnt = await B.locator('#hand > *').count()
            rec(cnt > 0, '重啟後玩家自動重連、畫面正常', f'{cnt} 張')

            # 打完一局：重播拿得到完整的四家牌
            for pg in pages: await pg.evaluate("__T.troom().presence({auto:true})")
            t0 = time.time()
            while time.time() - t0 < 90:
                await A.wait_for_timeout(1500); s = state(code)
                if s['phase'] in ('result', 'over') or s['hands'] > s_after['hands']: break
            await A.wait_for_timeout(2500)
            got = [f for f in B.frames_in if f.startswith('{"t":"rec"')]
            full = False
            if got:
                m = json.loads(got[-1])
                if 'd' in m:   # 差異格式：還原中間那一格
                    cur = json.loads(m['f0'])
                    for ops in m['d'][:len(m['d']) // 2]:
                        for op in ops:
                            path = op[0]
                            if not path: cur = op[1]; continue
                            o = cur
                            for k in path[:-1]: o = o[k]
                            if len(op) < 2: del o[path[-1]]
                            else: o[path[-1]] = op[1]
                    fr = cur
                else: fr = json.loads(m['fr'][len(m['fr']) // 2])
                full = sum(1 for pl in fr['players'] if pl['h'].strip('/')) == 4
            rec(full, '一局打完：重播拿到四家完整的牌', f'{len(got)} 則')
            bad, n = leaks(B)
            rec(bad == 0, '整局下來都沒有外洩', f'{n} 則訊息')
            # 戰績：打完一局後四個人都有紀錄
            stj = await B.evaluate("() => fetch('/stats', {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({test:'harness-test-key', uid:'ub', name:'x'})}).then(r => r.json())")
            lst = stj.get('list') or []
            rec(stj.get('ok') and len(lst) == 4 and all(x['h'] >= 1 for x in lst) and sum(1 for x in lst if x['me']) == 1, '戰績排行：四個人都有紀錄、標出自己', f"{len(lst)} 人")
            rec(sum(x['sc'] for x in lst) == 0, '戰績總輸贏加起來是 0', str([x['sc'] for x in lst]))
            # 戰績選日期區間：今天的加總＝全部；很久以前的區間是空的；日期格式錯就當全部
            q = lambda extra: B.evaluate("(x) => fetch('/stats', {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify(Object.assign({test:'harness-test-key', uid:'ub', name:'x'}, x))}).then(r => r.json())", extra)
            import datetime as _dt
            td = (_dt.datetime.utcnow() + _dt.timedelta(hours=8)).strftime('%Y-%m-%d')
            st_today = await q({'from': td, 'to': td})
            key = lambda L: sorted((x['n'], x['sc'], x['h'], x['w'], x['m']) for x in L)
            rec(st_today.get('ok') and key(st_today.get('list', [])) == key(lst) and st_today.get('d0') == td, '戰績：選今天的加總和全部一樣', str(st_today)[:200])
            st_old = await q({'from': '2020-01-01', 'to': '2020-01-31'})
            rec(st_old.get('ok') and st_old.get('list') == [], '戰績：沒打牌的日期區間是空的', str(st_old)[:200])
            st_bad = await q({'from': 'xx', 'to': '2020-01-31'})
            rec(st_bad.get('ok') and key(st_bad.get('list', [])) == key(lst), '戰績：日期格式不對就顯示全部', '')
            # 重播分享：存得進去、拿得回來；沒登入不能存
            shr = await B.evaluate("() => fetch('/share', {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({test:'harness-test-key', uid:'ub', name:'x', fr:['{\"a\":1}','{\"a\":2}'], label:'t'})}).then(r => r.json())")
            back = await B.evaluate(f"() => fetch('/rep?id={shr.get('id','x')}').then(r => r.json())") if shr.get('ok') else {}
            rec(shr.get('ok') and back.get('ok') and len(back.get('fr') or []) == 2, '重播分享：產生連結、朋友打開拿得到重播', shr.get('id', ''))
            bad_sh = await B.evaluate("() => fetch('/share', {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({session:'x.fake', fr:['1','2']})}).then(r => r.status)")
            rec(bad_sh == 403, '沒登入不能產生分享連結', str(bad_sh))
            # 聊天：快捷語、文字都轉播給四家
            for pg in pages: pg.frames_in.clear()
            await A.evaluate("__T.troom().sendChat('t', 0, '大家好')"); await A.wait_for_timeout(900)
            got = sum(1 for pg in pages if any('"t":"chat"' in f and '大家好' in f for f in pg.frames_in))
            rec(got == 4, '聊天文字：同桌四家都收到', f'{got}/4')

            # 結算牌庫：一局結束收到的牌牆＝伺服器真正的摸牌順序；進行中全部蓋住
            # B 的畫面上只要出現結算，就記下當時的牌牆（下一局可能很快就開始，不能等事後再看）
            await B.evaluate("window.__rw = {}; window.__rwF = () => { const G = __T.G(); if (G && G.phase === 'result' && !window.__rw[G.S.hands]) window.__rw[G.S.hands] = G.wall.slice(); }; window.__rwF(); if (!window.__rwSub) window.__rwSub = __T.troom().onPeers(() => window.__rwF())")
            for pg in pages: await pg.evaluate("__T.troom().presence({auto:true})")
            h0 = state(code)['hands']; t0 = time.time(); wl = None
            while time.time() - t0 < 120:
                await A.wait_for_timeout(60); w = json.loads(http('/__wall?room=' + code)[1])
                if w and w['phase'] == 'result' and w['hands'] >= h0: wl = w; break
            for pg in pages: await pg.evaluate("__T.troom().presence({auto:false})")
            gw = None
            await A.wait_for_timeout(1500)
            if wl:   # 從 B 實際收到的訊息（完整＋差異還原）找那一局結算時的牌牆
                for st in states(B):
                    if st.get('phase') == 'result' and st.get('S', {}).get('hands') == wl['hands'] and isinstance(st.get('wall'), str) and '/' not in st['wall']:
                        gw = [ord(c) - 48 for c in st['wall']]
            rec(bool(wl) and gw == wl['wall'] and gw != sorted(gw), '結算牌庫：收到真正的摸牌順序（不是排序過的）', f"{len(gw or [])} 張" + ('' if wl and gw == wl['wall'] else f" 畫面{(gw or [])[:6]} 伺服器{(wl or {}).get('wall', [])[:6]} 結算{(wl or {}).get('hands')} 畫面記到{await B.evaluate('Object.keys(window.__rw)')} 畫面{await B.evaluate('(() => { const G = __T.G(); return [G.phase, G.S.hands, G.seq, __T.troom().connected()]; })()')} 伺服器{[state(code)[k] for k in ('phase', 'hands', 'seq')]}"))
            bad, n = leaks(B)
            rec(bad == 0, '改牌庫後，進行中仍然沒有外洩牌牆和別家的牌', f'{n} 則訊息')
            # 重播：牌局中從選單開
            await B.locator('#bMenu').evaluate('e => e.click()'); await B.wait_for_timeout(500)
            await B.evaluate("document.querySelector('#card [data-m=\"0\"]').click()"); await B.wait_for_timeout(1200)
            ok = False
            if await B.evaluate("!!document.querySelector('#card [data-m=\"200\"]')"):
                await B.evaluate("document.querySelector('#card [data-m=\"200\"]').click()"); await B.wait_for_timeout(2500)
                r = await B.evaluate("({i: __T.UI().replay && __T.UI().replay.i, bar: document.getElementById('rbar').className})")
                ok = r['bar'] == 'open' and (r['i'] or 0) >= 1
                await B.evaluate("document.querySelector('#rbar [data-r=x]') && document.querySelector('#rbar [data-r=x]').click()"); await B.wait_for_timeout(600)
            rec(ok, '重播：牌局中從選單開，會播放、有控制列')
            # 驗收 9：用量（伺服器收到的訊息數）
            sent = sum(len(pg.frames_in) for pg in pages)
            rec('INFO', '本次測試四支手機共收到的訊息數', str(sent))
            # 重播：回到大廳後從「歷史紀錄」開（之前畫不出來）
            Cp = others[1]
            await Cp.locator('#bMenu').evaluate('e => e.click()'); await Cp.wait_for_timeout(500)
            await Cp.evaluate("document.querySelector('#card [data-m=\"3\"]').click()"); await Cp.wait_for_timeout(500)
            await Cp.evaluate("document.querySelector('#card [data-m=\"1\"]').click()"); await Cp.wait_for_timeout(2000)
            ok = False; back = False
            if await Cp.evaluate("!!document.querySelector('[data-act=replays]')"):
                await Cp.evaluate("document.querySelector('[data-act=replays]').click()"); await Cp.wait_for_timeout(1200)
                await Cp.evaluate("document.querySelector('#card [data-m=\"100\"]') && document.querySelector('#card [data-m=\"100\"]').click()"); await Cp.wait_for_timeout(1200)
                if await Cp.evaluate("!!document.querySelector('#card [data-m=\"200\"]')"):
                    await Cp.evaluate("document.querySelector('#card [data-m=\"200\"]').click()"); await Cp.wait_for_timeout(2500)
                    r = await Cp.evaluate("({i: __T.UI().replay && __T.UI().replay.i, bar: document.getElementById('rbar').className, hand: document.querySelectorAll('#hand > *').length})")
                    ok = r['bar'] == 'open' and (r['i'] or 0) >= 1 and r['hand'] > 0
                    await Cp.evaluate("document.querySelector('#rbar [data-r=x]') && document.querySelector('#rbar [data-r=x]').click()"); await Cp.wait_for_timeout(800)
                    back = await Cp.evaluate("!__T.UI().replay && document.getElementById('rbar').className === ''")
            rec(ok, '重播：大廳歷史紀錄開，會播放、有控制列、看得到牌')
            rec(back, '重播：按關閉回到紀錄／大廳')
            rec(not errs, '頁面沒有程式錯誤', '; '.join(errs[:3]))
            await b.close()
    finally:
        hp.terminate()
    f = sum(1 for k, _ in R if k == 'FAIL')
    print(f"\n結果：通過 {sum(1 for k,_ in R if k=='PASS')}、失敗 {f}")
    sys.exit(1 if f else 0)

asyncio.run(main())
