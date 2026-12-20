export const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS admin_users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    display_name TEXT NOT NULL DEFAULT 'Site Administrator',
    must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    password_changed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS admin_sessions (
    id TEXT PRIMARY KEY,
    admin_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    csrf_token TEXT NOT NULL,
    ip_address TEXT NOT NULL,
    user_agent TEXT NOT NULL DEFAULT '',
    expires_at TIMESTAMPTZ NOT NULL,
    last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at TIMESTAMPTZ,
    revoke_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_admin_sessions_admin_id ON admin_sessions(admin_id)`,
  `CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires_at ON admin_sessions(expires_at)`,
  `CREATE TABLE IF NOT EXISTS auth_rate_limits (
    rate_key TEXT PRIMARY KEY,
    failed_count INTEGER NOT NULL DEFAULT 0,
    first_failed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_failed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    locked_until TIMESTAMPTZ
  )`,
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    actor_email TEXT,
    actor_id TEXT,
    action TEXT NOT NULL,
    target_type TEXT,
    target_id TEXT,
    ip_address TEXT NOT NULL,
    user_agent TEXT NOT NULL DEFAULT '',
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action)`,
  `CREATE TABLE IF NOT EXISTS submissions (
    id TEXT PRIMARY KEY,
    tracking_code TEXT NOT NULL UNIQUE,
    nickname TEXT NOT NULL DEFAULT '匿名訪客',
    category TEXT NOT NULL DEFAULT '心事傾訴',
    content TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    source_fingerprint TEXT NOT NULL,
    status TEXT NOT NULL CHECK (
      status IN ('pending_reply', 'queued', 'published', 'failed', 'blocked', 'duplicate')
    ),
    admin_reply TEXT,
    moderation_note TEXT,
    block_reason TEXT,
    image_url TEXT,
    published_at TIMESTAMPTZ,
    reviewed_by TEXT,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_submissions_status_created ON submissions(status, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_submissions_fingerprint_created ON submissions(source_fingerprint, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_submissions_content_hash ON submissions(content_hash)`,
  `CREATE TABLE IF NOT EXISTS homepage_config (
    id TEXT PRIMARY KEY,
    hero_badge TEXT NOT NULL,
    hero_title TEXT NOT NULL,
    hero_subtitle TEXT NOT NULL,
    cta_primary_label TEXT NOT NULL,
    cta_secondary_label TEXT NOT NULL,
    guidelines_title TEXT NOT NULL,
    guidelines_items JSONB NOT NULL DEFAULT '[]'::jsonb,
    featured_submission_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    show_announcements BOOLEAN NOT NULL DEFAULT TRUE,
    show_published_wall BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS site_images (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    alt_text TEXT NOT NULL DEFAULT '',
    url TEXT NOT NULL,
    usage_slot TEXT NOT NULL DEFAULT 'gallery',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS announcements (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    level TEXT NOT NULL DEFAULT 'info' CHECK (level IN ('info', 'warning', 'urgent')),
    is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    created_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_announcements_published ON announcements(is_published, is_pinned DESC, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS site_settings (
    id TEXT PRIMARY KEY,
    site_name TEXT NOT NULL,
    site_tagline TEXT NOT NULL,
    footer_text TEXT NOT NULL,
    submission_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    require_moderation BOOLEAN NOT NULL DEFAULT TRUE,
    max_content_length INTEGER NOT NULL DEFAULT 1000,
    blocked_keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
    duplicate_window_minutes INTEGER NOT NULL DEFAULT 30,
    maintenance_mode BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS security_settings (
    id TEXT PRIMARY KEY,
    session_ttl_minutes INTEGER NOT NULL DEFAULT 480,
    session_idle_minutes INTEGER NOT NULL DEFAULT 30,
    max_login_attempts INTEGER NOT NULL DEFAULT 5,
    lockout_minutes INTEGER NOT NULL DEFAULT 15,
    submission_rate_limit_per_10m INTEGER NOT NULL DEFAULT 5,
    enforce_strict_csrf BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
];

export const DEFAULT_HOMEPAGE_CONFIG = {
  id: "default",
  hero_badge: "安全匿名樹洞 · Zero-Trust 守護",
  hero_title: "把說不出口的話，安心留在這裡",
  hero_subtitle:
    "不需要帳號、不留下真實身份。每一則投稿都會經過溫柔而嚴謹的審核，只留下真誠與理解。",
  cta_primary_label: "立即匿名投稿",
  cta_secondary_label: "瀏覽匿名牆",
  guidelines_title: "投稿守則與安全承諾",
  guidelines_items: [
    "請勿張貼他人真實姓名、聯絡方式、住址或任何可識別個人隱私的資訊。",
    "禁止仇恨言論、霸凌威脅、違法內容與惡意洗版，違規內容將由系統自動攔截。",
    "我們不紀錄或公開你的真實身份，僅以不可逆雜湊防止重複洗版與惡意攻擊。",
  ],
  featured_submission_ids: [],
  show_announcements: true,
  show_published_wall: true,
};

export const DEFAULT_SITE_SETTINGS = {
  id: "default",
  site_name: "匿名角落 Anonymous Corner",
  site_tagline: "安靜傾聽每一份無法署名的心情",
  footer_text: "Anonymous Corner · 零信任防護架構",
  submission_enabled: true,
  require_moderation: true,
  max_content_length: 1000,
  blocked_keywords: ["色情", "賭博", "詐騙", "暴力威脅", "個資外洩"],
  duplicate_window_minutes: 30,
  maintenance_mode: false,
};

export const DEFAULT_SECURITY_SETTINGS = {
  id: "default",
  session_ttl_minutes: Number(process.env.SESSION_TTL_MINUTES || 480),
  session_idle_minutes: Number(process.env.SESSION_IDLE_MINUTES || 30),
  max_login_attempts: Number(process.env.RATE_LIMIT_MAX_ATTEMPTS || 5),
  lockout_minutes: Number(process.env.RATE_LIMIT_LOCK_MINUTES || 15),
  submission_rate_limit_per_10m: 5,
  enforce_strict_csrf: true,
};
