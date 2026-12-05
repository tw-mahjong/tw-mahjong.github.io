# HANDOFF.md — 台灣十六張麻將：給下一個 AI 的接手說明

> 接手前請完整讀完這份文件。這是使用者自己的私人遊戲，所有規則與畫面決定都是使用者親自定案的，不要自行更改。
> 最後更新：2026-12-05（BUILD_ID `20261205015213`，commit `ff4e034` 之後）

---

## 1. 這是什麼

- 台灣十六張麻將網頁遊戲，**四個真人用手機透過 LINE 一起玩**。使用者和固定的一群朋友，邀請制，偶爾打。
- 網址：`https://tw-mahjong.github.io/`（正式）、`/beta/`（與正式版同步的備用頁）。
- 分享方式：LINE LIFF 連結 `https://liff.line.me/2012937827-5mfU2NHy`（beta：後面加 `/beta/`）。
- 目標：私人但專業等級（公平洗牌、看不到別人的牌、手機端無法作弊、規則正確、同步與重連可靠），**沒有任何商業功能**，全部用免費方案。

## 2. 和使用者合作的方式（很重要）

- **一律用繁體中文回覆**，使用者英文不好。說明要白話、簡短，手機上看得懂。
- **直接做完整件事再回報**，不要拆成很多階段要他一步步確認；不要問「要不要加某功能」，直接做最完整的版本。
- **改好後直接上正式站**（`index.html`），不要先只放 beta 等驗收。beta 每次跟著正式版同步。
- 使用者測一次要找齊四個人，**沒辦法逐項幫你測**。你要自己用自動測試把問題抓出來，跑完全部測試才上線。
- 回報問題要簡單：請他說「誰、大概什麼時候、發生什麼事」就好，不要叫他截圖或做很多步驟。
- 需要看他電腦畫面時，直接請求螢幕授權，不要叫他截圖。
- 驗證碼、密碼不要叫他傳給你，也不要代填；授權類按鈕（OAuth、安裝 App）要請他本人按。
- 他在意用量：能用文字和程式解決就不要截圖；不要裝用不到的外掛。

## 3. 架構

```
手機（LINE 內建瀏覽器 / Safari / Chrome）
   │  index.html（單一檔案：規則引擎＋全部畫面＋3D 牌桌）
   │  WebSocket  wss://mj.j601102001.workers.dev/ws?room=六位數房號
   ▼
Cloudflare Worker「mj」＋ Durable Object「Room」（SQLite，一桌一個 DO）
   └ 雲端裁判：洗牌、發牌、判斷吃碰槓胡、計分、存檔；每位玩家只收到自己看得到的牌
```

- **規則只有一份**：`server/build.py` 把 `index.html` 裡 `<script>` 的整段程式原封不動接上 `server/room.js`，產生 `server/dist/worker.js`。伺服器用 `M.setMode('host')`、`HEADLESS=true` 跑同一套引擎。**改 index.html 的規則或任何程式後，一定要重跑 build.py**，否則伺服器還是舊規則。
- 線上只走雲端裁判。舊的 MQTT 公開連線、電腦當麻將主機、房主手機當裁判／交接，**2026-12-05 已全部移除**，不要加回來。claude.ai 內（`window.claude`）只能單機。
- 單機模式（對電腦 新手／普通／高手、練習提示）在手機本地跑同一套引擎（`MODE='solo'`）。

