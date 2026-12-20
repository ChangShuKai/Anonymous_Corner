import { ensureDbReady, query, resetDbStateForTests } from "../src/lib/db";

async function main() {
  await ensureDbReady();
  const res = await query<{ cnt: string }>(
    "SELECT COUNT(*)::text AS cnt FROM admin_users"
  );
  console.log(
    `[db:init] PostgreSQL schema verified. Current admin_users count: ${res.rows[0]?.cnt ?? 0}`
  );
  await resetDbStateForTests();
}

main().catch((err) => {
  console.error("[db:init] Failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
