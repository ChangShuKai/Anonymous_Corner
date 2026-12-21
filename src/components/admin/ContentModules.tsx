"use client";

import {
  AlertTriangle,
  Edit3,
  ImagePlus,
  Loader2,
  Pin,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import BeginnerGuide from "./BeginnerGuide";
import type { AdminFetchFn, NotifyFn } from "./types";

/* ==================== 3. 首頁管理 ==================== */
export function HomepageModule({
  adminFetch,
  notify,
}: {
  adminFetch: AdminFetchFn;
  notify: NotifyFn;
}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    hero_badge: "",
    hero_title: "",
    hero_subtitle: "",
    cta_primary_label: "",
    cta_secondary_label: "",
    guidelines_title: "",
    guidelinesText: "",
    show_announcements: true,
    show_published_wall: true,
  });

  useEffect(() => {
    (async () => {
      try {
        const res = await adminFetch<{
          config: {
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
        }>("/api/admin/homepage");
        if (res.config) {
          setForm({
            hero_badge: res.config.hero_badge,
            hero_title: res.config.hero_title,
            hero_subtitle: res.config.hero_subtitle,
            cta_primary_label: res.config.cta_primary_label,
            cta_secondary_label: res.config.cta_secondary_label,
            guidelines_title: res.config.guidelines_title,
            guidelinesText: (res.config.guidelines_items || []).join("\n"),
            show_announcements: res.config.show_announcements,
            show_published_wall: res.config.show_published_wall,
          });
        }
      } catch (err) {
        notify("error", err instanceof Error ? err.message : "載入首頁設定失敗");
      } finally {
        setLoading(false);
      }
    })();
  }, [adminFetch, notify]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const guidelines_items = form.guidelinesText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      await adminFetch("/api/admin/homepage", {
        method: "PUT",
        body: JSON.stringify({
          hero_badge: form.hero_badge,
          hero_title: form.hero_title,
          hero_subtitle: form.hero_subtitle,
          cta_primary_label: form.cta_primary_label,
          cta_secondary_label: form.cta_secondary_label,
          guidelines_title: form.guidelines_title,
          guidelines_items,
          show_announcements: form.show_announcements,
          show_published_wall: form.show_published_wall,
        }),
      });
      notify("success", "已更新首頁設定");
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "儲存失敗");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        載入中...
      </div>
    );
  }

  function applyHomepageSample() {
    setForm((prev) => ({
      ...prev,
      hero_badge: "安全匿名樹洞",
      hero_title: "把說不出口的話，安心留在這裡",
      hero_subtitle: "不需要帳號，安靜地留下你的故事、心事或日常片段。",
      cta_primary_label: "寫下心情",
      cta_secondary_label: "逛逛匿名牆",
      guidelines_title: "匿名牆小公約",
      guidelinesText:
        "請勿公開他人真實姓名與聯絡方式\n禁止惡意人身攻擊與廣告洗版\n每則投稿都會經過管理員審核",
    }));
    notify("success", "已套用首頁範例文字，記得點擊「儲存首頁設定」生效");
  }

  return (
    <div className="space-y-5 max-w-3xl">
      <BeginnerGuide
        title="首頁管理說明"
        description="這裡控制公開首頁上方的大標題與副標題文字，以及是否要在前台顯示「公告」與「公開匿名牆」。不清楚怎麼寫時，可先套用右側範例。"
        sampleLabel="一鍵套用推薦範例"
        onApplySample={applyHomepageSample}
      />
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5"
      >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            Hero 標章文字
          </label>
          <input
            type="text"
            required
            value={form.hero_badge}
            onChange={(e) => setForm({ ...form, hero_badge: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            守則區塊標題
          </label>
          <input
            type="text"
            required
            value={form.guidelines_title}
            onChange={(e) =>
              setForm({ ...form, guidelines_title: e.target.value })
            }
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1.5">
          主視覺標題 (Hero Title)
        </label>
        <input
          type="text"
          required
          value={form.hero_title}
          onChange={(e) => setForm({ ...form, hero_title: e.target.value })}
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1.5">
          副標題說明
        </label>
        <textarea
          rows={3}
          required
          value={form.hero_subtitle}
          onChange={(e) => setForm({ ...form, hero_subtitle: e.target.value })}
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            主要按鈕文字
          </label>
          <input
            type="text"
            required
            value={form.cta_primary_label}
            onChange={(e) =>
              setForm({ ...form, cta_primary_label: e.target.value })
            }
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            次要按鈕文字
          </label>
          <input
            type="text"
            required
            value={form.cta_secondary_label}
            onChange={(e) =>
              setForm({ ...form, cta_secondary_label: e.target.value })
            }
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1.5">
          投稿守則條目（每行一條）
        </label>
        <textarea
          rows={4}
          value={form.guidelinesText}
          onChange={(e) => setForm({ ...form, guidelinesText: e.target.value })}
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
        />
      </div>

      <div className="flex flex-wrap gap-6 pt-1">
        <label className="inline-flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={form.show_announcements}
            onChange={(e) =>
              setForm({ ...form, show_announcements: e.target.checked })
            }
            className="h-4 w-4 rounded border-slate-300 text-indigo-600"
          />
          首頁顯示公告區塊
        </label>
        <label className="inline-flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={form.show_published_wall}
            onChange={(e) =>
              setForm({ ...form, show_published_wall: e.target.checked })
            }
            className="h-4 w-4 rounded border-slate-300 text-indigo-600"
          />
          首頁顯示公開匿名牆
        </label>
      </div>

      <div className="pt-2">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          儲存首頁設定
        </button>
      </div>
    </form>
    </div>
  );
}

/* ==================== 4. 圖片管理 ==================== */
interface SiteImage {
  id: string;
  title: string;
  alt_text: string;
  url: string;
  usage_slot: "hero" | "banner" | "avatar" | "gallery";
  is_active: boolean;
  created_at: string;
}

export function ImagesModule({
  adminFetch,
  notify,
}: {
  adminFetch: AdminFetchFn;
  notify: NotifyFn;
}) {
  const [items, setItems] = useState<SiteImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SiteImage | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [form, setForm] = useState({
    title: "",
    alt_text: "",
    url: "",
    usage_slot: "banner" as "hero" | "banner" | "avatar" | "gallery",
  });

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type)) {
      notify("error", "僅支援 PNG、JPG、WebP、GIF 圖片");
      return;
    }
    if (file.size > 1_500_000) {
      notify("error", "上傳圖片大小不可超過 1.5 MB");
      return;
    }
    setUploadingFile(true);
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      setForm((prev) => ({
        ...prev,
        title: prev.title || file.name.replace(/\.[^.]+$/, "").slice(0, 60),
        url: result,
      }));
      setUploadingFile(false);
    };
    reader.onerror = () => {
      notify("error", "讀取圖片失敗");
      setUploadingFile(false);
    };
    reader.readAsDataURL(file);
  }

  const loadImages = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ items: SiteImage[] }>("/api/admin/images");
      setItems(res.items);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "載入圖片失敗");
    } finally {
      setLoading(false);
    }
  }, [adminFetch, notify]);

  useEffect(() => {
    void loadImages();
  }, [loadImages]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await adminFetch("/api/admin/images", {
        method: "POST",
        body: JSON.stringify({ ...form, is_active: true }),
      });
      notify("success", "已新增圖片素材");
      setForm({ title: "", alt_text: "", url: "", usage_slot: "banner" });
      await loadImages();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "新增圖片失敗");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(img: SiteImage) {
    try {
      await adminFetch(`/api/admin/images/${img.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !img.is_active }),
      });
      notify("success", img.is_active ? "已停用圖片" : "已啟用圖片");
      await loadImages();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "更新失敗");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await adminFetch(`/api/admin/images/${deleteTarget.id}`, {
        method: "DELETE",
      });
      notify("success", "已刪除圖片");
      setDeleteTarget(null);
      await loadImages();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "刪除失敗");
    }
  }

  return (
    <div className="space-y-6">
      <BeginnerGuide
        title="圖片管理說明"
        description="可貼上安全的 https:// 圖片連結，或直接點「從裝置選擇圖片」上傳（支援 PNG / JPG / WebP / GIF）。例：名稱填「十月主題橫幅」、用途選「橫幅 Banner」。"
      />
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
      >
        <h3 className="text-sm font-bold text-slate-900">新增安全圖片資源</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            required
            placeholder="圖片名稱"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="替代文字 (Alt)"
            value={form.alt_text}
            onChange={(e) => setForm({ ...form, alt_text: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={form.usage_slot}
            onChange={(e) =>
              setForm({
                ...form,
                usage_slot: e.target.value as SiteImage["usage_slot"],
              })
            }
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="hero">Hero 主圖</option>
            <option value="banner">橫幅 Banner</option>
            <option value="avatar">頭像</option>
            <option value="gallery">一般圖庫</option>
          </select>
          <input
            type="text"
            required
            placeholder="https://... 或由下方上傳圖片"
            value={form.url}
            onChange={(e) => setForm({ ...form, url: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploadingFile}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {uploadingFile ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ImagePlus className="h-4 w-4" />
            )}
            從裝置選擇圖片
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            新增圖片
          </button>
        </div>
        {form.url && (
          <div className="pt-1">
            <img
              src={form.url}
              alt="預覽"
              className="max-h-36 rounded-xl border border-slate-200 object-contain"
            />
          </div>
        )}
      </form>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white py-12 text-center text-sm text-slate-500">
          載入中...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center text-sm text-slate-500">
          尚未新增任何圖片素材。
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((img) => (
            <div
              key={img.id}
              className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm flex flex-col"
            >
              <img
                src={img.url}
                alt={img.alt_text || img.title}
                className="h-40 w-full object-cover bg-slate-100"
              />
              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-semibold text-sm text-slate-900">
                      {img.title}
                    </div>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                      {img.usage_slot}
                    </span>
                  </div>
                  {img.alt_text && (
                    <p className="mt-1 text-xs text-slate-500">{img.alt_text}</p>
                  )}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => void toggleActive(img)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      img.is_active
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {img.is_active ? "啟用中" : "已停用"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(img)}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    刪除
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-rose-600 font-bold">
              <AlertTriangle className="h-5 w-5" />
              確認刪除圖片「{deleteTarget.title}」？
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => void confirmDelete()}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white"
              >
                確認刪除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== 5. 公告管理 ==================== */
interface Announcement {
  id: string;
  title: string;
  content: string;
  level: "info" | "warning" | "urgent";
  is_pinned: boolean;
  is_published: boolean;
  created_at: string;
}

export function AnnouncementsModule({
  adminFetch,
  notify,
}: {
  adminFetch: AdminFetchFn;
  notify: NotifyFn;
}) {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Announcement | null>(null);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [form, setForm] = useState({
    title: "",
    content: "",
    level: "info" as "info" | "warning" | "urgent",
    is_pinned: false,
    is_published: true,
  });

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setEditSaving(true);
    try {
      await adminFetch(`/api/admin/announcements/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: editing.title,
          content: editing.content,
          level: editing.level,
          is_pinned: editing.is_pinned,
          is_published: editing.is_published,
        }),
      });
      notify("success", "已更新公告內容");
      setEditing(null);
      await loadList();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "更新公告失敗");
    } finally {
      setEditSaving(false);
    }
  }

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ items: Announcement[] }>(
        "/api/admin/announcements"
      );
      setItems(res.items);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "載入公告失敗");
    } finally {
      setLoading(false);
    }
  }, [adminFetch, notify]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await adminFetch("/api/admin/announcements", {
        method: "POST",
        body: JSON.stringify(form),
      });
      notify("success", "已發布新公告");
      setForm({
        title: "",
        content: "",
        level: "info",
        is_pinned: false,
        is_published: true,
      });
      await loadList();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "新增公告失敗");
    } finally {
      setSaving(false);
    }
  }

  async function toggleField(
    item: Announcement,
    field: "is_pinned" | "is_published"
  ) {
    try {
      await adminFetch(`/api/admin/announcements/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ [field]: !item[field] }),
      });
      notify("success", "已更新公告狀態");
      await loadList();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "更新失敗");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await adminFetch(`/api/admin/announcements/${deleteTarget.id}`, {
        method: "DELETE",
      });
      notify("success", "已刪除公告");
      setDeleteTarget(null);
      await loadList();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "刪除失敗");
    }
  }

  function applyAnnouncementSample() {
    setForm({
      title: "歡迎來到匿名角落｜投稿小提醒",
      content:
        "這裡是大家的樹洞，送出前請確認不包含他人真實姓名或隱私資訊；管理員審核後會精選製作為 IG 卡片或公開於匿名牆。",
      level: "info",
      is_pinned: true,
      is_published: true,
    });
    notify("success", "已帶入公告範例內容，可直接點「新增公告」發布");
  }

  return (
    <div className="space-y-6">
      <BeginnerGuide
        title="公告管理說明"
        description="公告會顯示在公開前台投稿框上方，適合用來通知活動、徵稿主題或版規提醒。勾選「置頂顯示」可固定在最上方。"
        sampleLabel="帶入範例公告"
        onApplySample={applyAnnouncementSample}
      />
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 max-w-3xl"
      >
        <h3 className="text-sm font-bold text-slate-900">建立新公告</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <input
              type="text"
              required
              placeholder="公告標題"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <select
            value={form.level}
            onChange={(e) =>
              setForm({
                ...form,
                level: e.target.value as Announcement["level"],
              })
            }
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
          >
            <option value="info">一般資訊 (Info)</option>
            <option value="warning">提醒警告 (Warning)</option>
            <option value="urgent">重要緊急 (Urgent)</option>
          </select>
        </div>
        <textarea
          rows={3}
          required
          placeholder="公告內文..."
          value={form.content}
          onChange={(e) => setForm({ ...form, content: e.target.value })}
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
        />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-5">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.is_pinned}
                onChange={(e) =>
                  setForm({ ...form, is_pinned: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300"
              />
              置頂顯示
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.is_published}
                onChange={(e) =>
                  setForm({ ...form, is_published: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300"
              />
              立即公開
            </label>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            新增公告
          </button>
        </div>
      </form>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white py-12 text-center text-sm text-slate-500">
          載入中...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center text-sm text-slate-500">
          目前沒有任何公告。
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900">{item.title}</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                    {item.level}
                  </span>
                  {item.is_pinned && (
                    <span className="inline-flex items-center gap-1 rounded bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                      <Pin className="h-3 w-3" />
                      置頂
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-600 whitespace-pre-wrap">
                  {item.content}
                </p>
                <div className="text-xs text-slate-400">
                  {new Date(item.created_at).toLocaleString("zh-TW")}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditing(item)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  編輯
                </button>
                <button
                  type="button"
                  onClick={() => void toggleField(item, "is_pinned")}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {item.is_pinned ? "取消置頂" : "設為置頂"}
                </button>
                <button
                  type="button"
                  onClick={() => void toggleField(item, "is_published")}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                    item.is_published
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {item.is_published ? "公開中" : "已隱藏"}
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(item)}
                  className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  刪除
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">編輯公告</h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  value={editing.title}
                  onChange={(e) =>
                    setEditing({ ...editing, title: e.target.value })
                  }
                  className="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                  value={editing.level}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      level: e.target.value as Announcement["level"],
                    })
                  }
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="info">一般資訊</option>
                  <option value="warning">提醒警告</option>
                  <option value="urgent">重要緊急</option>
                </select>
              </div>
              <textarea
                rows={4}
                required
                value={editing.content}
                onChange={(e) =>
                  setEditing({ ...editing, content: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {editSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                  儲存更新
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-rose-600 font-bold">
              <AlertTriangle className="h-5 w-5" />
              確認刪除公告「{deleteTarget.title}」？
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => void confirmDelete()}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white"
              >
                確認刪除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
