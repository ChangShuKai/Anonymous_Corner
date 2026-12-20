import { NextResponse } from "next/server";
import { getDbAdapter, query } from "@/lib/db";

export async function GET() {
  try {
    await query("SELECT 1 AS ok");
    const db = await getDbAdapter();
    return NextResponse.json({
      status: "ok",
      engine: db.kind === "neon-pg" ? "postgresql" : "local-postgresql",
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { status: "error", message: "Database unavailable" },
      { status: 503 }
    );
  }
}
