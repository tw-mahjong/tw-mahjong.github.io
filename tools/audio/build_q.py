# 台詞包：把瀏覽器產生的 mjq_<聲音>.pcm（int16）＋ mjq_<聲音>.json（{sr, keys, lens}）做成 voice/zh-<聲音>-q.mp3
# 處理方式跟 build_voice.py 一樣（去頭尾靜音、音量對齊、每句間隔 0.14 秒、40kbps mp3）；Kokoro 的 24kHz 先用 resample_poly 降到 16kHz
# 用法：python3 build_q.py <資料夾> <聲音> <輸出名>   順序照 phrases.py 的 Q
import json, sys, subprocess, wave, numpy as np
from scipy.signal import resample_poly
from phrases import Q
SR = 16000
src, v, outname = sys.argv[1], sys.argv[2], sys.argv[3]
meta = json.load(open(f'{src}/mjq_{v}.json')); raw = np.fromfile(f'{src}/mjq_{v}.pcm', dtype=np.int16)
assert sum(meta['lens']) == len(raw)
d, p = {}, 0
for k, n in zip(meta['keys'], meta['lens']):
    a = raw[p:p + n].astype(np.float32) / 32768; p += n
    if meta['sr'] != SR: a = resample_poly(a, SR, meta['sr']).astype(np.float32)
    d[k] = a
order = list(Q)
assert set(order) <= set(d), set(order) - set(d)
lead = np.zeros(int(0.15 * SR), np.float32)
chunks, off, pos = [lead], [], len(lead) / SR
for k in order:
    a = d[k]
    env = np.convolve(np.abs(a), np.ones(160) / 160, 'same')
    nz = np.where(env > 0.01)[0]
    s, e = (max(0, nz[0] - int(.035 * SR)), min(len(a), nz[-1] + int(.06 * SR))) if len(nz) else (0, len(a))
    a = a[s:e].copy()
    vv = a[np.abs(a) > 0.01]; rms = np.sqrt((vv ** 2).mean()) if len(vv) else 0.05
    a = a * (0.16 / max(rms, 1e-4))
    pk = np.abs(a).max()
    if pk > 0.95: a = a * (0.95 / pk)
    n = min(len(a), int(.012 * SR)); a[:n] *= np.linspace(0, 1, n); a[-n:] *= np.linspace(1, 0, n)
    off.append([round(pos, 3), round(len(a) / SR, 3)])
    chunks.append(a); g = np.zeros(int(0.14 * SR), np.float32); chunks.append(g); pos += len(a) / SR + len(g) / SR
w = np.concatenate(chunks)
pcm = (np.clip(w, -1, 1) * 32767).astype(np.int16)
with wave.open(f'{outname}.wav', 'wb') as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes(pcm.tobytes())
subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', f'{outname}.wav', '-codec:a', 'libmp3lame', '-b:a', '40k', f'{outname}.mp3'], check=True)
json.dump(off, open(f'{outname}.json', 'w'))
print(outname, round(pos, 1), 's', len(off), 'clips', [k for k, (o, l) in zip(order, off) if l < 0.25 * len(Q[k].split())])
