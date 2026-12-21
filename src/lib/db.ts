import { PGlite } from "@electric-sql/pglite";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Pool, type QueryResultRow } from "pg";
import { hashPassword } from "./crypto";
import { getAdminBootstrapEnv, getDatabaseUrl } from "./env";
import {
  DEFAULT_HOMEPAGE_CONFIG,
  DEFAULT_SECURITY_SETTINGS,
  DEFAULT_SITE_SETTINGS,
  SCHEMA_STATEMENTS,
} from "./schema";

export interface QueryResult<T extends QueryResultRow = QueryResultRow> {
  rows: T[];
  rowCount: number;
}

interface DbAdapter {
  kind: "neon-pg" | "local-pglite";
  query<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    params?: unknown[]
  ): Promise<QueryResult<T>>;
}

const globalForDb = globalThis as unknown as {
  __acPool?: Pool;
  __acPglite?: PGlite;
  __acAdapter?: DbAdapter;
  __acInitPromise?: Promise<void>;
};

function createPgPool(connectionString: string): Pool {
  const isLocalHost =
    connectionString.includes("localhost") ||
    connectionString.includes("127.0.0.1");
  const sslDisabled = connectionString.includes("sslmode=disable");

  return new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
    ssl: isLocalHost || sslDisabled ? undefined : { rejectUnauthorized: true },
  });
}

async function getPgliteInstance(): Promise<PGlite> {
  if (!globalForDb.__acPglite) {
    const dataDir = process.env.PGLITE_DATA_DIR?.trim();
    if (dataDir === "memory") {
      globalForDb.__acPglite = new PGlite();
    } else {
      const targetDir = dataDir || path.join(process.cwd(), ".local-pgdata");
      fs.mkdirSync(targetDir, { recursive: true });
      globalForDb.__acPglite = new PGlite(targetDir);
    }
    await globalForDb.__acPglite.waitReady;
  }
  return globalForDb.__acPglite;
}

export async function getDbAdapter(): Promise<DbAdapter> {
  if (globalForDb.__acAdapter) {
    return globalForDb.__acAdapter;
  }

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    if (!globalForDb.__acPool) {
      globalForDb.__acPool = createPgPool(dbUrl);
    }
    const pool = globalForDb.__acPool;
    globalForDb.__acAdapter = {
      kind: "neon-pg",
      async query<T extends QueryResultRow = QueryResultRow>(
        sql: string,
        params: unknown[] = []
      ): Promise<QueryResult<T>> {
        const res = await pool.query<T>(sql, params);
        return {
          rows: res.rows,
          rowCount: res.rowCount ?? res.rows.length,
        };
      },
    };
    return globalForDb.__acAdapter;
  }

  // Allow embedded local PostgreSQL (PGlite) when running local dev or local tests
  const allowLocal =
    process.env.NODE_ENV !== "production" ||
    process.env.ALLOW_LOCAL_DB === "1";

  if (!allowLocal) {
    throw new Error(
      "Database not configured. Connect Vercel Neon (POSTGRES_URL / DATABASE_URL)."
    );
  }

  const pglite = await getPgliteInstance();
  globalForDb.__acAdapter = {
    kind: "local-pglite",
    async query<T extends QueryResultRow = QueryResultRow>(
      sql: string,
      params: unknown[] = []
    ): Promise<QueryResult<T>> {
      const res = await pglite.query<T>(sql, params);
      return {
        rows: res.rows,
        rowCount: res.affectedRows ?? res.rows.length,
      };
    },
  };
  return globalForDb.__acAdapter;
}

