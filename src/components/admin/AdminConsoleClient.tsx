"use client";

import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Home,
  Image as ImageIcon,
  Inbox,
  Instagram,
  LayoutDashboard,
  LayoutGrid,
  Loader2,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  RefreshCw,
  Settings,
  Shield,
  ShieldAlert,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AnnouncementsModule,
  HomepageModule,
  ImagesModule,
} from "./ContentModules";
import {
  CardsModule,
  CommentsModule,
} from "./CardsAndCommentsModules";
import BeginnerGuide from "./BeginnerGuide";
import InstagramCardStudio from "./InstagramCardStudio";
import {
  AuditLogModule,
  SecurityModule,
  SiteSettingsModule,
} from "./SettingsModules";
import SubmissionsModule from "./SubmissionsModule";
import ThemeToggle from "../ThemeToggle";
import type {
  AdminFetchFn,
  AdminModuleKey,
  NotifyFn,
  SubmissionItem,
  ToastMessage,
} from "./types";

const NAV_ITEMS: Array<{
  key: AdminModuleKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "dashboard", label: "儀表板", icon: LayoutDashboard },
  { key: "submissions", label: "投稿管理", icon: Inbox },
  { key: "ig_card", label: "IG 卡片生成", icon: Instagram },
  { key: "cards", label: "卡片區塊", icon: LayoutGrid },
  { key: "comments", label: "留言心得", icon: MessageSquare },
  { key: "homepage", label: "首頁管理", icon: Home },
  { key: "images", label: "圖片管理", icon: ImageIcon },
  { key: "announcements", label: "公告管理", icon: Megaphone },
  { key: "site", label: "網站設定", icon: Settings },
  { key: "security", label: "安全設定", icon: Shield },
  { key: "audit", label: "操作紀錄", icon: FileText },
];

interface DashboardData {
  counts: {
    pending_reply: number;
    queued: number;
    published: number;
    failed: number;
    blocked: number;
    duplicate: number;
    total: number;
  };
  categoryBreakdown?: Array<{ category: string; count: number }>;
  publishedAnnouncements: number;
  activeImages: number;
  activeSessions: number;
  failedLogins24h: number;
  initialPasswordEnvStillSet: boolean;
  recentAudits: Array<{
    id: string;
    actor_email: string | null;
    action: string;
    ip_address: string;
    created_at: string;
  }>;
  pendingPreview: Array<{
    id: string;
    tracking_code: string;
    nickname: string;
    category: string;
    content: string;
    status: string;
    created_at: string;
  }>;
}

