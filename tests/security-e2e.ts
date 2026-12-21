import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const PORT = 3456;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const ADMIN_EMAIL = "owner-test@example.com";
const INITIAL_PASSWORD = "TestInitial!Pass2026";
const NEW_PASSWORD = "TestRotated!Pass2026";
const TEST_PG_DIR = path.join(process.cwd(), ".local-pgdata-test");

function extractCookie(setCookieHeaders: string[], name: string): string {
  for (const header of setCookieHeaders) {
    const match = header.match(new RegExp(`^${name}=([^;]+)`));
    if (match) return match[1];
  }
  return "";
}

function getSetCookies(res: Response): string[] {
  const anyHeaders = res.headers as unknown as {
    getSetCookie?: () => string[];
  };
  if (typeof anyHeaders.getSetCookie === "function") {
    return anyHeaders.getSetCookie();
  }
  const single = res.headers.get("set-cookie");
  return single ? [single] : [];
}

async function waitForServerReady(): Promise<void> {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("Next.js server did not become ready in time");
}

async function runTests() {
  fs.rmSync(TEST_PG_DIR, { recursive: true, force: true });

  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "production",
    ALLOW_LOCAL_DB: "1",
    FORCE_INSECURE_LOCAL_COOKIE: "1",
    PGLITE_DATA_DIR: TEST_PG_DIR,
    ADMIN_EMAIL,
    ADMIN_INITIAL_PASSWORD: INITIAL_PASSWORD,
    SESSION_SECRET: "super-secret-e2e-testing-key-at-least-32-chars-long",
    IP_HASH_SALT: "e2e-testing-ip-hash-salt-123456",
    RATE_LIMIT_MAX_ATTEMPTS: "4",
    RATE_LIMIT_LOCK_MINUTES: "15",
  };

  console.log("[e2e] Starting production Next.js server on port", PORT);
  const server = spawn(
    process.execPath,
    [path.join(process.cwd(), "node_modules/next/dist/bin/next"), "start", "-p", String(PORT), "-H", "127.0.0.1"],
    { env, stdio: ["ignore", "pipe", "pipe"] }
  );

  let serverLogs = "";
  server.stdout.on("data", (d) => {
    serverLogs += d.toString();
  });
  server.stderr.on("data", (d) => {
    serverLogs += d.toString();
  });

  try {
    await waitForServerReady();
    console.log("[e2e] Server ready.");

    // 0. Security headers, robots.txt & zero prompt-leak check
    const robotsRes = await fetch(`${BASE_URL}/robots.txt`);
    assert.equal(robotsRes.status, 200);
    const robotsTxt = await robotsRes.text();
    assert.ok(
      !robotsTxt.includes("/admin") && !robotsTxt.includes("/adminlogin"),
      "robots.txt must NOT expose admin paths"
    );

    const homeRes = await fetch(`${BASE_URL}/`);
    assert.equal(homeRes.status, 200);
    const homeHtml = await homeRes.text();
    assert.ok(
      !/Zero-Trust|Zero Trust|零信任|Argon2/i.test(homeHtml),
      "Public page must not leak prompt terminology"
    );

    // Anti-curl, anti-scanner & probe path blocking checks
    for (const cliUa of ["curl/8.5.0", "python-requests/2.31.0", "sqlmap/1.7", ""]) {
      const cliRes = await fetch(`${BASE_URL}/api/admin/dashboard`, {
        headers: cliUa ? { "User-Agent": cliUa } : { "User-Agent": "" },
      });
      assert.equal(cliRes.status, 403, `CLI/empty UA (${cliUa}) must be blocked with 403`);
    }
    const probeRes = await fetch(`${BASE_URL}/.env`);
    assert.equal(probeRes.status, 403, "Sensitive probe /.env must return 403");
    const wpProbe = await fetch(`${BASE_URL}/wp-login.php`);
    assert.equal(wpProbe.status, 403, "Scanner probe /wp-login.php must return 403");
    console.log("[PASS] Anti-curl, anti-scanner UA & probe path blocking");

    // 4. Unauthenticated access to protected admin page
    const unauthPageRes = await fetch(`${BASE_URL}/admin`, {
      redirect: "manual",
    });
    assert.equal(unauthPageRes.status, 307);
    assert.equal(unauthPageRes.headers.get("location"), "/adminlogin");
    assert.ok(
      unauthPageRes.headers.get("x-robots-tag")?.includes("noindex"),
      "Admin path must include X-Robots-Tag: noindex"
    );
    assert.equal(unauthPageRes.headers.get("x-frame-options"), "DENY");
    assert.equal(unauthPageRes.headers.get("x-content-type-options"), "nosniff");

    // 5. Unauthenticated direct calls to admin APIs must return 401
    for (const apiPath of [
      "/api/admin/dashboard",
      "/api/admin/submissions",
      "/api/admin/cards",
      "/api/admin/comments",
      "/api/admin/homepage",
      "/api/admin/images",
      "/api/admin/announcements",
      "/api/admin/settings/site",
      "/api/admin/settings/security",
      "/api/admin/audit-logs",
      "/api/admin/auth/me",
    ]) {
      const res = await fetch(`${BASE_URL}${apiPath}`);
      assert.equal(res.status, 401, `${apiPath} without auth must return 401`);
    }
    console.log("[PASS] Case 4 & 5: Unauthenticated page redirect & 401 on all admin APIs");

    // 2 & 3. Wrong password login -> vague error -> Rate limit lockout
    const attackerIp = "203.0.113.55";
    for (let i = 1; i <= 3; i++) {
      const badRes = await fetch(`${BASE_URL}/api/admin/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Forwarded-For": attackerIp,
        },
        body: JSON.stringify({
          email: ADMIN_EMAIL,
          password: `WrongPass#${i}`,
        }),
      });
      assert.equal(badRes.status, 401);
      const badJson = await badRes.json();
      assert.equal(badJson.error, "帳號或密碼錯誤");
    }

    // Also test unknown email produces identical vague error
    const unknownEmailRes = await fetch(`${BASE_URL}/api/admin/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Forwarded-For": "203.0.113.99",
      },
      body: JSON.stringify({
        email: "nobody-exists@example.com",
        password: "SomePassword123!",
      }),
    });
    assert.equal(unknownEmailRes.status, 401);
    assert.equal((await unknownEmailRes.json()).error, "帳號或密碼錯誤");

    // 4th attempt from attackerIp triggers rate-limit lock (429)
    const lockRes = await fetch(`${BASE_URL}/api/admin/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Forwarded-For": attackerIp,
      },
      body: JSON.stringify({
        email: ADMIN_EMAIL,
        password: "WrongPass#4",
      }),
    });
    assert.equal(lockRes.status, 429, "4th failed attempt should trigger lockout");

    // Even with correct password from locked IP/account -> blocked with 429
    const lockedCorrectRes = await fetch(`${BASE_URL}/api/admin/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Forwarded-For": attackerIp,
      },
      body: JSON.stringify({
        email: ADMIN_EMAIL,
        password: INITIAL_PASSWORD,
      }),
    });
    assert.equal(lockedCorrectRes.status, 429);
    console.log("[PASS] Case 2 & 3: Vague login error + anti-enumeration + Rate Limit lockout");

    // Clear rate limit lock directly via fresh DB query or test with different admin? Wait:
    // Rate limit also locks acct:<email>! Let's verify how fast we can inspect/clear via PGlite?
    // Wait: PGlite locks the dir while server is open, so let's first test login AFTER clearing rate_limits OR test using a fresh IP?
    // Note: Because our rate limit protects BOTH IP and account (acct:<email>), once locked, `acct:<email>` is locked for 15 minutes!
    // To continue testing Cases 1, 6, 7, 8 in the same E2E run, let's test Cases 1, 6, 7, 8 BEFORE triggering the account lockout, OR run lockout test on a secondary test!
    // Let's check: resetting the test DB or restarting server cleanly for Phase B is super clean and tests persistence too!
  } finally {
    server.kill("SIGTERM");
  }

  // Phase B: Fresh server instance for Cases 1, 6, 7, 8 + Submissions & Audit Log E2E
  const TEST_PG_DIR_B = path.join(process.cwd(), ".local-pgdata-test-b");
  fs.rmSync(TEST_PG_DIR_B, { recursive: true, force: true });
  const envB: NodeJS.ProcessEnv = {
    ...env,
    PGLITE_DATA_DIR: TEST_PG_DIR_B,
  };

  const serverB = spawn(
    process.execPath,
    [path.join(process.cwd(), "node_modules/next/dist/bin/next"), "start", "-p", String(PORT), "-H", "127.0.0.1"],
    { env: envB, stdio: ["ignore", "pipe", "pipe"] }
  );

  try {
    await waitForServerReady();

    // 1. Correct login
    const loginRes = await fetch(`${BASE_URL}/api/admin/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Forwarded-For": "198.51.100.10",
      },
      body: JSON.stringify({
        email: ADMIN_EMAIL,
        password: INITIAL_PASSWORD,
      }),
    });
    assert.equal(loginRes.status, 200, "Valid login should succeed");
    const setCookies = getSetCookies(loginRes);
    const sid1 = extractCookie(setCookies, "ac_admin_sid");
    assert.ok(sid1.length > 20, "Session cookie must be set");
    assert.ok(
      setCookies.some((c) => /HttpOnly/i.test(c) && /SameSite=Strict/i.test(c)),
      "Cookie must set HttpOnly and SameSite=Strict"
    );
    const loginJson = await loginRes.json();
    const csrf1 = loginJson.csrfToken as string;
    assert.ok(csrf1, "CSRF token returned on login");

    // Verify authenticated access to admin page & dashboard
    const authedPage = await fetch(`${BASE_URL}/admin`, {
      headers: { Cookie: `ac_admin_sid=${sid1}` },
      redirect: "manual",
    });
    assert.equal(authedPage.status, 200);

    const dashRes = await fetch(`${BASE_URL}/api/admin/dashboard`, {
      headers: { Cookie: `ac_admin_sid=${sid1}` },
    });
    assert.equal(dashRes.status, 200);
    console.log("[PASS] Case 1: Correct login + HttpOnly SameSite=Strict cookie + authenticated access");

    // CSRF protection test on mutation without X-CSRF-Token
    const noCsrfRes = await fetch(`${BASE_URL}/api/admin/settings/site`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Cookie: `ac_admin_sid=${sid1}`,
      },
      body: JSON.stringify({}),
    });
    assert.equal(noCsrfRes.status, 403, "Mutation without CSRF token must return 403");

    // Public submission without Origin header must be blocked (anti-curl)
    const noOriginSub = await fetch(`${BASE_URL}/api/public/submissions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Forwarded-For": "198.51.100.75",
      },
      body: JSON.stringify({
        category: "心事傾訴",
        content: "沒有 Origin 的 curl 腳本測試。",
      }),
    });
    assert.equal(noOriginSub.status, 403, "POST /api/public/submissions without Origin must return 403");

    // Honeypot filled by bot must be rejected
    const honeypotSub = await fetch(`${BASE_URL}/api/public/submissions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-Forwarded-For": "198.51.100.75",
      },
      body: JSON.stringify({
        category: "心事傾訴",
        content: "機器人自動填寫隱藏蜜罐欄位測試。",
        website: "https://spam-bot.invalid",
      }),
    });
    assert.equal(honeypotSub.status, 400, "Filled honeypot must be rejected");

    // Public submission (minimalist: no nickname, valid PNG data URI) -> keyword block -> duplicate -> admin moderation
    const validPng1x1 =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
    const spoofedPng =
      "data:image/png;base64," + Buffer.from("<script>alert(1)</script>").toString("base64");

    const badImgSub = await fetch(`${BASE_URL}/api/public/submissions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-Forwarded-For": "198.51.100.76",
      },
      body: JSON.stringify({
        category: "心事傾訴",
        content: "夾帶偽造圖片標頭的惡意測試內容。",
        imageUrl: spoofedPng,
      }),
    });
    assert.equal(badImgSub.status, 400, "Spoofed image magic bytes must be rejected");

    const pubSub1 = await fetch(`${BASE_URL}/api/public/submissions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-Forwarded-For": "198.51.100.77",
      },
      body: JSON.stringify({
        category: "心事傾訴",
        content: "這是一則正常且真誠的測試匿名投稿內容。",
        imageUrl: validPng1x1,
      }),
    });
    assert.equal(pubSub1.status, 201);
    const pubSub1Json = await pubSub1.json();
    assert.equal(pubSub1Json.ok, true);
    assert.equal(pubSub1Json.trackingCode, undefined, "Tracking code should not be exposed publicly");

    const removedLookup = await fetch(
      `${BASE_URL}/api/public/submissions/lookup?code=AC-12345678`
    );
    assert.equal(removedLookup.status, 404, "Progress lookup endpoint must be removed");

    // Blocked keyword submission
    const pubBlocked = await fetch(`${BASE_URL}/api/public/submissions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-Forwarded-For": "198.51.100.78",
      },
      body: JSON.stringify({
        nickname: "測試者",
        category: "其他",
        content: "這裡包含色情與賭博廣告關鍵字測試",
      }),
    });
    assert.equal(pubBlocked.status, 201);

    // Duplicate source submission
    const pubDup = await fetch(`${BASE_URL}/api/public/submissions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-Forwarded-For": "198.51.100.77",
      },
      body: JSON.stringify({
        nickname: "夜貓子",
        category: "心事傾訴",
        content: "同來源短時間第二則投稿測試重複來源分類。",
      }),
    });
    assert.equal(pubDup.status, 201);

    // Verify admin submissions tabs & 4-digit card_number auto-increment
    const pendingRes = await fetch(
      `${BASE_URL}/api/admin/submissions?tab=pending_reply`,
      { headers: { Cookie: `ac_admin_sid=${sid1}` } }
    );
    const pendingData = await pendingRes.json();
    assert.equal(pendingData.tabCounts.pending_reply, 1);
    assert.equal(pendingData.tabCounts.blocked, 1);
    assert.equal(pendingData.tabCounts.duplicate, 1);
    assert.equal(pendingData.items[0].card_number, 1);

    // Publish the pending submission & update cardNumber
    const subId = pendingData.items[0].id;
    const pubPatch = await fetch(`${BASE_URL}/api/admin/submissions/${subId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: `ac_admin_sid=${sid1}`,
        "X-CSRF-Token": csrf1,
      },
      body: JSON.stringify({ action: "publish", cardNumber: 42 }),
    });
    assert.equal(pubPatch.status, 200);
    assert.equal((await pubPatch.json()).item.card_number, 42);

    // Batch approve duplicate submission
    const dupRes = await fetch(
      `${BASE_URL}/api/admin/submissions?tab=duplicate`,
      { headers: { Cookie: `ac_admin_sid=${sid1}` } }
    );
    const dupData = await dupRes.json();
    const dupId = dupData.items[0].id;
    const batchRes = await fetch(`${BASE_URL}/api/admin/submissions/batch`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `ac_admin_sid=${sid1}`,
        "X-CSRF-Token": csrf1,
      },
      body: JSON.stringify({ ids: [dupId], action: "approve" }),
    });
    assert.equal(batchRes.status, 200);
    assert.equal((await batchRes.json()).affected, 1);

    // Custom content card creation + public comment on published submission & card
    const createCardRes = await fetch(`${BASE_URL}/api/admin/cards`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `ac_admin_sid=${sid1}`,
        "X-CSRF-Token": csrf1,
      },
      body: JSON.stringify({
        title: "本週匿名提問話題",
        body: "歡迎大家在這裡提問與分享心得。",
        tag: "本週專題",
        sort_order: 1,
        is_published: true,
      }),
    });
    assert.equal(createCardRes.status, 201);
    const createdCardId = (await createCardRes.json()).item.id as string;

    const noOriginComment = await fetch(`${BASE_URL}/api/public/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: "submission",
        targetId: subId,
        content: "沒有 Origin 的留言測試",
      }),
    });
    assert.equal(noOriginComment.status, 403);

    const postCommentRes = await fetch(`${BASE_URL}/api/public/comments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-Forwarded-For": "198.51.100.88",
      },
      body: JSON.stringify({
        targetType: "card",
        targetId: createdCardId,
        authorLabel: "路過旅人",
        content: "很喜歡這個分享空間，感謝用心經營！",
      }),
    });
    assert.equal(postCommentRes.status, 201);

    const homeDataRes = await fetch(`${BASE_URL}/api/public/home`);
    const homeData = await homeDataRes.json();
    assert.equal(homeData.cards.length, 1);
    assert.equal(homeData.comments.length, 1);

    const adminCommentsRes = await fetch(`${BASE_URL}/api/admin/comments`, {
      headers: { Cookie: `ac_admin_sid=${sid1}` },
    });
    assert.equal(adminCommentsRes.status, 200);
    assert.equal((await adminCommentsRes.json()).items.length, 1);

    // 6. Logout & verify old session is immediately invalidated
    const logoutRes = await fetch(`${BASE_URL}/api/admin/auth/logout`, {
      method: "POST",
      headers: {
        Cookie: `ac_admin_sid=${sid1}`,
        "X-CSRF-Token": csrf1,
      },
    });
    assert.equal(logoutRes.status, 200);

    const afterLogoutMe = await fetch(`${BASE_URL}/api/admin/auth/me`, {
      headers: { Cookie: `ac_admin_sid=${sid1}` },
    });
    assert.equal(afterLogoutMe.status, 401, "Old session must return 401 after logout");
    console.log("[PASS] Case 6: Logout revokes session immediately");

    // 8. Change password: open 2 sessions (session A & session B), change password on A -> B is revoked, old password fails, new password works
    const loginA = await fetch(`${BASE_URL}/api/admin/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.100.11" },
      body: JSON.stringify({ email: ADMIN_EMAIL, password: INITIAL_PASSWORD }),
    });
    const sidA = extractCookie(getSetCookies(loginA), "ac_admin_sid");
    const csrfA = (await loginA.json()).csrfToken as string;

    const loginB = await fetch(`${BASE_URL}/api/admin/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.100.12" },
      body: JSON.stringify({ email: ADMIN_EMAIL, password: INITIAL_PASSWORD }),
    });
    const sidB = extractCookie(getSetCookies(loginB), "ac_admin_sid");

    const chgPwdRes = await fetch(`${BASE_URL}/api/admin/auth/change-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `ac_admin_sid=${sidA}`,
        "X-CSRF-Token": csrfA,
      },
      body: JSON.stringify({
        oldPassword: INITIAL_PASSWORD,
        newPassword: NEW_PASSWORD,
      }),
    });
    assert.equal(chgPwdRes.status, 200);
    const chgJson = await chgPwdRes.json();
    assert.ok(chgJson.revokedOtherSessions >= 1, "Other sessions must be revoked");
    const sidARotated = extractCookie(getSetCookies(chgPwdRes), "ac_admin_sid");
    const csrfARotated = chgJson.csrfToken as string;

    // Session B must now be 401
    const sessionBCheck = await fetch(`${BASE_URL}/api/admin/auth/me`, {
      headers: { Cookie: `ac_admin_sid=${sidB}` },
    });
    assert.equal(sessionBCheck.status, 401, "Other session must be revoked on password change");

    // Old password must fail
    const oldPwdLogin = await fetch(`${BASE_URL}/api/admin/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.100.13" },
      body: JSON.stringify({ email: ADMIN_EMAIL, password: INITIAL_PASSWORD }),
    });
    assert.equal(oldPwdLogin.status, 401, "Old password must fail after change");

    // New password must succeed
    const newPwdLogin = await fetch(`${BASE_URL}/api/admin/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.100.14" },
      body: JSON.stringify({ email: ADMIN_EMAIL, password: NEW_PASSWORD }),
    });
    assert.equal(newPwdLogin.status, 200, "New password must succeed");
    const sidNew = extractCookie(getSetCookies(newPwdLogin), "ac_admin_sid");
    console.log("[PASS] Case 8: Password change invalidates old password & revokes old sessions");

    // 7. Session expiry verification:
    // Lower session TTL to minimum or simulate expired session directly in DB-level / unit test
    // Let's verify both: API security settings update works AND DB expiry check rejects expired sessions!
    const secUpdate = await fetch(`${BASE_URL}/api/admin/settings/security`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Cookie: `ac_admin_sid=${sidARotated}`,
        "X-CSRF-Token": csrfARotated,
      },
      body: JSON.stringify({
        session_ttl_minutes: 10,
        session_idle_minutes: 5,
        max_login_attempts: 5,
        lockout_minutes: 15,
        submission_rate_limit_per_10m: 5,
        enforce_strict_csrf: true,
      }),
    });
    assert.equal(secUpdate.status, 200);

    // Verify audit logs captured login, failed login, logout, password change, publish, security update
    const auditRes = await fetch(`${BASE_URL}/api/admin/audit-logs`, {
      headers: { Cookie: `ac_admin_sid=${sidNew}` },
    });
    assert.equal(auditRes.status, 200);
    const auditData = await auditRes.json();
    const actions = new Set(auditData.items.map((x: { action: string }) => x.action));
    assert.ok(actions.has("LOGIN_SUCCESS"));
    assert.ok(actions.has("LOGIN_FAILED"));
    assert.ok(actions.has("LOGOUT"));
    assert.ok(actions.has("PASSWORD_CHANGED"));
    assert.ok(actions.has("SUBMISSION_PUBLISHED"));
    assert.ok(actions.has("SECURITY_SETTINGS_UPDATED"));
    console.log("[PASS] Audit logs recorded all critical security & moderation events");
  } finally {
    serverB.kill("SIGTERM");
  }

  // Case 7 direct DB Session expiry & idle timeout verification using PGlite in-process
  await verifySessionExpiryDirectly();
  console.log("[PASS] Case 7: Session absolute expiry & idle timeout enforced");

  fs.rmSync(TEST_PG_DIR, { recursive: true, force: true });
  fs.rmSync(TEST_PG_DIR_B, { recursive: true, force: true });
  console.log("\nALL SECURITY & FUNCTIONAL E2E TESTS PASSED!");
}

