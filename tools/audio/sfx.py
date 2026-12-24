# 麻將音效：用物理模型（多個衰減的共振頻率＋經過濾波的雜訊）預先算好，輸出成一個音效檔
# 每個效果做幾個變化版本，遊戲裡隨機挑，聽起來不會像同一聲一直重複
import json, numpy as np, scipy.signal as ss, subprocess, os
SR = 32000
rng = np.random.default_rng(7)
def t(n): return np.arange(n) / SR
def modes(freqs, decays, amps, dur, jitter=0.0):
    n = int(dur * SR); x = np.zeros(n); tt = t(n)
    for f, d, a in zip(freqs, decays, amps):
        f = f * (1 + rng.uniform(-jitter, jitter))
        x += a * np.sin(2 * np.pi * f * tt + rng.uniform(0, 6.28)) * np.exp(-tt / d)
    return x
def noise(dur, lo, hi, decay, amp=1.0, order=2):
    n = int(dur * SR); w = rng.standard_normal(n)
    b, a = ss.butter(order, [lo / (SR / 2), min(hi, SR / 2 - 100) / (SR / 2)], 'band')
    return amp * ss.lfilter(b, a, w) * np.exp(-t(n) / decay)
def lp(x, f): b, a = ss.butter(2, f / (SR / 2)); return ss.lfilter(b, a, x)
def place(at, buf, x):
    i = int(at * SR); e = min(len(buf), i + len(x)); buf[i:e] += x[:e - i]
def pad(x, pre=0.0, post=0.03): return np.concatenate([np.zeros(int(pre * SR)), x, np.zeros(int(post * SR))])

# 牌（樹脂／密胺）本身的共振：幾個 2～7 kHz 的短促頻率
def tile_ring(amp=1.0, bright=1.0, dur=0.09):
    base = rng.uniform(2300, 2800) * bright
    fr = [base, base * 1.58, base * 2.31, base * 2.97]
    return modes(fr, [0.012, 0.008, 0.005, 0.0035], [amp, amp * .6, amp * .35, amp * .2], dur, 0.04)

# 打出一張牌落在鋪了絨布的桌上：低沉的「咚」＋牌的清脆
def discard():
    d = 0.22
    thump = modes([rng.uniform(95, 130), rng.uniform(210, 260)], [0.035, 0.02], [0.9, 0.35], d)
    body = noise(d, 300, 2200, 0.012, 1.4)
    click = tile_ring(0.55, rng.uniform(.95, 1.08))
    x = np.zeros(int(d * SR)); place(0, x, thump); place(0, x, body); place(0.001, x, click)
    # 牌在桌上小小彈一下
    place(rng.uniform(.028, .04), x, tile_ring(0.12, 1.02, 0.05) + noise(0.05, 800, 4000, 0.004, .25))
    return x
# 碰／槓／胡：用力拍在桌上（更重、更多低頻），接著牌互相撞擊
def slam():
    d = 0.42
    x = np.zeros(int(d * SR))
    place(0, x, modes([rng.uniform(70, 90), rng.uniform(150, 180)], [0.07, 0.035], [1.6, .6], d))
    place(0, x, noise(d, 150, 1800, 0.02, 2.2))
    place(0.002, x, tile_ring(0.8, .92))
    for k in range(3): place(0.018 + k * rng.uniform(.012, .02), x, tile_ring(0.35 - k * .08, rng.uniform(.95, 1.1), 0.06))
    return x
# 牌碰牌：理牌、摸牌時兩張牌輕碰
def click():
    d = 0.08; x = np.zeros(int(d * SR))  # noqa
    place(0, x, tile_ring(0.5, rng.uniform(1.05, 1.2), 0.06)); place(0, x, noise(0.03, 2000, 9000, 0.002, .5))
    return x
# 摸牌：從牌牆滑出來（摩擦聲）再輕放
def draw():
    d = 0.2; x = np.zeros(int(d * SR))
    sl = noise(0.09, 900, 5000, 0.05, .25) * np.linspace(.2, 1, int(.09 * SR))
    place(0, x, sl); place(0.085, x, click() * .9)
    return x
