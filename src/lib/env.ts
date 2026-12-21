import crypto from "node:crypto";

export function getDatabaseUrl(): string {
  return (
    process.env.POSTGRES_URL?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_PRISMA_URL?.trim() ||
    ""
  );
}

let cachedDevSecret: string | null = null;

export function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 32) {
    return envSecret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SESSION_SECRET environment variable must be set (at least 32 characters) in production."
    );
  }
  if (!cachedDevSecret) {
    // Ephemeral dev fallback ONLY for non-production local mode when .env.local is absent.
    const g = globalThis as unknown as { __acDevSessionSecret?: string };
    if (!g.__acDevSessionSecret) {
      g.__acDevSessionSecret = crypto
        .createHash("sha256")
        .update(`local-dev-${process.cwd()}`)
        .digest("hex");
    }
    cachedDevSecret = g.__acDevSessionSecret;
  }
  return cachedDevSecret;
}

export function getIpHashSalt(): string {
  const salt = process.env.IP_HASH_SALT?.trim();
  if (salt && salt.length >= 16) {
    return salt;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "IP_HASH_SALT environment variable must be set (at least 16 characters) in production."
    );
  }
  return "local-dev-ip-salt-do-not-use-in-prod";
}

export function getAdminBootstrapEnv(): {
  email: string | null;
  initialPassword: string | null;
  passwordHash: string | null;
} {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase() || null;
  const initialPassword = process.env.ADMIN_INITIAL_PASSWORD || null;
  const passwordHash = process.env.ADMIN_PASSWORD_HASH?.trim() || null;
  return { email, initialPassword, passwordHash };
}

export function isProductionCookie(): boolean {
  return (
    process.env.NODE_ENV === "production" &&
    process.env.FORCE_INSECURE_LOCAL_COOKIE !== "1"
  );
}
