"use client";

import { useRef, useCallback, useState, useEffect } from "react";
import type { Chapter, AudioTrack } from "@/lib/types";

interface Props {
  chapters: Chapter[];
  audioTracks: AudioTrack[];
  totalDuration: number;
  currentTimelineTime: number;
  masterVideoVolume: number;
  onSeek: (timeInTimeline: number) => void;
  onCut: () => void;
  onDeleteActive: () => void;
  onUndo: () => void;
  canUndo: boolean;
  activeChapterId: string | null;
  onSelectChapter: (id: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onUpdateAudioTrack: (id: string, updates: Partial<AudioTrack>) => void;
  onRemoveAudioTrack: (id: string) => void;
  onSetMasterVolume: (vol: number) => void;
}

const fmt = (s: number) => {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
};

export default function Timeline({
  chapters,
  audioTracks,
  totalDuration,
  currentTimelineTime,
  masterVideoVolume,
  onSeek,
  onCut,
  onDeleteActive,
  onUndo,
  canUndo,
  activeChapterId,
  onSelectChapter,
  onReorder,
  onUpdateAudioTrack,
  onRemoveAudioTrack,
  onSetMasterVolume,
}: Props) {
  const barRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragClipId, setDragClipId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  const playheadPct = totalDuration > 0
    ? Math.min(100, Math.max(0, (currentTimelineTime / totalDuration) * 100))
    : 0;

  const getTimeFromMouse = useCallback(
    (clientX: number): number => {
      if (!barRef.current || totalDuration === 0) return 0;
      const rect = barRef.current.getBoundingClientRect();
      return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)) * totalDuration;
    },
    [totalDuration]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      setIsDragging(true);
      onSeek(getTimeFromMouse(e.clientX));
    },
    [getTimeFromMouse, onSeek]
  );

  useEffect(() => {
    if (!isDragging) return;
    const move = (e: MouseEvent) => onSeek(getTimeFromMouse(e.clientX));
    const up = () => setIsDragging(false);
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    return () => { window.removeEventListener("mousemove", move); window.removeEventListener("mouseup", up); };
  }, [isDragging, getTimeFromMouse, onSeek]);

  const handleClipDragStart = useCallback((e: React.DragEvent, ch: Chapter) => {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", ch.id);
    setDragClipId(ch.id);
  }, []);

  const handleClipDragOver = useCallback((e: React.DragEvent, ch: Chapter) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragClipId && ch.id !== dragClipId) {
      setDropTargetId(ch.id);
    }
  }, [dragClipId]);

  const handleClipDrop = useCallback((e: React.DragEvent, toChapter: Chapter) => {
    e.preventDefault();
    const fromId = e.dataTransfer.getData("text/plain");
    const fromIdx = chapters.findIndex((c) => c.id === fromId);
    const toIdx = chapters.findIndex((c) => c.id === toChapter.id);
    if (fromIdx !== -1 && toIdx !== -1 && fromIdx !== toIdx) {
      onReorder(fromIdx, toIdx);
    }
    setDragClipId(null);
    setDropTargetId(null);
  }, [chapters, onReorder]);

  const handleClipDragEnd = useCallback(() => {
    setDragClipId(null);
    setDropTargetId(null);
  }, []);

  if (chapters.length === 0) return null;

  const tickCount = Math.max(2, Math.min(20, Math.ceil(totalDuration / 20)));
  const MIN_PX_PER_SEC = 12;
  const minWidthPx = Math.max(totalDuration * MIN_PX_PER_SEC, 100);

  return (
    <div className="bg-[#1e1e2e] border-t-2 border-[#3a3a4e] flex flex-col">
      {/* Toolbar */}
      <div className="flex items-center gap-2 px-3 py-1.5 shrink-0">
        <button
          onClick={onCut}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#2a2a3e] text-gray-200 rounded text-xs font-semibold hover:bg-[#3a3a4e] active:bg-[#4a4a5e] transition-colors border border-[#3a3a4e]"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M7.848 8.25l1.536.887M7.848 8.25a3 3 0 11-5.196-3 3 3 0 015.196 3zm9.304 0a3 3 0 105.196-3 3 3 0 00-5.196 3zm-9.304 0l6.452 3.726m-3.226-3.726L12 12.75m0 0l3.226 3.726M12 12.75l-3.226 3.726m6.452 0l1.536-.887m-1.536.887l-6.452-3.726" />
          </svg>
          Cut (C)
        </button>
        <button
          onClick={onDeleteActive}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#2a2a3e] text-gray-200 rounded text-xs font-semibold hover:bg-red-900/50 active:bg-red-800/50 transition-colors border border-[#3a3a4e]"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
          </svg>
          Delete
        </button>
        <button
          onClick={onUndo}
          disabled={!canUndo}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#2a2a3e] text-gray-200 rounded text-xs font-semibold hover:bg-[#3a3a4e] active:bg-[#4a4a5e] disabled:opacity-30 disabled:cursor-not-allowed transition-colors border border-[#3a3a4e]"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 15L3 9m0 0l6-6M3 9h12a6 6 0 010 12h-3" />
          </svg>
          Undo
        </button>

        {/* Master video volume (in toolbar when audio tracks exist) */}
        {audioTracks.length > 0 && (
          <div className="flex items-center gap-1.5 ml-2 pl-2 border-l border-[#3a3a4e]">
            <svg className="w-3 h-3 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z" />
            </svg>
            <span className="text-[10px] text-gray-500">Video:</span>
            <input
              type="range"
              min="0" max="100" step="5"
              value={Math.round(masterVideoVolume * 100)}
              onChange={(e) => onSetMasterVolume(parseInt(e.target.value) / 100)}
              className="w-14 h-1 accent-green-500"
            />
            <span className="text-[10px] text-gray-400 font-mono w-7">{Math.round(masterVideoVolume * 100)}%</span>
          </div>
        )}

        <div className="flex-1" />

        <span className="text-gray-400 text-xs font-mono">
          Output: {fmt(totalDuration)}
        </span>
        <span className="text-white text-sm font-mono font-bold ml-2">
          {fmt(currentTimelineTime)} / {fmt(totalDuration)}
        </span>
      </div>

      {/* Scrollable timeline area — all rows share the same width */}
      <div className="overflow-x-auto overflow-y-hidden scrollbar-thin">
        <div style={{ minWidth: `${minWidthPx}px` }}>
          {/* Time ruler */}
          <div className="relative h-5 bg-[#161625] select-none">
            {Array.from({ length: tickCount + 1 }, (_, i) => {
              const pct = (i / tickCount) * 100;
              const t = (i / tickCount) * totalDuration;
              return (
                <div key={i} className="absolute bottom-0" style={{ left: `${pct}%` }}>
                  <div className="w-px h-2.5 bg-gray-600" />
                  <span className="absolute -translate-x-1/2 top-0 text-[9px] text-gray-500 font-mono whitespace-nowrap">
                    {fmt(t)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Video clips row (seekable + drag-and-drop) */}
          <div className="relative flex items-center h-3 bg-[#1a1a2a] border-t border-[#2a2a3e] px-1">
            <svg className="w-2.5 h-2.5 text-green-400 shrink-0 mr-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z" />
            </svg>
            <span className="text-[8px] text-gray-500 font-medium">VIDEO</span>
          </div>

          <div
            ref={barRef}
            onMouseDown={handleMouseDown}
            className={`relative h-12 bg-[#161625] select-none ${isDragging ? "cursor-grabbing" : "cursor-pointer"}`}
          >
            <div className="absolute inset-0 flex">
              {chapters.map((ch) => {
                const widthPct = totalDuration > 0 ? ((ch.endTime - ch.startTime) / totalDuration) * 100 : 0;
                const isActive = ch.id === activeChapterId;
                const isDraggedClip = dragClipId === ch.id;
                const isDropTargetClip = dropTargetId === ch.id;
                const isExternal = !!(ch.sourceFilename || ch.sourceUrl);
                return (
                  <div
                    key={ch.id}
                    draggable
                    onDragStart={(e) => { e.stopPropagation(); handleClipDragStart(e, ch); }}
                    onDragOver={(e) => handleClipDragOver(e, ch)}
                    onDrop={(e) => handleClipDrop(e, ch)}
                    onDragEnd={handleClipDragEnd}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      onSelectChapter(ch.id);
                      const rect = barRef.current?.getBoundingClientRect();
                      if (rect && totalDuration > 0) {
                        const t = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * totalDuration;
                        onSeek(t);
                      }
                      setIsDragging(true);
                    }}
                    className={`relative h-full flex items-center justify-center border-r cursor-grab transition-opacity ${
                      isDraggedClip ? "opacity-40" : ""
                    } ${isDropTargetClip ? "border-l-2 border-l-green-400 border-r-[#161625]" : "border-r-[#161625]"}`}
                    style={{
                      width: `${widthPct}%`,
                      minWidth: "40px",
                      backgroundColor: ch.color,
                      opacity: isDraggedClip ? 0.4 : isActive ? 1 : 0.75,
                    }}
                  >
                    {isActive && <div className="absolute inset-0 ring-2 ring-inset ring-white/60 pointer-events-none" />}
                    <span className="text-white text-[10px] font-bold drop-shadow truncate px-1 pointer-events-none">
                      {fmt(ch.endTime - ch.startTime)}
                    </span>
                    {isExternal && (
                      <span className="text-white/60 text-[8px] ml-0.5 pointer-events-none shrink-0">★</span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Red playhead — spans video + audio rows via negative bottom */}
            <div
              className="absolute top-0 z-20 pointer-events-none"
              style={{
                left: `${playheadPct}%`,
                bottom: audioTracks.length > 0 ? `-${audioTracks.length * 36 + 17}px` : "0",
              }}
            >
              <div className="absolute -top-[7px] -left-[5px] w-0 h-0 border-l-[6px] border-r-[6px] border-t-[8px] border-l-transparent border-r-transparent border-t-red-500" />
              <div className="absolute top-0 bottom-0 -left-px w-0.5 bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.6)]" />
            </div>
          </div>

          {/* Clip label row */}
          <div className="relative h-6 bg-[#1a1a2a] border-t border-[#2a2a3e]">
            <div className="absolute inset-0 flex">
              {chapters.map((ch) => {
                const widthPct = totalDuration > 0 ? ((ch.endTime - ch.startTime) / totalDuration) * 100 : 0;
                const isActive = ch.id === activeChapterId;
                return (
                  <button
                    key={ch.id}
                    onClick={() => onSelectChapter(ch.id)}
                    className={`h-full flex items-center text-[10px] font-medium border-r border-[#2a2a3e] transition-colors truncate px-1 ${
                      isActive ? "bg-[#2a2a4e] text-white" : "text-gray-400 hover:bg-[#222238]"
                    }`}
                    style={{ width: `${widthPct}%`, minWidth: "40px" }}
                  >
                    <span className="w-1.5 h-1.5 rounded-full mr-1 shrink-0" style={{ backgroundColor: ch.color }} />
                    <span className="truncate">{ch.title}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Audio tracks — same width, no icon column offset */}
          {audioTracks.length > 0 && (
            <div className="border-t border-[#3a3a4e]">
              {/* Audio label */}
              <div className="relative flex items-center h-3 bg-[#1a1a2a] px-1">
                <svg className="w-2.5 h-2.5 text-purple-400 shrink-0 mr-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="m9 9 10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" />
                </svg>
                <span className="text-[8px] text-gray-500 font-medium">AUDIO</span>
              </div>
              {audioTracks.map((track) => (
                <AudioTrackRow
                  key={track.id}
                  track={track}
                  totalDuration={totalDuration}
                  trackAreaRef={barRef}
                  onUpdate={onUpdateAudioTrack}
                  onRemove={onRemoveAudioTrack}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Keyboard hints */}
      <div className="flex items-center gap-4 px-3 py-1 bg-[#161625] border-t border-[#2a2a3e] text-[10px] text-gray-600 shrink-0">
        <span>Click to seek · Drag clips to reorder</span>
        <span><kbd className="px-1 bg-[#2a2a3e] rounded text-gray-500">Space</kbd> Play/Pause</span>
        <span><kbd className="px-1 bg-[#2a2a3e] rounded text-gray-500">C</kbd> Cut</span>
        <span><kbd className="px-1 bg-[#2a2a3e] rounded text-gray-500">Del</kbd> Delete</span>
        <span><kbd className="px-1 bg-[#2a2a3e] rounded text-gray-500">Ctrl+Z</kbd> Undo</span>
        <span><kbd className="px-1 bg-[#2a2a3e] rounded text-gray-500">← →</kbd> ±5s</span>
      </div>
    </div>
  );
}


// --- Audio track row with drag-to-move and resize handles ---

type DragMode = "move" | "resize-left" | "resize-right" | null;

function AudioTrackRow({
  track,
  totalDuration,
  trackAreaRef,
  onUpdate,
  onRemove,
}: {
  track: AudioTrack;
  totalDuration: number;
  trackAreaRef: React.RefObject<HTMLDivElement | null>;
  onUpdate: (id: string, updates: Partial<AudioTrack>) => void;
  onRemove: (id: string) => void;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [dragMode, setDragMode] = useState<DragMode>(null);
  const [showEditor, setShowEditor] = useState(false);
  const dragState = useRef({ startX: 0, origStart: 0, origEnd: 0 });

  const getTimeFraction = useCallback((clientX: number): number => {
    if (!trackAreaRef.current || totalDuration === 0) return 0;
    const rect = trackAreaRef.current.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  }, [trackAreaRef, totalDuration]);

  const handleDragStart = useCallback((e: React.MouseEvent, mode: DragMode) => {
    e.preventDefault();
    e.stopPropagation();
    setDragMode(mode);
    dragState.current = {
      startX: e.clientX,
      origStart: track.timelineStart,
      origEnd: track.timelineEnd,
    };
  }, [track.timelineStart, track.timelineEnd]);

  useEffect(() => {
    if (!dragMode) return;

    const handleMouseMove = (e: MouseEvent) => {
      const { startX, origStart, origEnd } = dragState.current;
      if (!trackAreaRef.current || totalDuration === 0) return;
      const rect = trackAreaRef.current.getBoundingClientRect();
      const pxPerSec = rect.width / totalDuration;
      const deltaPx = e.clientX - startX;
      const deltaSec = deltaPx / pxPerSec;

      const minLen = 0.5; // half second minimum

      if (dragMode === "move") {
        const dur = origEnd - origStart;
        let newStart = origStart + deltaSec;
        newStart = Math.max(0, Math.min(totalDuration - dur, newStart));
        onUpdate(track.id, {
          timelineStart: Math.round(newStart * 10) / 10,
          timelineEnd: Math.round((newStart + dur) * 10) / 10,
        });
      } else if (dragMode === "resize-left") {
        let newStart = origStart + deltaSec;
        newStart = Math.max(0, Math.min(origEnd - minLen, newStart));
        onUpdate(track.id, { timelineStart: Math.round(newStart * 10) / 10 });
      } else if (dragMode === "resize-right") {
        let newEnd = origEnd + deltaSec;
        newEnd = Math.max(origStart + minLen, Math.min(totalDuration, newEnd));
        // Also clamp to the audio's actual total duration from its start offset
        const maxEnd = track.timelineStart + track.totalDuration;
        newEnd = Math.min(newEnd, maxEnd);
        onUpdate(track.id, { timelineEnd: Math.round(newEnd * 10) / 10 });
      }
    };

    const handleMouseUp = () => setDragMode(null);

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [dragMode, track.id, track.timelineStart, track.totalDuration, totalDuration, trackAreaRef, onUpdate]);

  const leftPct = totalDuration > 0 ? (track.timelineStart / totalDuration) * 100 : 0;
  const widthPct = totalDuration > 0 ? ((track.timelineEnd - track.timelineStart) / totalDuration) * 100 : 0;
  const isDragging = dragMode !== null;

  return (
    <div ref={rowRef} className="relative h-9 bg-[#161625] border-b border-[#1e1e30]">
      {/* Interactive track bar — aligned to same coordinate space as video clips */}
      <div
        className={`absolute h-7 top-1 rounded flex items-center group select-none ${isDragging ? "z-30" : "z-20"}`}
        style={{
          left: `${leftPct}%`,
          width: `${widthPct}%`,
          minWidth: "20px",
          backgroundColor: track.muted ? "#333" : "rgba(147, 51, 234, 0.45)",
          border: `1px solid ${track.muted ? "#555" : "rgba(147, 51, 234, 0.7)"}`,
          cursor: dragMode === "move" ? "grabbing" : "grab",
          transition: isDragging ? "none" : "left 0.1s, width 0.1s",
        }}
      >
        {/* Left resize handle */}
        <div
          onMouseDown={(e) => handleDragStart(e, "resize-left")}
          className="absolute left-0 top-0 bottom-0 w-2 cursor-col-resize z-10 group/handle hover:bg-purple-400/40 rounded-l"
          title="Drag to trim start"
        >
          <div className="absolute top-1/2 left-0.5 -translate-y-1/2 w-0.5 h-3 bg-purple-300/60 rounded group-hover/handle:bg-purple-300" />
        </div>

        {/* Move area (center) */}
        <div
          onMouseDown={(e) => handleDragStart(e, "move")}
          className="flex-1 h-full flex items-center px-3 min-w-0 cursor-grab active:cursor-grabbing"
        >
          <span className="text-[9px] text-white truncate font-medium pointer-events-none">{track.name}</span>
          <span className="text-[8px] text-purple-200/60 ml-1.5 font-mono whitespace-nowrap pointer-events-none">
            {fmt(track.timelineStart)}–{fmt(track.timelineEnd)}
          </span>
        </div>

        {/* Right resize handle */}
        <div
          onMouseDown={(e) => handleDragStart(e, "resize-right")}
          className="absolute right-0 top-0 bottom-0 w-2 cursor-col-resize z-10 group/handle hover:bg-purple-400/40 rounded-r"
          title="Drag to trim end"
        >
          <div className="absolute top-1/2 right-0.5 -translate-y-1/2 w-0.5 h-3 bg-purple-300/60 rounded group-hover/handle:bg-purple-300" />
        </div>

        {/* Controls (visible on hover) */}
        <div className="absolute -top-7 right-0 flex items-center gap-1 bg-[#1a1a2e] border border-[#3a3a4e] rounded px-1.5 py-0.5 opacity-0 group-hover:opacity-100 transition-opacity shadow-lg z-40">
          <button
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => setShowEditor(!showEditor)}
            className="text-purple-300 hover:text-white"
            title="Edit position"
          >
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </button>
          <button
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => onUpdate(track.id, { muted: !track.muted })}
            className={track.muted ? "text-red-400 hover:text-white" : "text-gray-300 hover:text-white"}
            title={track.muted ? "Unmute" : "Mute"}
          >
            {track.muted ? (
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 9.75L19.5 12m0 0l2.25 2.25M19.5 12l2.25-2.25M19.5 12l-2.25 2.25m-10.5-6l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z" />
              </svg>
            ) : (
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z" />
              </svg>
            )}
          </button>
          <input
            type="range"
            min="0" max="100" step="5"
            value={Math.round(track.volume * 100)}
            onMouseDown={(e) => e.stopPropagation()}
            onChange={(e) => onUpdate(track.id, { volume: parseInt(e.target.value) / 100 })}
            className="w-10 h-1 accent-purple-500"
            title={`Volume: ${Math.round(track.volume * 100)}%`}
          />
          <button
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => onRemove(track.id)}
            className="text-gray-400 hover:text-red-400"
            title="Remove"
          >
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      {/* Precise time editor popover */}
      {showEditor && (
        <AudioTimeEditor
          track={track}
          totalDuration={totalDuration}
          onUpdate={onUpdate}
          onClose={() => setShowEditor(false)}
        />
      )}
    </div>
  );
}


function AudioTimeEditor({
  track,
  totalDuration,
  onUpdate,
  onClose,
}: {
  track: AudioTrack;
  totalDuration: number;
  onUpdate: (id: string, updates: Partial<AudioTrack>) => void;
  onClose: () => void;
}) {
  const parseTime = (s: string): number => {
    const parts = s.split(":").map(Number);
    if (parts.length === 2) return (parts[0] || 0) * 60 + (parts[1] || 0);
    return parts[0] || 0;
  };

  const [startStr, setStartStr] = useState(fmt(track.timelineStart));
  const [endStr, setEndStr] = useState(fmt(track.timelineEnd));

  const apply = () => {
    const s = Math.max(0, Math.min(totalDuration, parseTime(startStr)));
    let e = Math.max(s + 0.5, Math.min(totalDuration, parseTime(endStr)));
    e = Math.min(e, s + track.totalDuration);
    onUpdate(track.id, {
      timelineStart: Math.round(s * 10) / 10,
      timelineEnd: Math.round(e * 10) / 10,
    });
    onClose();
  };

  return (
    <div className="absolute left-10 -top-1 z-50 bg-[#1e1e30] border border-[#3a3a4e] rounded-lg shadow-xl p-3 flex flex-col gap-2 w-56">
      <div className="flex items-center justify-between">
        <span className="text-[10px] text-purple-300 font-semibold">Set Audio Position</span>
        <button onClick={onClose} className="text-gray-500 hover:text-white">
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div className="flex gap-2 items-center">
        <div className="flex-1">
          <label className="text-[9px] text-gray-500 block mb-0.5">Start (m:ss)</label>
          <input
            value={startStr}
            onChange={(e) => setStartStr(e.target.value)}
            className="w-full px-2 py-1 bg-[#161625] border border-[#2a2a3e] rounded text-white text-xs font-mono outline-none focus:border-purple-500"
            placeholder="0:00"
          />
        </div>
        <span className="text-gray-600 mt-3">–</span>
        <div className="flex-1">
          <label className="text-[9px] text-gray-500 block mb-0.5">End (m:ss)</label>
          <input
            value={endStr}
            onChange={(e) => setEndStr(e.target.value)}
            className="w-full px-2 py-1 bg-[#161625] border border-[#2a2a3e] rounded text-white text-xs font-mono outline-none focus:border-purple-500"
            placeholder="1:00"
          />
        </div>
      </div>
      <div className="text-[9px] text-gray-600">
        Audio duration: {fmt(track.totalDuration)} · Video: {fmt(totalDuration)}
      </div>
      <div className="flex gap-2">
        <button
          onClick={apply}
          className="flex-1 px-2 py-1 bg-purple-600 text-white rounded text-[10px] font-semibold hover:bg-purple-700"
        >
          Apply
        </button>
        <button
          onClick={onClose}
          className="px-2 py-1 text-gray-400 text-[10px] hover:text-white"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
