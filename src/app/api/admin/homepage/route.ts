import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { query } from "@/lib/db";
import { getClientIp, getUserAgent } from "@/lib/request";
import { homepageConfigSchema } from "@/lib/validation";

export async function GET(req: Request) {
  const auth = await requireAdminApi(req, { requireCsrf: false });
  if (!auth.ok) return auth.response;

  const res = await query(
    `SELECT * FROM homepage_config WHERE id = 'default' LIMIT 1`
  );
  return NextResponse.json({ config: res.rows[0] ?? null });
}

export async function PUT(req: Request) {
  const auth = await requireAdminApi(req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "無效的請求格式" }, { status: 400 });
  }

  const parsed = homepageConfigSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "首頁設定格式錯誤" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const updated = await query(
    `UPDATE homepage_config
     SET hero_badge = $1,
         hero_title = $2,
         hero_subtitle = $3,
         cta_primary_label = $4,
         cta_secondary_label = $5,
         guidelines_title = $6,
         guidelines_items = $7::jsonb,
         show_announcements = $8,
         show_published_wall = $9,
         updated_at = NOW()
     WHERE id = 'default'
     RETURNING *`,
    [
      d.hero_badge,
      d.hero_title,
      d.hero_subtitle,
      d.cta_primary_label,
      d.cta_secondary_label,
      d.guidelines_title,
      JSON.stringify(d.guidelines_items),
      d.show_announcements,
      d.show_published_wall,
    ]
  );

  await recordAuditLog({
    actorEmail: auth.context.admin.email,
    actorId: auth.context.admin.id,
    action: "HOMEPAGE_UPDATED",
    targetType: "homepage_config",
    targetId: "default",
    ipAddress: getClientIp(req),
    userAgent: getUserAgent(req),
  });

  return NextResponse.json({ config: updated.rows[0] });
}
