import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { query } from "@/lib/db";

const ALLOWED_TABS = new Set([
  "pending_reply",
  "queued",
  "published",
  "failed",
  "blocked",
  "duplicate",
  "all",
]);

export async function GET(req: Request) {
  const auth = await requireAdminApi(req, { requireCsrf: false });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const tab = searchParams.get("tab") || "pending_reply";
  const category = (searchParams.get("category") || "").trim().slice(0, 40);
  const q = (searchParams.get("q") || "").trim().slice(0, 100);
  const page = Math.max(1, Number(searchParams.get("page") || "1") || 1);
  const limit = 20;
  const offset = (page - 1) * limit;

  if (!ALLOWED_TABS.has(tab)) {
    return NextResponse.json({ error: "無效的分頁參數" }, { status: 400 });
  }

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (tab !== "all") {
    params.push(tab);
    conditions.push(`status = $${params.length}`);
  }

  if (category && category !== "ALL") {
    params.push(category);
    conditions.push(`category = $${params.length}`);
  }

  if (q) {
    params.push(`%${q}%`);
    const pIdx = params.length;
    conditions.push(
      `(tracking_code ILIKE $${pIdx} OR nickname ILIKE $${pIdx} OR content ILIKE $${pIdx})`
    );
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const [listRes, totalFilteredRes, countsRes] = await Promise.all([
    query(
      `SELECT id, tracking_code, nickname, category, content, status,
              admin_reply, moderation_note, block_reason, image_url, card_number,
              published_at, reviewed_by, reviewed_at, created_at, updated_at
       FROM submissions
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    ),
    query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM submissions ${whereClause}`,
      params
    ),
    query<{ status: string; cnt: string }>(
      `SELECT status, COUNT(*)::text AS cnt FROM submissions GROUP BY status`
    ),
  ]);

  const tabCounts: Record<string, number> = {
    pending_reply: 0,
    queued: 0,
    published: 0,
    failed: 0,
    blocked: 0,
    duplicate: 0,
    all: 0,
  };
  for (const row of countsRes.rows) {
    const n = Number(row.cnt);
    tabCounts[row.status] = n;
    tabCounts.all += n;
  }

  return NextResponse.json({
    items: listRes.rows,
    totalFiltered: Number(totalFilteredRes.rows[0]?.cnt ?? "0"),
    pageSize: limit,
    tabCounts,
    page,
  });
}
