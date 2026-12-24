# 檢查：網頁有改，版本號 BUILD_ID 就一定要變新（不然手機不會自動更新）。用法：python3 tools/check_build_id.py <舊的 commit>
import re, subprocess, sys
base = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1].strip('0') else 'HEAD^'
r = subprocess.run(['git', 'show', base + ':index.html'], capture_output=True)
if r.returncode: r = subprocess.run(['git', 'show', 'HEAD^:index.html'], capture_output=True)
if r.returncode: print('沒有上一版可以比對，略過'); sys.exit(0)   # 歷史只有一筆
old, new = r.stdout.decode('utf8'), open('index.html', encoding='utf8').read()
bid = lambda s: re.search(r"const BUILD_ID = '(\d{14})'", s).group(1)
if old != new and bid(new) <= bid(old):
    sys.exit(f'::error file=index.html::index.html 改過但版本號沒更新（{bid(old)}）。請執行 python3 tools/release.py 再提交。')
print('版本號 OK', bid(old), '→', bid(new))
