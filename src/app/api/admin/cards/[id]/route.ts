import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { query } from "@/lib/db";
import { getClientIp, getUserAgent } from "@/lib/request";
import { contentCardSchema } from "@/lib/validation";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "無效的請求格式" }, { status: 400 });
  }

  const parsed = contentCardSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "卡片欄位驗證失敗" },
      { status: 400 }
    );
  }

  const existing = await query<{
    id: string;
    title: string;
    body: string;
    tag: string;
    image_url: string | null;
    link_label: string;
    link_url: string;
    sort_order: number;
    is_published: boolean;
  }>(`SELECT * FROM content_cards WHERE id = $1 LIMIT 1`, [id]);

  const cur = existing.rows[0];
  if (!cur) {
    return NextResponse.json({ error: "找不到該卡片區塊" }, { status: 404 });
  }

  const d = parsed.data;
  const nextImageUrl =
    d.image_url !== undefined ? d.image_url || null : cur.image_url;

  const updated = await query(
    `UPDATE content_cards
     SET title = $2, body = $3, tag = $4, image_url = $5,
         link_label = $6, link_url = $7, sort_order = $8,
         is_published = $9, updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [
      id,
      d.title ?? cur.title,
      d.body ?? cur.body,
      d.tag ?? cur.tag,
      nextImageUrl,
      d.link_label ?? cur.link_label,
      d.link_url ?? cur.link_url,
      d.sort_order ?? cur.sort_order,
      d.is_published ?? cur.is_published,
    ]
  );

  await recordAuditLog({
    actorEmail: auth.context.admin.email,
    actorId: auth.context.admin.id,
    action: "CARD_UPDATED",
    targetType: "content_card",
    targetId: id,
    ipAddress: getClientIp(req),
    userAgent: getUserAgent(req),
  });

  return NextResponse.json({ item: updated.rows[0] });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const del = await query(
    `DELETE FROM content_cards WHERE id = $1 RETURNING id`,
    [id]
  );
  if (del.rows.length === 0) {
    return NextResponse.json({ error: "找不到該卡片區塊" }, { status: 404 });
  }

  await recordAuditLog({
    actorEmail: auth.context.admin.email,
    actorId: auth.context.admin.id,
    action: "CARD_DELETED",
    targetType: "content_card",
    targetId: id,
    ipAddress: getClientIp(req),
    userAgent: getUserAgent(req),
  });

  return NextResponse.json({ ok: true });
}
