# 測試

每次修改後跑一遍，全部沒有 FAIL 才上線。

| 指令 | 內容 |
|---|---|
| `node tests/run_rules.js` | 規則（吃碰槓、過水、天聽地聽眼牌、天胡地胡、計分）＋北部／南部各 6 將電腦對打模擬＋吃碰順序 |
| `python3 tests/server_test.py` | 雲端裁判：本機模擬 Cloudflare，四個瀏覽器實際連線，檢查只收到自己的牌、攻擊、斷線重連、假連線（看起來連著其實不通）自動重連、伺服器重啟、重播 |
| `python3 tests/member_test.py` | 好友名單：陌生人登入要等房主在 LINE 按同意（假的 LINE API、簽章驗證、偽造被擋、舊朋友自動在名單、房主在遊戲裡審核） |
| `python3 tests/stress_test.py` | 四人壓力測試：模擬手機網路，自動出牌會吃碰槓；先檢查「按下去先動」的出牌、吃碰槓從未退回，再測四人同時斷線、吃碰等待中斷線、連點／重送出牌、網路忽好忽壞、同帳號兩支手機、離線 1 分鐘、伺服器重啟；每項檢查四家一致、牌局繼續 |
| `python3 tests/audio_test.py` | 三種喊牌語音、音效檔都下載得到、解碼得了，每一句位置正確、常用句子都有預錄 |
| `python3 tests/idle_test.py` | 房間閒置自動暫停（等待室、牌局中）、按「回到房間」接回、一個房間只打一將（打完不能再加入、不會自動接回） |

結果標示：PASS 通過／FAIL 失敗（不能上線）／OPEN 已知問題，排在後續階段處理。

需要：Node 22 以上、Python 3、playwright（`pip install playwright`）和 Chrome。

- `python3 tests/netlog_test.py`：連線品質紀錄（量延遲、出報告、LINE 推給房主、只有房主看得到），約 1 分鐘。
- `python3 tests/sw_test.py`：離線快取（第二次打開由快取接手、斷網也打得開、語音音效有快取、檢查新版會上網），約 20 秒。
- `python3 tests/kong_test.py`：槓牌立刻補牌（網路延遲 0.3 秒下按槓，畫面不用等伺服器就補好牌，結果和伺服器一致），約 1 分鐘。
- `python3 tests/dissolve_test.py`：房主解散房間（一般玩家離開只讓座位、房主先確認、解散後其他人回大廳、房號失效），約 30 秒。

## 外觀巡檢（改畫面後一定要跑、一定要逐張看圖）
- `python3 tests/matrix_shots.py`：5 組選項組合實際點 UI 打牌截圖（約 15 分鐘）。
- `python3 tests/state_shots.py`：強制做出罕見狀態（報聽、自摸大牌、放槍、搶槓、一炮雙響、流局）截圖。
- 教訓（2026-12-06）：只看預設設定會漏掉問題，例如雅緻／紅漆牌面的白板是空白、聽牌提示框疊在剩牌上、練習提示蓋牌。
- `python3 tests/nudge_test.py`：等待秒數＋催一下（8 項）。

- `node tests/shuffle.test.js`：洗牌均勻性（卡方檢定），run_rules.js 會一起跑，約 15 秒。
- `python3 tests/faces_test.py`：原版牌面延遲載入（2D／3D、慢網路、載好前換牌面），約 40 秒。
- `python3 tests/chat_test.py`：對話框關閉鍵（大小、位置、點旁邊關閉不會誤打牌、台詞照常送出），約 1 分鐘。
- `node tests/score.test.js`：算台驗算（另寫一套獨立的算法，隨機 4 萬把比對台數、分數，南北部分開），run_rules.js 會一起跑，約 10 秒。
- `python3 tests/help_test.py`：玩法說明南部／北部切換、開房說明、記住的封頂（三種手機尺寸），約 1 分鐘。
- `node tests/flow.test.js`：牌局流程驗算（隨機亂按，每一步用另外寫的規則核對），run_rules.js 會一起跑。上線前大檢查可用 `N=9000`。
- `node tests/device_test.mjs`：同帳號兩支手機、離開、重啟、總結算、兩家都能胡，約 30 秒。