### 線上協定（`srvRoom` in index.html ↔ `Room` in room.js）
- 用戶端 → 伺服器：`hello`（帶 session 或建立房間設定）、`pres`（`ans` 出牌／吃碰槓胡回答、`ready`、`leave`、`cmd` 開始）、`rec`（要完整重播）、`prop` 丟道具、`chat`、`ping`。
- 伺服器 → 用戶端：`welcome`、`peers`（裡面 `presence.st` 是**這位玩家專屬的完整牌局狀態**，別家手牌與牌牆蓋成 `/`）、`rec`、`prop`、`chat`、`idle`（閒置暫停）、`err`、`pong`。
- 每次狀態改變送一次完整狀態（平均約 1.9KB），用戶端依 `seq` 只收比自己新的（自動丟掉重複／過期）。
- 斷線處理：用戶端每 8 秒 ping；20 秒沒收到任何訊息就丟掉舊連線重連；切回畫面（visibilitychange / online / pageshow）先送 ping，2.5 秒沒回應就重連；連線卡住 9 秒放棄重試。重連後 `welcome` 時重送自己的 presence（未送達的出牌會補送）。
- 伺服器 35 秒沒收到某連線的訊息就當離線。
- 存檔：`st`（牌局約 2KB）＋重播紀錄一格一個 key `f:<局>:<第幾格>`，每步只寫新增那一格（約 4KB）。換局時刪掉上一局的格子。重啟後從存檔接回。
- 閒置：等待室／總成績 6 分鐘、牌局中 10 分鐘沒人動作 → 伺服器送 `idle` 並斷開，座位與牌局保留，按「回到房間」接回。
- 一個房間只打一將，打完不能再加入、不會自動接回，要開新房間。

## 4. 檔案地圖

| 檔案 | 內容 |
|---|---|
| `index.html` | 全部前端＋規則引擎（約 3900 行，60 萬字元）。正式版。 |
| `beta/index.html` | 與 `index.html` 完全相同的副本（每次上線一起複製）。 |
| `server/room.js` | 雲端伺服器：LINE 登入驗證、通行證、房間 DO、廣播、存檔、閒置、戰績、重播分享、主畫面捷徑配對。 |
| `server/build.py` | 產生 `server/dist/worker.js`。 |
| `server/dist/worker.js` | 自動產生，**不要手改**。Cloudflare 部署的就是這個檔。 |
| `wrangler.jsonc` | Cloudflare 設定（Worker `mj`、DO 綁定 `ROOM`、`ALLOW_ORIGINS`）。 |
| `tests/` | 自動測試（見第 6 節）。`server_harness.mjs` 在本機模擬 Cloudflare（含 `/__state`、`/__wall`、`/__restart`、`/__mute`、`/__socks` 測試用端點）。 |
| `FEATURE_AUDIT.md` | 功能稽核與變更紀錄（永久維護，改完要更新）。 |
| `faces-*.webp` | 額外 3 套牌面（雅緻／彩繪／紅漆，來自 KDE KMahjongg，GPL）。 |
| `voice/male.wav`、`ai-*.webp`、`icon-*.png`、`manifest.webmanifest` | 語音、電腦頭像、圖示、主畫面捷徑設定。 |

`index.html` 主要區段（搜尋 `/* ---------- `）：大廳、等待室、牌的工具、電腦 AI、一局的流程、牌局引擎（狀態機）、房主迴圈（`hostTick`）、同步、連線、雲端裁判（`srvRoom`）、LINE 登入、牌面圖、畫面（`render`）、聲音、重播、歷史紀錄、版面縮放（固定 1280×720 橫式）、3D 牌桌（WebGL2 自繪）。

## 5. 修改與上線流程

1. 改 `index.html`（和／或 `server/room.js`）。
2. `python3 server/build.py`（產生 worker.js）。
3. 跑全部測試（第 6 節），**全部 PASS 才上線**；修 bug 時先寫一個會失敗的測試。
4. 更新 `index.html` 裡的 `const BUILD_ID = '…'`（UTC 時間 `YYYYMMDDHHMMSS`）——停在大廳的手機看到新 BUILD_ID 會自動重新整理。改完 BUILD_ID 要再跑一次 build.py。
5. `cp index.html beta/index.html`。
6. 推到 GitHub `main`：GitHub Pages 自動更新網站；Cloudflare（Workers Builds）自動部署 `server/dist/worker.js`。到 commit 的 check-runs 確認「Workers Builds: mj」和「deploy」都成功。
7. 更新 `FEATURE_AUDIT.md` 的變更紀錄。

