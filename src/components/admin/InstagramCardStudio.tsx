"use client";

import "@fontsource/lxgw-wenkai-tc/400.css";
import "@fontsource/lxgw-wenkai-tc/700.css";
import "@fontsource/zen-maru-gothic/700.css";
import {
  AlignCenter,
  AlignLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  HelpCircle,
  Loader2,
  RotateCcw,
  Save,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AdminFetchFn, NotifyFn, SubmissionItem } from "./types";

type CardCorner = "top-left" | "top-right" | "bottom-left" | "bottom-right";
type DateStampFormat = "roc" | "ad";
type CardThemeId =
  | "corner-handwritten"
  | "editorial-zine"
  | "vinyl-midnight"
  | "polaroid-frame"
  | "broadsheet-press"
  | "matcha-journal"
  | "neon-city";

interface CardTemplateMeta {
  id: CardThemeId;
  name: string;
  subtitle: string;
  swatchBg: string;
  swatchAccent: string;
}

const CARD_TEMPLATES: CardTemplateMeta[] = [
  {
    id: "corner-handwritten",
    name: "匿名手寫（預設）",
    subtitle: "暖米底＋民國日期＋漸層署名字",
    swatchBg: "#F3EDE4",
    swatchAccent: "#111111",
  },
  {
    id: "editorial-zine",
    name: "底片詩籤",
    subtitle: "雙細線畫框＋雜誌留白",
    swatchBg: "#F7F3EB",
    swatchAccent: "#8C5E3C",
  },
  {
    id: "vinyl-midnight",
    name: "黑膠夜聽",
    subtitle: "極夜光暈＋極細軌線",
    swatchBg: "#0C0E14",
    swatchAccent: "#D4B483",
  },
  {
    id: "polaroid-frame",
    name: "拍立得紀事",
    subtitle: "暖沙襯底＋立體厚底相框",
    swatchBg: "#E6DFD5",
    swatchAccent: "#B4533C",
  },
  {
    id: "broadsheet-press",
    name: "報刊專欄",
    subtitle: "復古油墨紙＋朱紅印記",
    swatchBg: "#F4EFE6",
    swatchAccent: "#B9382C",
  },
  {
    id: "matcha-journal",
    name: "抹茶手帳",
    subtitle: "方格點陣紙＋森綠墨跡",
    swatchBg: "#EDF2E8",
    swatchAccent: "#2D5A3F",
  },
  {
    id: "neon-city",
    name: "霓虹夜街",
    subtitle: "深藍網格＋科技準星框",
    swatchBg: "#0C1220",
    swatchAccent: "#38BDF8",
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
  if (r <= 0) {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.closePath();
    return;
  }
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

    const tokens = para.match(/[A-Za-z0-9_@.#:/-]+|\s+|./gu) || [];
    let current = "";

    for (const token of tokens) {
      if (!current && /^\s+$/.test(token)) {
        continue;
      }

      const candidate = current + token;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
        continue;
      }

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

function formatSubmissionDate(
  iso: string,
  format: DateStampFormat
): string {
  const date = new Date(iso);
  const validDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(validDate);

  const yearNum = Number(
    parts.find((p) => p.type === "year")?.value || validDate.getFullYear()
  );
  const month =
    parts.find((p) => p.type === "month")?.value ||
    String(validDate.getMonth() + 1).padStart(2, "0");
  const day =
    parts.find((p) => p.type === "day")?.value ||
    String(validDate.getDate()).padStart(2, "0");

  const displayYear = format === "roc" ? String(yearNum - 1911) : String(yearNum);
  return `${displayYear} / ${month} / ${day}`;
}

function formatFourDigitNumber(val: string): string {
  const digits = val.replace(/\D/g, "");
  if (!digits) return "0001";
  const num = Math.min(9999, Math.max(1, Number(digits)));
  return String(num).padStart(4, "0");
}

function drawCornerCrosshair(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - size, y);
  ctx.lineTo(x + size, y);
  ctx.moveTo(x, y - size);
  ctx.lineTo(x, y + size);
  ctx.stroke();
  ctx.restore();
}

function drawCornerBracket(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dx: number,
  dy: number,
  len: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + dx * len, y);
  ctx.lineTo(x, y);
  ctx.lineTo(x, y + dy * len);
  ctx.stroke();
  ctx.restore();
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
  const [corner, setCorner] = useState<CardCorner>("top-left");
  const [themeId, setThemeId] = useState<CardThemeId>("corner-handwritten");
  const [textAlign, setTextAlign] = useState<"left" | "center">("center");
  const [lineHeightRatio, setLineHeightRatio] = useState<number>(1.6);
  const [category, setCategory] = useState<string>("心事傾訴");
  const [content, setContent] = useState<string>(
    "有時候只是需要一個不會被打擾的角落，把今天沒說出口的話安靜放下來。"
  );
  const [adminReply, setAdminReply] = useState<string>("");
  const [includeReply, setIncludeReply] = useState<boolean>(false);
  const [showCategory, setShowCategory] = useState<boolean>(false);
  const [showDateStamp, setShowDateStamp] = useState<boolean>(true);
  const [dateFormat, setDateFormat] = useState<DateStampFormat>("roc");
  const [brandLabel, setBrandLabel] = useState<string>(
    "匿名角落 ANONYMOUS CORNER"
  );
  const [imageUrl, setImageUrl] = useState<string>("");
  const [includeImage, setIncludeImage] = useState<boolean>(true);
  const [createdAtIso, setCreatedAtIso] = useState<string>(
    new Date().toISOString()
  );

  const [autoFit, setAutoFit] = useState<boolean>(true);
  const [manualFontSize, setManualFontSize] = useState<number>(44);
  const [computedFontSize, setComputedFontSize] = useState<number>(44);
  const [overflowWarning, setOverflowWarning] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [copiedCaption, setCopiedCaption] = useState<boolean>(false);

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
    setCardNumber(String(sub.card_number ?? 1).padStart(4, "0"));
    setCreatedAtIso(sub.created_at || new Date().toISOString());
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

  const igCaption = useMemo(() => {
    const num = formatFourDigitNumber(cardNumber);
    const previewLine = content.trim().split("\n")[0]?.slice(0, 60) || "";
    const replyLine =
      includeReply && adminReply.trim()
        ? `\n\n💬 回覆：${adminReply.trim()}`
        : "";
    const cleanCat = category.replace(/\s+/g, "");
    return `#${num}｜${category}\n\n${previewLine}${content.length > 60 ? "..." : ""}${replyLine}\n\n——\n投稿歡迎點擊主頁連結\n#匿名角落 #${cleanCat} #樹洞 #心情語錄`;
  }, [adminReply, cardNumber, category, content, includeReply]);

  async function copyIgCaption() {
    try {
      await navigator.clipboard.writeText(igCaption);
      setCopiedCaption(true);
      notify("success", "已複製 Instagram 貼文文案與標籤");
      setTimeout(() => setCopiedCaption(false), 2000);
    } catch {
      notify("error", "瀏覽器不支援自動複製，請手動複製下方文案");
    }
  }

  const drawCard = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1080;
    const H = 1440;
    canvas.width = W;
    canvas.height = H;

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

    const sansFont =
      '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif';
    const serifFont =
      '"Noto Serif TC", "Songti TC", "PMingLiU", Georgia, serif';
    const handFont =
      '"LXGW WenKai TC", "Zen Maru Gothic", "PingFang TC", "Microsoft JhengHei", sans-serif';
    const monoFont = "ui-monospace, SFMono-Regular, Menlo, monospace";
    const numStr = formatFourDigitNumber(cardNumber);
    const formattedDate = formatSubmissionDate(createdAtIso, dateFormat);

    if (typeof document !== "undefined" && document.fonts) {
      const sampleChars = `${content}${numStr}#${formattedDate}${brandLabel}${category}${adminReply}`;
      await Promise.allSettled([
        document.fonts.load(`700 48px "LXGW WenKai TC"`, sampleChars),
        document.fonts.load(`400 48px "LXGW WenKai TC"`, sampleChars),
        document.fonts.load(`700 48px "Zen Maru Gothic"`, sampleChars),
      ]);
      await document.fonts.ready;
    }

    let textColor = "#1f1d1b";
    let mutedColor = "#78716c";
    let accentColor = "#292524";
    let replyBg = "rgba(0,0,0,0.035)";
    let replyBorder = "rgba(0,0,0,0.12)";
    let bodyFontFamily = sansFont;
    let bodyWeight = "500";

    let contentLeft = 108;
    let contentRight = W - 108;
    let topBarY = 98;
    let bottomBarY = H - 98;
    let bodyTop = 210;
    let bodyBottom = H - 200;

    if (themeId === "corner-handwritten") {
      // Exact match to reference card: flat warm cream #F3EDE4, ROC date top-right, #0001 top-left, centered dark ink, gradient brand bottom-left
      textColor = "#111111";
      mutedColor = "#57534E";
      accentColor = "#111111";
      replyBg = "rgba(17, 17, 17, 0.045)";
      replyBorder = "rgba(17, 17, 17, 0.14)";
      bodyFontFamily = handFont;
      bodyWeight = "700";

      ctx.fillStyle = "#F3EDE4";
      ctx.fillRect(0, 0, W, H);

      contentLeft = 88;
      contentRight = W - 88;
      topBarY = 56;
      bottomBarY = H - 52;
      bodyTop = 180;
      bodyBottom = H - 170;
    } else if (themeId === "editorial-zine") {
      textColor = "#24201D";
      mutedColor = "#7C7268";
      accentColor = "#8C5E3C";
      replyBg = "#EFE9DF";
      replyBorder = "#DDD3C4";
      bodyFontFamily = serifFont;

      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, "#FAF7F2");
      grad.addColorStop(1, "#F1ECE2");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = "#CFC5B6";
      ctx.lineWidth = 2;
      ctx.strokeRect(54, 54, W - 108, H - 108);
      ctx.strokeStyle = "#E4DDD1";
      ctx.lineWidth = 1;
      ctx.strokeRect(66, 66, W - 132, H - 132);

      drawCornerCrosshair(ctx, 54, 54, 12, "#8C5E3C");
      drawCornerCrosshair(ctx, W - 54, 54, 12, "#8C5E3C");
      drawCornerCrosshair(ctx, 54, H - 54, 12, "#8C5E3C");
      drawCornerCrosshair(ctx, W - 54, H - 54, 12, "#8C5E3C");

      ctx.strokeStyle = "#DDD4C6";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(108, 178);
      ctx.lineTo(W - 108, 178);
      ctx.moveTo(108, H - 178);
      ctx.lineTo(W - 108, H - 178);
      ctx.stroke();

      ctx.save();
      ctx.font = `700 260px ${serifFont}`;
      ctx.fillStyle = "rgba(140, 94, 60, 0.06)";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("“", 94, 185);
      ctx.restore();

      contentLeft = 114;
      contentRight = W - 114;
      topBarY = 98;
      bottomBarY = H - 98;
      bodyTop = 224;
      bodyBottom = H - 220;
    } else if (themeId === "vinyl-midnight") {
      textColor = "#F4F4F5";
      mutedColor = "#9CA3AF";
      accentColor = "#D4B483";
      replyBg = "rgba(255, 255, 255, 0.045)";
      replyBorder = "rgba(212, 180, 131, 0.28)";
      bodyFontFamily = sansFont;

      ctx.fillStyle = "#0B0D12";
      ctx.fillRect(0, 0, W, H);

      const spot = ctx.createRadialGradient(
        W * 0.78,
        H * 0.22,
        40,
        W * 0.78,
        H * 0.22,
        860
      );
      spot.addColorStop(0, "rgba(212, 180, 131, 0.14)");
      spot.addColorStop(0.5, "rgba(99, 102, 241, 0.06)");
      spot.addColorStop(1, "rgba(11, 13, 18, 0)");
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.038)";
      ctx.lineWidth = 1.5;
      for (let r = 240; r <= 680; r += 55) {
        ctx.beginPath();
        ctx.arc(W - 120, H - 180, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      if (textAlign === "left") {
        ctx.fillStyle = "rgba(212, 180, 131, 0.55)";
        ctx.fillRect(88, 224, 4, H - 448);
      }

      contentLeft = textAlign === "left" ? 118 : 104;
      contentRight = W - 104;
      topBarY = 98;
      bottomBarY = H - 98;
      bodyTop = 224;
      bodyBottom = H - 220;
    } else if (themeId === "polaroid-frame") {
      textColor = "#1F2421";
      mutedColor = "#707571";
      accentColor = "#B4533C";
      replyBg = "#F4F1EA";
      replyBorder = "#DFD8CC";
      bodyFontFamily = sansFont;

      ctx.fillStyle = "#DFD7CA";
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(W * 0.55, 0);
      ctx.lineTo(W * 0.25, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.shadowColor = "rgba(28, 25, 23, 0.16)";
      ctx.shadowBlur = 44;
      ctx.shadowOffsetY = 20;
      ctx.fillStyle = "#FCFBF8";
      drawRoundedRect(ctx, 76, 72, W - 152, H - 144, 6);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = "#F5F2EB";
      ctx.fillRect(114, 156, W - 228, H - 368);
      ctx.strokeStyle = "#E5DFD3";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(114, 156, W - 228, H - 368);

      contentLeft = 152;
      contentRight = W - 152;
      topBarY = 98;
      bottomBarY = H - 118;
      bodyTop = 196;
      bodyBottom = H - 246;
    } else if (themeId === "broadsheet-press") {
      textColor = "#141413";
      mutedColor = "#5C5852";
      accentColor = "#B9382C";
      replyBg = "#ECE6DA";
      replyBorder = "#C9C0B0";
      bodyFontFamily = serifFont;

      ctx.fillStyle = "#F3EEE4";
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = "#141413";
      ctx.fillRect(72, 162, W - 144, 5);
      ctx.fillRect(72, 173, W - 144, 1.5);

      ctx.fillRect(72, H - 174, W - 144, 1.5);
      ctx.fillRect(72, H - 164, W - 144, 5);

      contentLeft = 88;
      contentRight = W - 88;
      topBarY = 88;
      bottomBarY = H - 92;
      bodyTop = 216;
      bodyBottom = H - 210;
    } else if (themeId === "matcha-journal") {
      // 5. 抹茶手帳: soft sage grid/dot-matrix journal paper + forest ink + subtle highlighter strip
      textColor = "#1C2E23";
      mutedColor = "#5B7062";
      accentColor = "#2D5A3F";
      replyBg = "#E5ECE0";
      replyBorder = "#C8D6BF";
      bodyFontFamily = sansFont;

      ctx.fillStyle = "#EEF2EA";
      ctx.fillRect(0, 0, W, H);

      // Subtle millimeter dot matrix
      ctx.fillStyle = "rgba(45, 90, 63, 0.14)";
      for (let gx = 60; gx <= W - 60; gx += 40) {
        for (let gy = 60; gy <= H - 60; gy += 40) {
          ctx.fillRect(gx, gy, 2.5, 2.5);
        }
      }

      // Soft inner paper margin sheet
      ctx.fillStyle = "rgba(255, 255, 255, 0.52)";
      ctx.fillRect(76, 76, W - 152, H - 152);
      ctx.strokeStyle = "#C9D6C1";
      ctx.lineWidth = 2;
      ctx.strokeRect(76, 76, W - 152, H - 152);

      // Top & bottom ruled lines
      ctx.strokeStyle = "#D4DFCC";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(112, 184);
      ctx.lineTo(W - 112, 184);
      ctx.moveTo(112, H - 184);
      ctx.lineTo(W - 112, H - 184);
      ctx.stroke();

      contentLeft = 114;
      contentRight = W - 114;
      topBarY = 104;
      bottomBarY = H - 104;
      bodyTop = 224;
      bodyBottom = H - 220;
    } else {
      // 6. 霓虹夜街: cyber-editorial deep navy, subtle grid, cyan HUD corner brackets
      textColor = "#F1F5F9";
      mutedColor = "#94A3B8";
      accentColor = "#38BDF8";
      replyBg = "rgba(56, 189, 248, 0.08)";
      replyBorder = "rgba(56, 189, 248, 0.35)";
      bodyFontFamily = sansFont;

      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      bgGrad.addColorStop(0, "#0A0F1C");
      bgGrad.addColorStop(1, "#111A2E");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Faint technical grid
      ctx.strokeStyle = "rgba(56, 189, 248, 0.05)";
      ctx.lineWidth = 1;
      for (let x = 72; x <= W - 72; x += 72) {
        ctx.beginPath();
        ctx.moveTo(x, 72);
        ctx.lineTo(x, H - 72);
        ctx.stroke();
      }
      for (let y = 72; y <= H - 72; y += 72) {
        ctx.beginPath();
        ctx.moveTo(72, y);
        ctx.lineTo(W - 72, y);
        ctx.stroke();
      }

      // HUD corner brackets
      drawCornerBracket(ctx, 64, 64, 1, 1, 42, "#38BDF8");
      drawCornerBracket(ctx, W - 64, 64, -1, 1, 42, "#38BDF8");
      drawCornerBracket(ctx, 64, H - 64, 1, -1, 42, "#38BDF8");
      drawCornerBracket(ctx, W - 64, H - 64, -1, -1, 42, "#38BDF8");

      contentLeft = 104;
      contentRight = W - 104;
      topBarY = 98;
      bottomBarY = H - 98;
      bodyTop = 216;
      bodyBottom = H - 216;
    }

    const contentWidth = contentRight - contentLeft;

    const drawCornerNumber = (c: CardCorner) => {
      if (themeId === "corner-handwritten") {
        const label = `#${numStr}`;
        ctx.font = `700 42px ${handFont}`;
        ctx.fillStyle = "#111111";
        const edgeX = c === "top-left" || c === "bottom-left" ? 56 : W - 56;
        const edgeY = c === "top-left" || c === "top-right" ? 52 : H - 48;
        ctx.textAlign =
          c === "top-left" || c === "bottom-left" ? "left" : "right";
        ctx.textBaseline =
          c === "top-left" || c === "top-right" ? "top" : "bottom";
        ctx.fillText(label, edgeX, edgeY);
        return;
      }

      const label =
        themeId === "broadsheet-press"
          ? `NO.${numStr}`
          : themeId === "vinyl-midnight"
          ? `VOL.${numStr}`
          : themeId === "neon-city"
          ? `ID_${numStr}`
          : `#${numStr}`;

      ctx.font = `700 26px ${monoFont}`;
      const tw = ctx.measureText(label).width;
      const bw = tw + 34;
      const bh = 48;
      const bx =
        c === "top-left" || c === "bottom-left"
          ? contentLeft
          : contentRight - bw;
      const by =
        c === "top-left" || c === "top-right" ? topBarY : bottomBarY - bh;

      if (themeId === "broadsheet-press" || themeId === "matcha-journal") {
        ctx.fillStyle = accentColor;
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = "#FAF7F2";
      } else if (themeId === "editorial-zine") {
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx, by, bw, bh);
        ctx.fillStyle = accentColor;
      } else if (themeId === "vinyl-midnight" || themeId === "neon-city") {
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 1.5;
        drawRoundedRect(
          ctx,
          bx,
          by,
          bw,
          bh,
          themeId === "neon-city" ? 2 : 8
        );
        ctx.stroke();
        ctx.fillStyle = accentColor;
      } else {
        ctx.fillStyle = "rgba(180, 83, 60, 0.12)";
        drawRoundedRect(ctx, bx, by, bw, bh, 4);
        ctx.fill();
        ctx.fillStyle = accentColor;
      }

      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.fillText(label, bx + bw / 2, by + bh / 2 + 1);
    };

    drawCornerNumber(corner);

    if (themeId === "corner-handwritten") {
      // Top-right ROC/AD date auto-updated from submission createdAtIso
      if (showDateStamp) {
        ctx.font = `700 44px ${handFont}`;
        ctx.fillStyle = "#111111";
        ctx.textAlign = "right";
        ctx.textBaseline = "top";
        const dateY = corner === "top-right" ? 114 : 52;
        ctx.fillText(formattedDate, W - 56, dateY);
      }

      if (showCategory && category.trim()) {
        const catText = category.trim();
        ctx.font = `700 24px ${handFont}`;
        const catW = ctx.measureText(catText).width + 28;
        const catH = 42;
        const catX = corner === "top-left" ? 56 : W - 56 - catW;
        const catY = corner === "top-left" ? 112 : 112;
        ctx.fillStyle = "rgba(17, 17, 17, 0.08)";
        drawRoundedRect(ctx, catX, catY, catW, catH, 999);
        ctx.fill();
        ctx.fillStyle = "#33302E";
        ctx.textBaseline = "middle";
        ctx.textAlign = "center";
        ctx.fillText(catText, catX + catW / 2, catY + catH / 2 + 1);
      }

      // Bottom-left pastel gradient watermark ("匿名角落 ANONYMOUS CORNER")
      const cleanBrand = brandLabel.trim();
      if (cleanBrand) {
        let bSize = 46;
        ctx.font = `700 ${bSize}px ${handFont}`;
        const maxBrandW = W - 120;
        let bWidth = ctx.measureText(cleanBrand).width;
        while (bWidth > maxBrandW && bSize > 22) {
          bSize -= 2;
          ctx.font = `700 ${bSize}px ${handFont}`;
          bWidth = ctx.measureText(cleanBrand).width;
        }
        const alignRight = corner === "bottom-left";
        const bx = alignRight ? W - 52 : 52;
        const gradStart = alignRight ? W - 52 - bWidth : 52;
        const brandGrad = ctx.createLinearGradient(
          gradStart,
          0,
          gradStart + bWidth,
          0
        );
        brandGrad.addColorStop(0, "#F39D9D");
        brandGrad.addColorStop(0.5, "#D89FE6");
        brandGrad.addColorStop(1, "#B89FF2");
        ctx.fillStyle = brandGrad;
        ctx.textAlign = alignRight ? "right" : "left";
        ctx.textBaseline = "bottom";
        ctx.fillText(cleanBrand, bx, H - 46);
      }
    } else {
      if (showCategory && category.trim()) {
        const catText = category.trim();
        ctx.font = `600 25px ${sansFont}`;
        const catW = ctx.measureText(catText).width + 28;
        const catH = 48;
        const catX = corner === "top-left" ? contentRight - catW : contentLeft;
        const catY = topBarY;

        if (themeId === "broadsheet-press") {
          ctx.strokeStyle = "#141413";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(catX, catY, catW, catH);
          ctx.fillStyle = "#141413";
        } else if (themeId === "editorial-zine") {
          ctx.fillStyle = "#EAE2D5";
          ctx.fillRect(catX, catY, catW, catH);
          ctx.fillStyle = "#4A4139";
        } else if (themeId === "matcha-journal") {
          ctx.fillStyle = "#DCE6D5";
          ctx.fillRect(catX, catY, catW, catH);
          ctx.fillStyle = "#1C2E23";
        } else if (themeId === "vinyl-midnight" || themeId === "neon-city") {
          ctx.fillStyle = "rgba(255,255,255,0.08)";
          drawRoundedRect(
            ctx,
            catX,
            catY,
            catW,
            catH,
            themeId === "neon-city" ? 2 : 8
          );
          ctx.fill();
          ctx.fillStyle = "#E4E4E7";
        } else {
          ctx.fillStyle = "#EFEAE0";
          drawRoundedRect(ctx, catX, catY, catW, catH, 4);
          ctx.fill();
          ctx.fillStyle = "#44403C";
        }

        ctx.textBaseline = "middle";
        ctx.textAlign = "center";
        ctx.fillText(catText, catX + catW / 2, catY + catH / 2 + 1);
      }

      // Bottom signature + optional date stamp
      const dateLabel = showDateStamp ? formattedDate : "";
      const bottomText = [brandLabel.trim(), dateLabel]
        .filter(Boolean)
        .join("  ·  ");

      if (bottomText) {
        ctx.font = `600 24px ${sansFont}`;
        ctx.fillStyle = mutedColor;
        ctx.textBaseline = "middle";
        if (corner === "bottom-left") {
          ctx.textAlign = "right";
          ctx.fillText(bottomText, contentRight, bottomBarY - 24);
        } else {
          ctx.textAlign = "left";
          ctx.fillText(bottomText, contentLeft, bottomBarY - 24);
        }
      }
    }

    const availableH = bodyBottom - bodyTop;
    const imgBoxH = imgEl ? 340 : 0;
    const imgGap = imgEl ? 36 : 0;

    const trimmedReply = includeReply ? adminReply.trim() : "";
    const minSize = 24;
    const startSize = autoFit
      ? themeId === "corner-handwritten"
        ? 68
        : 54
      : manualFontSize;

    let chosenSize = startSize;
    let bodyLines: string[] = [];
    let replyLines: string[] = [];
    let replyFontSize = 28;
    let didOverflow = false;

    const measureTotalHeight = (fontSize: number) => {
      ctx.font = `${bodyWeight} ${fontSize}px ${bodyFontFamily}`;
      const bLines = wrapLinesSmart(ctx, content || " ", contentWidth);
      const lineH = Math.round(fontSize * lineHeightRatio);
      const bodyH = bLines.length * lineH;

      let rLines: string[] = [];
      let rH = 0;
      const rFont = Math.max(22, Math.round(fontSize * 0.65));
      if (trimmedReply) {
        ctx.font = `500 ${rFont}px ${sansFont}`;
        rLines = wrapLinesSmart(
          ctx,
          `回覆｜${trimmedReply}`,
          contentWidth - 48
        );
        rH = 36 + rLines.length * Math.round(rFont * 1.5) + 42;
      }

      return { total: imgBoxH + imgGap + bodyH + rH, bLines, rLines, rFont };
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
      const fit = measureTotalHeight(manualFontSize);
      chosenSize = manualFontSize;
      bodyLines = fit.bLines;
      replyLines = fit.rLines;
      replyFontSize = fit.rFont;
      didOverflow = fit.total > availableH;
    }

    setComputedFontSize(chosenSize);
    setOverflowWarning(didOverflow);

    ctx.save();
    ctx.beginPath();
    ctx.rect(contentLeft, bodyTop, contentWidth, availableH);
    ctx.clip();

    const lineH = Math.round(chosenSize * lineHeightRatio);
    const bodyH = bodyLines.length * lineH;
    const replyBoxH = trimmedReply
      ? replyLines.length * Math.round(replyFontSize * 1.5) + 44
      : 0;
    const replyGap = trimmedReply ? 32 : 0;
    const totalContentH = imgBoxH + imgGap + bodyH + replyGap + replyBoxH;

    let cursorY =
      totalContentH < availableH
        ? bodyTop +
          Math.round(
            (availableH - totalContentH) *
              (themeId === "corner-handwritten" ? 0.48 : 0.44)
          )
        : bodyTop;

    if (imgEl && imgBoxH > 0) {
      ctx.save();
      const imgRadius =
        themeId === "broadsheet-press" || themeId === "neon-city"
          ? 0
          : themeId === "polaroid-frame"
          ? 4
          : 12;
      drawRoundedRect(ctx, contentLeft, cursorY, contentWidth, imgBoxH, imgRadius);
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
      ctx.drawImage(
        imgEl,
        sx,
        sy,
        sw,
        sh,
        contentLeft,
        cursorY,
        contentWidth,
        imgBoxH
      );
      ctx.restore();
      cursorY += imgBoxH + imgGap;
    }

    ctx.font = `${bodyWeight} ${chosenSize}px ${bodyFontFamily}`;
    ctx.fillStyle = textColor;
    ctx.textAlign = textAlign === "center" ? "center" : "left";
    ctx.textBaseline = "top";
    const textDrawX =
      textAlign === "center" ? contentLeft + contentWidth / 2 : contentLeft;
    for (const line of bodyLines) {
      ctx.fillText(line, textDrawX, cursorY);
      cursorY += lineH;
    }

    if (trimmedReply && replyLines.length > 0) {
      cursorY += replyGap;
      const rRadius =
        themeId === "broadsheet-press" ||
        themeId === "editorial-zine" ||
        themeId === "matcha-journal" ||
        themeId === "neon-city"
          ? 0
          : 10;
      ctx.fillStyle = replyBg;
      drawRoundedRect(ctx, contentLeft, cursorY, contentWidth, replyBoxH, rRadius);
      ctx.fill();

      ctx.strokeStyle = replyBorder;
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, contentLeft, cursorY, contentWidth, replyBoxH, rRadius);
      ctx.stroke();

      ctx.font = `500 ${replyFontSize}px ${sansFont}`;
      ctx.fillStyle = mutedColor;
      ctx.textAlign = "left";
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
    createdAtIso,
    dateFormat,
    imageUrl,
    includeImage,
    includeReply,
    lineHeightRatio,
    manualFontSize,
    showCategory,
    showDateStamp,
    textAlign,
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
    setThemeId("corner-handwritten");
    setCorner("top-left");
    setTextAlign("center");
    setDateFormat("roc");
    setShowDateStamp(true);
    setShowCategory(false);
    setBrandLabel("匿名角落 ANONYMOUS CORNER");
    setCategory("心事傾訴");
    setCardNumber("0001");
    setContent("我好想睡覺~");
    setAdminReply("");
    setIncludeReply(false);
    setImageUrl("");
    setIncludeImage(false);
    setCreatedAtIso(new Date().toISOString());
    notify("success", "已載入範例卡片，可直接微調或切換 7 款原創版型");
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
      <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-sm text-indigo-950 dark:border-indigo-900/60 dark:bg-indigo-950/30 dark:text-indigo-200">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold">
            <HelpCircle className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            新手引導：3 步驟製作獨立風格 Instagram 3:4 貼文圖卡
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
          ① 選擇投稿（或點「套用範例」）→ ② 預設已套用暖米手寫風格（左上角編號、右上角自動對應投稿民國日期、置中內文與左下角漸層署名字），亦可切換共 7 款版型 → ③ 點擊「下載 3:4 圖片」並一鍵「複製 IG 文案」即可發到 Instagram。
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-12 items-start">
        <div className="xl:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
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
                對齊與行距微調
              </label>
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTextAlign("left")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      textAlign === "left"
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700"
                    }`}
                  >
                    <AlignLeft className="h-3.5 w-3.5" />
                    靠左對齊
                  </button>
                  <button
                    type="button"
                    onClick={() => setTextAlign("center")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      textAlign === "center"
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700"
                    }`}
                  >
                    <AlignCenter className="h-3.5 w-3.5" />
                    置中詩集
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { label: "緊湊", ratio: 1.45 },
                    { label: "標準", ratio: 1.6 },
                    { label: "寬鬆", ratio: 1.8 },
                  ].map((lh) => (
                    <button
                      key={lh.label}
                      type="button"
                      onClick={() => setLineHeightRatio(lh.ratio)}
                      className={`rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                        lineHeightRatio === lh.ratio
                          ? "border-indigo-600 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      行距：{lh.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              原創版型風格（含預設匿名手寫等 7 款構圖）
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CARD_TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setThemeId(t.id)}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition ${
                    themeId === t.id
                      ? "border-indigo-600 bg-indigo-50 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-200"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span
                    className="h-4 w-4 rounded-sm border shrink-0"
                    style={{
                      backgroundColor: t.swatchBg,
                      borderColor: t.swatchAccent,
                    }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{t.name}</div>
                    <div className="text-[10px] opacity-70 truncate">
                      {t.subtitle}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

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
                  max={80}
                  step={2}
                  value={manualFontSize}
                  onChange={(e) => setManualFontSize(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>
            )}
          </div>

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
                checked={showDateStamp}
                onChange={(e) => setShowDateStamp(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              顯示右上角投稿日期
            </label>
            {showDateStamp && (
              <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setDateFormat("roc")}
                  className={`rounded-md px-2 py-1 font-semibold transition ${
                    dateFormat === "roc"
                      ? "bg-indigo-600 text-white"
                      : "text-slate-600 hover:bg-white"
                  }`}
                >
                  民國（115 / MM / DD）
                </button>
                <button
                  type="button"
                  onClick={() => setDateFormat("ad")}
                  className={`rounded-md px-2 py-1 font-semibold transition ${
                    dateFormat === "ad"
                      ? "bg-indigo-600 text-white"
                      : "text-slate-600 hover:bg-white"
                  }`}
                >
                  西元（2026 / MM / DD）
                </button>
              </div>
            )}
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

          <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition"
            >
              <Download className="h-4 w-4" />
              下載 3:4 圖片 (PNG)
            </button>
            <button
              type="button"
              onClick={() => void copyIgCaption()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              {copiedCaption ? (
                <Check className="h-4 w-4 text-emerald-600" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              {copiedCaption ? "已複製文案" : "複製 IG 文案"}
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

        <div className="xl:col-span-5 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold text-slate-700">
                即時預覽（Instagram 3:4 · 1080×1440）
              </span>
              <span className="font-mono">
                #{formatFourDigitNumber(cardNumber)}
              </span>
            </div>
            <div className="mx-auto w-full max-w-[420px] overflow-hidden rounded-2xl border border-slate-200 shadow-md aspect-[3/4] bg-slate-100">
              <canvas ref={canvasRef} className="h-full w-full block" />
            </div>
          </div>

          {/* IG Caption Helper Box */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                自動組裝 IG 貼文文案（可直接複製貼上）
              </span>
              <button
                type="button"
                onClick={() => void copyIgCaption()}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                一鍵複製
              </button>
            </div>
            <pre className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 font-sans leading-relaxed">
              {igCaption}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
