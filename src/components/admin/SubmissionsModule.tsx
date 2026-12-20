"use client";

import {
  AlertTriangle,
  Check,
  Edit3,
  Eye,
  Loader2,
  Search,
  Send,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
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
}: {
  adminFetch: AdminFetchFn;
  notify: NotifyFn;
}) {
  const [activeTab, setActiveTab] = useState<string>("pending_reply");
  const [searchQuery, setSearchQuery] = useState("");
  const [items, setItems] = useState<SubmissionItem[]>([]);
  const [tabCounts, setTabCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [selected, setSelected] = useState<SubmissionItem | null>(null);
  const [editForm, setEditForm] = useState({
    nickname: "",
    category: "",
    content: "",
    adminReply: "",
    moderationNote: "",
    status: "pending_reply",
  });

  const [deleteTarget, setDeleteTarget] = useState<SubmissionItem | null>(null);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminFetch<{
        items: SubmissionItem[];
        tabCounts: Record<string, number>;
      }>(
        `/api/admin/submissions?tab=${encodeURIComponent(activeTab)}&q=${encodeURIComponent(searchQuery)}`
      );
      setItems(data.items);
      setTabCounts(data.tabCounts);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "載入投稿失敗");
    } finally {
      setLoading(false);
    }
  }, [activeTab, adminFetch, notify, searchQuery]);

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
    });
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

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setBusyId(selected.id);
    try {
      await adminFetch(`/api/admin/submissions/${selected.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          action: "edit",
          nickname: editForm.nickname,
          category: editForm.category,
          content: editForm.content,
          adminReply: editForm.adminReply || null,
          moderationNote: editForm.moderationNote || null,
          status: editForm.status,
        }),
      });
      notify("success", "已儲存投稿編輯與回覆");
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

  return (
    <div className="space-y-5">
      {/* 7 Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {SUBMISSION_TABS.map((tab) => {
          const active = activeTab === tab.key;
          const count = tabCounts[tab.key] ?? 0;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                active
                  ? "bg-slate-900 text-white shadow-sm"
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

      {/* Search bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜尋代碼、暱稱或內容..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <button
          type="button"
          onClick={() => void loadList()}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          重新整理
        </button>
      </div>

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
                  <th className="px-4 py-3">代碼 / 時間</th>
                  <th className="px-4 py-3">暱稱 / 分類</th>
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
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900">
                          {item.tracking_code}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {new Date(item.created_at).toLocaleString("zh-TW")}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <div className="font-medium text-slate-800">
                          {item.nickname}
                        </div>
                        <div className="text-xs text-indigo-600 mt-0.5">
                          {item.category}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top max-w-md">
                        <p className="line-clamp-2 text-slate-700 break-words">
                          {item.content}
                        </p>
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
                    <span className="font-mono text-xs font-bold text-slate-900">
                      {item.tracking_code}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {item.nickname} · {item.category} ·{" "}
                    {new Date(item.created_at).toLocaleString("zh-TW")}
                  </div>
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

            <form onSubmit={handleSaveEdit} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    匿名暱稱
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
                  <input
                    type="text"
                    required
                    value={editForm.category}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, category: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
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
                  placeholder="輸入回覆給投稿者的話..."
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

              <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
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
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {busyId === selected.id && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  儲存變更
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Danger Confirmation Modal */}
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
    </div>
  );
}
