import { NextResponse } from "next/server";
import { query } from "@/lib/db";

const PUBLIC_STATUS_LABELS: Record<string, string> = {
  pending_reply: "等待審核與回覆中",
  queued: "已通過審核，排隊發布中",
  published: "已公開發布",
  failed: "未通過審核",
  blocked: "未通過安全檢查",
  duplicate: "已合併／重複投稿",
};

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const code = (searchParams.get("code") || "").trim().toUpperCase();

  if (!/^AC-[A-F0-9]{6,12}$/.test(code)) {
    return NextResponse.json(
      { error: "請輸入正確的查詢代碼格式（例如 AC-1A2B3C4D）" },
      { status: 400 }
    );
  }

  const res = await query<{
    tracking_code: string;
    category: string;
    status: string;
    admin_reply: string | null;
    created_at: string;
    published_at: string | null;
  }>(
    `SELECT tracking_code, category, status, admin_reply, created_at, published_at
     FROM submissions
     WHERE tracking_code = $1
     LIMIT 1`,
    [code]
  );

  const row = res.rows[0];
  if (!row) {
    return NextResponse.json({ error: "查無此投稿代碼" }, { status: 404 });
  }

  return NextResponse.json({
    trackingCode: row.tracking_code,
    category: row.category,
    statusLabel: PUBLIC_STATUS_LABELS[row.status] || "處理中",
    adminReply: row.status === "published" ? row.admin_reply : null,
    createdAt: row.created_at,
    publishedAt: row.published_at,
  });
}
