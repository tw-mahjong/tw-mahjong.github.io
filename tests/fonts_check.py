# 字型漏字檢查：python3 tests/fonts_check.py
# index.html、server/room.js 裡出現的每個中文字（和全形符號），自己打包的字型都要有；漏了就重跑 tools/fonts/build_fonts.py
import os, sys
from fontTools.ttLib import TTFont
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
s = open(os.path.join(R, 'index.html'), encoding='utf8').read() + open(os.path.join(R, 'server', 'room.js'), encoding='utf8').read()
need = set(c for c in s if ord(c) > 127 and not (0x1F000 <= ord(c) <= 0x1FFFF or 0x2600 <= ord(c) <= 0x27BF or 0xFE00 <= ord(c) <= 0xFE0F or ord(c) == 0x200B or ord(c) == 0x200D or 0xE000 <= ord(c) <= 0xF8FF))
bad = 0
for f in sorted(os.listdir(os.path.join(R, 'fonts'))):
    cm = TTFont(os.path.join(R, 'fonts', f)).getBestCmap(); miss = sorted(c for c in need if ord(c) not in cm)
    # 原始字型本來就沒有的字（emoji、特殊符號）不算
    if miss: print(f, '少', len(miss), '字：', ''.join(miss[:60]))
    bad += len([c for c in miss if '\u4e00' <= c <= '\u9fff' or '\u3000' <= c <= '\u30ff' or '\uff00' <= c <= '\uffef'])
print('結果：' + ('全部通過' if not bad else f'漏了 {bad} 個中文字，請執行 python3 tools/fonts/build_fonts.py'))
sys.exit(1 if bad else 0)
