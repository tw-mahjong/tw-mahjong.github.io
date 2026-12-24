# 上線前一次做完：python3 tools/release.py
# 1. 語音／音效／牌面／字型的網址指紋  2. 更新版本號 BUILD_ID（手機靠它發現新版）  3. 產生伺服器程式 worker.js  4. 複製到 beta
import datetime, os, re, shutil, subprocess, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
run = lambda *a: subprocess.run([sys.executable, os.path.join(ROOT, *a)], check=True)
run('tools', 'stamp_assets.py')
p = os.path.join(ROOT, 'index.html'); s = open(p, encoding='utf8').read()
new = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d%H%M%S')
s, n = re.subn(r"const BUILD_ID = '\d{14}'", f"const BUILD_ID = '{new}'", s)
if n != 1: sys.exit('找不到 BUILD_ID')
open(p, 'w', encoding='utf8').write(s)
run('server', 'build.py')
shutil.copyfile(p, os.path.join(ROOT, 'beta', 'index.html'))
print('版本', new)
