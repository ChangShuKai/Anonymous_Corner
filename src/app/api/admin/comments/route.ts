import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET(req: Request) {
  const auth = await requireAdminApi(req, { requireCsrf: false });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const status = (searchParams.get("status") || "all").trim();

  const conditions: string[] = [];
  const params: unknown[] = [];
  if (status && status !== "all") {
    params.push(status);
    conditions.push(`status = $${params.length}`);
  }
  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const res = await query(
    `SELECT id, target_type, target_id, author_label, content,
            status, block_reason, created_at
     FROM post_comments
     ${whereClause}
     ORDER BY created_at DESC
     LIMIT 100`,
    params
  );

  return NextResponse.json({ items: res.rows });
}
