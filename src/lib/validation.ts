import { z } from "zod";

export function stripControlChars(input: string): string {
  // Remove NUL and non-printable control chars except \n, \r, \t
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
}

export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/")) {
    return !trimmed.startsWith("//");
  }
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  }
  // Allow only raster data URIs with verified image magic bytes (forbid SVG/HTML)
  const dataMatch = trimmed.match(
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/i
  );
  if (dataMatch) {
    const mimeSub = dataMatch[1].toLowerCase();
    const b64 = dataMatch[2];
    if (b64.length > 2_200_000) return false;
    const head = Buffer.from(b64.slice(0, 24), "base64");
    if (mimeSub === "png") {
      return (
        head.length >= 4 &&
        head[0] === 0x89 &&
        head[1] === 0x50 &&
        head[2] === 0x4e &&
        head[3] === 0x47
      );
    }
    if (mimeSub === "jpeg" || mimeSub === "jpg") {
      return (
        head.length >= 3 &&
        head[0] === 0xff &&
        head[1] === 0xd8 &&
        head[2] === 0xff
      );
    }
    if (mimeSub === "gif") {
      return (
        head.length >= 4 &&
        head[0] === 0x47 &&
        head[1] === 0x49 &&
        head[2] === 0x46 &&
        head[3] === 0x38
      );
    }
    if (mimeSub === "webp") {
      return (
        head.length >= 12 &&
        head.subarray(0, 4).toString("ascii") === "RIFF" &&
        head.subarray(8, 12).toString("ascii") === "WEBP"
      );
    }
    return false;
  }
  return false;
}

export const safeImageUrlSchema = z
  .string()
  .trim()
  .max(2_300_000)
  .refine(isSafeImageUrl, "圖片格式不安全或超過大小限制");

export const loginSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(256),
});

export const changePasswordSchema = z.object({
  oldPassword: z.string().min(1).max(256),
  newPassword: z
    .string()
    .min(10, "新密碼至少需 10 個字元")
    .max(256)
    .refine(
      (v) => /[A-Z]/.test(v) && /[a-z]/.test(v) && /[0-9]/.test(v),
      "新密碼需包含大寫英文字母、小寫英文字母與數字"
    ),
});

export const publicSubmissionSchema = z.object({
  nickname: z
    .string()
    .trim()
    .max(40)
    .optional()
    .transform((v) => stripControlChars(v || "匿名訪客") || "匿名訪客"),
  category: z
    .enum([
      "匿名提問",
      "心得分享",
      "心事傾訴",
      "校園日常",
      "職場吐嘈",
      "告白悄悄話",
      "意見建議",
      "其他",
    ])
    .default("心事傾訴"),
  content: z
    .string()
    .trim()
    .min(4, "投稿內容至少需要 4 個字")
    .max(2000)
    .transform(stripControlChars),
  imageUrl: safeImageUrlSchema.optional().or(z.literal("")),
  website: z.string().max(100).optional(),
});

export const adminSubmissionUpdateSchema = z.object({
  action: z
    .enum([
      "approve",
      "reject",
      "publish",
      "edit",
      "block",
      "mark_duplicate",
      "queue",
    ])
    .optional(),
  nickname: z.string().trim().min(1).max(40).transform(stripControlChars).optional(),
  category: z.string().trim().min(1).max(40).transform(stripControlChars).optional(),
  content: z.string().trim().min(1).max(2000).transform(stripControlChars).optional(),
  adminReply: z.string().trim().max(2000).transform(stripControlChars).nullable().optional(),
  moderationNote: z.string().trim().max(500).transform(stripControlChars).nullable().optional(),
  blockReason: z.string().trim().max(300).transform(stripControlChars).nullable().optional(),
  imageUrl: safeImageUrlSchema.nullable().optional(),
  cardNumber: z.number().int().min(1).max(9999).optional(),
  status: z
    .enum([
      "pending_reply",
      "queued",
      "published",
      "failed",
      "blocked",
      "duplicate",
    ])
    .optional(),
});

export const adminSubmissionBatchSchema = z.object({
  ids: z.array(z.string().trim().min(1).max(80)).min(1).max(50),
  action: z.enum(["approve", "publish", "reject", "block", "delete"]),
});

