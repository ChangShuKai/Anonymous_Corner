import { NextResponse, type NextRequest } from "next/server";

const BLOCKED_CLI_UA_PATTERN =
  /^(curl|wget|httpie|python-requests|python-urllib|aiohttp|httpx|go-http-client|libwww-perl|java\/|php\/|ruby|scrapy|sqlmap|nikto|nmap|masscan|gobuster|dirbuster|ffuf|nuclei|zgrab|postmanruntime|insomnia)\b/i;

const PROBE_PATH_PATTERN =
  /(\.env|\.git|wp-admin|wp-login|wp-content|phpmyadmin|xmlrpc\.php|\.php$|\.asp$|\.aspx$|\.jsp$)/i;

export function middleware(req: NextRequest) {
  const pathname = req.nextUrl.pathname;

  // Block vulnerability scanner probe paths
  if (PROBE_PATH_PATTERN.test(pathname)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Allow health probe for deployment uptime monitors; block CLI/scanner UAs everywhere else
  if (pathname !== "/api/health") {
    const ua = (req.headers.get("user-agent") || "").trim();
    if (!ua || BLOCKED_CLI_UA_PATTERN.test(ua)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const res = NextResponse.next();

  const isProd = process.env.NODE_ENV === "production";
  const scriptSrc = isProd
    ? "'self' 'unsafe-inline'"
    : "'self' 'unsafe-inline' 'unsafe-eval'";

  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), interest-cohort=()"
  );
  res.headers.set(
    "Content-Security-Policy",
    `default-src 'self'; script-src ${scriptSrc}; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`
  );

  if (isProd) {
    res.headers.set(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains"
    );
  }

  const isProtectedPath =
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/adminlogin" ||
    pathname.startsWith("/adminlogin/") ||
    pathname.startsWith("/api/admin");

  if (isProtectedPath) {
    res.headers.set(
      "X-Robots-Tag",
      "noindex, nofollow, noarchive, nosnippet"
    );
    res.headers.set(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, private"
    );
    res.headers.set("Pragma", "no-cache");
  }

  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