GitHub 存取：repo `tw-mahjong/tw-mahjong.github.io`（GitHub 組織 tw-mahjong，使用者帳號 `j601102001-gif`）。Claude 的 GitHub App 已安裝在 tw-mahjong 組織，Claude 可直接 push。若沒有推送權限，替代做法是在已登入 GitHub 的瀏覽器開 `github.com/tw-mahjong/tw-mahjong.github.io/upload/main/<資料夾>` 上傳。

## 6. 測試（需要 Node 22+、Python 3、playwright、Chrome）

| 指令 | 內容 |
|---|---|
| `node tests/run_rules.js` | 規則（吃碰槓、過水、天聽地聽、眼牌、天胡地胡、計分）＋北部／南部各 6 將電腦對打模擬＋吃碰順序 |
| `python3 tests/server_test.py` | 本機模擬 Cloudflare、四個瀏覽器實際連線：只收到自己的牌、攻擊（替人出牌、偽造分數、冒充）、斷線重連、假連線重連、換手機接回、伺服器重啟、重播、戰績、分享、聊天、牌庫順序（目前 43 項） |
| `python3 tests/idle_test.py` | 閒置暫停、回到房間、一房一將（13 項） |
| `python3 tests/member_test.py` | 好友名單與 LINE 審核（30 項） |

## 7. 使用者已定案的規則與畫面（不要改）

**玩法**
- 只能四個真人線上打：**沒有電腦代打、沒有托管、出牌沒有時間限制、吃碰槓胡從不自動略過**，斷線的人一律等他回來。四人到齊才能開始；房主只能按開始，沒有額外控制洗牌發牌的權力。
- 等待室切出 App 不會失去座位；按「離開房間」才讓位。
- 每局結束四家都按同意才開下一局；最後一局按按鈕直接進總結算，不等其他人。
- 必須 LINE 登入（顯示 LINE 名字頭像，換裝置可接回）。房間不公開，只能用房號加入。陌生 LINE 帳號要房主同意才能開房／進房（等待時可以玩單機）。
- 房間設定仿鬥陣歡樂城：底分、台數、圈數、北部／南部、封頂（每房自選）、嚦咕嚦咕、眼牌、強制胡牌、手動準備開局。
- 北部規則照使用者的商業 App：天聽／地聽、報眼牌（看得到另外三家的牌）、行牌禁制（過水、不能明槓上家的牌）。**報了眼牌就必須胡**：能自摸／能胡一律強制，不能放棄。
- 南部麻將照鬥陣歡樂城：無花 136 張，台數表 = 北部去掉花台（莊家、獨聽算），**不能選嚦咕嚦咕**（設定變灰）。
- 吃碰槓胡按鈕順序照鬥陣：能胡的人先看到按鈕；他處理完，其他人才看到碰／槓，再來才是吃（不同時顯示）。
- 吃碰槓的等待維持現狀：只有有人能碰槓胡時才暫停（使用者知道別人看得出來，決定不改）。沒人能吃碰時等 0.3 秒；自己的出牌在伺服器回覆前就先離開手牌。
- 單機有電腦（新手／普通／高手）和練習提示，這只限單機。