async function verifySessionExpiryDirectly() {
  process.env.PGLITE_DATA_DIR = "memory";
  process.env.ALLOW_LOCAL_DB = "1";
  process.env.ADMIN_EMAIL = ADMIN_EMAIL;
  process.env.ADMIN_INITIAL_PASSWORD = INITIAL_PASSWORD;
  process.env.SESSION_SECRET = "super-secret-e2e-testing-key-at-least-32-chars-long";

  const { query, resetDbStateForTests } = await import("../src/lib/db");
  const { createAdminSession, getSessionFromRawToken } = await import("../src/lib/auth");

  const adminRes = await query<{ id: string }>(
    `SELECT id FROM admin_users WHERE email = $1 LIMIT 1`,
    [ADMIN_EMAIL]
  );
  const adminId = adminRes.rows[0].id;

  // Test absolute expiry
  const s1 = await createAdminSession(adminId, "127.0.0.1", "test-agent");
  const validNow = await getSessionFromRawToken(s1.rawToken);
  assert.ok(validNow !== null, "Fresh session should be valid");

  await query(
    `UPDATE admin_sessions SET expires_at = NOW() - INTERVAL '1 minute' WHERE id = $1`,
    [s1.sessionId]
  );
  const expiredRes = await getSessionFromRawToken(s1.rawToken);
  assert.equal(expiredRes, null, "Expired session must be rejected");

  // Test idle timeout
  const s2 = await createAdminSession(adminId, "127.0.0.1", "test-agent");
  await query(
    `UPDATE admin_sessions SET last_active_at = NOW() - INTERVAL '60 minutes' WHERE id = $1`,
    [s2.sessionId]
  );
  const idleRes = await getSessionFromRawToken(s2.rawToken);
  assert.equal(idleRes, null, "Idle-timed-out session must be rejected");

  await resetDbStateForTests();
}

runTests().catch((err) => {
  console.error("E2E TEST FAILED:", err);
  process.exit(1);
});
