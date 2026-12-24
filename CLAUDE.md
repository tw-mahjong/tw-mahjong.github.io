# 給 AI 的說明

回覆使用者一律用繁體中文，白話、簡短。完整的交接文件和變更紀錄是**私人文件，不放在這個公開 repo**：需要時請使用者提供 `HANDOFF.md`、`FEATURE_AUDIT.md`。
**不要把內部文件、任何人的 LINE 使用者 ID、金鑰放進這個 repo。**

## 上線流程（直接上正式站）
1. 改 `index.html`（規則＋畫面）或 `server/room.js`（伺服器）。畫面用到新的中文字：先跑 `python3 tools/fonts/build_fonts.py`。
2. `python3 tools/release.py`：指紋、版本號、`worker.js`、`beta/` 一次做完。**不要手改** `server/dist/worker.js`。
3. 跑測試（見 `tests/README.md`），全部通過才推到 `main`；推完確認「檢查」和 Cloudflare 都成功。

## 不要做的事
- 線上不要有電腦代打、托管、出牌倒數；吃碰槓胡從不自動略過。
- 改規則前先問使用者。
- 不要加公開房間列表、商業功能或付費服務；不要加回 MQTT／手機當主機。
- `RESET_AT`（room.js）會清掉所有牌桌，非必要不要動。
