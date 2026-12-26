# 好友名單驗收測試：python3 tests/member_test.py
# 陌生人用 LINE 登入 → 伺服器用 LINE 官方帳號通知房主 → 房主在 LINE 按同意／拒絕。
# 本機模擬 Cloudflare，LINE 的 API 改送到本機記錄下來；房主按按鈕用「簽過名的假 webhook」模擬。
import asyncio, base64, hashlib, hmac, json, os, subprocess, sys, time, urllib.request
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
R = []
def rec(ok, name, detail=''):
    k = 'PASS' if ok is True else ('FAIL' if ok is False else ok)
    R.append((k, name)); print(f'{k:4} {name}' + (f'  ({detail})' if detail else ''), flush=True)

class H:
    def __init__(self, port, env):
        self.url = f'http://127.0.0.1:{port}'
        self.p = subprocess.Popen(['node', os.path.join(HERE, 'server_harness.mjs'), str(port), '1'], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env={**os.environ, **env})
        self.p.stdout.readline()
    def req(self, path, data=None, headers=None, raw=None):
        body = raw if raw is not None else (json.dumps(data).encode() if data is not None else None)
        h = {'content-type': 'application/json', 'origin': self.url, **(headers or {})}
        r = urllib.request.Request(self.url + path, data=body, headers=h, method='POST' if body is not None else 'GET')
        try:
            with urllib.request.urlopen(r, timeout=10) as x: return x.status, x.read().decode()
        except urllib.error.HTTPError as e: return e.code, e.read().decode()
    def me(self, uid, name):
        return json.loads(self.req('/me', {'test': 'harness-test-key', 'uid': uid, 'name': name})[1])
    def log(self): return json.loads(self.req('/__linelog')[1])
    def hook(self, events, secret='harness-bot-secret', sign=True):
        body = json.dumps({'events': events}).encode()
        sig = base64.b64encode(hmac.new(secret.encode(), body, hashlib.sha256).digest()).decode()
        return self.req('/line/webhook', raw=body, headers={'x-line-signature': sig} if sign else {})
    def stop(self): self.p.kill()

