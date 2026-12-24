# 上線前執行：在 index.html 裡的語音、音效、牌面圖網址後面加上內容指紋（?v=…）。
# 檔案內容變了網址就跟著變，手機的離線快取（sw.js）才能放心一直用舊檔、又不會用錯版本。
import hashlib, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
FILES = ['sfx.mp3', 'voice/zh-f.mp3', 'voice/zh-f2.mp3', 'voice/zh-m1.mp3', 'voice/zh-m2.mp3', 'voice/zh-m3.mp3', 'voice/zh-m4.mp3',
         'voice/zh-f-q.mp3', 'voice/zh-f2-q.mp3', 'voice/zh-m1-q.mp3', 'voice/zh-m2-q.mp3', 'voice/zh-m3-q.mp3', 'voice/zh-m4-q.mp3',
         'fonts/nsans-500.woff2', 'fonts/nsans-700.woff2', 'fonts/nsans-900.woff2', 'fonts/nserif-700.woff2', 'fonts/nserif-900.woff2',
         'faces-color.webp', 'faces-elegant.webp', 'faces-lacquer.webp', 'faces-photo.js']
p = os.path.join(ROOT, 'index.html'); s = open(p, encoding='utf8').read(); n = 0
for f in FILES:
    h = hashlib.md5(open(os.path.join(ROOT, f), 'rb').read()).hexdigest()[:8]
    s, k = re.subn(r'/' + re.escape(f) + r'(\?v=[0-9a-f]{8})?(?=[\'")])', '/' + f + '?v=' + h, s); n += k
    if not k: sys.exit('找不到 ' + f)
open(p, 'w', encoding='utf8').write(s)
print('stamped', n)
