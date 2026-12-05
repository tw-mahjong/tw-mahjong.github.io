# 語音與音效怎麼產生

## 喊牌語音（voice/zh-f.mp3、zh-m1.mp3、zh-m2.mp3）
- 模型：PrimeTTS v2.1（Hugging Face `quacklater/PrimeTTS`，`v21_mbistft_16k/primetts_v21_3voice.onnx`，Apache-2.0），台灣華語；sid 0＝欣然（女）、1＝安辰（男）、2＝柏文（男）。
- `phrases.py`：每一句手寫的**台灣注音＋聲調**（不靠自動轉換，避免破音字念錯）；輸出 `ids.json`。空韻（吃、四、自、十、擲、思）要加 `ㄭ`（id 87，模型有這個符號）。要新增句子就加在這裡。
- 產生方式：雲端工作環境連不到 Hugging Face，所以在使用者電腦的內建瀏覽器打開遊戲網頁，用 onnxruntime-web（jsdelivr）載入模型，`length_scale=1.12`、`noise_scale=0.45` 逐句合成，把 16kHz int16 PCM 以 base64 分段傳回。
- `build_voice.py <前綴> <輸出名>`：去頭尾靜音、音量對齊、每句間隔 0.14 秒，接成一個 mp3（40kbps），並輸出每句的 [開始秒數, 長度]，貼到 `index.html` 的 `VP_T`／`VP`。
- 台語：目前沒有可用的開源台語語音模型，台語要真人錄音。

## 第四種聲音：小晴（voice/zh-f2.mp3）
- PrimeTTS **v1**（`v1b_16k/` 的 acoustic_encoder／acoustic_decoder／vocoder.onnx，單一年輕女聲），流程 encoder → 長度展開（`scripts/synth_from_text.py` 的 `host_regulate`，已改寫成瀏覽器 JS）→ decoder → vocoder；輸入不用插空白，duration ×1.1。
- 用 `build_voice.py s3 zh-f2` 接檔後，再用 `ffmpeg -af "rubberband=pitch=1.09:formant=shifted"` 把音調調高約 1.5 個半音，跟欣然分得出來。

## 音效（sfx.mp3）
- `sfx.py`：用物理模型（衰減共振頻率＋濾波雜訊）算出打牌落桌、碰槓拍桌、牌碰牌、摸牌、亮牌、洗牌、骰子、胡牌鐘聲、輪到你、按鈕、道具（花、番茄、炸彈），每種幾個變化版本；輸出 `sfx.wav`＋`sfx_off.json`，再用 ffmpeg 轉成 64kbps mp3，位置貼到 `index.html` 的 `SFX.off`。
