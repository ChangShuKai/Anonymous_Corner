import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET(req: Request) {
  const auth = await requireAdminApi(req, { requireCsrf: false });
  if (!auth.ok) return auth.response;

  const [
    statusCountsRes,
    categoryCountsRes,
    announcementsRes,
    imagesRes,
    activeSessionsRes,
    recentFailedLoginsRes,
    recentAuditsRes,
    pendingSubmissionsRes,
  ] = await Promise.all([
    query<{ status: string; cnt: string }>(
      `SELECT status, COUNT(*)::text AS cnt FROM submissions GROUP BY status`
    ),
    query<{ category: string; cnt: string }>(
      `SELECT category, COUNT(*)::text AS cnt
       FROM submissions
       GROUP BY category
       ORDER BY COUNT(*) DESC`
    ),
    query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM announcements WHERE is_published = TRUE`
    ),
    query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM site_images WHERE is_active = TRUE`
    ),
    query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt
       FROM admin_sessions
       WHERE revoked_at IS NULL AND expires_at > NOW()`
    ),
    query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt
       FROM audit_logs
       WHERE action IN ('LOGIN_FAILED', 'LOGIN_LOCKED')
         AND created_at >= NOW() - INTERVAL '24 hours'`
    ),
    query(
      `SELECT id, actor_email, action, target_type, target_id, ip_address, created_at
       FROM audit_logs
       ORDER BY created_at DESC
       LIMIT 8`
    ),
    query(
      `SELECT id, tracking_code, nickname, category, content, status, created_at
       FROM submissions
       WHERE status IN ('pending_reply', 'queued')
       ORDER BY created_at DESC
       LIMIT 6`
    ),
  ]);

  const counts: Record<string, number> = {
    pending_reply: 0,
    queued: 0,
    published: 0,
    failed: 0,
    blocked: 0,
    duplicate: 0,
    total: 0,
  };

  for (const row of statusCountsRes.rows) {
    const n = Number(row.cnt);
    counts[row.status] = n;
    counts.total += n;
  }

  return NextResponse.json({
    counts,
    categoryBreakdown: categoryCountsRes.rows.map((r) => ({
      category: r.category,
      count: Number(r.cnt),
    })),
    publishedAnnouncements: Number(announcementsRes.rows[0]?.cnt ?? "0"),
    activeImages: Number(imagesRes.rows[0]?.cnt ?? "0"),
    activeSessions: Number(activeSessionsRes.rows[0]?.cnt ?? "0"),
    failedLogins24h: Number(recentFailedLoginsRes.rows[0]?.cnt ?? "0"),
    initialPasswordEnvStillSet: Boolean(process.env.ADMIN_INITIAL_PASSWORD),
    recentAudits: recentAuditsRes.rows,
    pendingPreview: pendingSubmissionsRes.rows,
  });
}
