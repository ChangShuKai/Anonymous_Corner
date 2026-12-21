import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getSecuritySettings } from "@/lib/auth";
import {
  generateTrackingCode,
  hashContentNormalized,
  hashSourceFingerprint,
} from "@/lib/crypto";
import { query } from "@/lib/db";
import { getClientIp, getUserAgent, verifySameOrigin } from "@/lib/request";
import { publicSubmissionSchema } from "@/lib/validation";

export async function POST(req: Request) {
  if (!verifySameOrigin(req, { requireHeader: true })) {
    return NextResponse.json({ error: "請求來源不被允許" }, { status: 403 });
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "無效的請求格式" }, { status: 400 });
  }

  const parsed = publicSubmissionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "輸入資料不符合規範" },
      { status: 400 }
    );
  }

  // Reject automated bots that fill the hidden honeypot field
  if (parsed.data.website && parsed.data.website.trim().length > 0) {
    return NextResponse.json({ error: "請求異常" }, { status: 400 });
  }

  const siteRes = await query<{
    submission_enabled: boolean;
    require_moderation: boolean;
    max_content_length: number;
    blocked_keywords: string[];
    duplicate_window_minutes: number;
    maintenance_mode: boolean;
  }>(
    `SELECT submission_enabled, require_moderation, max_content_length,
            blocked_keywords, duplicate_window_minutes, maintenance_mode
     FROM site_settings WHERE id = 'default' LIMIT 1`
  );

  const site = siteRes.rows[0];
  if (site?.maintenance_mode || site?.submission_enabled === false) {
    return NextResponse.json(
      { error: "目前暫停接收匿名投稿，請稍後再試" },
      { status: 503 }
    );
  }

  const maxLen = site?.max_content_length ?? 1000;
  if (parsed.data.content.length > maxLen) {
    return NextResponse.json(
      { error: `投稿內容不可超過 ${maxLen} 字` },
      { status: 400 }
    );
  }

  const ip = getClientIp(req);
  const ua = getUserAgent(req);
  const fingerprint = hashSourceFingerprint(ip, ua);
  const contentHash = hashContentNormalized(parsed.data.content);
  const trackingCode = generateTrackingCode();
  const submissionId = crypto.randomUUID();

  const sec = await getSecuritySettings();
  const rateWindowCutoff = new Date(Date.now() - 10 * 60 * 1000);
  const recentFromSource = await query<{ cnt: string }>(
    `SELECT COUNT(*)::text AS cnt
     FROM submissions
     WHERE source_fingerprint = $1 AND created_at >= $2`,
    [fingerprint, rateWindowCutoff]
  );
  const sourceCount10m = Number(recentFromSource.rows[0]?.cnt ?? "0");

  let status:
    | "pending_reply"
    | "queued"
    | "published"
    | "blocked"
    | "duplicate" = site?.require_moderation === false ? "published" : "pending_reply";
  let blockReason: string | null = null;
  let rateLimited = false;

  if (sourceCount10m >= sec.submission_rate_limit_per_10m) {
    status = "blocked";
    blockReason = "短時間內相同來源送出過多投稿（自動防洗版攔截）";
    rateLimited = true;
  } else {
    const keywords = Array.isArray(site?.blocked_keywords)
      ? site.blocked_keywords
      : [];
    const lowerContent = parsed.data.content.toLowerCase();
    const matchedKeyword = keywords.find(
      (kw) => typeof kw === "string" && kw.trim() && lowerContent.includes(kw.trim().toLowerCase())
    );

    if (matchedKeyword) {
      status = "blocked";
      blockReason = "觸發系統安全關鍵字過濾規則";
    } else {
      const dupWindow = new Date(
        Date.now() - (site?.duplicate_window_minutes ?? 30) * 60 * 1000
      );
      const dupCheck = await query<{ id: string }>(
        `SELECT id FROM submissions
         WHERE (content_hash = $1 OR (source_fingerprint = $2 AND created_at >= $3))
           AND created_at >= $3
         LIMIT 1`,
        [contentHash, fingerprint, dupWindow]
      );
      if (dupCheck.rows.length > 0) {
        status = "duplicate";
        blockReason = "偵測到短時間內重複內容或相同來源連續投稿";
      }
    }
  }

  const nextCardRes = await query<{ next_num: number }>(
    `SELECT COALESCE(MAX(card_number), 0) + 1 AS next_num FROM submissions`
  );
  const cardNumber = Number(nextCardRes.rows[0]?.next_num ?? 1);

  await query(
    `INSERT INTO submissions (
      id, tracking_code, nickname, category, content, content_hash,
      source_fingerprint, status, block_reason, image_url, card_number, published_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
    [
      submissionId,
      trackingCode,
      parsed.data.nickname,
      parsed.data.category,
      parsed.data.content,
      contentHash,
      fingerprint,
      status,
      blockReason,
      parsed.data.imageUrl || null,
      cardNumber,
      status === "published" ? new Date() : null,
    ]
  );

  if (rateLimited) {
    return NextResponse.json(
      { error: "送出過於頻繁，請稍候幾分鐘再試" },
      { status: 429 }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      message: "已收到你的匿名投稿，感謝你的分享。",
    },
    { status: 201 }
  );
}
