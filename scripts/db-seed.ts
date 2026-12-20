import crypto from "node:crypto";
import { hashPassword } from "../src/lib/crypto";
import { ensureDbReady, query, resetDbStateForTests } from "../src/lib/db";
import { getAdminBootstrapEnv } from "../src/lib/env";

async function main() {
  await ensureDbReady();

  const existing = await query<{ cnt: string }>(
    "SELECT COUNT(*)::text AS cnt FROM admin_users"
  );
  const count = Number(existing.rows[0]?.cnt ?? "0");

  if (count > 0) {
    console.log(
      "[db:seed] admin_users already has an account. Initial password env var is ignored."
    );
    await resetDbStateForTests();
    return;
  }

  const { email, initialPassword, passwordHash } = getAdminBootstrapEnv();
  if (!email || (!initialPassword && !passwordHash)) {
    console.error(
      "[db:seed] Missing ADMIN_EMAIL and (ADMIN_INITIAL_PASSWORD or ADMIN_PASSWORD_HASH)."
    );
    await resetDbStateForTests();
    process.exit(1);
  }

  const finalHash =
    passwordHash || (await hashPassword(initialPassword as string));

  await query(
    `INSERT INTO admin_users (id, email, password_hash, display_name)
     VALUES ($1, $2, $3, $4)`,
    [crypto.randomUUID(), email, finalHash, "管理員"]
  );

  console.log(`[db:seed] Created initial admin user for ${email}.`);
  console.log(
    "[db:seed] SECURITY REMINDER: Remove ADMIN_INITIAL_PASSWORD from Vercel Environment Variables now."
  );

  await resetDbStateForTests();
}

main().catch((err) => {
  console.error("[db:seed] Failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
