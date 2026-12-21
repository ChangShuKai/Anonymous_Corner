"use client";

import {
  CheckCircle2,
  Download,
  HelpCircle,
  Loader2,
  RotateCcw,
  Save,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AdminFetchFn, NotifyFn, SubmissionItem } from "./types";

type CardCorner = "top-left" | "top-right" | "bottom-left" | "bottom-right";
type CardThemeId = "minimal-white" | "warm-paper" | "midnight-ink" | "mist-blue";

interface CardTheme {
  id: CardThemeId;
  name: string;
  bg: string;
  cardBg: string;
  border: string;
  text: string;
  muted: string;
  pillBg: string;
  pillText: string;
  replyBg: string;
  accent: string;
}

const CARD_THEMES: CardTheme[] = [
  {
    id: "minimal-white",
    name: "簡約純白",
    bg: "#f4f4f5",
    cardBg: "#ffffff",
    border: "#e4e4e7",
    text: "#18181b",
    muted: "#71717a",
    pillBg: "#f4f4f5",
    pillText: "#3f3f46",
    replyBg: "#fafafa",
    accent: "#18181b",
  },
  {
    id: "warm-paper",
    name: "暖米手札",
    bg: "#f5efe6",
    cardBg: "#fdfbf7",
    border: "#e7dfd3",
    text: "#2c2623",
    muted: "#7c7067",
    pillBg: "#efe7da",
    pillText: "#5a4e46",
    replyBg: "#f7f2ea",
    accent: "#6b4f3a",
  },
  {
    id: "midnight-ink",
    name: "靜謐夜墨",
    bg: "#09090b",
    cardBg: "#18181b",
    border: "#27272a",
    text: "#f4f4f5",
    muted: "#a1a1aa",
    pillBg: "#27272a",
    pillText: "#e4e4e7",
    replyBg: "#202024",
    accent: "#e4e4e7",
  },
  {
    id: "mist-blue",
    name: "莫蘭迪霧藍",
    bg: "#e6edf2",
    cardBg: "#f8fbfd",
    border: "#d0dde6",
    text: "#1e293b",
    muted: "#64748b",
    pillBg: "#e2ecf3",
    pillText: "#334155",
    replyBg: "#eff5f9",
    accent: "#334155",
  },
];

const NO_LINE_START_PUNCT = new Set([
  "，",
  "。",
  "！",
  "？",
  "、",
  "；",
  "：",
  "」",
  "』",
  "）",
  "》",
  "】",
  ",",
  ".",
  "!",
  "?",
  ";",
  ":",
  ")",
  "]",
]);

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Smart CJK + Latin wrapper that prevents awkward mid-word Latin breaks
 * and orphaned punctuation at the start of lines.
 */
