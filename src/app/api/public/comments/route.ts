import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { hashSourceFingerprint } from "@/lib/crypto";
import { query } from "@/lib/db";
import { getClientIp, getUserAgent, verifySameOrigin } from "@/lib/request";
import { publicCommentSchema } from "@/lib/validation";

export async function POST(req: Request) {
  if (!verifySameOrigin(req, { requireHeader: true })) {
    return NextResponse.json({ error: "請求來源不被允許" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "無效的請求格式" }, { status: 400 });
  }

  const parsed = publicCommentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "留言內容不符合格式" },
      { status: 400 }
    );
  }

  if (parsed.data.website && parsed.data.website.trim().length > 0) {
    return NextResponse.json({ error: "請求異常" }, { status: 400 });
  }

  const siteRes = await query<{
    maintenance_mode: boolean;
    comments_enabled: boolean;
    comments_require_moderation: boolean;
    blocked_keywords: string[];
  }>(
    `SELECT maintenance_mode, comments_enabled, comments_require_moderation, blocked_keywords
     FROM site_settings WHERE id = 'default' LIMIT 1`
  );
  const site = siteRes.rows[0];
  if (site?.maintenance_mode || site?.comments_enabled === false) {
    return NextResponse.json(
      { error: "目前暫停留言心得功能" },
      { status: 503 }
    );
  }

  // Verify target exists and is published
  if (parsed.data.targetType === "submission") {
    const exists = await query(
      `SELECT id FROM submissions WHERE id = $1 AND status = 'published' LIMIT 1`,
      [parsed.data.targetId]
    );
    if (exists.rows.length === 0) {
      return NextResponse.json({ error: "找不到可留言的貼文" }, { status: 404 });
    }
  } else {
    const exists = await query(
      `SELECT id FROM content_cards WHERE id = $1 AND is_published = TRUE LIMIT 1`,
      [parsed.data.targetId]
    );
    if (exists.rows.length === 0) {
      return NextResponse.json({ error: "找不到可留言的卡片" }, { status: 404 });
    }
  }

  const ip = getClientIp(req);
  const ua = getUserAgent(req);
  const fingerprint = hashSourceFingerprint(ip, ua);

  const cutoff = new Date(Date.now() - 10 * 60 * 1000);
  const recentRes = await query<{ cnt: string }>(
    `SELECT COUNT(*)::text AS cnt
     FROM post_comments
     WHERE source_fingerprint = $1 AND created_at >= $2`,
    [fingerprint, cutoff]
  );
  if (Number(recentRes.rows[0]?.cnt ?? "0") >= 8) {
    return NextResponse.json(
      { error: "短時間內留言次數過多，請稍後再試" },
      { status: 429 }
    );
  }

  const keywords = Array.isArray(site?.blocked_keywords)
    ? site.blocked_keywords
    : [];
  const lower = parsed.data.content.toLowerCase();
  const hitKeyword = keywords.some(
    (kw) => typeof kw === "string" && kw.trim() && lower.includes(kw.trim().toLowerCase())
  );

  let status: "published" | "pending" | "blocked" = site?.comments_require_moderation
    ? "pending"
    : "published";
  let blockReason: string | null = null;
  if (hitKeyword) {
    status = "blocked";
    blockReason = "觸發系統安全關鍵字過濾";
  }

  const id = crypto.randomUUID();
  const inserted = await query<{
    id: string;
    target_type: string;
    target_id: string;
    author_label: string;
    content: string;
    status: string;
    created_at: string;
  }>(
    `INSERT INTO post_comments (
      id, target_type, target_id, author_label, content,
      source_fingerprint, status, block_reason
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING id, target_type, target_id, author_label, content, status, created_at`,
    [
      id,
      parsed.data.targetType,
      parsed.data.targetId,
      parsed.data.authorLabel,
      parsed.data.content,
      fingerprint,
      status,
      blockReason,
    ]
  );

  const row = inserted.rows[0];
  return NextResponse.json(
    {
      ok: true,
      pendingModeration: status === "pending",
      comment: status === "published" ? row : null,
      message:
        status === "published"
          ? "已送出留言心得"
          : "已收到你的留言，將於審核後顯示",
    },
    { status: 201 }
  );
}
