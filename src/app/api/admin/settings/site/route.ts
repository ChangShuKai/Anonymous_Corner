import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { query } from "@/lib/db";
import { getClientIp, getUserAgent } from "@/lib/request";
import { siteSettingsSchema } from "@/lib/validation";

export async function GET(req: Request) {
  const auth = await requireAdminApi(req, { requireCsrf: false });
  if (!auth.ok) return auth.response;

  const res = await query(
    `SELECT * FROM site_settings WHERE id = 'default' LIMIT 1`
  );
  return NextResponse.json({ settings: res.rows[0] ?? null });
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

  const parsed = siteSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "網站設定格式錯誤" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const updated = await query(
    `UPDATE site_settings
     SET site_name = $1,
         site_tagline = $2,
         footer_text = $3,
         submission_enabled = $4,
         require_moderation = $5,
         max_content_length = $6,
         blocked_keywords = $7::jsonb,
         duplicate_window_minutes = $8,
         maintenance_mode = $9,
         comments_enabled = $10,
         comments_require_moderation = $11,
         updated_at = NOW()
     WHERE id = 'default'
     RETURNING *`,
    [
      d.site_name,
      d.site_tagline,
      d.footer_text,
      d.submission_enabled,
      d.require_moderation,
      d.max_content_length,
      JSON.stringify(d.blocked_keywords),
      d.duplicate_window_minutes,
      d.maintenance_mode,
      d.comments_enabled,
      d.comments_require_moderation,
    ]
  );

  await recordAuditLog({
    actorEmail: auth.context.admin.email,
    actorId: auth.context.admin.id,
    action: "SITE_SETTINGS_UPDATED",
    targetType: "site_settings",
    targetId: "default",
    ipAddress: getClientIp(req),
    userAgent: getUserAgent(req),
    metadata: {
      submissionEnabled: d.submission_enabled,
      maintenanceMode: d.maintenance_mode,
    },
  });

  return NextResponse.json({ settings: updated.rows[0] });
}
