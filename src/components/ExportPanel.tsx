"use client";

interface Props {
  isExporting: boolean;
  exportUrl: string | null;
  chapterCount: number;
  totalDuration: number;
  showTitles: boolean;
  onToggleTitles: () => void;
  onExport: () => void;
  onReset: () => void;
}

export default function ExportPanel({
  isExporting,
  exportUrl,
  chapterCount,
  totalDuration,
  showTitles,
  onToggleTitles,
  onExport,
  onReset,
}: Props) {
  const fmt = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  return (
    <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-zinc-200 font-semibold text-sm">Export</h3>
          <p className="text-zinc-500 text-xs mt-0.5">
            {chapterCount} chapter{chapterCount !== 1 ? "s" : ""} &middot; {fmt(totalDuration)}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showTitles}
              onChange={onToggleTitles}
              className="w-4 h-4 rounded border-zinc-600 bg-zinc-800 text-rose-500 focus:ring-rose-500"
            />
            <span className="text-zinc-400 text-xs">Burn titles</span>
          </label>

          <button
            onClick={onReset}
            className="px-3 py-1.5 bg-zinc-800 text-zinc-400 rounded-lg text-xs hover:text-zinc-200 transition-colors border border-zinc-700"
          >
            Reset
          </button>

          <button
            onClick={onExport}
            disabled={isExporting || chapterCount === 0}
            className="px-5 py-2 bg-rose-500 text-white rounded-lg text-sm font-medium hover:bg-rose-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            {isExporting ? (
              <span className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Exporting...
              </span>
            ) : (
              "Export Video"
            )}
          </button>
        </div>
      </div>

      {exportUrl && (
        <div className="flex items-center gap-3 p-3 bg-emerald-950/30 border border-emerald-900/50 rounded-lg">
          <svg className="w-5 h-5 text-emerald-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="text-emerald-400 text-sm">Exported!</span>
          <a
            href={exportUrl}
            download
            className="ml-auto px-4 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-medium hover:bg-emerald-500 transition-colors"
          >
            Download
          </a>
        </div>
      )}
    </div>
  );
}
