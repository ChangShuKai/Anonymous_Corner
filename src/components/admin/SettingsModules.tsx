"use client";

import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Save,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import BeginnerGuide from "./BeginnerGuide";
import type { AdminFetchFn, NotifyFn } from "./types";

/* ==================== 6. 網站設定 ==================== */
export function SiteSettingsModule({
  adminFetch,
  notify,
}: {
  adminFetch: AdminFetchFn;
  notify: NotifyFn;
}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    site_name: "",
    site_tagline: "",
    footer_text: "",
    submission_enabled: true,
    require_moderation: true,
    max_content_length: 1000,
    blockedKeywordsText: "",
    duplicate_window_minutes: 30,
    maintenance_mode: false,
    comments_enabled: true,
    comments_require_moderation: false,
  });

  useEffect(() => {
    (async () => {
      try {
        const res = await adminFetch<{
          settings: {
            site_name: string;
            site_tagline: string;
            footer_text: string;
            submission_enabled: boolean;
            require_moderation: boolean;
            max_content_length: number;
            blocked_keywords: string[];
            duplicate_window_minutes: number;
            maintenance_mode: boolean;
            comments_enabled?: boolean;
            comments_require_moderation?: boolean;
          };
        }>("/api/admin/settings/site");
        if (res.settings) {
          setForm({
            site_name: res.settings.site_name,
            site_tagline: res.settings.site_tagline,
            footer_text: res.settings.footer_text,
            submission_enabled: res.settings.submission_enabled,
            require_moderation: res.settings.require_moderation,
            max_content_length: res.settings.max_content_length,
            blockedKeywordsText: (res.settings.blocked_keywords || []).join(", "),
            duplicate_window_minutes: res.settings.duplicate_window_minutes,
            maintenance_mode: res.settings.maintenance_mode,
            comments_enabled: res.settings.comments_enabled ?? true,
            comments_require_moderation:
              res.settings.comments_require_moderation ?? false,
          });
        }
      } catch (err) {
        notify("error", err instanceof Error ? err.message : "載入網站設定失敗");
      } finally {
        setLoading(false);
      }
    })();
  }, [adminFetch, notify]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const blocked_keywords = form.blockedKeywordsText
        .split(/[,，\n]/)
        .map((s) => s.trim())
        .filter(Boolean);
      await adminFetch("/api/admin/settings/site", {
        method: "PUT",
        body: JSON.stringify({
          site_name: form.site_name,
          site_tagline: form.site_tagline,
          footer_text: form.footer_text,
          submission_enabled: form.submission_enabled,
          require_moderation: form.require_moderation,
          max_content_length: Number(form.max_content_length),
          blocked_keywords,
          duplicate_window_minutes: Number(form.duplicate_window_minutes),
          maintenance_mode: form.maintenance_mode,
          comments_enabled: form.comments_enabled,
          comments_require_moderation: form.comments_require_moderation,
        }),
      });
      notify("success", "網站設定已儲存");
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "儲存失敗");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white py-12 text-center text-sm text-slate-500">
        載入中...
      </div>
    );
  }

  function applySiteSample() {
    setForm((prev) => ({
      ...prev,
      site_name: "匿名角落 Anonymous Corner",
      site_tagline: "安靜傾聽每一份無法署名的心情",
      footer_text: "Anonymous Corner",
      max_content_length: 1000,
      duplicate_window_minutes: 30,
      blockedKeywordsText: "色情, 賭博, 詐騙, 代操, 暴力威脅, 個資外洩",
      submission_enabled: true,
      require_moderation: true,
      maintenance_mode: false,
    }));
    notify("success", "已套用推薦預設設定，記得按「儲存網站設定」");
  }

  return (
    <div className="space-y-5 max-w-3xl">
      <BeginnerGuide
        title="網站設定小幫手"
        description="這裡管理網站名稱、投稿字數限制與自動過濾規則。建議保持開啟「投稿需先經管理員審核」，並在「自動攔截關鍵字」填寫不歡迎的字眼（逗號分隔）。"
        sampleLabel="套用推薦安全預設"
        onApplySample={applySiteSample}
      />
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5"
      >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            網站名稱
          </label>
          <input
            type="text"
            required
            value={form.site_name}
            onChange={(e) => setForm({ ...form, site_name: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            網站標語
          </label>
          <input
            type="text"
            required
            value={form.site_tagline}
            onChange={(e) => setForm({ ...form, site_tagline: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1.5">
          頁尾版權文字
        </label>
        <input
          type="text"
          required
          value={form.footer_text}
          onChange={(e) => setForm({ ...form, footer_text: e.target.value })}
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            單篇投稿最大字數
          </label>
          <input
            type="number"
            min={50}
            max={2000}
            value={form.max_content_length}
            onChange={(e) =>
              setForm({ ...form, max_content_length: Number(e.target.value) })
            }
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            重複來源／內容偵測視窗（分鐘）
          </label>
          <input
            type="number"
            min={1}
            max={1440}
            value={form.duplicate_window_minutes}
            onChange={(e) =>
              setForm({
                ...form,
                duplicate_window_minutes: Number(e.target.value),
              })
            }
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1.5">
          自動攔截關鍵字（以逗號分隔，命中將自動歸類至「已攔截」）
        </label>
        <textarea
          rows={3}
          value={form.blockedKeywordsText}
          onChange={(e) =>
            setForm({ ...form, blockedKeywordsText: e.target.value })
          }
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
        />
      </div>

      <div className="flex flex-wrap gap-6">
        <label className="inline-flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={form.submission_enabled}
            onChange={(e) =>
              setForm({ ...form, submission_enabled: e.target.checked })
            }
            className="h-4 w-4 rounded border-slate-300"
          />
          開放訪客匿名投稿
        </label>
        <label className="inline-flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={form.require_moderation}
            onChange={(e) =>
              setForm({ ...form, require_moderation: e.target.checked })
            }
            className="h-4 w-4 rounded border-slate-300"
          />
          投稿需先經管理員審核（預設「待回覆」）
        </label>
        <label className="inline-flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={form.comments_enabled}
            onChange={(e) =>
              setForm({ ...form, comments_enabled: e.target.checked })
            }
            className="h-4 w-4 rounded border-slate-300"
          />
          開放訪客留言心得交流
        </label>
        <label className="inline-flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={form.comments_require_moderation}
            onChange={(e) =>
              setForm({
                ...form,
                comments_require_moderation: e.target.checked,
              })
            }
            className="h-4 w-4 rounded border-slate-300"
          />
          留言心得需先經審核才公開
        </label>
        <label className="inline-flex items-center gap-2 text-sm text-rose-700 font-medium">
          <input
            type="checkbox"
            checked={form.maintenance_mode}
            onChange={(e) =>
              setForm({ ...form, maintenance_mode: e.target.checked })
            }
            className="h-4 w-4 rounded border-slate-300"
          />
          維護模式（暫停對外投稿）
        </label>
      </div>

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
        儲存網站設定
      </button>
    </form>
    </div>
  );
}

/* ==================== 7. 安全設定 ==================== */
interface ActiveSessionInfo {
  id: string;
  ip_address: string;
  user_agent: string;
  expires_at: string;
  last_active_at: string;
  created_at: string;
  isCurrent: boolean;
}

export function SecurityModule({
  adminFetch,
  notify,
  onCsrfRotated,
}: {
  adminFetch: AdminFetchFn;
  notify: NotifyFn;
  onCsrfRotated: (newCsrf: string) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [savingSec, setSavingSec] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);
  const [sessions, setSessions] = useState<ActiveSessionInfo[]>([]);
  const [initialPwdWarn, setInitialPwdWarn] = useState(false);

  const [secForm, setSecForm] = useState({
    session_ttl_minutes: 480,
    session_idle_minutes: 30,
    max_login_attempts: 5,
    lockout_minutes: 15,
    submission_rate_limit_per_10m: 5,
    enforce_strict_csrf: true,
  });

  const [pwdForm, setPwdForm] = useState({
    oldPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showPwd, setShowPwd] = useState(false);

  const loadSecurity = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{
        settings: typeof secForm;
        activeSessions: ActiveSessionInfo[];
        initialPasswordEnvStillSet: boolean;
      }>("/api/admin/settings/security");
      if (res.settings) setSecForm(res.settings);
      setSessions(res.activeSessions || []);
      setInitialPwdWarn(Boolean(res.initialPasswordEnvStillSet));
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "載入安全設定失敗");
    } finally {
      setLoading(false);
    }
  }, [adminFetch, notify]);

  useEffect(() => {
    void loadSecurity();
  }, [loadSecurity]);

  async function handleSaveSecurity(e: React.FormEvent) {
    e.preventDefault();
    setSavingSec(true);
    try {
      await adminFetch("/api/admin/settings/security", {
        method: "PUT",
        body: JSON.stringify({
          session_ttl_minutes: Number(secForm.session_ttl_minutes),
          session_idle_minutes: Number(secForm.session_idle_minutes),
          max_login_attempts: Number(secForm.max_login_attempts),
          lockout_minutes: Number(secForm.lockout_minutes),
          submission_rate_limit_per_10m: Number(
            secForm.submission_rate_limit_per_10m
          ),
          enforce_strict_csrf: secForm.enforce_strict_csrf,
        }),
      });
      notify("success", "已更新安全防護參數");
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "更新失敗");
    } finally {
      setSavingSec(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      notify("error", "新密碼與確認密碼不一致");
      return;
    }
    setSavingPwd(true);
    try {
      const res = await adminFetch<{
        csrfToken?: string;
        message?: string;
      }>("/api/admin/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          oldPassword: pwdForm.oldPassword,
          newPassword: pwdForm.newPassword,
        }),
      });
      if (res.csrfToken) {
        onCsrfRotated(res.csrfToken);
      }
      notify("success", res.message || "密碼已更新並撤銷所有其他舊 Session");
      setPwdForm({ oldPassword: "", newPassword: "", confirmPassword: "" });
      await loadSecurity();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "密碼變更失敗");
    } finally {
      setSavingPwd(false);
    }
  }

  async function revokeSession(id: string) {
    try {
      await adminFetch(
        `/api/admin/settings/security?sessionId=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      notify("success", "已強制撤銷該 Session");
      await loadSecurity();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "撤銷失敗");
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white py-12 text-center text-sm text-slate-500">
        載入中...
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <BeginnerGuide
        title="安全設定說明"
        description="初次接手後台建議先於下方修改管理員密碼（例如 MyCorner!2026Abc），密碼變更後會自動強制登出其他裝置。若無特殊需求，安全防護參數維持預設即可。"
      />
      {initialPwdWarn && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>安全提醒：</strong>環境變數{" "}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
            ADMIN_INITIAL_PASSWORD
          </code>{" "}
          目前仍存在於環境設定中。正式環境於完成初始化後，建議於 Vercel Environment Variables 中移除該變數。
        </div>
      )}

      {/* Password change */}
      <form
        onSubmit={handleChangePassword}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-indigo-600" />
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              修改管理員密碼（自動登出其他裝置）
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowPwd((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            {showPwd ? (
              <>
                <EyeOff className="h-4 w-4" /> 隱藏密碼
              </>
            ) : (
              <>
                <Eye className="h-4 w-4" /> 顯示密碼
              </>
            )}
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              目前舊密碼
            </label>
            <input
              type={showPwd ? "text" : "password"}
              required
              value={pwdForm.oldPassword}
              onChange={(e) =>
                setPwdForm({ ...pwdForm, oldPassword: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              新密碼（至少10碼含大小寫與數字）
            </label>
            <input
              type={showPwd ? "text" : "password"}
              required
              value={pwdForm.newPassword}
              onChange={(e) =>
                setPwdForm({ ...pwdForm, newPassword: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              確認新密碼
            </label>
            <input
              type={showPwd ? "text" : "password"}
              required
              value={pwdForm.confirmPassword}
              onChange={(e) =>
                setPwdForm({ ...pwdForm, confirmPassword: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingPwd}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {savingPwd && <Loader2 className="h-4 w-4 animate-spin" />}
          更新密碼並撤銷舊 Session
        </button>
      </form>

      {/* Security policy parameters */}
      <form
        onSubmit={handleSaveSecurity}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            安全與速率限制參數
          </h3>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Session 總有效時間（分鐘）
            </label>
            <input
              type="number"
              min={10}
              max={43200}
              value={secForm.session_ttl_minutes}
              onChange={(e) =>
                setSecForm({
                  ...secForm,
                  session_ttl_minutes: Number(e.target.value),
                })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              閒置自動逾時（分鐘）
            </label>
            <input
              type="number"
              min={5}
              max={1440}
              value={secForm.session_idle_minutes}
              onChange={(e) =>
                setSecForm({
                  ...secForm,
                  session_idle_minutes: Number(e.target.value),
                })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              最大登入失敗次數
            </label>
            <input
              type="number"
              min={3}
              max={20}
              value={secForm.max_login_attempts}
              onChange={(e) =>
                setSecForm({
                  ...secForm,
                  max_login_attempts: Number(e.target.value),
                })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              暴力破解鎖定時間（分鐘）
            </label>
            <input
              type="number"
              min={1}
              max={1440}
              value={secForm.lockout_minutes}
              onChange={(e) =>
                setSecForm({
                  ...secForm,
                  lockout_minutes: Number(e.target.value),
                })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              訪客 10 分鐘內最多投稿次數
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={secForm.submission_rate_limit_per_10m}
              onChange={(e) =>
                setSecForm({
                  ...secForm,
                  submission_rate_limit_per_10m: Number(e.target.value),
                })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={secForm.enforce_strict_csrf}
                onChange={(e) =>
                  setSecForm({
                    ...secForm,
                    enforce_strict_csrf: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded border-slate-300"
              />
              強制嚴格 CSRF Token 驗證
            </label>
          </div>
        </div>
        <button
          type="submit"
          disabled={savingSec}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {savingSec ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          儲存安全設定
        </button>
      </form>

      {/* Active Sessions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-slate-900">
            目前有效登入階段 (Active Sessions)
          </h3>
          {sessions.length > 1 && (
            <button
              type="button"
              onClick={async () => {
                try {
                  const res = await adminFetch<{ revokedCount: number }>(
                    "/api/admin/settings/security?revokeAllOthers=1",
                    { method: "DELETE" }
                  );
                  notify("success", `已強制登出其他 ${res.revokedCount} 個裝置`);
                  await loadSecurity();
                } catch (err) {
                  notify("error", err instanceof Error ? err.message : "操作失敗");
                }
              }}
              className="rounded-xl bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              強制登出其他所有裝置
            </button>
          )}
        </div>
        <div className="space-y-2.5">
          {sessions.map((s) => (
            <div
              key={s.id}
              className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="text-xs space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold text-slate-900">
                    IP: {s.ip_address}
                  </span>
                  {s.isCurrent && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                      目前裝置
                    </span>
                  )}
                </div>
                <div className="text-slate-500 break-all">{s.user_agent}</div>
                <div className="text-slate-400">
                  最後活動：{new Date(s.last_active_at).toLocaleString("zh-TW")}{" "}
                  · 到期：{new Date(s.expires_at).toLocaleString("zh-TW")}
                </div>
              </div>
              {!s.isCurrent && (
                <button
                  type="button"
                  onClick={() => void revokeSession(s.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  強制登出
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ==================== 8. 操作紀錄 (Audit Log) ==================== */
interface AuditLogRow {
  id: string;
  actor_email: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  ip_address: string;
  user_agent: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export function AuditLogModule({
  adminFetch,
  notify,
}: {
  adminFetch: AdminFetchFn;
  notify: NotifyFn;
}) {
  const [items, setItems] = useState<AuditLogRow[]>([]);
  const [actionFilter, setActionFilter] = useState("ALL");
  const [searchQ, setSearchQ] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{
        items: AuditLogRow[];
        total: number;
      }>(
        `/api/admin/audit-logs?action=${encodeURIComponent(actionFilter)}&q=${encodeURIComponent(searchQ)}&page=${page}`
      );
      setItems(res.items);
      setTotal(res.total ?? res.items.length);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "載入操作紀錄失敗");
    } finally {
      setLoading(false);
    }
  }, [actionFilter, adminFetch, notify, page, searchQ]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const totalPages = Math.max(1, Math.ceil(total / 30));

  return (
    <div className="space-y-4">
      <BeginnerGuide
        title="操作紀錄說明"
        description="系統會自動保存每次登入、失敗嘗試、改密碼、審核投稿與修改設定的紀錄。可使用搜尋欄輸入 IP 或帳號快速查詢異常活動。"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => {
                setSearchQ(e.target.value);
                setPage(1);
              }}
              placeholder="搜尋 IP、帳號或動作..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm"
            />
          </div>
          <select
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
          >
            <option value="ALL">全部稽核動作</option>
            <option value="LOGIN_SUCCESS">LOGIN_SUCCESS</option>
            <option value="LOGIN_FAILED">LOGIN_FAILED</option>
            <option value="LOGIN_LOCKED">LOGIN_LOCKED</option>
            <option value="LOGOUT">LOGOUT</option>
            <option value="PASSWORD_CHANGED">PASSWORD_CHANGED</option>
            <option value="SUBMISSION_APPROVED">SUBMISSION_APPROVED</option>
            <option value="SUBMISSION_PUBLISHED">SUBMISSION_PUBLISHED</option>
            <option value="SUBMISSION_REJECTED">SUBMISSION_REJECTED</option>
            <option value="SUBMISSION_EDITED">SUBMISSION_EDITED</option>
            <option value="SUBMISSION_DELETED">SUBMISSION_DELETED</option>
            <option value="HOMEPAGE_UPDATED">HOMEPAGE_UPDATED</option>
            <option value="SITE_SETTINGS_UPDATED">SITE_SETTINGS_UPDATED</option>
            <option value="SECURITY_SETTINGS_UPDATED">
              SECURITY_SETTINGS_UPDATED
            </option>
          </select>
        </div>
        <button
          type="button"
          onClick={() => void loadLogs()}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          重新整理
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white py-12 text-center text-sm text-slate-500">
          載入中...
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">時間</th>
                  <th className="px-4 py-3">動作</th>
                  <th className="px-4 py-3">操作者</th>
                  <th className="px-4 py-3">來源 IP</th>
                  <th className="px-4 py-3">詳細資訊</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                      {new Date(log.created_at).toLocaleString("zh-TW")}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          log.action.includes("FAILED") ||
                          log.action.includes("LOCKED") ||
                          log.action.includes("DELETED")
                            ? "bg-rose-100 text-rose-800"
                            : log.action.includes("SUCCESS") ||
                              log.action.includes("PUBLISHED")
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-800"
                        }`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                      {log.actor_email || "—"}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-mono text-xs text-slate-600">
                      {log.ip_address}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 max-w-md truncate">
                      {log.target_type ? `${log.target_type}:${log.target_id || ""} ` : ""}
                      {Object.keys(log.metadata || {}).length > 0
                        ? JSON.stringify(log.metadata)
                        : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              共 {total} 筆紀錄 · 第 {page} / {totalPages} 頁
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
    </div>
  );
}
