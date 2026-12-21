import type { NextRequest } from "next/server";

export function getClientIp(req: NextRequest | Request): string {
  const headers = req.headers;
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp.slice(0, 64);
  }
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) {
    return forwarded.slice(0, 64);
  }
  return "127.0.0.1";
}

export function getUserAgent(req: NextRequest | Request): string {
  return (req.headers.get("user-agent") || "unknown").slice(0, 256);
}

export function verifySameOrigin(
  req: NextRequest | Request,
  options: { requireHeader?: boolean } = {}
): boolean {
  const host = req.headers.get("host")?.toLowerCase();
  if (!host) return false;

  const origin = req.headers.get("origin");
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      return originHost === host;
    } catch {
      return false;
    }
  }

  const referer = req.headers.get("referer");
  if (referer) {
    try {
      const refererHost = new URL(referer).host.toLowerCase();
      return refererHost === host;
    } catch {
      return false;
    }
  }

  return !options.requireHeader;
}