export default function AdminConsoleClient({
  initialAdmin,
  initialCsrfToken,
}: {
  initialAdmin: {
    id: string;
    email: string;
    displayName: string;
    mustChangePassword: boolean;
  };
  initialCsrfToken: string;
}) {
  const router = useRouter();
  const [activeModule, setActiveModule] = useState<AdminModuleKey>("dashboard");
  const [submissionsTab, setSubmissionsTab] = useState<string>("pending_reply");
  const [cardDraftSubmission, setCardDraftSubmission] =
    useState<SubmissionItem | null>(null);
  const [pendingBadge, setPendingBadge] = useState<number>(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const csrfTokenRef = useRef(initialCsrfToken);

  const notify: NotifyFn = useCallback((type, text) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const adminFetch: AdminFetchFn = useCallback(
    async <T = unknown,>(url: string, options: RequestInit = {}): Promise<T> => {
      const headers = new Headers(options.headers);
      if (options.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      const method = (options.method || "GET").toUpperCase();
      if (method !== "GET" && method !== "HEAD") {
        headers.set("X-CSRF-Token", csrfTokenRef.current);
      }

      const res = await fetch(url, {
        ...options,
        headers,
      });

      if (res.status === 401) {
        router.replace("/adminlogin");
        throw new Error("登入階段已過期，請重新登入");
      }

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || `請求失敗 (${res.status})`);
      }
      return json as T;
    },
    [router]
  );

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/admin/auth/logout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfTokenRef.current,
        },
      });
    } finally {
      router.replace("/adminlogin");
      router.refresh();
    }
  }

  const currentNav =
    NAV_ITEMS.find((n) => n.key === activeModule) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen flex bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden md:flex flex-col border-r border-slate-800 bg-slate-950 text-slate-100 transition-all duration-200 ${
          sidebarCollapsed ? "w-20" : "w-64"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
          {!sidebarCollapsed && (
            <div className="flex items-center gap-2 font-bold tracking-tight text-white">
              <Shield className="h-5 w-5 text-indigo-400" />
              <span className="truncate">匿名角落後台</span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label="收合側邊欄"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveModule(item.key)}
                title={item.label}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-400 hover:bg-slate-900 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!sidebarCollapsed && (
                  <span className="flex-1 truncate text-left">{item.label}</span>
                )}
                {!sidebarCollapsed &&
                  item.key === "submissions" &&
                  pendingBadge > 0 && (
                    <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-slate-950">
                      {pendingBadge}
                    </span>
                  )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-3">
          <div className="rounded-xl bg-slate-900 px-3 py-2 text-[11px] text-slate-400">
            {sidebarCollapsed ? "AC" : "Anonymous Corner Admin"}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col bg-slate-950 text-slate-100">
            <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
              <div className="flex items-center gap-2 font-bold text-white">
                <Shield className="h-5 w-5 text-indigo-400" />
                <span>匿名角落後台</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setActiveModule(item.key);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                      active
                        ? "bg-indigo-600 text-white"
                        : "text-slate-400 hover:bg-slate-900 hover:text-white"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Status Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 md:hidden"
              aria-label="開啟選單"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {currentNav.label}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle compact />
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">預覽前台</span>
            </a>
            <div className="hidden sm:flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span>{initialAdmin.email}</span>
            </div>
            <button
              type="button"
              disabled={loggingOut}
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition"
            >
              {loggingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
              <span>登出</span>
            </button>
          </div>
        </header>

        <main className="admin-workspace flex-1 p-4 sm:p-6">
          {activeModule === "dashboard" && (
            <DashboardView
              adminFetch={adminFetch}
              notify={notify}
              onPendingLoaded={setPendingBadge}
              onNavigate={(mod, tab) => {
                if (tab) setSubmissionsTab(tab);
                setActiveModule(mod);
              }}
            />
          )}
          {activeModule === "submissions" && (
            <SubmissionsModule
              adminFetch={adminFetch}
              notify={notify}
              initialTab={submissionsTab}
              onOpenIgCard={(item) => {
                setCardDraftSubmission(item);
                setActiveModule("ig_card");
              }}
            />
          )}
          {activeModule === "ig_card" && (
            <InstagramCardStudio
              adminFetch={adminFetch}
              notify={notify}
              preselectedSubmission={cardDraftSubmission}
            />
          )}
          {activeModule === "cards" && (
            <CardsModule adminFetch={adminFetch} notify={notify} />
          )}
          {activeModule === "comments" && (
            <CommentsModule adminFetch={adminFetch} notify={notify} />
          )}
          {activeModule === "homepage" && (
            <HomepageModule adminFetch={adminFetch} notify={notify} />
          )}
          {activeModule === "images" && (
            <ImagesModule adminFetch={adminFetch} notify={notify} />
          )}
          {activeModule === "announcements" && (
            <AnnouncementsModule adminFetch={adminFetch} notify={notify} />
          )}
          {activeModule === "site" && (
            <SiteSettingsModule adminFetch={adminFetch} notify={notify} />
          )}
          {activeModule === "security" && (
            <SecurityModule
              adminFetch={adminFetch}
              notify={notify}
              onCsrfRotated={(nextToken) => {
                csrfTokenRef.current = nextToken;
              }}
            />
          )}
          {activeModule === "audit" && (
            <AuditLogModule adminFetch={adminFetch} notify={notify} />
          )}
        </main>
      </div>

      {/* Toast Stack */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
              t.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-rose-200 bg-rose-50 text-rose-900"
            }`}
          >
            {t.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            )}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ==================== 1. 儀表板 ==================== */
const ACTION_LABELS: Record<string, string> = {
  LOGIN_SUCCESS: "登入成功",
  LOGIN_FAILED: "登入失敗",
  LOGIN_LOCKED: "登入已鎖定",
  LOGOUT: "登出",
  PASSWORD_CHANGED: "已變更密碼",
  SUBMISSION_APPROVED: "審核通過投稿",
  SUBMISSION_PUBLISHED: "發布投稿",
  SUBMISSION_REJECTED: "拒絕投稿",
  SUBMISSION_EDITED: "編輯投稿",
  SUBMISSION_DELETED: "刪除投稿",
  HOMEPAGE_UPDATED: "更新首頁設定",
  SITE_SETTINGS_UPDATED: "更新網站設定",
  SECURITY_SETTINGS_UPDATED: "更新安全設定",
  ANNOUNCEMENT_CREATED: "新增公告",
  ANNOUNCEMENT_UPDATED: "更新公告",
  ANNOUNCEMENT_DELETED: "刪除公告",
  IMAGE_CREATED: "新增圖片",
  IMAGE_DELETED: "刪除圖片",
};

function DashboardView({
  adminFetch,
  notify,
  onPendingLoaded,
  onNavigate,
}: {
  adminFetch: AdminFetchFn;
  notify: NotifyFn;
  onPendingLoaded: (count: number) => void;
  onNavigate: (mod: AdminModuleKey, submissionTab?: string) => void;
}) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<DashboardData>("/api/admin/dashboard");
      setData(res);
      onPendingLoaded(res.counts.pending_reply ?? 0);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "載入儀表板失敗");
    } finally {
      setLoading(false);
    }
  }, [adminFetch, notify, onPendingLoaded]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (loading || !data) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        載入儀表板數據中...
      </div>
    );
  }

  const statCards = [
    {
      label: "待回覆投稿",
      value: data.counts.pending_reply,
      tab: "pending_reply",
      accent: "text-amber-600 bg-amber-50 border-amber-200",
    },
    {
      label: "排隊中",
      value: data.counts.queued,
      tab: "queued",
      accent: "text-sky-600 bg-sky-50 border-sky-200",
    },
    {
      label: "已發布",
      value: data.counts.published,
      tab: "published",
      accent: "text-emerald-600 bg-emerald-50 border-emerald-200",
    },
    {
      label: "已攔截 / 重複",
      value: data.counts.blocked + data.counts.duplicate,
      tab: "blocked",
      accent: "text-rose-600 bg-rose-50 border-rose-200",
    },
  ];

  return (
    <div className="space-y-6">
      <BeginnerGuide
        title="歡迎來到管理後台｜快速上手指南"
        description="日常流程：① 到「投稿管理」審核新投稿 → ② 點「IG 卡片」自動生成 3:4 貼文圖片並下載發到 Instagram → ③ 若需公開在網站上，點「發布」即可顯示於匿名牆。"
        sampleLabel="前往 IG 卡片工作室"
        onApplySample={() => onNavigate("ig_card")}
      />
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          點擊下方數據卡片可直接切換至對應投稿分頁
        </p>
        <button
          type="button"
          onClick={() => void loadDashboard()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          重新整理
        </button>
      </div>

      {(data.counts.pending_reply > 0 ||
        data.failedLogins24h > 0 ||
        data.initialPasswordEnvStillSet) && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-2 text-sm text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          <div className="flex items-center gap-2 font-bold">
            <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            系統待處理與安全提醒
          </div>
          <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
            {data.counts.pending_reply > 0 && (
              <li>
                目前有 <strong>{data.counts.pending_reply}</strong>{" "}
                則匿名投稿等待審核回覆。
                <button
                  type="button"
                  onClick={() => onNavigate("submissions", "pending_reply")}
                  className="ml-2 font-semibold text-indigo-700 dark:text-indigo-400 underline"
                >
                  前往處理
                </button>
              </li>
            )}
            {data.failedLogins24h > 0 && (
              <li>
                過去 24 小時內偵測到{" "}
                <strong>{data.failedLogins24h}</strong> 次異常登入失敗或鎖定紀錄。
              </li>
            )}
            {data.initialPasswordEnvStillSet && (
              <li>
                環境變數{" "}
                <code className="rounded bg-amber-100 dark:bg-amber-900/60 px-1 font-mono text-xs">
                  ADMIN_INITIAL_PASSWORD
                </code>{" "}
                尚未清除，建議於正式環境初始化後移除。
              </li>
            )}
          </ul>
        </div>
      )}

      {/* Key Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={() => onNavigate("submissions", c.tab)}
            className={`text-left rounded-2xl border p-5 shadow-xs hover:shadow-md transition ${c.accent} dark:bg-slate-900/80 dark:border-slate-800`}
          >
            <div className="text-xs font-semibold opacity-80">{c.label}</div>
            <div className="mt-2 text-3xl font-extrabold">{c.value}</div>
          </button>
        ))}
      </div>

      {/* Secondary Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            總投稿數
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {data.counts.total}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            公開公告 / 啟用圖片
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {data.publishedAnnouncements} / {data.activeImages}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            目前有效管理員 Session
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {data.activeSessions}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Pending Submissions Preview */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              待處理投稿
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("submissions")}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              管理全部
            </button>
          </div>
          {data.pendingPreview.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
              目前無待處理投稿。
            </p>
          ) : (
            <div className="space-y-3">
              {data.pendingPreview.map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-sm dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
                    <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                      {s.tracking_code}
                    </span>
                    <span>{s.category}</span>
                  </div>
                  <p className="line-clamp-2 text-slate-700 dark:text-slate-300">
                    {s.content}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Audit Logs */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              近期稽核紀錄
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("audit")}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              檢視完整日誌
            </button>
          </div>
          <div className="space-y-2.5">
            {data.recentAudits.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {ACTION_LABELS[a.action] || a.action}
                  </span>
                  <span className="ml-2 text-slate-500 dark:text-slate-400">
                    {a.actor_email || "—"}
                  </span>
                </div>
                <span className="font-mono text-slate-400 dark:text-slate-500">
                  {a.ip_address}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Category Breakdown */}
      {data.categoryBreakdown && data.categoryBreakdown.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            投稿分類分佈統計
          </h3>
          <div className="space-y-2.5">
            {data.categoryBreakdown.map((item) => {
              const pct =
                data.counts.total > 0
                  ? Math.round((item.count / data.counts.total) * 100)
                  : 0;
              return (
                <div key={item.category} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                    <span className="font-medium">{item.category}</span>
                    <span className="font-mono text-slate-500 dark:text-slate-400">
                      {item.count} 筆 ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-indigo-600 dark:bg-indigo-500"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
