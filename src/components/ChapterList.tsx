"use client";

import type { Chapter } from "@/lib/types";

interface Props {
  chapters: Chapter[];
  activeChapterId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onMoveUp: (index: number) => void;
  onMoveDown: (index: number) => void;
}

const fmt = (s: number) => {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
};

export default function ChapterList({
  chapters,
  activeChapterId,
  onSelect,
  onDelete,
  onRename,
  onMoveUp,
  onMoveDown,
}: Props) {
  if (chapters.length === 0) {
    return (
      <div className="bg-zinc-900 rounded-xl p-6 text-center text-zinc-500 border border-zinc-800">
        No clips. Upload a video to get started.
      </div>
    );
  }

  return (
    <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-3">
      <div className="flex items-center justify-between px-2 pb-2">
        <span className="text-zinc-300 text-sm font-semibold">Clips</span>
        <span className="text-zinc-500 text-xs">Click to select, then edit or remove</span>
      </div>

      <div className="flex flex-col gap-1">
        {chapters.map((ch, i) => {
          const isActive = ch.id === activeChapterId;
          const duration = ch.endTime - ch.startTime;

          return (
            <div
              key={ch.id}
              onClick={() => onSelect(ch.id)}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer transition-all ${
                isActive
                  ? "bg-zinc-800 ring-1 ring-zinc-600"
                  : "hover:bg-zinc-800/50"
              }`}
            >
              {/* Color bar */}
              <div className="w-2.5 h-10 rounded-sm shrink-0" style={{ backgroundColor: ch.color }} />

              {/* Number */}
              <span className="text-zinc-500 text-xs font-mono w-5 shrink-0">#{i + 1}</span>

              {/* Title + times */}
              <div className="flex-1 min-w-0">
                <input
                  type="text"
                  value={ch.title}
                  onChange={(e) => onRename(ch.id, e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  className="bg-transparent text-zinc-200 text-sm font-medium w-full outline-none focus:ring-1 focus:ring-zinc-500 rounded px-1 -ml-1"
                />
                <div className="text-zinc-500 text-xs font-mono">
                  {fmt(ch.startTime)} → {fmt(ch.endTime)} ({fmt(duration)})
                </div>
              </div>

              {/* Reorder buttons */}
              <div className="flex flex-col gap-0.5 shrink-0">
                <button
                  onClick={(e) => { e.stopPropagation(); if (i > 0) onMoveUp(i); }}
                  disabled={i === 0}
                  className="text-zinc-600 hover:text-zinc-300 disabled:opacity-20 transition-colors p-0.5"
                  title="Move up"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 15.75l7.5-7.5 7.5 7.5" />
                  </svg>
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); if (i < chapters.length - 1) onMoveDown(i); }}
                  disabled={i === chapters.length - 1}
                  className="text-zinc-600 hover:text-zinc-300 disabled:opacity-20 transition-colors p-0.5"
                  title="Move down"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                  </svg>
                </button>
              </div>

              {/* Delete */}
              <button
                onClick={(e) => { e.stopPropagation(); onDelete(ch.id); }}
                className="text-zinc-600 hover:text-rose-400 transition-colors shrink-0 p-1"
                title="Remove clip"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                </svg>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
