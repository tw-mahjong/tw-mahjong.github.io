# 產生雲端裁判的程式：python3 server/build.py
# 把 index.html 裡的規則引擎原封不動取出來，接上 server/room.js，輸出 server/dist/worker.js
import os, re
HERE = os.path.dirname(os.path.abspath(__file__))
html = open(os.path.join(HERE, '..', 'index.html'), encoding='utf8').read()
engine = re.search(r'<script>\n(\{[\s\S]*)</script>', html).group(1)
room = open(os.path.join(HERE, 'room.js'), encoding='utf8').read()
os.makedirs(os.path.join(HERE, 'dist'), exist_ok=True)
out = '// 自動產生，請勿直接修改：規則引擎來自 index.html，伺服器來自 server/room.js\n' + engine + '\n' + room
open(os.path.join(HERE, 'dist', 'worker.js'), 'w', encoding='utf8').write(out)
print('worker.js', len(out.encode()), 'bytes')