export async function ensureDbReady(): Promise<void> {
  if (!globalForDb.__acInitPromise) {
    globalForDb.__acInitPromise = (async () => {
      const db = await getDbAdapter();

      for (const stmt of SCHEMA_STATEMENTS) {
        await db.query(stmt);
      }

      await db.query(
        `ALTER TABLE site_settings ADD COLUMN IF NOT EXISTS comments_enabled BOOLEAN NOT NULL DEFAULT TRUE`
      );
      await db.query(
        `ALTER TABLE site_settings ADD COLUMN IF NOT EXISTS comments_require_moderation BOOLEAN NOT NULL DEFAULT FALSE`
      );
      await db.query(
        `ALTER TABLE submissions ADD COLUMN IF NOT EXISTS card_number INTEGER`
      );
      await db.query(
        `WITH numbered AS (
           SELECT id,
                  (SELECT COALESCE(MAX(card_number), 0) FROM submissions) +
                  ROW_NUMBER() OVER (ORDER BY created_at ASC, id ASC) AS rn
           FROM submissions
           WHERE card_number IS NULL
         )
         UPDATE submissions s
         SET card_number = numbered.rn
         FROM numbered
         WHERE s.id = numbered.id`
      );

      // Seed singleton settings rows idempotently
      await db.query(
        `INSERT INTO homepage_config (
          id, hero_badge, hero_title, hero_subtitle, cta_primary_label,
          cta_secondary_label, guidelines_title, guidelines_items,
          featured_submission_ids, show_announcements, show_published_wall
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10,$11)
        ON CONFLICT (id) DO NOTHING`,
        [
          DEFAULT_HOMEPAGE_CONFIG.id,
          DEFAULT_HOMEPAGE_CONFIG.hero_badge,
          DEFAULT_HOMEPAGE_CONFIG.hero_title,
          DEFAULT_HOMEPAGE_CONFIG.hero_subtitle,
          DEFAULT_HOMEPAGE_CONFIG.cta_primary_label,
          DEFAULT_HOMEPAGE_CONFIG.cta_secondary_label,
          DEFAULT_HOMEPAGE_CONFIG.guidelines_title,
          JSON.stringify(DEFAULT_HOMEPAGE_CONFIG.guidelines_items),
          JSON.stringify(DEFAULT_HOMEPAGE_CONFIG.featured_submission_ids),
          DEFAULT_HOMEPAGE_CONFIG.show_announcements,
          DEFAULT_HOMEPAGE_CONFIG.show_published_wall,
        ]
      );

      await db.query(
        `INSERT INTO site_settings (
          id, site_name, site_tagline, footer_text, submission_enabled,
          require_moderation, max_content_length, blocked_keywords,
          duplicate_window_minutes, maintenance_mode
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10)
        ON CONFLICT (id) DO NOTHING`,
        [
          DEFAULT_SITE_SETTINGS.id,
          DEFAULT_SITE_SETTINGS.site_name,
          DEFAULT_SITE_SETTINGS.site_tagline,
          DEFAULT_SITE_SETTINGS.footer_text,
          DEFAULT_SITE_SETTINGS.submission_enabled,
          DEFAULT_SITE_SETTINGS.require_moderation,
          DEFAULT_SITE_SETTINGS.max_content_length,
          JSON.stringify(DEFAULT_SITE_SETTINGS.blocked_keywords),
          DEFAULT_SITE_SETTINGS.duplicate_window_minutes,
          DEFAULT_SITE_SETTINGS.maintenance_mode,
        ]
      );

      await db.query(
        `UPDATE site_settings
         SET footer_text = 'Anonymous Corner'
         WHERE id = 'default' AND footer_text LIKE '%零信任%'`
      );
      await db.query(
        `UPDATE homepage_config
         SET hero_badge = '安全匿名樹洞'
         WHERE id = 'default' AND hero_badge LIKE '%Zero-Trust%'`
      );

      await db.query(
        `INSERT INTO security_settings (
          id, session_ttl_minutes, session_idle_minutes, max_login_attempts,
          lockout_minutes, submission_rate_limit_per_10m, enforce_strict_csrf
        ) VALUES ($1,$2,$3,$4,$5,$6,$7)
        ON CONFLICT (id) DO NOTHING`,
        [
          DEFAULT_SECURITY_SETTINGS.id,
          DEFAULT_SECURITY_SETTINGS.session_ttl_minutes,
          DEFAULT_SECURITY_SETTINGS.session_idle_minutes,
          DEFAULT_SECURITY_SETTINGS.max_login_attempts,
          DEFAULT_SECURITY_SETTINGS.lockout_minutes,
          DEFAULT_SECURITY_SETTINGS.submission_rate_limit_per_10m,
          DEFAULT_SECURITY_SETTINGS.enforce_strict_csrf,
        ]
      );

      // Seed initial admin ONLY when admin_users table is completely empty
      const countRes = await db.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM admin_users`
      );
      const count = Number(countRes.rows[0]?.cnt ?? "0");
      if (count === 0) {
        const { email, initialPassword, passwordHash } = getAdminBootstrapEnv();
        if (email && (passwordHash || initialPassword)) {
          const finalHash =
            passwordHash || (await hashPassword(initialPassword as string));
          await db.query(
            `INSERT INTO admin_users (id, email, password_hash, display_name)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (email) DO NOTHING`,
            [crypto.randomUUID(), email, finalHash, "管理員"]
          );
        }
      }
    })().catch((err) => {
      globalForDb.__acInitPromise = undefined;
      throw err;
    });
  }

  return globalForDb.__acInitPromise;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  sql: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  await ensureDbReady();
  const db = await getDbAdapter();
  return db.query<T>(sql, params);
}

export async function resetDbStateForTests(): Promise<void> {
  globalForDb.__acInitPromise = undefined;
  if (globalForDb.__acPglite) {
    await globalForDb.__acPglite.close();
    globalForDb.__acPglite = undefined;
  }
  if (globalForDb.__acPool) {
    await globalForDb.__acPool.end();
    globalForDb.__acPool = undefined;
  }
  globalForDb.__acAdapter = undefined;
}
