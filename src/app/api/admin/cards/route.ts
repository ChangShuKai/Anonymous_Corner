import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { query } from "@/lib/db";
import { getClientIp, getUserAgent } from "@/lib/request";
import { contentCardSchema } from "@/lib/validation";

export async function GET(req: Request) {
  const auth = await requireAdminApi(req, { requireCsrf: false });
  if (!auth.ok) return auth.response;

  const res = await query(
    `SELECT * FROM content_cards ORDER BY sort_order ASC, created_at DESC LIMIT 100`
  );
  return NextResponse.json({ items: res.rows });
}

export async function POST(req: Request) {
  const auth = await requireAdminApi(req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "無效的請求格式" }, { status: 400 });
  }

  const parsed = contentCardSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "卡片資料驗證失敗" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const id = crypto.randomUUID();
  const inserted = await query(
    `INSERT INTO content_cards (
      id, title, body, tag, image_url, link_label, link_url,
      sort_order, is_published, created_by
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    RETURNING *`,
    [
      id,
      d.title,
      d.body,
      d.tag,
      d.image_url || null,
      d.link_label,
      d.link_url,
      d.sort_order,
      d.is_published,
      auth.context.admin.email,
    ]
  );

  await recordAuditLog({
    actorEmail: auth.context.admin.email,
    actorId: auth.context.admin.id,
    action: "CARD_CREATED",
    targetType: "content_card",
    targetId: id,
    ipAddress: getClientIp(req),
    userAgent: getUserAgent(req),
    metadata: { title: d.title },
  });

  return NextResponse.json({ item: inserted.rows[0] }, { status: 201 });
}
