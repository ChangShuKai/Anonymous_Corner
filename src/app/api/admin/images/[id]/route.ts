import { NextResponse } from "next/server";
import { z } from "zod";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { query } from "@/lib/db";
import { getClientIp, getUserAgent } from "@/lib/request";
import { stripControlChars } from "@/lib/validation";

const patchImageSchema = z.object({
  title: z.string().trim().min(1).max(100).transform(stripControlChars).optional(),
  alt_text: z.string().trim().max(200).transform(stripControlChars).optional(),
  usage_slot: z.enum(["hero", "banner", "avatar", "gallery"]).optional(),
  is_active: z.boolean().optional(),
});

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

  const parsed = patchImageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "圖片更新欄位錯誤" }, { status: 400 });
  }

  const existing = await query<{
    id: string;
    title: string;
    alt_text: string;
    usage_slot: string;
    is_active: boolean;
  }>(`SELECT * FROM site_images WHERE id = $1 LIMIT 1`, [id]);

  const cur = existing.rows[0];
  if (!cur) {
    return NextResponse.json({ error: "找不到該圖片" }, { status: 404 });
  }

  const updated = await query(
    `UPDATE site_images
     SET title = $2, alt_text = $3, usage_slot = $4, is_active = $5
     WHERE id = $1
     RETURNING *`,
    [
      id,
      parsed.data.title ?? cur.title,
      parsed.data.alt_text ?? cur.alt_text,
      parsed.data.usage_slot ?? cur.usage_slot,
      parsed.data.is_active ?? cur.is_active,
    ]
  );

  await recordAuditLog({
    actorEmail: auth.context.admin.email,
    actorId: auth.context.admin.id,
    action: "IMAGE_UPDATED",
    targetType: "site_image",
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
    `DELETE FROM site_images WHERE id = $1 RETURNING id, title`,
    [id]
  );
  if (del.rows.length === 0) {
    return NextResponse.json({ error: "找不到該圖片" }, { status: 404 });
  }

  await recordAuditLog({
    actorEmail: auth.context.admin.email,
    actorId: auth.context.admin.id,
    action: "IMAGE_DELETED",
    targetType: "site_image",
    targetId: id,
    ipAddress: getClientIp(req),
    userAgent: getUserAgent(req),
  });

  return NextResponse.json({ ok: true });
}
