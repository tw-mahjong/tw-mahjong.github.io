# 語音與音效怎麼產生

## 喊牌語音（voice/zh-f.mp3、zh-m1.mp3、zh-m2.mp3）
- 模型：PrimeTTS v2.1（Hugging Face `quacklater/PrimeTTS`，`v21_mbistft_16k/primetts_v21_3voice.onnx`，Apache-2.0），台灣華語；sid 0＝欣然（女）、1＝安辰（男）、2＝柏文（男）。
- `phrases.py`：每一句手寫的**台灣注音＋聲調**（不靠自動轉換，避免破音字念錯）；輸出 `ids.json`。空韻（吃、四、自、十、擲、思）要加 `ㄭ`（id 87，模型有這個符號）。要新增句子就加在這裡。
- 產生方式：雲端工作環境連不到 Hugging Face，所以在使用者電腦的內建瀏覽器打開遊戲網頁，用 onnxruntime-web（jsdelivr）載入模型，`length_scale=1.12`、`noise_scale=0.45` 逐句合成，把 16kHz int16 PCM 以 base64 分段傳回。
- `build_voice.py <前綴> <輸出名>`：去頭尾靜音、音量對齊、每句間隔 0.14 秒，接成一個 mp3（40kbps），並輸出每句的 [開始秒數, 長度]，貼到 `index.html` 的 `VP_T`／`VP`。
- 台語：目前沒有可用的開源台語語音模型，台語要真人錄音。

## 第四種聲音：小晴（voice/zh-f2.mp3）
- 2026-12 換成 **Kokoro-82M v1.1-zh**（hexgrad，Apache-2.0，StyleTTS2 架構，100 位專業中文錄音員）的 `zf_001`，比原本 PrimeTTS v1 自然、不電子音。
- 檔案：Hugging Face `onnx-community/Kokoro-82M-v1.1-zh-ONNX` 的 `onnx/model.onnx`（fp32，約 340MB）＋ `voices/zf_001.bin`（float32 [510×256]，取第「音素數」列當 style）。
- 輸入：`kokoro_ids.py` 把 `phrases.py` 的台灣注音轉成 misaki zh_frontend 的格式（聲母＋韻母單字＋聲調數字，例如 胡了→`ㄏㄨ2ㄌㄜ5!`；ㄓㄔㄕㄖ空韻＝`十`、ㄗㄘㄙ空韻＝`ㄭ`；連續三聲自動變調），再用 tokenizer.json 的 vocab 轉 id，前後各補 0。
- 在瀏覽器用 onnxruntime-web 1.20.1（wasm，單執行緒）跑，輸入 input_ids(int64)、style(float32 [1,256])、speed(1.0)，輸出 24kHz，降到 16kHz 後用 `build_voice.py k1 zh-k1` 做成 sprite。
- 這個模型還有 55 女、45 男共 100 種中文聲音（zf_xxx／zm_xxx），要換別的聲音只要換 voice 檔重跑。

## 音效（sfx.mp3）
- `sfx.py`：用物理模型（衰減共振頻率＋濾波雜訊）算出打牌落桌、碰槓拍桌、牌碰牌、摸牌、亮牌、洗牌、骰子、胡牌鐘聲、輪到你、按鈕、道具（花、番茄、炸彈），每種幾個變化版本；輸出 `sfx.wav`＋`sfx_off.json`，再用 ffmpeg 轉成 64kbps mp3，位置貼到 `index.html` 的 `SFX.off`。

## 志明、家豪（voice/zh-m3.mp3、zh-m4.mp3）
- 同上 Kokoro-82M v1.1-zh，男聲 `zm_009`（志明）、`zm_014`（家豪），使用者從 6 個男聲試聽挑的；`build_voice.py k2 zh-m3`、`k3 zh-m4`。

## 2026-12-06 新增 8 句快捷語與 3 種道具音效
- `phrases.py` 加了 8 句（牌好爛喔、穩了穩了、手氣好背、你在聽什麼、別放槍喔、再來一將、大牌來了、恭喜恭喜），六種聲音都重做 sprite（新句子接在原本 72 句後面，舊句子位置不變）。PrimeTTS 的 lang 全部填 0（ZH），tone 用 `ids.json` 的 b 版本。
- `sfx.py` 加了 slap（拖鞋）、egg（雞蛋）、clink（乾杯），接在最後，舊音效位置不變。
- 改完檔案記得 `python3 tools/stamp_assets.py`。

## 2026-12-08 台詞包（voice/zh-<聲音>-q.mp3，六種聲音）
- `phrases.py` 的 `Q`：經典台詞 17 句＋賭神語錄 20 句，照逗號、問號、驚嘆號切成 74 段，每段手寫台灣注音（Full house→ㄈㄨ ㄏㄠ ㄙ、A士→ㄟ ㄙ、電話號碼逐字念）。`python3 phrases.py` 輸出 `ids_q.json`，`python3 kokoro_ids.py` 輸出 `kokoro_ph_q.json`。
- 產生：在使用者電腦的內建瀏覽器打開 tw-mahjong.github.io 任一頁，用 onnxruntime-web 1.20.1 跑模型。
  - PrimeTTS（欣然 sid0、安辰 sid1、柏文 sid2）：輸入要「插空白」（VITS add_blank：每個音素前後插 0，tone 同樣插 0），lang 全 0，noise_scale 0.45、length_scale 1.12。不插空白會快三倍。
  - Kokoro（小晴 zf_001、志明 zm_009、家豪 zm_014）：tokenizer.json 的 vocab 逐字轉 id，前後補 0，style 取 voice 檔第「音素數」列。輸出 24kHz 原樣存，降頻在本機做。內建瀏覽器的分頁在背景會被節流，Kokoro 要放在自己建的 Web Worker 裡跑（可以開兩個平行跑）。
  - 每個聲音存成 `mjq_<聲音>.pcm`（int16 串接）＋`mjq_<聲音>.json`（{sr, keys, lens}），用瀏覽器下載存到使用者的 D:\下載，再用 device_stage_files 拿回來。
- `python3 build_q.py <資料夾> <聲音> <輸出名>`：24kHz 用 resample_poly 降到 16kHz，其餘跟 build_voice.py 一樣；位置貼到 `index.html` 的 `VPQ`，順序照 `VP_Q`（＝Q 的順序）。改完跑 `python3 tools/stamp_assets.py`。
- 播放：講到台詞時才下載該聲音的台詞包（打開對話框會先下載自己的）；還沒下載好就等最多 3 秒，不先用手機語音念。
