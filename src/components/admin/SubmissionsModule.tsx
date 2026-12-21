"use client";

import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Image as ImageIcon,
  Instagram,
  Loader2,
  RefreshCw,
  Search,
  Send,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import BeginnerGuide from "./BeginnerGuide";
import type { AdminFetchFn, NotifyFn, SubmissionItem } from "./types";

const SUBMISSION_TABS = [
  { key: "pending_reply", label: "待回覆" },
  { key: "queued", label: "排隊中" },
  { key: "published", label: "已發布" },
  { key: "failed", label: "失敗" },
  { key: "blocked", label: "已攔截" },
  { key: "duplicate", label: "重複來源" },
  { key: "all", label: "全部紀錄" },
] as const;

const CATEGORIES = [
  "匿名提問",
  "心得分享",
  "心事傾訴",
  "校園日常",
  "職場吐嘈",
  "告白悄悄話",
  "意見建議",
  "其他",
] as const;

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  pending_reply: { label: "待回覆", cls: "bg-amber-100 text-amber-800" },
  queued: { label: "排隊中", cls: "bg-sky-100 text-sky-800" },
  published: { label: "已發布", cls: "bg-emerald-100 text-emerald-800" },
  failed: { label: "失敗", cls: "bg-rose-100 text-rose-800" },
  blocked: { label: "已攔截", cls: "bg-slate-200 text-slate-800" },
  duplicate: { label: "重複來源", cls: "bg-purple-100 text-purple-800" },
};