async def main():
    subprocess.run([sys.executable, os.path.join(HERE, '..', 'server', 'build.py')], check=True, stdout=subprocess.DEVNULL)
    base = 8890 + (os.getpid() % 50)
    errs = []

    # ---------- 1. 沒設定 LINE 官方帳號：完全開放（跟以前一樣） ----------
    h = H(base, {})
    try:
        o = h.me('za', '路人')
        rec(o.get('st') == 'open', '沒設定 LINE 通知：一律開放', str(o))
    finally: h.stop()

    # ---------- 2. 設好金鑰、還沒有房主：先不擋人；第一個加好友的人變成房主 ----------
    h = H(base + 1, {'BOT': '1'})
    try:
        # 先放一筆戰績：打過牌的舊朋友要自動進名單
        h.req('/__do?name=stats&path=/stats', {'hand': [{'uid': 'Told', 'n': '老朋友', 'p': '', 'dx': 0, 'win': 0, 'zimo': 0, 'deal': 0, 'tai': 0, 'best': ''}]})
        o = h.me('za', '路人')
        rec(o.get('st') == 'open', '還沒有房主：先不擋人', str(o))
        st, _ = h.hook([{'type': 'follow', 'source': {'userId': 'Uboss'}, 'replyToken': 'r1'}], sign=False)
        rec(st == 401, '沒有 LINE 簽章的通知：拒收', str(st))
        st, _ = h.hook([{'type': 'follow', 'source': {'userId': 'Uboss'}, 'replyToken': 'r1'}], secret='wrong')
        rec(st == 401, '簽章錯誤（偽造）：拒收', str(st))
        st, _ = h.hook([{'type': 'follow', 'source': {'userId': 'Uboss'}, 'replyToken': 'r1'}])
        lg = h.log()
        rec(st == 200 and any(x['path'] == '/v2/bot/message/reply' and '房主' in json.dumps(x['body'], ensure_ascii=False) for x in lg), '第一個加官方帳號好友的人：設為房主並回覆', str(st))
        h.hook([{'type': 'follow', 'source': {'userId': 'Ustranger'}, 'replyToken': 'r2'}])
        lg = h.log()
        rec('通知帳號' in json.dumps(lg[-1]['body'], ensure_ascii=False), '之後再加好友的人：不會變成房主')

        # 舊朋友直接可以玩
        o = h.me('old', '老朋友')
        rec(o.get('st') == 'ok', '打過牌的舊朋友：自動在名單裡', str(o))
        # 陌生人：等待＋通知房主一次
        n0 = len(h.log())
        o = h.me('nb', '小新')
        lg = h.log()
        push = [x for x in lg[n0:] if x['path'] == '/v2/bot/message/push']
        rec(o.get('st') == 'pend' and len(push) == 1 and push[0]['body']['to'] == 'Uboss' and push[0]['auth'] == 'Bearer harness-bot-token', '陌生人登入：等待中，LINE 通知房主', str(o))
        body = json.dumps(push[0]['body'], ensure_ascii=False) if push else ''
        rec('小新' in body and 'mj=ok&u=Tnb' in body and 'mj=no&u=Tnb' in body, '通知裡有名字和「同意／拒絕」按鈕')
        h.me('nb', '小新'); h.me('nb', '小新')
        rec(len([x for x in h.log() if x['path'] == '/v2/bot/message/push']) == 1, '同一個人再登入：不會重複通知')
        # 陌生人冒充房主按同意：無效
        h.hook([{'type': 'postback', 'source': {'userId': 'Ustranger'}, 'replyToken': 'r3', 'postback': {'data': 'mj=ok&u=Tnb'}}])
        rec(h.me('nb', '小新').get('st') == 'pend', '不是房主按同意：無效')
        # 房主按同意
        h.hook([{'type': 'postback', 'source': {'userId': 'Uboss'}, 'replyToken': 'r4', 'postback': {'data': 'mj=ok&u=Tnb'}}])
        rec(h.me('nb', '小新').get('st') == 'ok', '房主在 LINE 按同意：可以玩了')
        rec('已同意 小新' in json.dumps(h.log()[-1]['body'], ensure_ascii=False), '同意後 LINE 回覆「已同意」')
        # 拒絕
        h.me('nc', '阿怪')
        h.hook([{'type': 'postback', 'source': {'userId': 'Uboss'}, 'replyToken': 'r5', 'postback': {'data': 'mj=no&u=Tnc'}}])
        rec(h.me('nc', '阿怪').get('st') == 'no', '房主按拒絕：不能玩')
        n1 = len([x for x in h.log() if x['path'] == '/v2/bot/message/push'])
        h.me('nc', '阿怪')
        rec(len([x for x in h.log() if x['path'] == '/v2/bot/message/push']) == n1, '被拒絕的人再登入：不再通知')
        # 等待中、被拒絕的人看不到戰績排行（朋友的名字和頭像）
        h.me('nf', '偷看的人')
        st1, t1 = h.req('/stats', {'test': 'harness-test-key', 'uid': 'nf', 'name': '偷看的人'})
        st2, t2 = h.req('/stats', {'test': 'harness-test-key', 'uid': 'nc', 'name': '阿怪'})
        st3, t3 = h.req('/stats', {'test': 'harness-test-key', 'uid': 'old', 'name': '老朋友'})
        rec(st1 == 403 and '老朋友' not in t1, '等待中的人：看不到戰績排行', str(st1))
        rec(st2 == 403 and '老朋友' not in t2, '被拒絕的人：看不到戰績排行', str(st2))
        rec(st3 == 200 and '老朋友' in t3, '名單裡的朋友：看得到戰績排行', str(st3))
        # 非房主不能看名單
        o = json.loads(h.req('/members', {'test': 'harness-test-key', 'uid': 'nb', 'op': 'list'})[1])
        rec(not o.get('ok'), '不是房主：看不到名單')

        # 實際用瀏覽器：等待畫面、不能開房，同意後自動解除
        async with async_playwright() as p:
            exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
            b = await (p.chromium.launch(executable_path=exe) if exe else p.chromium.launch())
            ctx = await b.new_context(viewport={'width': 844, 'height': 390})
            await ctx.add_init_script("window.__SRVTEST={key:'harness-test-key',uid:'nd',name:'大胖'};")
            pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(h.url + '/?flat'); await pg.wait_for_timeout(2000)
            txt = await pg.locator('#screen').inner_text()
            dis = await pg.locator('[data-act=create]').is_disabled()
            rec('等房主同意' in txt and dis, '畫面：顯示等待房主同意、不能開房', txt[:40].replace('\n', ' '))
            # 直接用房號連線也會被伺服器擋下
            res = await pg.evaluate("""() => new Promise(r => { const w = new WebSocket(location.origin.replace('http','ws') + '/ws?room=123456'); w.onopen = () => w.send(JSON.stringify({t:'hello', room:'123456', create:{rounds:1}, test:'harness-test-key', uid:'nd', name:'大胖'})); w.onmessage = e => { r(e.data); w.close(); }; setTimeout(() => r('timeout'), 4000); })""")
            rec('pending' in res, '等待中的人直接連伺服器開房：被擋', res[:60])
            await pg.locator('[data-act=stats]').dispatch_event('click'); await pg.wait_for_timeout(1500)
            card = await pg.locator('#card').inner_text()
            rec('線上對戰開放後' in card and '老朋友' not in card, '畫面：等待中按戰績排行，看不到朋友資料')
            await pg.evaluate("document.getElementById('modal').className=''")
            h.hook([{'type': 'postback', 'source': {'userId': 'Uboss'}, 'replyToken': 'r6', 'postback': {'data': 'mj=ok&u=Tnd'}}])
            await pg.wait_for_timeout(6500)
            txt = await pg.locator('#screen').inner_text()
            dis = await pg.locator('[data-act=create]').is_disabled()
            rec('等房主同意' not in txt and not dis, '房主同意後：畫面自動解除，可以開房')
            # 被拒絕的人：大廳顯示委婉的提示、不能開房
            ctx2 = await b.new_context(viewport={'width': 844, 'height': 390})
            await ctx2.add_init_script("window.__SRVTEST={key:'harness-test-key',uid:'nc',name:'阿怪'};")
            pg2 = await ctx2.new_page(); pg2.on('pageerror', lambda e: errs.append(str(e)))
            await pg2.goto(h.url + '/?flat'); await pg2.wait_for_timeout(2000)
            txt2 = await pg2.locator('#screen').inner_text()
            rec('線上對戰暫未開放，歡迎先玩單機' in txt2 and '拒絕' not in txt2 and await pg2.locator('[data-act=create]').is_disabled(), '畫面：被拒絕的人看到委婉提示、不能開房')
            await b.close()
    finally: h.stop()

    # ---------- 3. 房主在遊戲裡審核（OWNER_UID 指定房主） ----------
    h = H(base + 2, {'BOT': '1', 'OWNER_UID': 'Tboss'})
    try:
        rec(h.me('boss', '房主').get('owner') is True, '指定的房主：登入後是房主')
        h.me('ne', '路人甲')
        o = json.loads(h.req('/members', {'test': 'harness-test-key', 'uid': 'boss', 'op': 'list'})[1])
        rec(o.get('ok') and any(x['u'] == 'Tne' and x['s'] == 'pend' for x in o['list']), '房主在遊戲裡看得到等待名單')
        async with async_playwright() as p:
            exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
            b = await (p.chromium.launch(executable_path=exe) if exe else p.chromium.launch())
            ctx = await b.new_context(viewport={'width': 844, 'height': 390})
            await ctx.add_init_script("window.__SRVTEST={key:'harness-test-key',uid:'boss',name:'房主'};")
            pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(h.url + '/?flat'); await pg.wait_for_timeout(2000)
            rec(await pg.locator('[data-act=members]').count() == 1, '房主大廳有「好友審核」按鈕')
            await pg.locator('[data-act=members]').dispatch_event('click'); await pg.wait_for_timeout(1200)
            card = await pg.locator('#card').inner_text()
            rec('路人甲' in card and '等待同意' in card, '好友審核畫面列出等待的人')
            await pg.locator('[data-mem=ok][data-u=Tne]').dispatch_event('click'); await pg.wait_for_timeout(1200)
            rec(h.me('ne', '路人甲').get('st') == 'ok', '在遊戲裡按同意：生效')
            await b.close()
            # 一般玩家沒有這個按鈕
            b = await (p.chromium.launch(executable_path=exe) if exe else p.chromium.launch())
            ctx = await b.new_context(viewport={'width': 844, 'height': 390})
            await ctx.add_init_script("window.__SRVTEST={key:'harness-test-key',uid:'ne',name:'路人甲'};")
            pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(h.url + '/?flat'); await pg.wait_for_timeout(2000)
            rec(await pg.locator('[data-act=members]').count() == 0, '一般玩家沒有「好友審核」按鈕')
            await b.close()
    finally: h.stop()

    # ---------- 4. 只放房主 ID 的指紋（OWNER_HASH） ----------
    h = H(base + 3, {'BOT': '1', 'OWNER_HASH': hashlib.sha256(b'Tboss').hexdigest()})
    try:
        h.req('/__do?name=stats&path=/stats', {'hand': [{'uid': 'Told', 'n': '老朋友', 'p': '', 'dx': 0, 'win': 0, 'zimo': 0, 'deal': 0, 'tai': 0, 'best': ''}]})
        rec(h.me('nz', '早到的陌生人').get('st') == 'pend', '指紋：房主還沒登入時，陌生人照樣要等審核')
        h.hook([{'type': 'follow', 'source': {'userId': 'Ustranger'}, 'replyToken': 'r9'}])
        rec(h.me('old', '老朋友') == {'ok': True, 'st': 'ok', 'owner': False}, '指紋：舊朋友可以玩、不是房主')
        rec(h.me('boss', '房主').get('owner') is True, '指紋：房主登入後認得出來（別人加好友搶不走）')
        n0 = len([x for x in h.log() if x['path'] == '/v2/bot/message/push'])
        h.me('ny', '新來的')
        ps = [x for x in h.log() if x['path'] == '/v2/bot/message/push']
        rec(len(ps) == n0 + 1 and ps[-1]['body']['to'] == 'boss', '指紋：陌生人登入會通知到房主')
    finally: h.stop()
    # 房主早就在名單裡（正式站的情況）：不用重新登入就認得
    h = H(base + 4, {'BOT': '1', 'OWNER_HASH': hashlib.sha256(b'Tboss').hexdigest()})
    try:
        h.req('/__do?name=stats&path=/stats', {'hand': [{'uid': 'Tboss', 'n': '房主', 'p': '', 'dx': 0, 'win': 0, 'zimo': 0, 'deal': 0, 'tai': 0, 'best': ''}]})
        h.me('nx', '路人乙')
        ps = [x for x in h.log() if x['path'] == '/v2/bot/message/push']
        rec(len(ps) == 1 and ps[0]['body']['to'] == 'boss', '指紋：房主已在名單裡，直接認得並通知')
    finally: h.stop()

    rec(not errs, '頁面沒有程式錯誤', '; '.join(errs[:3]))
    f = sum(1 for k, _ in R if k == 'FAIL'); ps = sum(1 for k, _ in R if k == 'PASS')
    print(f'\n結果：通過 {ps}、失敗 {f}')
    sys.exit(1 if f else 0)

if __name__ == "__main__": asyncio.run(main())