**畫面**
- 橫式全螢幕，仿使用者的台灣南部麻將 App（牌面大小比例約 90% 相同），真 3D（WebGL）牌桌，另有 2D 省電模式。三家的吃碰槓牌要清楚可見、不能被蓋住。
- 胡／眼／棄按鈕用鬥陣的顏色；自摸按鈕顯示「胡」。吃碰槓的小箭頭指向被吃碰的那家，吃的那張放中間，槓的第 4 張疊在上面。
- 牌河鬥陣式：每家前面一排 10 張，外排先，往中間排；黃色錐標示最新打出的牌，錐的大小都一樣。
- 每局有骰子動畫，再 4 張一組發牌動畫（要快）。莊家標誌紅色。
- 聽牌提示：可聽的出牌上有箭頭，加上聽哪些牌與剩幾張，不用文字。
- 結算畫面顯示四家的牌、台數、得分；**結算沒有重播按鈕**（重播只在整將結束後的紀錄裡）。結算後的「牌庫」照摸牌順序列出剩下的牌，標出鐵八墩。
- 牌桌上**不要**出現倍速、托管、牌庫按鈕。
- 外觀設定：每支手機可選桌布、牌背顏色、4 套牌面。可點對手頭像丟 3 種道具（送花、番茄、炸彈）。快捷語／表情／文字聊天（💬）。
- 每打出一張牌用中文語音報牌。背景音樂是固定的輕鬆鋼琴循環（使用者覺得隨機合成音樂很難聽）。聲音設定有背景音樂、震動開關。
- 首頁有雲端戰績排行；重播可分享到 LINE。
- 不要的功能（目前）：自訂規則、觀戰。

## 8. 不要做的事

- 不要加回 MQTT／手機當房主／電腦主機；不要加電腦代打或出牌倒數。
- 不要手改 `server/dist/worker.js`；不要只改 index.html 卻忘了 build.py。
- 不要把使用者的 GitHub 帳號名稱放進遊戲網址（所以用組織 tw-mahjong）。
- 不要做公開房間列表、商業功能、需要付費的服務。
- `RESET_AT`（room.js）會清掉那個時間點之前的所有牌桌，非必要不要動。

## 9. 外部服務與設定

- Cloudflare：Worker `mj`（`https://mj.j601102001.workers.dev`），Durable Object `ROOM`／類別 `Room`（SQLite），GitHub 推上來自動部署。簽發通行證的金鑰由伺服器第一次使用時自己產生並存在 DO（`config:session-key`），**不在任何檔案裡**。正式環境沒有 `TEST_KEY`（測試身分只在本機模擬）。
- LINE：Channel `2012937827`，LIFF ID `2012937827-5mfU2NHy`。伺服器用 LINE 的 verify API 驗 ID token，再發自己的一年期通行證。
- **好友名單（陌生人要房主同意）**：LINE 官方帳號（Messaging API 頻道，必須和 LIFF 登入在同一個 Provider，LINE 使用者 ID 才一樣）。Cloudflare 秘密變數 `LINE_BOT_TOKEN`（頻道存取權杖）、`LINE_BOT_SECRET`（頻道密鑰）；Webhook 網址 `https://mj.j601102001.workers.dev/line/webhook`。房主＝`wrangler.jsonc` 的 `OWNER_UID`（目前已設為使用者本人），沒設就是第一個加官方帳號好友的人。LINE 官方帳號：「牌桌守門員」（@537xjvgb，Messaging API Channel ID 2013004092，Provider Mahjong Club）。名單存在 DO `members`（第一次啟用時，戰績裡有紀錄的人自動加入）。陌生人呼叫 `/me` 或連線時記成等待並推播一次給房主（每天最多 30 則），房主在 LINE 按同意／拒絕（postback，伺服器驗 `x-line-signature`），或在遊戲大廳「好友審核」處理。金鑰沒設好時一律開放；名單服務出錯時也放行（寧可放行不要全部擋住）。
- iPhone 主畫面捷徑：開不了 LINE 登入，用 6 位數配對碼透過伺服器 `/pair` 交接身分；網址帶 `?tk=` 自動登入。

## 10. 目前狀態與後續可做

- 2026-12-05 完成：重播與牌庫錯誤修正（見 FEATURE_AUDIT.md）、假連線自動重連、伺服器增量存檔、刪除舊連線程式。全部測試通過並已上線。
- 尚未做真人四人實測新版連線；使用者會和朋友實際打。
- 可考慮（使用者尚未要求）：伺服器改用 WebSocket 休眠 API 以省免費額度（FEATURE_AUDIT D-9）；`WAIT_MS` 等舊的時間限制常數只用在單機，線上不能啟用。
