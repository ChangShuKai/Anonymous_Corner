import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET(req: Request) {
  const auth = await requireAdminApi(req, { requireCsrf: false });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const action = (searchParams.get("action") || "").trim().slice(0, 80);
  const q = (searchParams.get("q") || "").trim().slice(0, 100);
  const page = Math.max(1, Number(searchParams.get("page") || "1") || 1);
  const limit = 30;
  const offset = (page - 1) * limit;

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (action && action !== "ALL") {
    params.push(action);
    conditions.push(`action = $${params.length}`);
  }

  if (q) {
    params.push(`%${q}%`);
    const pIdx = params.length;
    conditions.push(
      `(COALESCE(actor_email, '') ILIKE $${pIdx} OR ip_address ILIKE $${pIdx} OR action ILIKE $${pIdx})`
    );
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const [logsRes, totalRes] = await Promise.all([
    query(
      `SELECT id, actor_email, actor_id, action, target_type, target_id,
              ip_address, user_agent, metadata, created_at
       FROM audit_logs
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    ),
    query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM audit_logs ${whereClause}`,
      params
    ),
  ]);

  return NextResponse.json({
    items: logsRes.rows,
    total: Number(totalRes.rows[0]?.cnt ?? "0"),
    page,
  });
}
