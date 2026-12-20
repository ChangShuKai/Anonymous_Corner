"use client";

import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  Megaphone,
  MessageSquareHeart,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useState } from "react";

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

export default function PublicHomeClient({
  initialData,
}: {
  initialData: PublicHomeData;
}) {
  const { homepage, site, announcements, images, posts } = initialData;

  const [nickname, setNickname] = useState("");
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("心事傾訴");
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{
    type: "success" | "error";
    message: string;
    trackingCode?: string;
  } | null>(null);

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

  const heroBanner = images.find((img) => img.usage_slot === "hero" || img.usage_slot === "banner");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitResult(null);
    try {
      const res = await fetch("/api/public/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nickname: nickname.trim() || "匿名訪客",
          category,
          content,
          imageUrl: imageUrl.trim() || "",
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
        setNickname("");
        setImageUrl("");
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
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <MessageSquareHeart className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-bold tracking-tight text-slate-900">
                {site.site_name}
              </div>
              <div className="text-xs text-slate-500 hidden sm:block">
                {site.site_tagline}
              </div>
            </div>
          </div>
          <nav className="flex items-center gap-2 sm:gap-3 text-sm font-medium">
            <a
              href="#submit-section"
              className="rounded-lg px-3 py-1.5 text-slate-700 hover:bg-slate-100 transition"
            >
              匿名投稿
            </a>
            <a
              href="#lookup-section"
              className="rounded-lg px-3 py-1.5 text-slate-700 hover:bg-slate-100 transition"
            >
              進度查詢
            </a>
            <a
              href="#wall-section"
              className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-white hover:bg-slate-800 transition"
            >
              匿名牆
            </a>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="border-b border-slate-200 bg-gradient-to-b from-white to-slate-50">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7 space-y-5">
                <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {homepage.hero_badge}
                </div>
                <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl leading-tight">
                  {homepage.hero_title}
                </h1>
                <p className="max-w-2xl text-base text-slate-600 sm:text-lg leading-relaxed">
                  {homepage.hero_subtitle}
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <a
                    href="#submit-section"
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition"
                  >
                    <Send className="h-4 w-4" />
                    {homepage.cta_primary_label}
                  </a>
                  <a
                    href="#wall-section"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
                  >
                    <Sparkles className="h-4 w-4 text-indigo-600" />
                    {homepage.cta_secondary_label}
                  </a>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
                  {heroBanner && (
                    <div className="overflow-hidden rounded-xl border border-slate-100">
                      <img
                        src={heroBanner.url}
                        alt={heroBanner.alt_text || heroBanner.title}
                        className="h-40 w-full object-cover"
                      />
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Lock className="h-4 w-4 text-indigo-600" />
                    {homepage.guidelines_title}
                  </div>
                  <ul className="space-y-2.5 text-sm text-slate-600">
                    {(Array.isArray(homepage.guidelines_items)
                      ? homepage.guidelines_items
                      : []
                    ).map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-600" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Announcements */}
        {homepage.show_announcements && announcements.length > 0 && (
          <section className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
            <div className="space-y-3">
              {announcements.map((ann) => {
                const badgeStyle =
                  ann.level === "urgent"
                    ? "border-rose-200 bg-rose-50 text-rose-900"
                    : ann.level === "warning"
                    ? "border-amber-200 bg-amber-50 text-amber-900"
                    : "border-sky-200 bg-sky-50 text-sky-900";
                return (
                  <div
                    key={ann.id}
                    className={`rounded-xl border px-4 py-3.5 ${badgeStyle}`}
                  >
                    <div className="flex items-start gap-3">
                      <Megaphone className="mt-0.5 h-4 w-4 shrink-0" />
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
                          <span>{ann.title}</span>
                          {ann.is_pinned && (
                            <span className="rounded bg-white/80 px-2 py-0.5 text-[11px] font-semibold">
                              置頂公告
                            </span>
                          )}
                        </div>
                        <p className="text-sm opacity-90 whitespace-pre-wrap">
                          {ann.content}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Submit & Lookup */}
        <section
          id="submit-section"
          className="mx-auto max-w-6xl px-4 py-10 sm:px-6"
        >
          <div className="grid gap-8 lg:grid-cols-12">
            {/* Submission Form */}
            <div className="lg:col-span-7">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
                <div className="mb-6">
                  <h2 className="text-xl font-bold text-slate-900">
                    送出匿名投稿
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    無須註冊或登入。系統採零信任防護過濾惡意內容與重複洗版。
                  </p>
                </div>

                {site.maintenance_mode || !site.submission_enabled ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                    目前站方暫停接收新投稿，請稍後再回來看看。
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1.5">
                          匿名暱稱（選填）
                        </label>
                        <input
                          type="text"
                          value={nickname}
                          onChange={(e) => setNickname(e.target.value)}
                          maxLength={40}
                          placeholder="例如：凌晨三點的貓"
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1.5">
                          投稿分類
                        </label>
                        <select
                          value={category}
                          onChange={(e) =>
                            setCategory(e.target.value as (typeof CATEGORIES)[number])
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-sm font-medium text-slate-700">
                          你想說的話 <span className="text-rose-500">*</span>
                        </label>
                        <span className="text-xs text-slate-400">
                          {content.length} / {maxLen}
                        </span>
                      </div>
                      <textarea
                        required
                        rows={5}
                        maxLength={maxLen}
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        placeholder="寫下你的心情、故事或想法..."
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm leading-relaxed focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">
                        附圖連結（選填，僅支援安全 https:// 圖片網址）
                      </label>
                      <input
                        type="url"
                        value={imageUrl}
                        onChange={(e) => setImageUrl(e.target.value)}
                        placeholder="https://..."
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>

                    {submitResult && (
                      <div
                        className={`rounded-xl border p-4 text-sm ${
                          submitResult.type === "success"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                            : "border-rose-200 bg-rose-50 text-rose-900"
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
                              <p className="mt-1.5 font-mono text-xs bg-white/80 inline-block rounded px-2.5 py-1 border border-emerald-200">
                                查詢代碼：{submitResult.trackingCode}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting || content.trim().length < 4}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 transition"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          安全檢查與送出中...
                        </>
                      ) : (
                        <>
                          <Send className="h-4 w-4" />
                          送出匿名投稿
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            </div>

            {/* Tracking Code Lookup */}
            <div id="lookup-section" className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-5">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    投稿進度查詢
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    輸入送出後取得的代碼（例如 AC-1A2B3C4D），查看審核進度與站長回覆。
                  </p>
                </div>

                <form onSubmit={handleLookup} className="flex gap-2">
                  <input
                    type="text"
                    value={lookupCode}
                    onChange={(e) => setLookupCode(e.target.value)}
                    placeholder="AC-XXXXXXXX"
                    className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono uppercase focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    type="submit"
                    disabled={lookupLoading || !lookupCode.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition"
                  >
                    {lookupLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Search className="h-4 w-4" />
                    )}
                    查詢
                  </button>
                </form>

                {lookupError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                    {lookupError}
                  </div>
                )}

                {lookupData && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-slate-900">
                        {lookupData.trackingCode}
                      </span>
                      <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
                        {lookupData.statusLabel}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">
                      分類：{lookupData.category} · 送出時間：
                      {new Date(lookupData.createdAt).toLocaleString("zh-TW")}
                    </div>
                    {lookupData.adminReply && (
                      <div className="mt-2 rounded-lg border border-indigo-100 bg-white p-3 text-slate-700">
                        <div className="text-xs font-semibold text-indigo-600 mb-1">
                          站方回覆
                        </div>
                        <p className="whitespace-pre-wrap">{lookupData.adminReply}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Published Wall */}
        {homepage.show_published_wall && (
          <section
            id="wall-section"
            className="mx-auto max-w-6xl px-4 pb-16 sm:px-6"
          >
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">匿名角落牆</h2>
                <p className="text-sm text-slate-500">
                  已通過審核並公開展示的匿名心聲
                </p>
              </div>
              <span className="rounded-full bg-slate-200/80 px-3 py-1 text-xs font-semibold text-slate-700">
                共 {posts.length} 則公開投稿
              </span>
            </div>

            {posts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
                目前尚無公開投稿，歡迎成為第一個分享心情的人。
              </div>
            ) : (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {posts.map((post) => (
                  <article
                    key={post.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-md transition"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                          {post.category}
                        </span>
                        <span className="font-mono text-xs text-slate-400">
                          {post.tracking_code}
                        </span>
                      </div>
                      {post.image_url && (
                        <div className="overflow-hidden rounded-xl border border-slate-100">
                          <img
                            src={post.image_url}
                            alt="投稿附圖"
                            className="h-44 w-full object-cover"
                          />
                        </div>
                      )}
                      <p className="text-sm leading-relaxed text-slate-800 whitespace-pre-wrap break-words">
                        {post.content}
                      </p>
                      {post.admin_reply && (
                        <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3 text-xs text-slate-700">
                          <span className="font-bold text-indigo-700">
                            站長回覆：
                          </span>
                          <span className="whitespace-pre-wrap">
                            {post.admin_reply}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">
                        {post.nickname}
                      </span>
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

      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="mx-auto max-w-6xl px-4 text-center text-xs text-slate-500 sm:px-6">
          {site.footer_text}
        </div>
      </footer>
    </div>
  );
}
