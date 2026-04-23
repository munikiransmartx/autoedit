"use client";

import { useState, useRef, useCallback } from "react";
import type { Chapter } from "@/lib/types";

interface Props {
  chapters: Chapter[];
  activeChapterId: string | null;
  totalDuration: number;
  videoDuration: number;
  isUploading: boolean;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onInsertClip: (afterIndex: number, startTime: number, endTime: number, title: string) => void;
  onInsertVideo: (afterIndex: number, file: File) => void;
}

const fmt = (s: number) => {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
};

export default function ClipsPanel({
  chapters,
  activeChapterId,
  totalDuration,
  videoDuration,
  isUploading,
  onSelect,
  onDelete,
  onRename,
  onReorder,
  onInsertClip,
  onInsertVideo,
}: Props) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropTarget, setDropTarget] = useState<number | null>(null);
  const [showInsert, setShowInsert] = useState<number | null>(null);
  const [insertMode, setInsertMode] = useState<"segment" | "video">("video");
  const [insertStart, setInsertStart] = useState("");
  const [insertEnd, setInsertEnd] = useState("");
  const [insertTitle, setInsertTitle] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingInsertIndex = useRef<number>(-1);
  const dragCounter = useRef(0);

  const handleDragStart = useCallback((e: React.DragEvent, index: number) => {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(index));
    setDragIndex(index);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragIndex !== null && index !== dragIndex) {
      setDropTarget(index);
    }
  }, [dragIndex]);

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    dragCounter.current++;
  }, []);

  const handleDragLeave = useCallback(() => {
    dragCounter.current--;
    if (dragCounter.current <= 0) {
      setDropTarget(null);
      dragCounter.current = 0;
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent, toIndex: number) => {
    e.preventDefault();
    const fromIndex = parseInt(e.dataTransfer.getData("text/plain"), 10);
    if (!isNaN(fromIndex) && fromIndex !== toIndex) {
      onReorder(fromIndex, toIndex);
    }
    setDragIndex(null);
    setDropTarget(null);
    dragCounter.current = 0;
  }, [onReorder]);

  const handleDragEnd = useCallback(() => {
    setDragIndex(null);
    setDropTarget(null);
    dragCounter.current = 0;
  }, []);

  const parseTime = (str: string): number => {
    const trimmed = str.trim();
    if (trimmed.includes(":")) {
      const [m, s] = trimmed.split(":").map(Number);
      return (m || 0) * 60 + (s || 0);
    }
    return parseFloat(trimmed) || 0;
  };

  const handleSegmentInsert = (afterIndex: number) => {
    const start = parseTime(insertStart);
    const end = parseTime(insertEnd);
    if (start >= end || start < 0 || end > videoDuration) return;
    onInsertClip(afterIndex, start, end, insertTitle.trim() || "Inserted clip");
    closeInsert();
  };

  const handleVideoFileSelect = (afterIndex: number) => {
    pendingInsertIndex.current = afterIndex;
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onInsertVideo(pendingInsertIndex.current, file);
      closeInsert();
    }
    e.target.value = "";
  };

  const closeInsert = () => {
    setShowInsert(null);
    setInsertStart("");
    setInsertEnd("");
    setInsertTitle("");
  };

  let outputStart = 0;

  return (
    <div className="flex flex-col h-full">
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="flex items-center justify-between px-4 py-2 border-b border-[#2a2a3e]">
        <span className="text-gray-300 text-xs font-semibold">
          Clips ({chapters.length})
        </span>
        <span className="text-gray-500 text-xs font-mono">
          Total: {fmt(totalDuration)}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Insert at beginning */}
        <InsertButton
          index={-1}
          isOpen={showInsert === -1}
          onToggle={() => setShowInsert(showInsert === -1 ? null : -1)}
        />
        {showInsert === -1 && (
          <InsertPanel
            mode={insertMode}
            setMode={setInsertMode}
            insertStart={insertStart} setInsertStart={setInsertStart}
            insertEnd={insertEnd} setInsertEnd={setInsertEnd}
            insertTitle={insertTitle} setInsertTitle={setInsertTitle}
            videoDuration={videoDuration}
            isUploading={isUploading}
            onSegmentInsert={() => handleSegmentInsert(-1)}
            onVideoInsert={() => handleVideoFileSelect(-1)}
            onCancel={closeInsert}
          />
        )}

        {chapters.map((ch, i) => {
          const duration = ch.endTime - ch.startTime;
          const outStart = outputStart;
          const outEnd = outputStart + duration;
          outputStart += duration;
          const isActive = ch.id === activeChapterId;
          const isDragged = dragIndex === i;
          const isDropTargetItem = dropTarget === i;

          return (
            <div key={ch.id}>
              <div
                draggable
                onDragStart={(e) => handleDragStart(e, i)}
                onDragOver={(e) => handleDragOver(e, i)}
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, i)}
                onDragEnd={handleDragEnd}
                onClick={() => onSelect(ch.id)}
                className={`flex items-start gap-2 px-3 py-2.5 border-b border-[#2a2a3e] cursor-grab transition-all ${
                  isActive ? "bg-[#2a2a4e]" : "hover:bg-[#1e1e30]"
                } ${isDragged ? "opacity-40" : ""} ${
                  isDropTargetItem ? "border-t-2 border-t-green-400" : ""
                }`}
              >
                {/* Drag handle + Color bar + number */}
                <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                  <svg className="w-3 h-3 text-gray-600" fill="currentColor" viewBox="0 0 24 24">
                    <circle cx="9" cy="5" r="1.5" /><circle cx="15" cy="5" r="1.5" />
                    <circle cx="9" cy="12" r="1.5" /><circle cx="15" cy="12" r="1.5" />
                    <circle cx="9" cy="19" r="1.5" /><circle cx="15" cy="19" r="1.5" />
                  </svg>
                  <div className="w-2 h-8 rounded-sm" style={{ backgroundColor: ch.color }} />
                  <span className="text-gray-500 text-[10px] font-mono">#{i + 1}</span>
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    value={ch.title}
                    onChange={(e) => onRename(ch.id, e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    className="bg-transparent text-white text-xs font-bold w-full outline-none focus:ring-1 focus:ring-gray-600 rounded px-0.5"
                  />
                  <div className="text-[10px] text-blue-400 font-mono mt-0.5">
                    Output: {fmt(outStart)} → {fmt(outEnd)}
                  </div>
                  <div className="text-[10px] text-gray-500 font-mono">
                    Source: {fmt(ch.startTime)} → {fmt(ch.endTime)}
                    {ch.sourceFilename && (
                      <span className="text-purple-400 ml-1">(external)</span>
                    )}
                  </div>
                </div>

                {/* Delete */}
                <button
                  onClick={(e) => { e.stopPropagation(); onDelete(ch.id); }}
                  className="p-1 text-gray-600 hover:text-red-400 transition-colors shrink-0"
                  title="Delete clip"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                  </svg>
                </button>
              </div>

              {/* Insert after this clip */}
              <InsertButton
                index={i}
                isOpen={showInsert === i}
                onToggle={() => setShowInsert(showInsert === i ? null : i)}
              />
              {showInsert === i && (
                <InsertPanel
                  mode={insertMode}
                  setMode={setInsertMode}
                  insertStart={insertStart} setInsertStart={setInsertStart}
                  insertEnd={insertEnd} setInsertEnd={setInsertEnd}
                  insertTitle={insertTitle} setInsertTitle={setInsertTitle}
                  videoDuration={videoDuration}
                  isUploading={isUploading}
                  onSegmentInsert={() => handleSegmentInsert(i)}
                  onVideoInsert={() => handleVideoFileSelect(i)}
                  onCancel={closeInsert}
                />
              )}
            </div>
          );
        })}

        {chapters.length === 0 && (
          <div className="flex items-center justify-center h-32 text-gray-600 text-xs">
            No clips yet
          </div>
        )}
      </div>
    </div>
  );
}

