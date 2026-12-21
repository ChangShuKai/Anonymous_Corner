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
import { useMemo, useRef, useState } from "react";
import ThemeToggle from "./ThemeToggle";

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
  const [website, setWebsite] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState("");
  const [imageName, setImageName] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [wallCategory, setWallCategory] = useState<string>("全部");
  const [wallSearch, setWallSearch] = useState<string>("");
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredPosts = useMemo(() => {
    const q = wallSearch.trim().toLowerCase();
    return posts.filter((p) => {
      if (wallCategory !== "全部" && p.category !== wallCategory) return false;
      if (
        q &&
        !p.content.toLowerCase().includes(q) &&
        !(p.admin_reply || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [posts, wallCategory, wallSearch]);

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
          website,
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
          message: json.message || "已收到你的匿名投稿，感謝你的分享。",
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

  const maxLen = site.max_content_length || 1000;

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100 transition-colors">
      {/* Minimalist Top Bar */}
      <header className="sticky top-0 z-30 border-b border-neutral-200/70 bg-white/85 backdrop-blur dark:border-neutral-800/80 dark:bg-neutral-950/85">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900">
              <MessageSquareHeart className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-neutral-900 dark:text-neutral-100 sm:text-base">
              {site.site_name}
            </span>
          </div>
          <nav className="flex items-center gap-4 text-xs font-medium text-neutral-600 dark:text-neutral-400 sm:text-sm">
            <a
              href="#submit-section"
              className="hover:text-neutral-900 dark:hover:text-neutral-100 transition"
            >
              投稿
            </a>
            <a
              href="#wall-section"
              className="hover:text-neutral-900 dark:hover:text-neutral-100 transition"
            >
              匿名牆
            </a>
            <ThemeToggle compact />
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Minimalist Intro + Submission Card */}
        <section
          id="submit-section"
          className="mx-auto max-w-2xl px-4 pt-10 pb-12 sm:px-6 sm:pt-14"
        >
          <div className="mb-8 text-center space-y-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 sm:text-3xl">
              {homepage.hero_title}
            </h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed max-w-lg mx-auto">
              {homepage.hero_subtitle}
            </p>
          </div>

          {homepage.show_announcements && announcements.length > 0 && (
            <div className="mb-6 space-y-2.5">
              {announcements.map((ann) => {
                const badgeStyle =
                  ann.level === "urgent"
                    ? "border-rose-200 bg-rose-50/80 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
                    : ann.level === "warning"
                    ? "border-amber-200 bg-amber-50/80 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
                    : "border-neutral-200 bg-white text-neutral-700 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300";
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
          <div className="rounded-3xl border border-neutral-200/90 bg-white p-6 sm:p-8 shadow-xs dark:border-neutral-800 dark:bg-neutral-900">
            {site.maintenance_mode || !site.submission_enabled ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-center text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                目前暫停接收新投稿，請稍後再試。
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                <input
                  type="text"
                  name="website"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="hidden"
                />
                {/* 1. 投稿分類 */}
                <div>
                  <label className="block text-xs font-semibold tracking-wide text-neutral-500 dark:text-neutral-400 mb-2.5">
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
                              ? "bg-neutral-900 text-white shadow-xs dark:bg-neutral-100 dark:text-neutral-900"
                              : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200/80 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700"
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
                      className="text-xs font-semibold tracking-wide text-neutral-500 dark:text-neutral-400"
                    >
                      你想說的話
                    </label>
                    <span
                      className={`text-xs tabular-nums ${
                        content.length >= maxLen * 0.9
                          ? "font-semibold text-amber-600 dark:text-amber-400"
                          : "text-neutral-400 dark:text-neutral-500"
                      }`}
                    >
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
                    onKeyDown={(e) => {
                      if (
                        (e.ctrlKey || e.metaKey) &&
                        e.key === "Enter" &&
                        !submitting &&
                        !photoBusy &&
                        content.trim().length >= 4
                      ) {
                        e.preventDefault();
                        void handleSubmit(e as unknown as React.FormEvent);
                      }
                    }}
                    placeholder="安靜地寫下你的故事、心事或想說的話..."
                    className="w-full resize-y rounded-2xl border border-neutral-200 bg-neutral-50/50 px-4 py-3.5 text-sm leading-relaxed text-neutral-900 placeholder-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-none dark:border-neutral-800 dark:bg-neutral-950/60 dark:text-neutral-100 dark:placeholder-neutral-500 dark:focus:border-neutral-400 dark:focus:bg-neutral-950 transition"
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
                      className="inline-flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700 transition sm:text-sm"
                    >
                      {photoBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ImagePlus className="h-4 w-4 text-neutral-500 dark:text-neutral-400" />
                      )}
                      <span>{imageDataUrl ? "更換照片" : "照片上傳"}</span>
                    </button>

                    <button
                      type="submit"
                      disabled={submitting || photoBusy || content.trim().length < 4}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-neutral-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-white transition"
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
                    <div className="relative inline-block overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-950">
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
                        ? "border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
                        : "border-rose-200 bg-rose-50/70 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {submitResult.type === "success" ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                      )}
                      <p className="font-medium">{submitResult.message}</p>
                    </div>
                  </div>
                )}
              </form>
            )}
          </div>
        </section>

        {/* Published Wall */}
        {homepage.show_published_wall && (
          <section
            id="wall-section"
            className="mx-auto max-w-4xl px-4 pb-16 sm:px-6"
          >
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">
                匿名角落牆
              </h2>
              <span className="text-xs text-neutral-500 dark:text-neutral-400">
                共 {filteredPosts.length} 則公開投稿
              </span>
            </div>

            {posts.length > 0 && (
              <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap gap-1.5">
                  {(["全部", ...CATEGORIES] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setWallCategory(cat)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                        wallCategory === cat
                          ? "bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900"
                          : "bg-white border border-neutral-200 text-neutral-600 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-52">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="text"
                    value={wallSearch}
                    onChange={(e) => setWallSearch(e.target.value)}
                    placeholder="搜尋關鍵字..."
                    className="w-full rounded-xl border border-neutral-200 bg-white py-1.5 pl-8 pr-3 text-xs text-neutral-800 placeholder-neutral-400 focus:border-neutral-900 focus:outline-none dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:focus:border-neutral-400"
                  />
                </div>
              </div>
            )}

            {filteredPosts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center text-sm text-neutral-400 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-500">
                {posts.length === 0 ? "目前尚無公開投稿" : "沒有符合條件的投稿"}
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {filteredPosts.map((post) => (
                  <article
                    key={post.id}
                    className="flex flex-col justify-between rounded-2xl border border-neutral-200/90 bg-white p-5 hover:border-neutral-300 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:border-neutral-700 transition"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-medium text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                          {post.category}
                        </span>
                        <span className="text-xs text-neutral-400 dark:text-neutral-500">
                          {new Date(
                            post.published_at || post.created_at
                          ).toLocaleDateString("zh-TW")}
                        </span>
                      </div>
                      {post.image_url && (
                        <button
                          type="button"
                          onClick={() => setLightboxUrl(post.image_url)}
                          className="block w-full overflow-hidden rounded-xl border border-neutral-100 dark:border-neutral-800 cursor-zoom-in"
                        >
                          <img
                            src={post.image_url}
                            alt="投稿附圖"
                            className="max-h-64 w-full object-cover hover:scale-[1.01] transition-transform"
                          />
                        </button>
                      )}
                      <p className="text-sm leading-relaxed text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap break-words">
                        {post.content}
                      </p>
                      {post.admin_reply && (
                        <div className="rounded-xl bg-neutral-50 border border-neutral-200/70 p-3 text-xs text-neutral-700 dark:bg-neutral-800/70 dark:border-neutral-700 dark:text-neutral-300">
                          <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                            站長回覆：
                          </span>
                          <span className="whitespace-pre-wrap">
                            {post.admin_reply}
                          </span>
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="border-t border-neutral-200/80 bg-white py-5 dark:border-neutral-800 dark:bg-neutral-950">
        <div className="mx-auto max-w-4xl px-4 text-center text-xs text-neutral-400 dark:text-neutral-500 sm:px-6">
          {site.footer_text}
        </div>
      </footer>

      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="關閉大圖預覽"
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="圖片放大預覽"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[92vw] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