function wrapLinesSmart(
  ctx: CanvasRenderingContext2D,
  rawText: string,
  maxWidth: number
): string[] {
  const paragraphs = rawText.replace(/\r\n/g, "\n").split("\n");
  const allLines: string[] = [];

  for (const para of paragraphs) {
    if (!para) {
      allLines.push("");
      continue;
    }

    // Tokenize into ASCII words/runs vs single CJK/space characters
    const tokens = para.match(/[A-Za-z0-9_@.#:/-]+|\s+|./gu) || [];
    let current = "";

    for (const token of tokens) {
      // Skip leading spaces on wrapped line
      if (!current && /^\s+$/.test(token)) {
        continue;
      }

      const candidate = current + token;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
        continue;
      }

      // Keep punctuation attached if possible when barely over, else push line
      if (current && NO_LINE_START_PUNCT.has(token)) {
        current += token;
        allLines.push(current.trimEnd());
        current = "";
        continue;
      }

      if (current) {
        allLines.push(current.trimEnd());
        current = "";
      }

      // If single token itself exceeds maxWidth (e.g. ultra-long URL), break by char
      if (ctx.measureText(token).width > maxWidth) {
        let chunk = "";
        for (const ch of token) {
          if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
            allLines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
      } else if (!/^\s+$/.test(token)) {
        current = token;
      }
    }

    if (current) {
      allLines.push(current.trimEnd());
    }
  }

  return allLines;
}

function formatFourDigitNumber(val: string): string {
  const digits = val.replace(/\D/g, "");
  if (!digits) return "0001";
  const num = Math.min(9999, Math.max(1, Number(digits)));
  return String(num).padStart(4, "0");
}

export default function InstagramCardStudio({
  adminFetch,
  notify,
  preselectedSubmission,
}: {
  adminFetch: AdminFetchFn;
  notify: NotifyFn;
  preselectedSubmission: SubmissionItem | null;
}) {
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(true);
  const [selectedId, setSelectedId] = useState<string>("");

  const [cardNumber, setCardNumber] = useState<string>("0001");
  const [corner, setCorner] = useState<CardCorner>("top-right");
  const [themeId, setThemeId] = useState<CardThemeId>("minimal-white");
  const [category, setCategory] = useState<string>("心事傾訴");
  const [content, setContent] = useState<string>(
    "有時候只是需要一個不會被打擾的角落，把今天沒說出口的話安靜放下來。\n\n明天依然會天亮，辛苦了。"
  );
  const [adminReply, setAdminReply] = useState<string>("");
  const [includeReply, setIncludeReply] = useState<boolean>(false);
  const [showCategory, setShowCategory] = useState<boolean>(true);
  const [brandLabel, setBrandLabel] = useState<string>("匿名角落");
  const [imageUrl, setImageUrl] = useState<string>("");
  const [includeImage, setIncludeImage] = useState<boolean>(true);

  const [autoFit, setAutoFit] = useState<boolean>(true);
  const [manualFontSize, setManualFontSize] = useState<number>(44);
  const [computedFontSize, setComputedFontSize] = useState<number>(44);
  const [overflowWarning, setOverflowWarning] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImageRef = useRef<{ url: string; el: HTMLImageElement } | null>(
    null
  );
  const initializedRef = useRef<boolean>(false);

  const applySubmission = useCallback((sub: SubmissionItem) => {
    setSelectedId(sub.id);
    setCategory(sub.category);
    setContent(sub.content);
    setAdminReply(sub.admin_reply || "");
    setIncludeReply(Boolean(sub.admin_reply));
    setImageUrl(sub.image_url || "");
    setIncludeImage(Boolean(sub.image_url));
    setCardNumber(
      String(sub.card_number ?? 1).padStart(4, "0")
    );
  }, []);

  const loadSubmissions = useCallback(async () => {
    setLoadingSubs(true);
    try {
      const res = await adminFetch<{ items: SubmissionItem[] }>(
        "/api/admin/submissions?tab=all&page=1"
      );
      setSubmissions(res.items);
      if (!initializedRef.current) {
        initializedRef.current = true;
        if (preselectedSubmission) {
          applySubmission(preselectedSubmission);
        } else if (res.items.length > 0) {
          const preferred =
            res.items.find((i) => i.status === "queued") ||
            res.items.find((i) => i.status === "published") ||
            res.items.find((i) => i.status === "pending_reply") ||
            res.items[0];
          if (preferred) applySubmission(preferred);
        }
      }
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "載入投稿清單失敗");
    } finally {
      setLoadingSubs(false);
    }
  }, [adminFetch, applySubmission, notify, preselectedSubmission]);

  useEffect(() => {
    void loadSubmissions();
  }, [loadSubmissions]);

  useEffect(() => {
    if (preselectedSubmission) {
      applySubmission(preselectedSubmission);
    }
  }, [applySubmission, preselectedSubmission]);

  const drawCard = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1080;
    const H = 1440; // Exact 3:4 IG aspect ratio
    canvas.width = W;
    canvas.height = H;

    const theme =
      CARD_THEMES.find((t) => t.id === themeId) || CARD_THEMES[0];

    // Load optional image cleanly
    let imgEl: HTMLImageElement | null = null;
    if (includeImage && imageUrl) {
      if (loadedImageRef.current?.url === imageUrl) {
        imgEl = loadedImageRef.current.el;
      } else {
        try {
          imgEl = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.crossOrigin = "anonymous";
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error("image load failed"));
            el.src = imageUrl;
          });
          loadedImageRef.current = { url: imageUrl, el: imgEl };
        } catch {
          imgEl = null;
        }
      }
    }

    // Outer background
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, W, H);

    // Card frame
    const outerPad = 56;
    const cardX = outerPad;
    const cardY = outerPad;
    const cardW = W - outerPad * 2;
    const cardH = H - outerPad * 2;

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.08)";
    ctx.shadowBlur = 36;
    ctx.shadowOffsetY = 14;
    ctx.fillStyle = theme.cardBg;
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 38);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 38);
    ctx.stroke();

    const innerPadX = 76;
    const innerPadY = 74;
    const contentLeft = cardX + innerPadX;
    const contentRight = cardX + cardW - innerPadX;
    const contentWidth = contentRight - contentLeft;
    const topBarY = cardY + innerPadY;
    const bottomBarY = cardY + cardH - innerPadY;

    const numberBadgeText = `#${formatFourDigitNumber(cardNumber)}`;
    const fontFamily =
      '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif';

    // Draw corner 4-digit badge
    const drawNumberBadge = (c: CardCorner) => {
      ctx.font = `700 28px ui-monospace, SFMono-Regular, Menlo, monospace`;
      const textW = ctx.measureText(numberBadgeText).width;
      const badgeW = textW + 36;
      const badgeH = 52;
      const bx =
        c === "top-left" || c === "bottom-left"
          ? contentLeft
          : contentRight - badgeW;
      const by =
        c === "top-left" || c === "top-right" ? topBarY : bottomBarY - badgeH;

      ctx.fillStyle = theme.pillBg;
      drawRoundedRect(ctx, bx, by, badgeW, badgeH, 16);
      ctx.fill();

      ctx.fillStyle = theme.accent;
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.fillText(numberBadgeText, bx + badgeW / 2, by + badgeH / 2 + 1);
    };

    drawNumberBadge(corner);

    // Draw category pill in top bar (positioned opposite if corner is top-left)
    if (showCategory && category.trim()) {
      ctx.font = `600 26px ${fontFamily}`;
      const catText = category.trim();
      const catW = ctx.measureText(catText).width + 40;
      const catH = 52;
      const catX = corner === "top-left" ? contentRight - catW : contentLeft;
      const catY = topBarY;

      ctx.fillStyle = theme.pillBg;
      drawRoundedRect(ctx, catX, catY, catW, catH, 26);
      ctx.fill();

      ctx.fillStyle = theme.pillText;
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.fillText(catText, catX + catW / 2, catY + catH / 2 + 1);
    }

    // Draw brand label in bottom bar (positioned opposite if corner is bottom-left)
    if (brandLabel.trim()) {
      ctx.font = `600 26px ${fontFamily}`;
      ctx.fillStyle = theme.muted;
      ctx.textBaseline = "middle";
      if (corner === "bottom-left") {
        ctx.textAlign = "right";
        ctx.fillText(brandLabel.trim(), contentRight, bottomBarY - 26);
      } else {
        ctx.textAlign = "left";
        ctx.fillText(brandLabel.trim(), contentLeft, bottomBarY - 26);
      }
    }

    // Content vertical region
    const bodyTop = topBarY + 96;
    const bodyBottom = bottomBarY - 92;
    const availableH = bodyBottom - bodyTop;

    // Image box height if image exists
    const imgBoxH = imgEl ? 340 : 0;
    const imgGap = imgEl ? 36 : 0;

    // Measure & Auto-fit text
    const trimmedReply = includeReply ? adminReply.trim() : "";
    const minSize = 24;
    const maxSize = autoFit ? 58 : manualFontSize;
    const startSize = autoFit ? 54 : manualFontSize;

    let chosenSize = startSize;
    let bodyLines: string[] = [];
    let replyLines: string[] = [];
    let replyFontSize = 28;
    let didOverflow = false;

    const measureTotalHeight = (fontSize: number) => {
      ctx.font = `500 ${fontSize}px ${fontFamily}`;
      const bLines = wrapLinesSmart(ctx, content || " ", contentWidth);
      const lineH = Math.round(fontSize * 1.56);
      const bodyH = bLines.length * lineH;

      let rLines: string[] = [];
      let rH = 0;
      const rFont = Math.max(22, Math.round(fontSize * 0.66));
      if (trimmedReply) {
        ctx.font = `500 ${rFont}px ${fontFamily}`;
        rLines = wrapLinesSmart(
          ctx,
          `站長回覆：${trimmedReply}`,
          contentWidth - 48
        );
        rH = 36 + rLines.length * Math.round(rFont * 1.5) + 40;
      }

      const total = imgBoxH + imgGap + bodyH + rH;
      return { total, bLines, rLines, rFont, bodyH, lineH };
    };

    if (autoFit) {
      let fit = measureTotalHeight(startSize);
      let s = startSize;
      while (fit.total > availableH && s > minSize) {
        s -= 2;
        fit = measureTotalHeight(s);
      }
      chosenSize = s;
      bodyLines = fit.bLines;
      replyLines = fit.rLines;
      replyFontSize = fit.rFont;
      didOverflow = fit.total > availableH;
    } else {
      const fit = measureTotalHeight(Math.min(maxSize, manualFontSize));
      chosenSize = manualFontSize;
      bodyLines = fit.bLines;
      replyLines = fit.rLines;
      replyFontSize = fit.rFont;
      didOverflow = fit.total > availableH;
    }

    setComputedFontSize(chosenSize);
    setOverflowWarning(didOverflow);

    // Clip safely inside body region so it never breaks card frame
    ctx.save();
    ctx.beginPath();
    ctx.rect(contentLeft, bodyTop, contentWidth, availableH);
    ctx.clip();

    const lineH = Math.round(chosenSize * 1.56);
    const bodyH = bodyLines.length * lineH;
    const replyBoxH = trimmedReply
      ? replyLines.length * Math.round(replyFontSize * 1.5) + 44
      : 0;
    const replyGap = trimmedReply ? 32 : 0;
    const totalContentH = imgBoxH + imgGap + bodyH + replyGap + replyBoxH;

    // Vertically center when content fits comfortably
    let cursorY =
      totalContentH < availableH
        ? bodyTop + Math.round((availableH - totalContentH) * 0.42)
        : bodyTop;

    // Draw image (cover crop inside rounded frame)
    if (imgEl && imgBoxH > 0) {
      ctx.save();
      drawRoundedRect(ctx, contentLeft, cursorY, contentWidth, imgBoxH, 22);
      ctx.clip();
      const imgRatio = imgEl.width / imgEl.height;
      const boxRatio = contentWidth / imgBoxH;
      let sx = 0,
        sy = 0,
        sw = imgEl.width,
        sh = imgEl.height;
      if (imgRatio > boxRatio) {
        sw = imgEl.height * boxRatio;
        sx = (imgEl.width - sw) / 2;
      } else {
        sh = imgEl.width / boxRatio;
        sy = (imgEl.height - sh) / 2;
      }
      ctx.drawImage(imgEl, sx, sy, sw, sh, contentLeft, cursorY, contentWidth, imgBoxH);
      ctx.restore();
      cursorY += imgBoxH + imgGap;
    }

    // Draw body text
    ctx.font = `500 ${chosenSize}px ${fontFamily}`;
    ctx.fillStyle = theme.text;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    for (const line of bodyLines) {
      ctx.fillText(line, contentLeft, cursorY);
      cursorY += lineH;
    }

    // Draw optional reply box
    if (trimmedReply && replyLines.length > 0) {
      cursorY += replyGap;
      ctx.fillStyle = theme.replyBg;
      drawRoundedRect(ctx, contentLeft, cursorY, contentWidth, replyBoxH, 20);
      ctx.fill();

      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, contentLeft, cursorY, contentWidth, replyBoxH, 20);
      ctx.stroke();

      ctx.font = `500 ${replyFontSize}px ${fontFamily}`;
      ctx.fillStyle = theme.muted;
      let ry = cursorY + 22;
      const rLineH = Math.round(replyFontSize * 1.5);
      for (const rLine of replyLines) {
        ctx.fillText(rLine, contentLeft + 24, ry);
        ry += rLineH;
      }
    }

    ctx.restore();
  }, [
    adminReply,
    autoFit,
    brandLabel,
    cardNumber,
    category,
    content,
    corner,
    imageUrl,
    includeImage,
    includeReply,
    manualFontSize,
    showCategory,
    themeId,
  ]);

  useEffect(() => {
    void drawCard();
  }, [drawCard]);

  function handleDownload() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.download = `anonymous-corner-${formatFourDigitNumber(cardNumber)}.png`;
    link.href = dataUrl;
    link.click();
    notify(
      "success",
      `已下載 3:4 IG 卡片 (#${formatFourDigitNumber(cardNumber)})`
    );
  }

  function loadBeginnerSample() {
    setSelectedId("");
    setCategory("心事傾訴");
    setCardNumber("0001");
    setContent(
      "今天下班路上看到很美的晚霞，忽然覺得這陣子的辛苦好像也沒那麼沉重了。\n\n希望看到這則貼文的你，今晚也能好好休息。"
    );
    setAdminReply("晚安，記得給自己一點喘息的空間。");
    setIncludeReply(true);
    setImageUrl("");
    setIncludeImage(false);
    notify("success", "已載入範例投稿，可自由修改文字與樣式預覽");
  }

  async function saveCardMeta(markPublished: boolean) {
    if (!selectedId) {
      notify("error", "請先從上方選擇一筆實際投稿再儲存");
      return;
    }
    setSaving(true);
    try {
      await adminFetch(`/api/admin/submissions/${selectedId}`, {
        method: "PATCH",
        body: JSON.stringify({
          action: markPublished ? "publish" : "edit",
          category,
          content,
          adminReply: adminReply || null,
          cardNumber: Number(formatFourDigitNumber(cardNumber)),
        }),
      });
      notify(
        "success",
        markPublished ? "已儲存卡片設定並標記為「已發布」" : "已儲存卡片編號與文案"
      );
      await loadSubmissions();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "儲存失敗");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Beginner Guide Banner */}
      <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-sm text-indigo-950 dark:border-indigo-900/60 dark:bg-indigo-950/30 dark:text-indigo-200">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold">
            <HelpCircle className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            新手引導：3 步驟製作 Instagram 3:4 貼文圖卡
          </div>
          <button
            type="button"
            onClick={loadBeginnerSample}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1 text-xs font-semibold text-indigo-700 border border-indigo-200 hover:bg-indigo-100/50 dark:bg-slate-900 dark:text-indigo-300 dark:border-indigo-800"
          >
            <Sparkles className="h-3.5 w-3.5" />
            套用範例內容試做
          </button>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed opacity-90">
          ① 選擇要製作的投稿（或點右上角「套用範例」）→ ② 調整 4 位數編號角落、背景風格與文字大小（開啟「自動自適應」就不會破圖或亂換行）→ ③ 點擊「下載 3:4 圖片」即可存成 1080×1440 高畫質 PNG 手動發到 Instagram。
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-12 items-start">
        {/* Controls */}
        <div className="xl:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          {/* Submission selector */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                選擇投稿來源
              </label>
              <select
                value={selectedId}
                disabled={loadingSubs}
                onChange={(e) => {
                  const found = submissions.find((s) => s.id === e.target.value);
                  if (found) applySubmission(found);
                  else setSelectedId("");
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">（自訂 / 範例內容）</option>
                {submissions.map((s) => (
                  <option key={s.id} value={s.id}>
                    #{String(s.card_number ?? 1).padStart(4, "0")} · [{s.category}]{" "}
                    {s.content.slice(0, 22)}...
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                4 位數卡片編號（例如 0001）
              </label>
              <input
                type="text"
                maxLength={4}
                value={cardNumber}
                onChange={(e) =>
                  setCardNumber(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
                onBlur={() => setCardNumber(formatFourDigitNumber(cardNumber))}
                placeholder="0001"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          {/* Corner + Theme */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                編號顯示角落（可任選四角）
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { key: "top-left", label: "左上角" },
                    { key: "top-right", label: "右上角" },
                    { key: "bottom-left", label: "左下角" },
                    { key: "bottom-right", label: "右下角" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setCorner(opt.key)}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      corner === opt.key
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                卡片配色風格
              </label>
              <div className="grid grid-cols-2 gap-2">
                {CARD_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThemeId(t.id)}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      themeId === t.id
                        ? "border-indigo-600 bg-indigo-50 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-200"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-slate-300 shrink-0"
                      style={{ backgroundColor: t.cardBg }}
                    />
                    <span className="truncate">{t.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Content edit */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-600">
                卡片主文內容（即時同步預覽）
              </label>
              <span className="text-xs text-slate-400">
                目前字體：{computedFontSize}px {autoFit ? "(自動自適應)" : "(手動)"}
              </span>
            </div>
            <textarea
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="輸入要顯示在 IG 卡片上的文字..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm leading-relaxed"
            />
            {overflowWarning && (
              <p className="mt-1.5 text-xs font-medium text-amber-600">
                文字較長已達安全版面下限，建議開啟「自動自適應大小」或精簡部分字數以免被裁切。
              </p>
            )}
          </div>

          {/* Font size control */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={autoFit}
                  onChange={(e) => setAutoFit(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                文字大小自動自適應（防止破圖與亂換行）
              </label>
              {!autoFit && (
                <button
                  type="button"
                  onClick={() => {
                    setAutoFit(true);
                    setManualFontSize(44);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline"
                >
                  <RotateCcw className="h-3 w-3" />
                  恢復自動
                </button>
              )}
            </div>

            {!autoFit && (
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-500 shrink-0">
                  手動字級 ({manualFontSize}px)
                </span>
                <input
                  type="range"
                  min={24}
                  max={64}
                  step={2}
                  value={manualFontSize}
                  onChange={(e) => setManualFontSize(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>
            )}
          </div>

          {/* Category + Brand + Reply + Photo toggles */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                分類標籤文字
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                卡片底部署名（可填帳號如 @anonymous_corner）
              </label>
              <input
                type="text"
                value={brandLabel}
                onChange={(e) => setBrandLabel(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              附帶站長回覆（選填）
            </label>
            <input
              type="text"
              value={adminReply}
              onChange={(e) => setAdminReply(e.target.value)}
              placeholder="例如：祝你今天順心。"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-5 text-sm text-slate-700">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={showCategory}
                onChange={(e) => setShowCategory(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              顯示分類標籤
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={includeReply}
                onChange={(e) => setIncludeReply(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              卡片內顯示回覆
            </label>
            {imageUrl && (
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeImage}
                  onChange={(e) => setIncludeImage(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                嵌入投稿附圖
              </label>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition"
            >
              <Download className="h-4 w-4" />
              下載 3:4 圖片 (PNG)
            </button>
            {selectedId && (
              <>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveCardMeta(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  儲存編號與文案
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveCardMeta(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  標記為已發布
                </button>
              </>
            )}
          </div>
        </div>

        {/* Live 3:4 Canvas Preview */}
        <div className="xl:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold text-slate-700">
              即時預覽（Instagram 3:4 · 1080×1440）
            </span>
            <span className="font-mono">
              #{formatFourDigitNumber(cardNumber)}
            </span>
          </div>
          <div className="mx-auto w-full max-w-[420px] overflow-hidden rounded-2xl border border-slate-200 shadow-md aspect-[3/4] bg-slate-100">
            <canvas
              ref={canvasRef}
              className="h-full w-full block"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
