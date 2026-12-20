import { query } from "./db";

export interface RateLimitCheckResult {
  allowed: boolean;
  retryAfterSeconds: number;
  failedCount: number;
}

interface RateLimitRow {
  rate_key: string;
  failed_count: number;
  first_failed_at: string | Date;
  last_failed_at: string | Date;
  locked_until: string | Date | null;
}

export async function checkLoginRateLimit(
  keys: string[]
): Promise<RateLimitCheckResult> {
  if (keys.length === 0) {
    return { allowed: true, retryAfterSeconds: 0, failedCount: 0 };
  }

  const res = await query<RateLimitRow>(
    `SELECT rate_key, failed_count, first_failed_at, last_failed_at, locked_until
     FROM auth_rate_limits
     WHERE rate_key = ANY($1::text[])`,
    [keys]
  );

  const now = Date.now();
  let maxRetrySeconds = 0;
  let maxFailed = 0;

  for (const row of res.rows) {
    maxFailed = Math.max(maxFailed, Number(row.failed_count));
    if (row.locked_until) {
      const lockMs = new Date(row.locked_until).getTime();
      if (lockMs > now) {
        const secs = Math.ceil((lockMs - now) / 1000);
        if (secs > maxRetrySeconds) {
          maxRetrySeconds = secs;
        }
      }
    }
  }

  return {
    allowed: maxRetrySeconds === 0,
    retryAfterSeconds: maxRetrySeconds,
    failedCount: maxFailed,
  };
}

export async function recordFailedLoginAttempt(
  keys: string[],
  maxAttempts: number,
  lockoutMinutes: number
): Promise<{ locked: boolean; retryAfterSeconds: number }> {
  const now = new Date();
  const windowCutoff = new Date(now.getTime() - lockoutMinutes * 60 * 1000);
  const lockUntilDate = new Date(now.getTime() + lockoutMinutes * 60 * 1000);
  let lockedAny = false;

  for (const key of keys) {
    const existing = await query<RateLimitRow>(
      `SELECT rate_key, failed_count, first_failed_at, last_failed_at, locked_until
       FROM auth_rate_limits
       WHERE rate_key = $1`,
      [key]
    );

    const row = existing.rows[0];
    if (!row) {
      const shouldLock = 1 >= maxAttempts;
      await query(
        `INSERT INTO auth_rate_limits (
          rate_key, failed_count, first_failed_at, last_failed_at, locked_until
        ) VALUES ($1, $2, $3, $4, $5)`,
        [key, 1, now, now, shouldLock ? lockUntilDate : null]
      );
      if (shouldLock) lockedAny = true;
      continue;
    }

    const lastFailed = new Date(row.last_failed_at);
    const prevLockedUntil = row.locked_until ? new Date(row.locked_until) : null;

    // Reset counter if outside window and no longer locked
    const expiredWindow =
      lastFailed < windowCutoff && (!prevLockedUntil || prevLockedUntil <= now);
    const nextCount = expiredWindow ? 1 : Number(row.failed_count) + 1;
    const shouldLock = nextCount >= maxAttempts;
    const nextLockUntil = shouldLock ? lockUntilDate : null;
    if (shouldLock) lockedAny = true;

    await query(
      `UPDATE auth_rate_limits
       SET failed_count = $2,
           first_failed_at = $3,
           last_failed_at = $4,
           locked_until = $5
       WHERE rate_key = $1`,
      [
        key,
        nextCount,
        expiredWindow ? now : row.first_failed_at,
        now,
        nextLockUntil,
      ]
    );
  }

  return {
    locked: lockedAny,
    retryAfterSeconds: lockedAny ? lockoutMinutes * 60 : 0,
  };
}

export async function clearLoginRateLimit(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  await query(`DELETE FROM auth_rate_limits WHERE rate_key = ANY($1::text[])`, [
    keys,
  ]);
}
