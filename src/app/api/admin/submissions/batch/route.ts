import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { query } from "@/lib/db";
import { getClientIp, getUserAgent } from "@/lib/request";
import { adminSubmissionBatchSchema } from "@/lib/validation";

export async function POST(req: Request) {
  const auth = await requireAdminApi(req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "無效的請求格式" }, { status: 400 });
  }

  const parsed = adminSubmissionBatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "批次操作參數錯誤" },
      { status: 400 }
    );
  }

  const { ids, action } = parsed.data;
  let affected = 0;

  if (action === "delete") {
    const res = await query(
      `DELETE FROM submissions WHERE id = ANY($1::text[]) RETURNING id`,
      [ids]
    );
    affected = res.rowCount;
  } else {
    const statusMap = {
      approve: "queued",
      publish: "published",
      reject: "failed",
      block: "blocked",
    } as const;
    const nextStatus = statusMap[action];
    const res = await query(
      `UPDATE submissions
       SET status = $2,
           published_at = CASE
             WHEN $2 = 'published' AND published_at IS NULL THEN NOW()
             ELSE published_at
           END,
           reviewed_by = $3,
           reviewed_at = NOW(),
           updated_at = NOW()
       WHERE id = ANY($1::text[])`,
      [ids, nextStatus, auth.context.admin.email]
    );
    affected = res.rowCount;
  }

  await recordAuditLog({
    actorEmail: auth.context.admin.email,
    actorId: auth.context.admin.id,
    action: `SUBMISSION_BATCH_${action.toUpperCase()}`,
    targetType: "submission",
    ipAddress: getClientIp(req),
    userAgent: getUserAgent(req),
    metadata: { count: affected, requested: ids.length },
  });

  return NextResponse.json({ ok: true, affected });
}
