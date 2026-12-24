# 雲端裁判（Cloudflare Workers + Durable Objects）

- `room.js`：伺服器程式（每一桌一個 Durable Object：洗牌、發牌、判斷、計分、存檔，每位玩家只收到自己看得到的牌；LINE 登入驗證；主畫面捷徑配對）。
- `build.py`：把 `index.html` 裡的規則引擎原封不動接上 `room.js`，產生 `dist/worker.js`（規則只有一份，不會兩邊不一致）。
- 部署：Cloudflare 帳號裡的 Worker `mj`，Durable Object 綁定名稱 `ROOM`（類別 `Room`，SQLite）。
- 部署設定在專案根目錄的 `wrangler.jsonc`；GitHub 推上來後 Cloudflare 自動部署。
- 簽發通行證的金鑰由伺服器第一次使用時自己產生、存在伺服器上，不放在任何檔案裡。
- 正式環境沒有測試身分（`TEST_KEY` 只在本機模擬時使用）。
- 網址：https://mj.j601102001.workers.dev（玩家不會直接看到，網頁會自己連過去）。
