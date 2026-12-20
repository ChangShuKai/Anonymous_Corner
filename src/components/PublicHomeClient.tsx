"use client";

import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Megaphone,
  MessageSquareHeart,
  Search,
  Send,
  X,
} from "lucide-react";
import { useRef, useState } from "react";

export interface PublicHomeData {
  homepage: {
    hero_badge: string;
    hero_title: string;
    hero_subtitle: string;
    cta_primary_label: string;
    cta_secondary_label: string;
    guidelines_title: string;
    guidelines_items: string[];
    show_announcements: boolean;
    show_published_wall: boolean;
  };
  site: {
    site_name: string;
    site_tagline: string;
    footer_text: string;
    submission_enabled: boolean;
    max_content_length: number;
    maintenance_mode: boolean;
  };
  announcements: Array<{
    id: string;
    title: string;
    content: string;
    level: "info" | "warning" | "urgent";
    is_pinned: boolean;
    created_at: string;
  }>;
  images: Array<{
    id: string;
    title: string;
    alt_text: string;
    url: string;
    usage_slot: string;
  }>;
  posts: Array<{
    id: string;
    tracking_code: string;
    nickname: string;
    category: string;
    content: string;
    admin_reply: string | null;
    image_url: string | null;
    published_at: string | null;
    created_at: string;
  }>;
}

const CATEGORIES = [
  "心事傾訴",
  "校園日常",
  "職場吐嘈",
  "告白悄悄話",
  "意見建議",
  "其他",
] as const;

const ALLOWED_IMAGE_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