function InsertButton({ index, isOpen, onToggle }: { index: number; isOpen: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      className={`w-full flex items-center justify-center gap-1 py-1 text-[10px] transition-colors border-b border-dashed border-[#2a2a3e] ${
        isOpen ? "text-green-400 bg-green-900/20" : "text-gray-600 hover:text-green-400 hover:bg-green-900/10"
      }`}
    >
      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
      </svg>
      {isOpen ? "Close" : "Insert clip"}
    </button>
  );
}

function InsertPanel({
  mode, setMode,
  insertStart, setInsertStart,
  insertEnd, setInsertEnd,
  insertTitle, setInsertTitle,
  videoDuration,
  isUploading,
  onSegmentInsert,
  onVideoInsert,
  onCancel,
}: {
  mode: "segment" | "video";
  setMode: (m: "segment" | "video") => void;
  insertStart: string; setInsertStart: (v: string) => void;
  insertEnd: string; setInsertEnd: (v: string) => void;
  insertTitle: string; setInsertTitle: (v: string) => void;
  videoDuration: number;
  isUploading: boolean;
  onSegmentInsert: () => void;
  onVideoInsert: () => void;
  onCancel: () => void;
}) {
  const fmt = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  return (
    <div className="px-3 py-2 bg-[#1a1a30] border-b border-[#2a2a3e]">
      {/* Mode toggle */}
      <div className="flex gap-1 mb-2">
        <button
          onClick={() => setMode("video")}
          className={`flex-1 py-1 rounded text-[10px] font-semibold transition-colors ${
            mode === "video"
              ? "bg-purple-600 text-white"
              : "bg-[#2a2a3e] text-gray-400 hover:text-white"
          }`}
        >
          Import Video
        </button>
        <button
          onClick={() => setMode("segment")}
          className={`flex-1 py-1 rounded text-[10px] font-semibold transition-colors ${
            mode === "segment"
              ? "bg-green-600 text-white"
              : "bg-[#2a2a3e] text-gray-400 hover:text-white"
          }`}
        >
          Source Segment
        </button>
      </div>

      {mode === "video" ? (
        <div>
          <p className="text-[10px] text-gray-400 mb-2">
            Upload a new video file to insert here
          </p>
          <div className="flex gap-1.5">
            <button
              onClick={onVideoInsert}
              disabled={isUploading}
              className="flex-1 py-1.5 bg-purple-600 text-white rounded text-[10px] font-semibold hover:bg-purple-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5"
            >
              {isUploading ? (
                <>
                  <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                  </svg>
                  Choose Video File
                </>
              )}
            </button>
            <button
              onClick={onCancel}
              className="px-3 py-1.5 bg-[#2a2a3e] text-gray-400 rounded text-[10px] hover:text-white transition-colors"
            >
              Cancel
            </button>
          </div>
          <p className="text-[9px] text-gray-600 mt-1">Supported: MP4, WebM, MOV</p>
        </div>
      ) : (
        <div>
          <p className="text-[10px] text-gray-400 mb-1.5">
            Insert a segment from the main video (max {fmt(videoDuration)})
          </p>
          <div className="flex gap-1.5 mb-1.5">
            <input
              type="text"
              value={insertStart}
              onChange={(e) => setInsertStart(e.target.value)}
              placeholder="Start (e.g. 1:30)"
              className="flex-1 px-2 py-1 bg-[#161625] border border-[#2a2a3e] rounded text-gray-300 text-[11px] placeholder:text-gray-600 outline-none focus:border-green-600"
            />
            <input
              type="text"
              value={insertEnd}
              onChange={(e) => setInsertEnd(e.target.value)}
              placeholder="End (e.g. 2:00)"
              className="flex-1 px-2 py-1 bg-[#161625] border border-[#2a2a3e] rounded text-gray-300 text-[11px] placeholder:text-gray-600 outline-none focus:border-green-600"
            />
          </div>
          <input
            type="text"
            value={insertTitle}
            onChange={(e) => setInsertTitle(e.target.value)}
            placeholder="Clip title (optional)"
            className="w-full px-2 py-1 mb-1.5 bg-[#161625] border border-[#2a2a3e] rounded text-gray-300 text-[11px] placeholder:text-gray-600 outline-none focus:border-green-600"
          />
          <div className="flex gap-1.5">
            <button
              onClick={onSegmentInsert}
              className="flex-1 py-1 bg-green-600 text-white rounded text-[10px] font-semibold hover:bg-green-700 transition-colors"
            >
              Insert Segment
            </button>
            <button
              onClick={onCancel}
              className="px-3 py-1 bg-[#2a2a3e] text-gray-400 rounded text-[10px] hover:text-white transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