export default function SubmissionsModule({
  adminFetch,
  notify,
  initialTab = "pending_reply",
  onOpenIgCard,
}: {
  adminFetch: AdminFetchFn;
  notify: NotifyFn;
  initialTab?: string;
  onOpenIgCard?: (item: SubmissionItem) => void;
}) {
  const [activeTab, setActiveTab] = useState<string>(initialTab);
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [totalFiltered, setTotalFiltered] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [items, setItems] = useState<SubmissionItem[]>([]);
  const [tabCounts, setTabCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [batchBusy, setBatchBusy] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [batchDeleteConfirm, setBatchDeleteConfirm] = useState(false);

  const [selected, setSelected] = useState<SubmissionItem | null>(null);
  const [editForm, setEditForm] = useState({
    nickname: "",
    category: "",
    content: "",
    adminReply: "",
    moderationNote: "",
    status: "pending_reply",
    removeImage: false,
  });

  const [deleteTarget, setDeleteTarget] = useState<SubmissionItem | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
    setPage(1);
  }, [initialTab]);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminFetch<{
        items: SubmissionItem[];
        tabCounts: Record<string, number>;
        totalFiltered: number;
        pageSize: number;
      }>(
        `/api/admin/submissions?tab=${encodeURIComponent(activeTab)}&category=${encodeURIComponent(categoryFilter)}&q=${encodeURIComponent(searchQuery)}&page=${page}`
      );
      setItems(data.items);
      setTabCounts(data.tabCounts);
      setTotalFiltered(data.totalFiltered ?? data.items.length);
      setPageSize(data.pageSize ?? 20);
      setSelectedIds(new Set());
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "載入投稿失敗");
    } finally {
      setLoading(false);
    }
  }, [activeTab, adminFetch, categoryFilter, notify, page, searchQuery]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  function openDetail(item: SubmissionItem) {
    setSelected(item);
    setEditForm({
      nickname: item.nickname,
      category: item.category,
      content: item.content,
      adminReply: item.admin_reply || "",
      moderationNote: item.moderation_note || "",
      status: item.status,
      removeImage: false,
    });
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selectedIds.size === items.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(items.map((i) => i.id)));
    }
  }

  async function runBatch(
    action: "approve" | "publish" | "reject" | "delete"
  ) {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setBatchBusy(true);
    try {
      const res = await adminFetch<{ affected: number }>(
        "/api/admin/submissions/batch",
        {
          method: "POST",
          body: JSON.stringify({ ids, action }),
        }
      );
      const labels = {
        approve: "審核通過",
        publish: "公開發布",
        reject: "標記拒絕",
        delete: "永久刪除",
      };
      notify("success", `已批次${labels[action]} ${res.affected} 筆投稿`);
      setBatchDeleteConfirm(false);
      await loadList();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "批次操作失敗");
    } finally {
      setBatchBusy(false);
    }
  }

  async function runQuickAction(
    id: string,
    action: "approve" | "reject" | "publish"
  ) {
    setBusyId(id);
    try {
      await adminFetch(`/api/admin/submissions/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ action }),
      });
      const msgMap = {
        approve: "已審核通過並移入排隊中",
        reject: "已標記為拒絕（失敗）",
        publish: "已標記為公開發布",
      };
      notify("success", msgMap[action]);
      await loadList();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "操作失敗");
    } finally {
      setBusyId(null);
    }
  }

  async function saveDetailWithAction(overrideStatus?: string) {
    if (!selected) return;
    setBusyId(selected.id);
    try {
      await adminFetch(`/api/admin/submissions/${selected.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          action:
            overrideStatus === "published"
              ? "publish"
              : overrideStatus === "queued"
              ? "approve"
              : "edit",
          nickname: editForm.nickname,
          category: editForm.category,
          content: editForm.content,
          adminReply: editForm.adminReply || null,
          moderationNote: editForm.moderationNote || null,
          imageUrl: editForm.removeImage ? null : undefined,
          status: overrideStatus ?? editForm.status,
        }),
      });
      notify(
        "success",
        overrideStatus === "published"
          ? "已儲存並公開發布"
          : overrideStatus === "queued"
          ? "已儲存並審核通過"
          : "已儲存投稿編輯與回覆"
      );
      setSelected(null);
      await loadList();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "儲存失敗");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      await adminFetch(`/api/admin/submissions/${deleteTarget.id}`, {
        method: "DELETE",
      });
      notify("success", `已永久刪除投稿 ${deleteTarget.tracking_code}`);
      setDeleteTarget(null);
      if (selected?.id === deleteTarget.id) {
        setSelected(null);
      }
      await loadList();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "刪除失敗");
    } finally {
      setBusyId(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));

  return (
    <div className="space-y-5">
      <BeginnerGuide
        title="投稿管理小幫手"
        description="新進來的投稿預設在「待回覆」。可按「檢視/編輯」回覆或修改文字、點「IG 卡片」直接產出 3:4 貼文圖卡下載，或按「發布」讓內容直接出現在網站公開匿名牆。「已攔截」與「重複來源」為系統自動過濾的異常投稿。"
      />
      {/* 7 Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {SUBMISSION_TABS.map((tab) => {
          const active = activeTab === tab.key;
          const count = tabCounts[tab.key] ?? 0;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActiveTab(tab.key);
                setPage(1);
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                active
                  ? "bg-slate-900 dark:bg-indigo-600 text-white shadow-sm"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  active
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap gap-2.5">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="搜尋代碼、暱稱或內容..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-700"
          >
            <option value="ALL">全部分類</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => void loadList()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          重新整理
        </button>
      </div>

      {/* Batch Action Toolbar */}
      {selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm">
          <span className="font-semibold text-indigo-900">
            已選取 {selectedIds.size} 筆投稿
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={batchBusy}
              onClick={() => void runBatch("approve")}
              className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
            >
              批次通過
            </button>
            <button
              type="button"
              disabled={batchBusy}
              onClick={() => void runBatch("publish")}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              批次發布
            </button>
            <button
              type="button"
              disabled={batchBusy}
              onClick={() => void runBatch("reject")}
              className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
            >
              批次拒絕
            </button>
            <button
              type="button"
              disabled={batchBusy}
              onClick={() => setBatchDeleteConfirm(true)}
              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              批次刪除
            </button>
          </div>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          載入投稿資料中...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center text-sm text-slate-500">
          此分類目前沒有符合條件的投稿紀錄。
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden lg:block overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={items.length > 0 && selectedIds.size === items.length}
                      onChange={toggleSelectAll}
                      aria-label="全選本頁投稿"
                      className="h-4 w-4 rounded border-slate-300"
                    />
                  </th>
                  <th className="px-4 py-3">代碼 / 時間</th>
                  <th className="px-4 py-3">分類 / 附圖</th>
                  <th className="px-4 py-3">內容摘要</th>
                  <th className="px-4 py-3">狀態</th>
                  <th className="px-4 py-3 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const badge = STATUS_BADGE[item.status] || {
                    label: item.status,
                    cls: "bg-slate-100 text-slate-700",
                  };
                  const isBusy = busyId === item.id;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 align-top">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(item.id)}
                          onChange={() => toggleSelect(item.id)}
                          aria-label={`選取 ${item.tracking_code}`}
                          className="h-4 w-4 rounded border-slate-300 mt-1"
                        />
                      </td>
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                            #{String(item.card_number ?? 1).padStart(4, "0")}
                          </span>
                          <span className="font-mono font-semibold text-slate-900">
                            {item.tracking_code}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {new Date(item.created_at).toLocaleString("zh-TW")}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <div className="text-xs font-semibold text-indigo-600">
                          {item.category}
                        </div>
                        {item.image_url && (
                          <button
                            type="button"
                            onClick={() => openDetail(item)}
                            className="mt-1.5 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <ImageIcon className="h-3 w-3 text-indigo-600" />
                            檢視附圖
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top max-w-md">
                        <p className="line-clamp-2 text-slate-700 break-words">
                          {item.content}
                        </p>
                        {item.admin_reply && (
                          <p className="mt-1 text-xs text-indigo-700 line-clamp-1">
                            回覆：{item.admin_reply}
                          </p>
                        )}
                        {item.block_reason && (
                          <p className="mt-1 text-xs text-rose-600">
                            原因：{item.block_reason}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openDetail(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            檢視/編輯
                          </button>
                          {onOpenIgCard && (
                            <button
                              type="button"
                              onClick={() => onOpenIgCard(item)}
                              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300"
                            >
                              <Instagram className="h-3.5 w-3.5" />
                              IG 卡片
                            </button>
                          )}
                          {item.status !== "queued" &&
                            item.status !== "published" && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void runQuickAction(item.id, "approve")
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
                              >
                                <Check className="h-3.5 w-3.5" />
                                通過
                              </button>
                            )}
                          {item.status !== "published" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void runQuickAction(item.id, "publish")
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              <Send className="h-3.5 w-3.5" />
                              發布
                            </button>
                          )}
                          {item.status !== "failed" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void runQuickAction(item.id, "reject")
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              拒絕
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setDeleteTarget(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            刪除
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="grid gap-4 lg:hidden">
            {items.map((item) => {
              const badge = STATUS_BADGE[item.status] || {
                label: item.status,
                cls: "bg-slate-100 text-slate-700",
              };
              const isBusy = busyId === item.id;
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(item.id)}
                        onChange={() => toggleSelect(item.id)}
                        className="h-4 w-4 rounded border-slate-300"
                      />
                      <span className="font-mono text-xs font-bold text-indigo-600">
                        #{String(item.card_number ?? 1).padStart(4, "0")}
                      </span>
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {item.tracking_code}
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {item.category} ·{" "}
                    {new Date(item.created_at).toLocaleString("zh-TW")}
                  </div>
                  {item.image_url && (
                    <img
                      src={item.image_url}
                      alt="投稿附圖"
                      className="max-h-40 w-full rounded-xl object-cover border border-slate-100"
                    />
                  )}
                  <p className="text-sm text-slate-800 whitespace-pre-wrap break-words">
                    {item.content}
                  </p>
                  {item.block_reason && (
                    <p className="text-xs text-rose-600">
                      原因：{item.block_reason}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => openDetail(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      編輯/回覆
                    </button>
                    {onOpenIgCard && (
                      <button
                        type="button"
                        onClick={() => onOpenIgCard(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700"
                      >
                        <Instagram className="h-3.5 w-3.5" />
                        IG 卡片
                      </button>
                    )}
                    {item.status !== "published" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void runQuickAction(item.id, "publish")}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        標記已發布
                      </button>
                    )}
                    {item.status !== "failed" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void runQuickAction(item.id, "reject")}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 border border-amber-200"
                      >
                        拒絕
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setDeleteTarget(item)}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 border border-rose-200"
                    >
                      刪除
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
            <span>
              共 {totalFiltered} 筆 · 第 {page} / {totalPages} 頁
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                上一頁
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                下一頁
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </>
      )}

      {/* View / Edit Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  投稿詳情與編輯 · {selected.tracking_code}
                </h3>
                <p className="text-xs text-slate-500">
                  送出於 {new Date(selected.created_at).toLocaleString("zh-TW")}
                  {selected.reviewed_by
                    ? ` · 最後審核：${selected.reviewed_by}`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void saveDetailWithAction();
              }}
              className="mt-5 space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    顯示標籤
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.nickname}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, nickname: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    分類
                  </label>
                  <select
                    value={editForm.category}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, category: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    狀態
                  </label>
                  <select
                    value={editForm.status}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, status: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="pending_reply">待回覆</option>
                    <option value="queued">排隊中</option>
                    <option value="published">已發布</option>
                    <option value="failed">失敗（拒絕）</option>
                    <option value="blocked">已攔截</option>
                    <option value="duplicate">重複來源</option>
                  </select>
                </div>
              </div>

              {selected.image_url && !editForm.removeImage && (
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                    <span>投稿附圖預覽</span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditForm((f) => ({ ...f, removeImage: true }))
                      }
                      className="text-rose-600 hover:underline"
                    >
                      移除此附圖
                    </button>
                  </div>
                  <img
                    src={selected.image_url}
                    alt="投稿附圖"
                    className="max-h-72 w-auto rounded-lg border border-slate-200 bg-white object-contain"
                  />
                </div>
              )}

              {editForm.removeImage && (
                <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  <span>儲存後將移除此投稿的附圖</span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditForm((f) => ({ ...f, removeImage: false }))
                    }
                    className="font-semibold underline"
                  >
                    復原
                  </button>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  投稿完整內容
                </label>
                <textarea
                  rows={5}
                  required
                  value={editForm.content}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, content: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  站長公開回覆（選填，發布後會顯示於匿名牆）
                </label>
                <textarea
                  rows={3}
                  value={editForm.adminReply}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, adminReply: e.target.value }))
                  }
                  placeholder="輸入回覆內容..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  內部審核備註（僅管理員可見）
                </label>
                <input
                  type="text"
                  value={editForm.moderationNote}
                  onChange={(e) =>
                    setEditForm((f) => ({
                      ...f,
                      moderationNote: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-200 pt-4">
                <div>
                  {onOpenIgCard && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = selected;
                        setSelected(null);
                        onOpenIgCard(target);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300"
                    >
                      <Instagram className="h-4 w-4" />
                      製作 IG 卡片
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={busyId === selected.id}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
                >
                  儲存變更
                </button>
                {selected.status !== "queued" &&
                  selected.status !== "published" && (
                    <button
                      type="button"
                      disabled={busyId === selected.id}
                      onClick={() => void saveDetailWithAction("queued")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
                    >
                      <Check className="h-4 w-4" />
                      儲存並通過
                    </button>
                  )}
                <button
                  type="button"
                  disabled={busyId === selected.id}
                  onClick={() => void saveDetailWithAction("published")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {busyId === selected.id && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  <Send className="h-4 w-4" />
                  儲存並發布
                </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Single Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  確認永久刪除投稿？
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  即將刪除代碼{" "}
                  <span className="font-mono font-semibold">
                    {deleteTarget.tracking_code}
                  </span>
                  ，此操作無法復原並會寫入操作稽核紀錄。
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                取消
              </button>
              <button
                type="button"
                disabled={busyId === deleteTarget.id}
                onClick={() => void confirmDelete()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {busyId === deleteTarget.id && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                確認刪除
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Delete Confirmation Modal */}
      {batchDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  確認批次刪除 {selectedIds.size} 筆投稿？
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  此操作將永久移除所有選取的投稿且無法復原。
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setBatchDeleteConfirm(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                取消
              </button>
              <button
                type="button"
                disabled={batchBusy}
                onClick={() => void runBatch("delete")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {batchBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                確認批次刪除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
