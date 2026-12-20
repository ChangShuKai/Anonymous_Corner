import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { query } from "@/lib/db";
import { getClientIp, getUserAgent } from "@/lib/request";
import { siteImageCreateSchema } from "@/lib/validation";

export async function GET(req: Request) {
  const auth = await requireAdminApi(req, { requireCsrf: false });
  if (!auth.ok) return auth.response;

  const res = await query(
    `SELECT * FROM site_images ORDER BY created_at DESC LIMIT 100`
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

  const parsed = siteImageCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "圖片資料驗證失敗" },
      { status: 400 }
    );
  }

  const id = crypto.randomUUID();
  const d = parsed.data;
  const inserted = await query(
    `INSERT INTO site_images (id, title, alt_text, url, usage_slot, is_active, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      id,
      d.title,
      d.alt_text,
      d.url,
      d.usage_slot,
      d.is_active,
      auth.context.admin.email,
    ]
  );

  await recordAuditLog({
    actorEmail: auth.context.admin.email,
    actorId: auth.context.admin.id,
    action: "IMAGE_CREATED",
    targetType: "site_image",
    targetId: id,
    ipAddress: getClientIp(req),
    userAgent: getUserAgent(req),
    metadata: { title: d.title, usageSlot: d.usage_slot },
  });

  return NextResponse.json({ item: inserted.rows[0] }, { status: 201 });
}
