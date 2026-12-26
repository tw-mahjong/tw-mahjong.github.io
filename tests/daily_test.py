# 每日報告入口測試：python3 tests/daily_test.py（指紋對了才傳、同編號只傳一次、一天最多 3 則）
import hashlib, http.server, json, os, sys, tempfile, threading
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from member_test import H
import subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); subprocess.run([sys.executable, os.path.join(HERE, '..', 'server', 'build.py')], check=True, stdout=subprocess.DEVNULL)
d = tempfile.mkdtemp(); srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), lambda *a: type('Q', (http.server.SimpleHTTPRequestHandler,), {'log_message': lambda *x: None})(*a, directory=d)); threading.Thread(target=srv.serve_forever, daemon=True).start()
h = H(8960 + os.getpid() % 30, {'BOT': '1', 'DAILY_BASE': f'http://127.0.0.1:{srv.server_port}/'}); bad = 0
def ck(ok, n, x=''):
    global bad; bad += not ok; print('PASS' if ok else 'FAIL', n, x)
put = lambda i, t: open(f'{d}/{i}.txt', 'w').write(hashlib.sha256(f'{i}\n{t}'.encode()).hexdigest() + '\n')
send = lambda i, t: h.req('/daily', {'id': i, 'text': t}); pushed = lambda: [x for x in h.log() if x['path'].endswith('/push')]
try:
    h.hook([{'type': 'follow', 'source': {'userId': 'Uboss'}, 'replyToken': 'r1'}])
    ck(send('20270101-a', '測試')[0] == 403, '沒有先推指紋：拒絕'); put('20270101-a', '測試'); ck(send('20270101-a', '被改過')[0] == 403, '內容被改過：拒絕'); ck(send('../x', '測試')[0] == 400, '編號格式不對：拒絕'); ck(len(pushed()) == 0, '以上都沒有傳出去')
    r = send('20270101-a', '測試'); ck(r[0] == 200 and json.loads(r[1])['ok'], '指紋對：傳到 LINE', r); p = pushed(); ck(len(p) == 1 and p[0]['body']['to'] == 'Uboss' and p[0]['body']['messages'][0]['text'] == '測試', '只傳給房主、內容一致')
    ck(json.loads(send('20270101-a', '測試')[1]).get('e') == 'dup', '同一個編號不重複傳')
    for i in 'bcd': put('20270101-' + i, i)
    a = [json.loads(send('20270101-' + i, i)[1]) for i in 'bcd']; ck([x['ok'] for x in a] == [True, True, False] and a[2]['e'] == 'cap', '一天最多 3 則', a)
finally: h.stop()
sys.exit(1 if bad else 0)
