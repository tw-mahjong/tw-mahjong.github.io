# 把每一句的錄音整理成一個 mp3 音檔（去掉頭尾靜音、音量一致），並輸出每句的開始時間與長度
import json, glob, base64, sys, subprocess, wave, numpy as np
SR = 16000
pfx, outname = sys.argv[1], sys.argv[2]
d = {}
for f in sorted(glob.glob(f'parts/{pfx}_*.json')): d.update(json.load(open(f)))
order = json.load(open('order.json'))
assert set(order) <= set(d), set(order) - set(d)
lead = np.zeros(int(0.15 * SR), np.float32)   # 檔案開頭留白（mp3 編碼器延遲）
chunks, off, pos = [lead], [], len(lead) / SR
for k in order:
    a = np.frombuffer(base64.b64decode(d[k]), dtype=np.int16).astype(np.float32) / 32768
    env = np.convolve(np.abs(a), np.ones(160) / 160, 'same')
    nz = np.where(env > 0.01)[0]
    s, e = (max(0, nz[0] - int(.035 * SR)), min(len(a), nz[-1] + int(.06 * SR))) if len(nz) else (0, len(a))
    a = a[s:e]
    # 音量：以語音段的 RMS 對齊到同一個大小，再限制峰值
    v = a[np.abs(a) > 0.01]; rms = np.sqrt((v ** 2).mean()) if len(v) else 0.05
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
print(outname, round(pos, 1), 's', len(off), 'clips')