# 三張牌排成一組（吃碰後亮牌）
def meld():
    d = 0.3; x = np.zeros(int(d * SR))
    for k in range(3): place(k * rng.uniform(.05, .065), x, click() * (1 - k * .1))
    return x
# 洗牌：很多張牌在桌上搓動、互撞
def shuffle():
    d = 1.6; x = np.zeros(int(d * SR))
    rumble = noise(d, 200, 1500, 10, .35) * (0.6 + 0.4 * np.sin(2 * np.pi * 2.2 * t(int(d * SR))) ** 2)
    rumble *= np.minimum(1, np.minimum(t(int(d * SR)) / .15, (d - t(int(d * SR))) / .35))
    place(0, x, rumble)
    for _ in range(85): place(rng.uniform(0, d - .1), x, click() * rng.uniform(.15, .55))
    return x
# 骰子：在碗裡彈跳，間隔越來越短
def dice():
    d = 0.9; x = np.zeros(int(d * SR)); at = 0.0; gap = 0.16; v = 1.0
    while at < d - 0.08 and v > 0.08:
        for die in range(3):
            hit = modes([rng.uniform(3200, 4200), rng.uniform(5500, 6800)], [0.01, 0.006], [v * .5, v * .25], 0.05, 0.05); place(0, hit, noise(0.03, 1500, 8000, 0.003, v * .5))
            place(at + die * rng.uniform(0, .02), x, hit)
        at += gap; gap *= 0.72; v *= 0.7
    place(0, x, noise(0.6, 300, 1500, 0.2, .08))
    return x
# 鐘聲：胡牌（溫暖的鐘＋和弦）、自摸
def bell(fs, d=1.6, amp=.5):
    x = np.zeros(int(d * SR))
    for i, f in enumerate(fs):
        tone = modes([f, f * 2.0, f * 2.76, f * 5.4], [0.9, 0.5, 0.3, 0.12], [1, .45, .25, .08], d - i * .09)
        place(i * .09, x, amp * tone * (1 - i * .08))
    return x
def win(): return bell([523.25, 659.25, 783.99, 1046.5], 1.8, .35)
def bigwin(): return bell([392, 523.25, 659.25, 783.99, 1046.5, 1318.5], 2.4, .32)
# 輪到你：木琴兩聲
def turn():
    d = 0.4; x = np.zeros(int(d * SR))
    for i, f in enumerate([880, 1318.5]):
        place(i * .1, x, .35 * modes([f, f * 3.93, f * 9.2], [0.12, 0.03, 0.01], [1, .3, .1], 0.28))
    return x
def tap():
    x = .5 * modes([1500, 3100], [0.012, 0.006], [1, .4], 0.05); place(0, x, noise(0.02, 1000, 5000, 0.002, .2)); return x
def flower():
    d = 0.9; x = np.zeros(int(d * SR))
    for i, f in enumerate([1568, 2093, 2637, 3136, 2637]): place(i * .07, x, .18 * modes([f, f * 2.01], [0.25, 0.1], [1, .3], .5))
    return x
def splat():
    d = 0.5; x = np.zeros(int(d * SR)); place(0, x, noise(d, 120, 2500, 0.06, 1.8)); place(0, x, modes([90], [0.05], [1.0], .2))
    for _ in range(6): place(rng.uniform(.04, .3), x, noise(.05, 600, 4000, .01, rng.uniform(.15, .4)))
    return x
def boom():
    d = 1.4; x = np.zeros(int(d * SR)); place(0, x, lp(noise(d, 30, 900, 0.35, 5.0), 500)); place(0, x, modes([48, 62], [0.3, 0.2], [1.6, 1.0], d))
    place(0, x, noise(.25, 1500, 7000, .04, .6))
    return x

