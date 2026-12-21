"use client";

import { HelpCircle, Sparkles } from "lucide-react";

export default function BeginnerGuide({
  title,
  description,
  sampleLabel,
  onApplySample,
}: {
  title: string;
  description: string;
  sampleLabel?: string;
  onApplySample?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-sm text-indigo-950 dark:border-indigo-900/60 dark:bg-indigo-950/30 dark:text-indigo-200">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-bold">
          <HelpCircle className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
          <span>{title}</span>
        </div>
        {sampleLabel && onApplySample && (
          <button
            type="button"
            onClick={onApplySample}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100/60 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300 transition"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {sampleLabel}
          </button>
        )}
      </div>
      <p className="mt-1.5 text-xs leading-relaxed opacity-90">{description}</p>
    </div>
  );
}
