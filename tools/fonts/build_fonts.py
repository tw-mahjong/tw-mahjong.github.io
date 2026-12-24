# 自己打包字型（2026-12-20）：只留遊戲用得到的字，取代 Google Fonts（原本光大廳就要下載 39 個切片＋169KB 的字型清單）
# 字型不變：思源黑體 Noto Sans TC 500/700/900、思源宋體 Noto Serif TC 700/900（google/fonts 的可變字型取固定粗細）
# 用法：python3 tools/fonts/build_fonts.py   （需要 pip install fonttools brotli；會從 GitHub 下載原始字型）
# 畫面上加了新的中文字，要重跑這支（tests/fonts_check.py 會檢查有沒有漏字，CI 也會跑）
import os, subprocess, urllib.request, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..'); TMP = '/tmp/mjfonts'
SRC = {'Sans': 'ofl/notosanstc/NotoSansTC%5Bwght%5D.ttf', 'Serif': 'ofl/notoseriftc/NotoSerifTC%5Bwght%5D.ttf'}
OUT = [('Sans', 500), ('Sans', 700), ('Sans', 900), ('Serif', 700), ('Serif', 900)]
def charset():
    s = open(os.path.join(ROOT, 'index.html'), encoding='utf8').read() + open(os.path.join(ROOT, 'server', 'room.js'), encoding='utf8').read()
    ch = set(c for c in s if ord(c) > 127) | set(chr(i) for i in range(32, 127))
    ch |= set('，。、！？：；「」『』（）～…—─·《》【】〈〉％＋－×÷＝０１２３４５６７８９')
    return ''.join(sorted(ch))
if __name__ == '__main__':
    os.makedirs(TMP, exist_ok=True)
    open(f'{TMP}/chars.txt', 'w', encoding='utf8').write(charset())
    for fam, path in SRC.items():
        f = f'{TMP}/{fam}.ttf'
        if not os.path.exists(f): urllib.request.urlretrieve('https://raw.githubusercontent.com/google/fonts/main/' + path, f)
    for fam, w in OUT:
        inst = f'{TMP}/{fam}{w}.ttf'
        subprocess.run([sys.executable, '-m', 'fontTools.varLib.instancer', f'{TMP}/{fam}.ttf', f'wght={w}', '-q', '-o', inst], check=True)
        subprocess.run([sys.executable, '-m', 'fontTools.subset', inst, f'--text-file={TMP}/chars.txt', '--flavor=woff2', '--no-hinting', '--desubroutinize',
                        f'--output-file={os.path.join(ROOT, "fonts", f"n{fam.lower()}-{w}.woff2")}'], check=True)
    print('done', len(charset()), 'chars')