def slap():   # 拖鞋：啪！（寬頻的拍擊＋低頻悶響）
    d = 0.35; x = np.zeros(int(d * SR)); place(0, x, noise(.18, 700, 7000, 0.018, 2.2)); place(0, x, modes([140, 210], [0.04, 0.03], [1.0, .5], .2))
    place(.004, x, noise(.1, 2000, 9000, 0.008, .8))
    return x
def egg():   # 雞蛋：蛋殼喀啦裂開＋蛋液啪嘰
    d = 0.6; x = np.zeros(int(d * SR))
    for i in range(5): place(i * .012 + rng.uniform(0, .004), x, noise(.02, 2500, 9000, .003, rng.uniform(.5, 1.0)))
    place(.06, x, noise(.4, 150, 2200, 0.07, 1.2)); place(.06, x, modes([120], [0.04], [.6], .15))
    for _ in range(4): place(rng.uniform(.1, .35), x, noise(.04, 500, 3000, .01, rng.uniform(.1, .25)))
    return x
def clink():   # 乾杯：兩聲玻璃杯碰撞＋氣泡
    d = 1.3; x = np.zeros(int(d * SR))
    place(0, x, modes([2350, 3810, 5620, 7400], [0.5, 0.35, 0.22, 0.12], [1, .6, .35, .2], 1.0))
    place(.11, x, .8 * modes([2480, 4010, 5900], [0.45, 0.3, 0.2], [1, .55, .3], 1.0))
    for _ in range(40): place(rng.uniform(.15, 1.15), x, modes([rng.uniform(3000, 7000)], [0.008], [rng.uniform(.03, .08)], .03))
    return x

def fire():   # 鞭炮：一連串劈哩啪啦（短促爆裂聲，間隔不規則，中間夾幾聲比較大的）
    d = 1.6; x = np.zeros(int(d * SR)); t = 0.0
    while t < 1.45:
        big = rng.random() < .15
        place(t, x, noise(.05 if big else .025, 400 if big else 900, 9000, .006 if big else .003, rng.uniform(.9, 1.2) if big else rng.uniform(.35, .7)))
        if big: place(t, x, modes([90], [0.05], [.5], .12))
        t += rng.uniform(.018, .07)
    return x
def coins():   # 紅包：一把金幣叮叮噹噹
    d = 0.9; x = np.zeros(int(d * SR))
    for i in range(7):
        f0 = rng.uniform(3200, 5200)
        place(i * .055 + rng.uniform(0, .02), x, modes([f0, f0 * 1.52, f0 * 2.1], [0.18, 0.12, 0.08], [rng.uniform(.25, .45), .2, .1], .4))
    return x

FX = {'discard': (discard, 5), 'slam': (slam, 3), 'click': (click, 4), 'draw': (draw, 3), 'meld': (meld, 2), 'shuffle': (shuffle, 1), 'dice': (dice, 2),
      'win': (win, 1), 'bigwin': (bigwin, 1), 'turn': (turn, 1), 'tap': (tap, 2), 'flower': (flower, 1), 'splat': (splat, 1), 'boom': (boom, 1), 'slap': (slap, 1), 'egg': (egg, 1), 'clink': (clink, 1), 'fire': (fire, 1), 'coins': (coins, 1)}
out, off, pos = [], {}, 0.0
GAP = 0.12
for name, (fn, n) in FX.items():
    off[name] = []
    for _ in range(n):
        x = fn(); x = x / (np.abs(x).max() + 1e-9) * (0.85 if name not in ('click', 'tap', 'turn') else 0.6)
        fade = np.ones(len(x)); m = min(len(x), int(0.01 * SR)); fade[-m:] = np.linspace(1, 0, m); x *= fade
        off[name].append([round(pos, 4), round(len(x) / SR, 4)])
        out.append(x); out.append(np.zeros(int(GAP * SR))); pos += len(x) / SR + GAP
wav = np.concatenate(out)
pcm = (np.clip(wav, -1, 1) * 32767).astype(np.int16)
import wave
with wave.open('/home/claude/voice/sfx.wav', 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
json.dump(off, open('/home/claude/voice/sfx_off.json', 'w'))
print('total', round(pos, 2), 's')
