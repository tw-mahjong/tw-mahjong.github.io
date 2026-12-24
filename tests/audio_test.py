# 聲音檢查：python3 tests/audio_test.py
# 三種喊牌語音、音效檔都下載得到、解碼得了；每一句的位置都在檔案裡、開頭沒有切到聲音；常用句子都有預錄
import asyncio, subprocess, os, json, sys
from playwright.async_api import async_playwright
R=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
async def main():
    hp=subprocess.Popen(['node',R+'/tests/server_harness.mjs',str(9800 + os.getpid() % 90),'1'],stdout=subprocess.PIPE,text=True); hp.stdout.readline()
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
            pg=await b.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.add_init_script("window.__SRVTEST={key:'harness-test-key',uid:'au',name:'au'};")
            await pg.goto(f'http://127.0.0.1:{9800 + os.getpid() % 90}/?flat'); await pg.wait_for_timeout(1500)
            r = await pg.evaluate("""async () => { const { SND, VP, VPS, SFX, VP_T, vpLoad, sayPack, sfx, sfxLoad, audioUnlock } = __T.audio();
              audioUnlock(); ['f','f2','m1','m2','m3','m4'].forEach(vpLoad); sfxLoad();
              for (let i = 0; i < 50 && !(VPS.buf.f && VPS.buf.f2 && VPS.buf.m1 && VPS.buf.m2 && VPS.buf.m3 && VPS.buf.m4 && SFX.buf); i++) await new Promise(r => setTimeout(r, 100));
              const out = {};
              for (const id of ['f','f2','m1','m2','m3','m4']) { const B = VPS.buf[id]; if (!B) { out[id] = 'notloaded'; continue; } const last = VP[id].off[VP[id].off.length-1]; out[id] = { dur: +B.duration.toFixed(2), lastEnd: +(last[0]+last[1]).toFixed(2), sr: B.sampleRate };
                // 檢查每段開頭是不是靜音（對齊沒有偏）
                const d = B.getChannelData(0); let bad = 0; for (const [o, len] of VP[id].off) { const i0 = Math.floor(o * B.sampleRate); let pk = 0; for (let i = i0; i < i0 + B.sampleRate * .02; i++) pk = Math.max(pk, Math.abs(d[i] || 0)); if (pk > .15) bad++; } out[id].loudStart = bad; }
              out.sfx = SFX.buf ? { dur: +SFX.buf.duration.toFixed(2), names: Object.keys(SFX.off).length } : 'notloaded';
              SND.gender = 'f'; out.say = sayPack('三萬，紅中，碰，自摸', 'f'); out.sfxPlay = sfx('discard');
              out.missing = ['碰','吃','槓','胡了','自摸','補花','流局','天聽','地聽','眼牌','擲骰定莊','八仙過海','七搶一','聲音開啟','快點啦','等我一下','好牌','又放槍了','運氣真好','我要胡了喔','不好意思','謝謝大家'].filter(x => VP_T.indexOf(x) < 0);
              return out; }""")
            print(json.dumps(r, ensure_ascii=False))
            # 台詞包（賭神台詞）：六種聲音都下載、解碼得了，位置都在檔案裡；所有台詞每一段都有預錄；載好之後整句用預錄念
            q = await pg.evaluate("s => __T.ev(s)", """(async () => { const out = {}; const ids = ['f','f2','m1','m2','m3','m4'];
              ids.forEach(vpLoadQ); for (let i = 0; i < 80 && !ids.every(id => VPS.buf[id + ':q']); i++) await new Promise(r => setTimeout(r, 100));
              for (const id of ids) { const B = VPS.buf[id + ':q']; if (!B || !VPQ[id]) { out[id] = 'notloaded'; continue; } const off = VPQ[id].off; const last = off[off.length - 1];
                const d = B.getChannelData(0); let bad = 0; for (const [o] of off) { const i0 = Math.floor(o * B.sampleRate); let pk = 0; for (let i = i0; i < i0 + B.sampleRate * .02; i++) pk = Math.max(pk, Math.abs(d[i] || 0)); if (pk > .15) bad++; }
                out[id] = { n: off.length, dur: +B.duration.toFixed(2), lastEnd: +(last[0] + last[1]).toFixed(2), loudStart: bad }; }
              out.nq = VP_Q.length;
              out.miss = []; for (const t of PHRASES.slice(16)) for (const x of t.split(/[，,、。？?！!～]/).map(x => x.trim()).filter(Boolean)) if (VP_T.indexOf(x) < 0 && VP_Q.indexOf(x) < 0) out.miss.push(x);
              out.say = ids.map(id => sayPack(PHRASES[52], id)); return out; })()""")
            print(json.dumps(q, ensure_ascii=False))
            qok = all(isinstance(q[i], dict) and q[i]['n'] == q['nq'] and q[i]['lastEnd'] <= q[i]['dur'] and q[i]['loudStart'] <= 2 for i in ('f', 'f2', 'm1', 'm2', 'm3', 'm4')) and not q['miss'] and all(x is True for x in q['say'])
            if not qok: print('台詞包檢查失敗')
            ok = qok and all(isinstance(r[i], dict) and r[i]['lastEnd'] <= r[i]['dur'] and r[i]['loudStart'] <= 2 for i in ('f', 'f2', 'm1', 'm2', 'm3', 'm4')) and isinstance(r['sfx'], dict) and r['say'] and r['sfxPlay'] and not r['missing'] and not errs
            print('結果：' + ('全部通過' if ok else '失敗'), errs)
            if not ok: sys.exit(1)
            await b.close()
    finally: hp.kill()
asyncio.run(main())
