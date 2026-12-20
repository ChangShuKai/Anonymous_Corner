# 匿名角落 Anonymous Corner

基於 **Next.js (App Router + TypeScript)** 與 **PostgreSQL (Vercel Neon)** 打造，以 **零信任（Zero Trust）** 最高安全標準設計的匿名投稿平台與管理後台。

---

## 安全架構亮點

- **無寫死帳密**：管理員帳號與初始密碼全數從後端環境變數讀取（`ADMIN_EMAIL`、`ADMIN_INITIAL_PASSWORD` / `ADMIN_PASSWORD_HASH`），且初始密碼僅在 `admin_users` 資料表為空時生效。
- **Argon2id 密碼雜湊 + 反帳號枚舉**：使用 Argon2id（64 MiB）儲存密碼；登入失敗一律回傳模糊訊息「帳號或密碼錯誤」，即使查無帳號也會執行等時雜湊比對。
- **PostgreSQL 持久化 Session**：Cookie 僅存隨機不透明 Token，資料庫存 HMAC-SHA256 雜湊；具備絕對過期時間、閒置逾時、登出即時撤銷、修改密碼強制撤銷其他所有 Session。
- **Cookie & 傳輸防護**：`HttpOnly`、`Secure`（正式環境）、`SameSite=Strict`，搭配嚴格 `X-CSRF-Token`、Same-Origin 驗證與安全 HTTP 標頭（CSP、`X-Frame-Options: DENY`、`X-Content-Type-Options: nosniff`、`X-Robots-Tag: noindex, nofollow`）。
- **暴力破解防護**：資料庫級別 Rate Limiting，依 IP 與帳號雙重鎖定冷卻。
- **隱藏管理入口**：不寫入 `robots.txt` 或任何公開連結，路徑由 `ADMIN_PORTAL_SLUG` 環境變數控制（預設 `/ac-ctrl-8f3b9d2a/login`）。

---

## 本機快速測試（無需外部 API 或資料庫安裝）

本機開發與測試若未設定 `POSTGRES_URL` / `DATABASE_URL`，會自動使用內嵌 PostgreSQL 引擎（PGlite）模擬完整 PostgreSQL 行為。

1. 複製環境變數範本為 `.env.local`：
   ```bash
   cp .env.example .env.local
   ```
   填入你的測試用 `ADMIN_EMAIL`、`ADMIN_INITIAL_PASSWORD`、`SESSION_SECRET`（至少 32 字元）與 `IP_HASH_SALT`。
2. 安裝依賴並啟動：
   ```bash
   npm install
   npm run dev
   ```
3. 執行自動化零信任安全實測：
   ```bash
   npm run build
   npm run test:security
   ```

---

## 快速部署到 Vercel + Neon (PostgreSQL)

1. 將此專案推送到 GitHub，並在 Vercel 匯入專案（Import Project）。
2. 在 Vercel 專案頁面 **Storage**（或 Marketplace）新增 **Neon Serverless Postgres** 整合，Vercel 會自動注入 `POSTGRES_URL` 與 `DATABASE_URL`。
3. 於 Vercel **Settings -> Environment Variables** 新增以下環境變數：
   - `ADMIN_EMAIL`：管理員登入信箱
   - `ADMIN_INITIAL_PASSWORD`：首次啟動建立管理員的初始密碼（首次成功登入後請刪除此變數）
   - `ADMIN_PORTAL_SLUG`：自訂不易被猜測的後台路徑（例如 `ac-vault-7x9k2m4p`，登入頁為 `/ac-vault-7x9k2m4p/login`）
   - `SESSION_SECRET`：32 字元以上高熵隨機字串（可用 `openssl rand -hex 32` 產生）
   - `IP_HASH_SALT`：16 字元以上隨機鹽值
4. 點擊 **Deploy**，系統會在首次連線時自動建立資料表與預設設定（亦可手動執行 `npm run db:init && npm run db:seed`）。
5. 使用設定好的 `ADMIN_EMAIL` 與初始密碼登入 `/<ADMIN_PORTAL_SLUG>/login`，完成後建議於 **安全設定** 變更密碼，並回 Vercel 移除 `ADMIN_INITIAL_PASSWORD`。