async function compressImageToDataUrl(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_MIME.has(file.type)) {
    throw new Error("僅支援 PNG、JPG、WebP 或 GIF 圖片格式");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("圖片原始檔案不可超過 10 MB");
  }

  // Preserve animated/small GIF directly if under 1.5 MB
  if (file.type === "image/gif") {
    if (file.size > 1_500_000) {
      throw new Error("GIF 檔案不可超過 1.5 MB");
    }
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("讀取圖片失敗"));
      reader.readAsDataURL(file);
    });
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("無法解析此圖片檔案"));
      el.src = objectUrl;
    });

    const maxDim = 1280;
    let { width, height } = img;
    if (width > maxDim || height > maxDim) {
      const scale = Math.min(maxDim / width, maxDim / height);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("瀏覽器不支援圖片處理");
    }
    ctx.drawImage(img, 0, 0, width, height);

    const outMime = file.type === "image/png" ? "image/png" : "image/jpeg";
    const dataUrl = canvas.toDataURL(
      outMime,
      outMime === "image/jpeg" ? 0.84 : undefined
    );

    if (dataUrl.length > 2_000_000) {
      return canvas.toDataURL("image/jpeg", 0.72);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export default function PublicHomeClient({
  initialData,
}: {
  initialData: PublicHomeData;
}) {
  const { homepage, site, announcements, posts } = initialData;

  const [category, setCategory] =
    useState<(typeof CATEGORIES)[number]>("心事傾訴");
  const [content, setContent] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState("");
  const [imageName, setImageName] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{
    type: "success" | "error";
    message: string;
    trackingCode?: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [lookupCode, setLookupCode] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupData, setLookupData] = useState<{
    trackingCode: string;
    category: string;
    statusLabel: string;
    adminReply: string | null;
    createdAt: string;
  } | null>(null);

  async function handlePhotoSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoBusy(true);
    setSubmitResult(null);
    try {
      const compressed = await compressImageToDataUrl(file);
      setImageDataUrl(compressed);
      setImageName(file.name);
    } catch (err) {
      setSubmitResult({
        type: "error",
        message: err instanceof Error ? err.message : "圖片上傳處理失敗",
      });
      setImageDataUrl("");
      setImageName("");
    } finally {
      setPhotoBusy(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  function clearPhoto() {
    setImageDataUrl("");
    setImageName("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitResult(null);
    try {
      const res = await fetch("/api/public/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          content,
          imageUrl: imageDataUrl || "",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSubmitResult({
          type: "error",
          message: json.error || "送出失敗，請稍後再試",
        });
      } else {
        setSubmitResult({
          type: "success",
          message: json.message || "已成功送出投稿",
          trackingCode: json.trackingCode,
        });
        setContent("");
        clearPhoto();
      }
    } catch {
      setSubmitResult({
        type: "error",
        message: "網路連線異常，請稍後再試",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setLookupLoading(true);
    setLookupError(null);
    setLookupData(null);
    try {
      const res = await fetch(
        `/api/public/submissions/lookup?code=${encodeURIComponent(lookupCode.trim())}`
      );
      const json = await res.json();
      if (!res.ok) {
        setLookupError(json.error || "查詢失敗");
      } else {
        setLookupData(json);
      }
    } catch {
      setLookupError("查詢失敗，請稍後再試");
    } finally {
      setLookupLoading(false);
    }
  }

  const maxLen = site.max_content_length || 1000;

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900">
      {/* Minimalist Top Bar */}
      <header className="sticky top-0 z-30 border-b border-neutral-200/70 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-900 text-white">
              <MessageSquareHeart className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-neutral-900 sm:text-base">
              {site.site_name}
            </span>
          </div>
          <nav className="flex items-center gap-4 text-xs font-medium text-neutral-600 sm:text-sm">
            <a href="#submit-section" className="hover:text-neutral-900 transition">
              投稿
            </a>
            <a href="#lookup-section" className="hover:text-neutral-900 transition">
              查詢
            </a>
            <a href="#wall-section" className="hover:text-neutral-900 transition">
              匿名牆
            </a>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Minimalist Intro + Submission Card */}
        <section
          id="submit-section"
          className="mx-auto max-w-2xl px-4 pt-10 pb-8 sm:px-6 sm:pt-14"
        >
          <div className="mb-8 text-center space-y-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
              {homepage.hero_title}
            </h1>
            <p className="text-sm text-neutral-500 leading-relaxed max-w-lg mx-auto">
              {homepage.hero_subtitle}
            </p>
          </div>

          {/* Announcements (minimalist pill banners) */}
          {homepage.show_announcements && announcements.length > 0 && (
            <div className="mb-6 space-y-2.5">
              {announcements.map((ann) => {
                const badgeStyle =
                  ann.level === "urgent"
                    ? "border-rose-200 bg-rose-50/80 text-rose-900"
                    : ann.level === "warning"
                    ? "border-amber-200 bg-amber-50/80 text-amber-900"
                    : "border-neutral-200 bg-white text-neutral-700";
                return (
                  <div
                    key={ann.id}
                    className={`rounded-2xl border px-4 py-3 text-xs sm:text-sm ${badgeStyle}`}
                  >
                    <div className="flex items-start gap-2.5">
                      <Megaphone className="mt-0.5 h-4 w-4 shrink-0 opacity-75" />
                      <div>
                        <span className="font-semibold">{ann.title}</span>
                        <p className="mt-0.5 opacity-85 whitespace-pre-wrap">
                          {ann.content}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Minimalist Submission Form */}
          <div className="rounded-3xl border border-neutral-200/90 bg-white p-6 sm:p-8 shadow-xs">
            {site.maintenance_mode || !site.submission_enabled ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-center text-sm text-amber-900">
                目前暫停接收新投稿，請稍後再試。
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* 1. 投稿分類 */}
                <div>
                  <label className="block text-xs font-semibold tracking-wide text-neutral-500 mb-2.5">
                    投稿分類
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORIES.map((c) => {
                      const active = category === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setCategory(c)}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition sm:text-sm ${
                            active
                              ? "bg-neutral-900 text-white shadow-xs"
                              : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200/80"
                          }`}
                        >
                          {c}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. 你想說的話 */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label
                      htmlFor="submission-content"
                      className="text-xs font-semibold tracking-wide text-neutral-500"
                    >
                      你想說的話
                    </label>
                    <span className="text-xs text-neutral-400 tabular-nums">
                      {content.length} / {maxLen}
                    </span>
                  </div>
                  <textarea
                    id="submission-content"
                    required
                    rows={6}
                    maxLength={maxLen}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="安靜地寫下你的故事、心事或想說的話..."
                    className="w-full resize-y rounded-2xl border border-neutral-200 bg-neutral-50/50 px-4 py-3.5 text-sm leading-relaxed text-neutral-900 placeholder-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-none transition"
                  />
                </div>

                {/* 3. 照片上傳按鈕 */}
                <div className="space-y-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handlePhotoSelected}
                    className="hidden"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={photoBusy}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-60 transition sm:text-sm"
                    >
                      {photoBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ImagePlus className="h-4 w-4 text-neutral-500" />
                      )}
                      <span>{imageDataUrl ? "更換照片" : "照片上傳"}</span>
                    </button>

                    <button
                      type="submit"
                      disabled={submitting || photoBusy || content.trim().length < 4}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-neutral-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-45 transition"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          送出中...
                        </>
                      ) : (
                        <>
                          <Send className="h-4 w-4" />
                          送出投稿
                        </>
                      )}
                    </button>
                  </div>

                  {imageDataUrl && (
                    <div className="relative inline-block overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50">
                      <img
                        src={imageDataUrl}
                        alt={imageName || "已選擇的照片預覽"}
                        className="max-h-52 w-auto object-contain"
                      />
                      <button
                        type="button"
                        onClick={clearPhoto}
                        aria-label="移除照片"
                        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-neutral-900/75 text-white hover:bg-neutral-900 transition"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                {submitResult && (
                  <div
                    className={`rounded-2xl border p-4 text-sm ${
                      submitResult.type === "success"
                        ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                        : "border-rose-200 bg-rose-50/70 text-rose-900"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {submitResult.type === "success" ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                      )}
                      <div>
                        <p className="font-medium">{submitResult.message}</p>
                        {submitResult.trackingCode && (
                          <p className="mt-1.5 inline-block rounded-lg border border-emerald-200 bg-white px-2.5 py-1 font-mono text-xs">
                            查詢代碼：{submitResult.trackingCode}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </form>
            )}
          </div>
        </section>

        {/* Minimalist Tracking Code Lookup */}
        <section
          id="lookup-section"
          className="mx-auto max-w-2xl px-4 pb-12 sm:px-6"
        >
          <div className="rounded-2xl border border-neutral-200/80 bg-white p-5 sm:p-6">
            <form onSubmit={handleLookup} className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <span className="text-xs font-semibold text-neutral-500 shrink-0">
                投稿進度查詢
              </span>
              <div className="flex flex-1 gap-2">
                <input
                  type="text"
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value)}
                  placeholder="輸入代碼例如 AC-1A2B3C4D"
                  className="flex-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-xs sm:text-sm font-mono uppercase focus:border-neutral-900 focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={lookupLoading || !lookupCode.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-4 py-2 text-xs sm:text-sm font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-50 transition"
                >
                  {lookupLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Search className="h-3.5 w-3.5" />
                  )}
                  查詢
                </button>
              </div>
            </form>

            {lookupError && (
              <p className="mt-3 text-xs text-rose-600">{lookupError}</p>
            )}

            {lookupData && (
              <div className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-neutral-900">
                    {lookupData.trackingCode}
                  </span>
                  <span className="rounded-full bg-neutral-900 px-2.5 py-0.5 text-xs font-medium text-white">
                    {lookupData.statusLabel}
                  </span>
                </div>
                <div className="text-xs text-neutral-500">
                  {lookupData.category} ·{" "}
                  {new Date(lookupData.createdAt).toLocaleString("zh-TW")}
                </div>
                {lookupData.adminReply && (
                  <div className="mt-2 rounded-lg border border-neutral-200 bg-white p-3 text-xs sm:text-sm text-neutral-700">
                    <div className="text-xs font-semibold text-neutral-900 mb-1">
                      站方回覆
                    </div>
                    <p className="whitespace-pre-wrap">{lookupData.adminReply}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Published Wall */}
        {homepage.show_published_wall && (
          <section
            id="wall-section"
            className="mx-auto max-w-4xl px-4 pb-16 sm:px-6"
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold text-neutral-900">匿名角落牆</h2>
              <span className="text-xs text-neutral-500">
                共 {posts.length} 則公開投稿
              </span>
            </div>

            {posts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center text-sm text-neutral-400">
                目前尚無公開投稿
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {posts.map((post) => (
                  <article
                    key={post.id}
                    className="flex flex-col justify-between rounded-2xl border border-neutral-200/90 bg-white p-5"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-medium text-neutral-700">
                          {post.category}
                        </span>
                        <span className="font-mono text-xs text-neutral-400">
                          {post.tracking_code}
                        </span>
                      </div>
                      {post.image_url && (
                        <div className="overflow-hidden rounded-xl border border-neutral-100">
                          <img
                            src={post.image_url}
                            alt="投稿附圖"
                            className="max-h-64 w-full object-cover"
                          />
                        </div>
                      )}
                      <p className="text-sm leading-relaxed text-neutral-800 whitespace-pre-wrap break-words">
                        {post.content}
                      </p>
                      {post.admin_reply && (
                        <div className="rounded-xl bg-neutral-50 border border-neutral-200/70 p-3 text-xs text-neutral-700">
                          <span className="font-semibold text-neutral-900">
                            站長回覆：
                          </span>
                          <span className="whitespace-pre-wrap">
                            {post.admin_reply}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-neutral-100 pt-3 text-xs text-neutral-400">
                      <span>匿名</span>
                      <span>
                        {new Date(
                          post.published_at || post.created_at
                        ).toLocaleDateString("zh-TW")}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="border-t border-neutral-200/80 bg-white py-5">
        <div className="mx-auto max-w-4xl px-4 text-center text-xs text-neutral-400 sm:px-6">
          {site.footer_text}
        </div>
      </footer>
    </div>
  );
}
