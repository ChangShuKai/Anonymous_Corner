"use client";

import {
  AlertTriangle,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import BeginnerGuide from "./BeginnerGuide";
import type { AdminFetchFn, NotifyFn } from "./types";

/* ==================== 卡片區塊管理 ==================== */
interface ContentCardItem {
  id: string;
  title: string;
  body: string;
  tag: string;
  image_url: string | null;
  link_label: string;
  link_url: string;
  sort_order: number;
  is_published: boolean;
  created_at: string;
}

export function CardsModule({
  adminFetch,
  notify,
}: {
  adminFetch: AdminFetchFn;
  notify: NotifyFn;
}) {
  const [items, setItems] = useState<ContentCardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<ContentCardItem | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ContentCardItem | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const editFileRef = useRef<HTMLInputElement | null>(null);

  const [form, setForm] = useState({
    title: "",
    body: "",
    tag: "",
    image_url: "",
    link_label: "",
    link_url: "",
    sort_order: 0,
    is_published: true,
  });

  const loadCards = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ items: ContentCardItem[] }>(
        "/api/admin/cards"
      );
      setItems(res.items);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "載入卡片區塊失敗");
    } finally {
      setLoading(false);
    }
  }, [adminFetch, notify]);

  useEffect(() => {
    void loadCards();
  }, [loadCards]);

  function handleImageSelect(
    e: React.ChangeEvent<HTMLInputElement>,
    onResult: (dataUrl: string) => void
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (
      !["image/png", "image/jpeg", "image/webp", "image/gif"].includes(
        file.type
      )
    ) {
      notify("error", "僅支援 PNG、JPG、WebP 或 GIF 圖片");
      return;
    }
    if (file.size > 1_500_000) {
      notify("error", "圖片大小不可超過 1.5 MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => onResult(String(reader.result || ""));
    reader.onerror = () => notify("error", "讀取圖片失敗");
    reader.readAsDataURL(file);
  }

  function applySampleCard() {
    setForm({
      title: "寫給今晚還睡不著的你",
      body: "如果今天發生了讓你在意的事，或者心裡有個問題一直找不到出口，可以在這裡匿名提問、分享你的心情，也可以在每則故事下方留下溫柔的心得回饋。",
      tag: "本週專題",
      image_url: "",
      link_label: "立即寫下想法",
      link_url: "#submit-section",
      sort_order: 1,
      is_published: true,
    });
    notify("success", "已帶入卡片區塊範例，可直接新增或加上照片");
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await adminFetch("/api/admin/cards", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          sort_order: Number(form.sort_order) || 0,
        }),
      });
      notify("success", "已新增卡片區塊");
      setForm({
        title: "",
        body: "",
        tag: "",
        image_url: "",
        link_label: "",
        link_url: "",
        sort_order: 0,
        is_published: true,
      });
      await loadCards();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "新增失敗");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setEditSaving(true);
    try {
      await adminFetch(`/api/admin/cards/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: editing.title,
          body: editing.body,
          tag: editing.tag,
          image_url: editing.image_url || "",
          link_label: editing.link_label,
          link_url: editing.link_url,
          sort_order: Number(editing.sort_order) || 0,
          is_published: editing.is_published,
        }),
      });
      notify("success", "已更新卡片區塊");
      setEditing(null);
      await loadCards();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "更新失敗");
    } finally {
      setEditSaving(false);
    }
  }

  async function togglePublished(item: ContentCardItem) {
    try {
      await adminFetch(`/api/admin/cards/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_published: !item.is_published }),
      });
      notify("success", item.is_published ? "已隱藏卡片" : "已公開顯示卡片");
      await loadCards();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "更新失敗");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await adminFetch(`/api/admin/cards/${deleteTarget.id}`, {
        method: "DELETE",
      });
      notify("success", "已刪除卡片區塊");
      setDeleteTarget(null);
      await loadCards();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "刪除失敗");
    }
  }

  return (
    <div className="space-y-6">
      <BeginnerGuide
        title="卡片區塊管理說明"
        description="這裡可以自由新增網站前台的特色文案卡片（支援附加照片、小標籤、排序與選填按鈕），適合用來放「關於匿名角落」、「本週主題提問」、「站內精選故事」或活動介紹。"
        sampleLabel="一鍵帶入範例卡片"
        onApplySample={applySampleCard}
      />

      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 max-w-4xl"
      >
        <h3 className="text-sm font-bold text-slate-900">新增自訂文案卡片</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              卡片標題 *
            </label>
            <input
              type="text"
              required
              placeholder="例如：本週樹洞話題｜你有沒有想過..."
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              小標籤（選填）
            </label>
            <input
              type="text"
              placeholder="例如：本週提問"
              value={form.tag}
              onChange={(e) => setForm({ ...form, tag: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            自由文案內容 *
          </label>
          <textarea
            rows={4}
            required
            placeholder="輸入想展示在卡片上的文字內容..."
            value={form.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              按鈕文字（選填）
            </label>
            <input
              type="text"
              placeholder="例如：去投稿"
              value={form.link_label}
              onChange={(e) => setForm({ ...form, link_label: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              按鈕跳轉目標（選填）
            </label>
            <input
              type="text"
              placeholder="#submit-section 或 https://..."
              value={form.link_url}
              onChange={(e) => setForm({ ...form, link_url: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              排序權重（數字越小越前面）
            </label>
            <input
              type="number"
              value={form.sort_order}
              onChange={(e) =>
                setForm({ ...form, sort_order: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div className="space-y-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={(e) =>
              handleImageSelect(e, (url) => setForm({ ...form, image_url: url }))
            }
            className="hidden"
          />
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ImagePlus className="h-4 w-4" />
              卡片附加照片（選填）
            </button>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.is_published}
                onChange={(e) =>
                  setForm({ ...form, is_published: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300"
              />
              立即於前台公開顯示
            </label>
          </div>
          {form.image_url && (
            <div className="relative inline-block">
              <img
                src={form.image_url}
                alt="卡片預覽圖"
                className="max-h-36 rounded-xl border border-slate-200 object-cover"
              />
              <button
                type="button"
                onClick={() => setForm({ ...form, image_url: "" })}
                className="absolute right-1.5 top-1.5 rounded-full bg-slate-900/75 p-1 text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          新增卡片區塊
        </button>
      </form>

      {/* Cards list */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white py-12 text-center text-sm text-slate-500">
          載入中...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center text-sm text-slate-500">
          目前尚未建立任何卡片區塊，可先點上方「一鍵帶入範例卡片」試試看！
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((card) => (
            <div
              key={card.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between space-y-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {card.tag && (
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                        {card.tag}
                      </span>
                    )}
                    <span className="text-xs font-mono text-slate-400">
                      排序 {card.sort_order}
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      card.is_published
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {card.is_published ? "公開中" : "已隱藏"}
                  </span>
                </div>
                {card.image_url && (
                  <img
                    src={card.image_url}
                    alt={card.title}
                    className="h-40 w-full rounded-xl object-cover border border-slate-100"
                  />
                )}
                <h4 className="font-bold text-slate-900">{card.title}</h4>
                <p className="text-sm text-slate-600 whitespace-pre-wrap">
                  {card.body}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditing(card)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  編輯
                </button>
                <button
                  type="button"
                  onClick={() => void togglePublished(card)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {card.is_published ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" /> 隱藏
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" /> 公開
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(card)}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  刪除
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                編輯卡片區塊
              </h3>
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
                <input
                  type="text"
                  placeholder="標籤"
                  value={editing.tag}
                  onChange={(e) =>
                    setEditing({ ...editing, tag: e.target.value })
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <textarea
                rows={4}
                required
                value={editing.body}
                onChange={(e) =>
                  setEditing({ ...editing, body: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  placeholder="按鈕文字"
                  value={editing.link_label}
                  onChange={(e) =>
                    setEditing({ ...editing, link_label: e.target.value })
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="按鈕連結"
                  value={editing.link_url}
                  onChange={(e) =>
                    setEditing({ ...editing, link_url: e.target.value })
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  value={editing.sort_order}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      sort_order: Number(e.target.value),
                    })
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-2">
                <input
                  ref={editFileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) =>
                    handleImageSelect(e, (url) =>
                      setEditing({ ...editing, image_url: url })
                    )
                  }
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => editFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  更換圖片
                </button>
                {editing.image_url && (
                  <div className="relative inline-block ml-3">
                    <img
                      src={editing.image_url}
                      alt="預覽"
                      className="max-h-28 rounded-xl border border-slate-200 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({ ...editing, image_url: null })
                      }
                      className="absolute right-1 top-1 rounded-full bg-slate-900/75 p-1 text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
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
              確認刪除卡片「{deleteTarget.title}」？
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

/* ==================== 留言心得管理 ==================== */
interface CommentAdminItem {
  id: string;
  target_type: "submission" | "card";
  target_id: string;
  author_label: string;
  content: string;
  status: "published" | "pending" | "hidden" | "blocked";
  block_reason: string | null;
  created_at: string;
}

export function CommentsModule({
  adminFetch,
  notify,
}: {
  adminFetch: AdminFetchFn;
  notify: NotifyFn;
}) {
  const [items, setItems] = useState<CommentAdminItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<CommentAdminItem | null>(
    null
  );

  const loadComments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ items: CommentAdminItem[] }>(
        `/api/admin/comments?status=${encodeURIComponent(statusFilter)}`
      );
      setItems(res.items);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "載入留言失敗");
    } finally {
      setLoading(false);
    }
  }, [adminFetch, notify, statusFilter]);

  useEffect(() => {
    void loadComments();
  }, [loadComments]);

  async function updateStatus(
    id: string,
    status: CommentAdminItem["status"]
  ) {
    try {
      await adminFetch(`/api/admin/comments/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      notify("success", "已更新留言狀態");
      await loadComments();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "更新失敗");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await adminFetch(`/api/admin/comments/${deleteTarget.id}`, {
        method: "DELETE",
      });
      notify("success", "已刪除該筆留言");
      setDeleteTarget(null);
      await loadComments();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "刪除失敗");
    }
  }

  return (
    <div className="space-y-5">
      <BeginnerGuide
        title="留言心得管理說明"
        description="訪客可以在公開的「卡片區塊」或「匿名牆貼文」下方留下心得與討論。你可以在這裡查看所有留言，隨時切換「公開」或「隱藏」，或刪除不適當內容。"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {[
            { key: "all", label: "全部留言" },
            { key: "published", label: "公開中" },
            { key: "pending", label: "待審核" },
            { key: "hidden", label: "已隱藏" },
            { key: "blocked", label: "已攔截" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition ${
                statusFilter === tab.key
                  ? "bg-slate-900 dark:bg-indigo-600 text-white"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void loadComments()}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          重新整理
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white py-12 text-center text-sm text-slate-500">
          載入中...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center text-sm text-slate-500">
          目前沒有符合條件的留言心得。
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((c) => (
            <div
              key={c.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-slate-900">
                    {c.author_label}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">
                    {c.target_type === "card" ? "卡片區塊留言" : "匿名牆貼文留言"}
                  </span>
                  <span className="rounded bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700">
                    {c.status}
                  </span>
                </div>
                <p className="text-sm text-slate-700 whitespace-pre-wrap">
                  {c.content}
                </p>
                {c.block_reason && (
                  <p className="text-xs text-rose-600">原因：{c.block_reason}</p>
                )}
                <div className="text-xs text-slate-400">
                  {new Date(c.created_at).toLocaleString("zh-TW")}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                {c.status !== "published" && (
                  <button
                    type="button"
                    onClick={() => void updateStatus(c.id, "published")}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    公開顯示
                  </button>
                )}
                {c.status === "published" && (
                  <button
                    type="button"
                    onClick={() => void updateStatus(c.id, "hidden")}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    隱藏
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDeleteTarget(c)}
                  className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  刪除
                </button>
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
              確認永久刪除此筆留言？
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