export const homepageConfigSchema = z.object({
  hero_badge: z.string().trim().min(1).max(80).transform(stripControlChars),
  hero_title: z.string().trim().min(1).max(160).transform(stripControlChars),
  hero_subtitle: z.string().trim().min(1).max(500).transform(stripControlChars),
  cta_primary_label: z.string().trim().min(1).max(40).transform(stripControlChars),
  cta_secondary_label: z.string().trim().min(1).max(40).transform(stripControlChars),
  guidelines_title: z.string().trim().min(1).max(80).transform(stripControlChars),
  guidelines_items: z
    .array(z.string().trim().min(1).max(300).transform(stripControlChars))
    .max(10),
  show_announcements: z.boolean(),
  show_published_wall: z.boolean(),
});

export const siteImageCreateSchema = z.object({
  title: z.string().trim().min(1).max(100).transform(stripControlChars),
  alt_text: z.string().trim().max(200).transform(stripControlChars).default(""),
  url: safeImageUrlSchema,
  usage_slot: z.enum(["hero", "banner", "avatar", "gallery"]).default("gallery"),
  is_active: z.boolean().default(true),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(1).max(120).transform(stripControlChars),
  content: z.string().trim().min(1).max(2000).transform(stripControlChars),
  level: z.enum(["info", "warning", "urgent"]).default("info"),
  is_pinned: z.boolean().default(false),
  is_published: z.boolean().default(true),
});

export const siteSettingsSchema = z.object({
  site_name: z.string().trim().min(1).max(80).transform(stripControlChars),
  site_tagline: z.string().trim().min(1).max(160).transform(stripControlChars),
  footer_text: z.string().trim().min(1).max(200).transform(stripControlChars),
  submission_enabled: z.boolean(),
  require_moderation: z.boolean(),
  max_content_length: z.number().int().min(50).max(2000),
  blocked_keywords: z
    .array(z.string().trim().min(1).max(50).transform(stripControlChars))
    .max(100),
  duplicate_window_minutes: z.number().int().min(1).max(1440),
  maintenance_mode: z.boolean(),
  comments_enabled: z.boolean().default(true),
  comments_require_moderation: z.boolean().default(false),
});

export function isSafeLinkUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("#")) return /^#[a-zA-Z0-9_-]{1,64}$/.test(trimmed);
  if (trimmed.startsWith("/")) return !trimmed.startsWith("//");
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export const contentCardSchema = z.object({
  title: z.string().trim().min(1, "請輸入卡片標題").max(120).transform(stripControlChars),
  body: z.string().trim().min(1, "請輸入文案內容").max(3000).transform(stripControlChars),
  tag: z.string().trim().max(32).transform(stripControlChars).default(""),
  image_url: safeImageUrlSchema.nullable().optional().or(z.literal("")),
  link_label: z.string().trim().max(40).transform(stripControlChars).default(""),
  link_url: z
    .string()
    .trim()
    .max(500)
    .refine(isSafeLinkUrl, "按鈕連結僅支援安全網址或頁內錨點")
    .default(""),
  sort_order: z.number().int().min(-999).max(9999).default(0),
  is_published: z.boolean().default(true),
});

export const publicCommentSchema = z.object({
  targetType: z.enum(["submission", "card"]),
  targetId: z.string().trim().min(1).max(80),
  authorLabel: z
    .string()
    .trim()
    .max(24)
    .optional()
    .transform((v) => stripControlChars(v || "匿名訪客") || "匿名訪客"),
  content: z
    .string()
    .trim()
    .min(2, "留言心得至少需要 2 個字")
    .max(500, "留言心得不可超過 500 字")
    .transform(stripControlChars),
  website: z.string().max(100).optional(),
});

export const adminCommentPatchSchema = z.object({
  status: z.enum(["published", "pending", "hidden", "blocked"]),
});

export const securitySettingsSchema = z.object({
  session_ttl_minutes: z.number().int().min(10).max(43200),
  session_idle_minutes: z.number().int().min(5).max(1440),
  max_login_attempts: z.number().int().min(3).max(20),
  lockout_minutes: z.number().int().min(1).max(1440),
  submission_rate_limit_per_10m: z.number().int().min(1).max(100),
  enforce_strict_csrf: z.boolean(),
});
