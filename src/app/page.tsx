"use client";

import dynamic from "next/dynamic";
import { useState, useCallback, useEffect, useMemo } from "react";
import { useVideoEditor } from "@/hooks/useVideoEditor";
import VideoUploader from "@/components/VideoUploader";
import Timeline from "@/components/Timeline";
import ClipsPanel from "@/components/ClipsPanel";
import AIPanel from "@/components/AIPanel";
import AssetsPanel from "@/components/AssetsPanel";

const RemotionPlayer = dynamic(
  () => import("@/components/RemotionPlayerWrapper"),
  { ssr: false }
);

export default function Home() {
  const {
    state,
    totalDuration,
    updateTime,
    uploadVideo,
    transcribe,
    detectChapters,
    aiEdit,
    splitChapterAtTime,
    deleteChapter,
    deleteActiveChapter,
    renameChapter,
    reorderChapters,
    insertChapter,
    insertExternalVideo,
    selectChapter,
    toggleTitles,
    exportVideo,
    resetEditor,
    undo,
    canUndo,
    insertStockAsset,
    addAudioTrack,
    removeAudioTrack,
    updateAudioTrack,
    setMasterVideoVolume,
  } = useVideoEditor();

  const [seekCommand, setSeekCommand] = useState<{ time: number; id: number } | null>(null);
  const [playCommand, setPlayCommand] = useState<{ action: "play" | "pause" | "toggle"; id: number } | null>(null);
  const [cmdCounter, setCmdCounter] = useState(0);
  const [activeTab, setActiveTab] = useState<"clips" | "ai" | "assets">("clips");

  const doSeek = useCallback((time: number) => {
    setCmdCounter((c) => { const n = c + 1; setSeekCommand({ time, id: n }); return n; });
  }, []);

  const doToggle = useCallback(() => {
    setCmdCounter((c) => { const n = c + 1; setPlayCommand({ action: "toggle", id: n }); return n; });
  }, []);

  const handleCut = useCallback(() => {
    if (state.currentTimelineTime > 0.5) splitChapterAtTime(state.currentTimelineTime);
  }, [splitChapterAtTime, state.currentTimelineTime]);

  const handleInsertClip = useCallback((afterIndex: number, startTime: number, endTime: number, title: string) => {
    insertChapter(afterIndex, startTime, endTime, title);
  }, [insertChapter]);

  const handleInsertVideo = useCallback((afterIndex: number, file: File) => {
    insertExternalVideo(afterIndex, file);
  }, [insertExternalVideo]);

  const audioTracksForPlayer = useMemo(
    () => state.audioTracks.map((t) => ({
      id: t.id, url: t.url,
      timelineStart: t.timelineStart, timelineEnd: t.timelineEnd,
      volume: t.volume, muted: t.muted,
    })),
    [state.audioTracks]
  );

  const handleAddAudioTrack = useCallback((name: string, url: string, filename: string, duration: number, freesoundId?: number) => {
    addAudioTrack(name, url, filename, duration, freesoundId);
  }, [addAudioTrack]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "z") {
        e.preventDefault();
        undo();
        return;
      }
      switch (e.key) {
        case " ": e.preventDefault(); doToggle(); break;
        case "c": case "C": e.preventDefault(); handleCut(); break;
        case "ArrowLeft": e.preventDefault(); doSeek(Math.max(0, state.currentTimelineTime - 5)); break;
        case "ArrowRight": e.preventDefault(); doSeek(Math.min(totalDuration, state.currentTimelineTime + 5)); break;
        case "Delete": case "Backspace":
          if (state.activeChapterId) { e.preventDefault(); deleteActiveChapter(); }
          break;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [handleCut, doSeek, doToggle, totalDuration, state.currentTimelineTime, state.activeChapterId, deleteActiveChapter, undo]);

  if (!state.video) {
    return (
      <main className="min-h-screen bg-[#0f0f1a] flex items-center justify-center p-8">
        <div className="w-full max-w-2xl">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-8 h-8 bg-green-500 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z" />
              </svg>
            </div>
            <h1 className="text-white font-bold text-xl">AI Video Editor</h1>
          </div>
          <VideoUploader onUpload={uploadVideo} isUploading={state.isUploading} />
        </div>
      </main>
    );
  }

  return (
    <main className="h-screen bg-[#0f0f1a] flex flex-col overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-2 bg-[#1a1a2e] border-b border-[#2a2a3e] shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-6 h-6 bg-green-500 rounded flex items-center justify-center">
            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z" />
            </svg>
          </div>
          <span className="text-white text-sm font-bold">AI Video Editor</span>
          <span className="text-gray-500 text-xs">{state.video.filename.slice(0, 30)}</span>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={resetEditor} className="px-3 py-1.5 text-gray-400 text-xs hover:text-white transition-colors">
            Reset
          </button>
          <button
            onClick={exportVideo}
            disabled={state.isExporting || state.chapters.length === 0}
            className="px-4 py-1.5 bg-green-500 text-white rounded text-xs font-bold hover:bg-green-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            {state.isExporting ? "Exporting..." : `Export (${state.chapters.length} clips)`}
          </button>
        </div>
      </header>

      {/* Status messages */}
      {state.error && (
        <div className="px-4 py-2 bg-red-900/30 border-b border-red-800/50 text-red-400 text-xs shrink-0">
          {state.error}
        </div>
      )}
      {state.exportUrl && (
        <div className="px-4 py-2 bg-green-900/30 border-b border-green-800/50 flex items-center gap-3 shrink-0">
          <span className="text-green-400 text-xs">Video exported!</span>
          <a href={state.exportUrl} download className="px-3 py-1 bg-green-600 text-white rounded text-xs font-medium hover:bg-green-500">
            Download
          </a>
        </div>
      )}

      {/* Middle: Video + Right panel */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Video container — fully visible, never clipped */}
        <div className="flex-1 bg-black flex items-center justify-center p-2 min-w-0 min-h-0 overflow-hidden">
          <div className="w-full h-full flex items-center justify-center">
            <RemotionPlayer
              videoUrl={state.video.url}
              chapters={state.chapters}
              audioTracks={audioTracksForPlayer}
              fps={state.video.fps}
              width={state.video.width}
              height={state.video.height}
              showTitles={state.showTitles}
              masterVideoVolume={state.masterVideoVolume}
              onTimeUpdate={updateTime}
              seekTo={seekCommand}
              playCommand={playCommand}
            />
          </div>
        </div>

        {/* Right panel */}
        <div className="w-[280px] bg-[#1a1a2e] border-l border-[#2a2a3e] flex flex-col shrink-0 relative">
          {/* Tabs */}
          <div className="flex border-b border-[#2a2a3e] shrink-0">
            <button
              onClick={() => setActiveTab("clips")}
              className={`flex-1 py-2.5 text-xs font-semibold transition-colors ${
                activeTab === "clips" ? "text-white border-b-2 border-green-500" : "text-gray-500 hover:text-gray-300"
              }`}
            >
              Clips
            </button>
            <button
              onClick={() => setActiveTab("ai")}
              className={`flex-1 py-2.5 text-xs font-semibold transition-colors ${
                activeTab === "ai" ? "text-white border-b-2 border-blue-500" : "text-gray-500 hover:text-gray-300"
              }`}
            >
              AI Edit
            </button>
            <button
              onClick={() => setActiveTab("assets")}
              className={`flex-1 py-2.5 text-xs font-semibold transition-colors ${
                activeTab === "assets" ? "text-white border-b-2 border-purple-500" : "text-gray-500 hover:text-gray-300"
              }`}
            >
              Assets
            </button>
          </div>

          {/* Tab content */}
          <div className="flex-1 min-h-0 overflow-hidden">
            {activeTab === "clips" ? (
              <ClipsPanel
                chapters={state.chapters}
                activeChapterId={state.activeChapterId}
                totalDuration={totalDuration}
                videoDuration={state.video.duration}
                isUploading={state.isUploading}
                onSelect={selectChapter}
                onDelete={deleteChapter}
                onRename={renameChapter}
                onReorder={reorderChapters}
                onInsertClip={handleInsertClip}
                onInsertVideo={handleInsertVideo}
              />
            ) : activeTab === "ai" ? (
              <AIPanel
                transcript={state.transcript}
                isTranscribing={state.isTranscribing}
                isDetectingChapters={state.isDetectingChapters}
                isAIEditing={state.isAIEditing}
                aiSummary={state.aiSummary}
                chatHistory={state.chatHistory}
                onTranscribe={transcribe}
                onDetectChapters={detectChapters}
                onAIEdit={aiEdit}
              />
            ) : (
              <AssetsPanel onAddAudioTrack={handleAddAudioTrack} onAddStockAsset={insertStockAsset} />
            )}
          </div>
        </div>
      </div>

      {/* Timeline — always visible, never overlaps video */}
      <div className="shrink-0">
        <Timeline
          chapters={state.chapters}
          audioTracks={state.audioTracks}
          totalDuration={totalDuration}
          currentTimelineTime={state.currentTimelineTime}
          masterVideoVolume={state.masterVideoVolume}
          onSeek={doSeek}
          onCut={handleCut}
          onDeleteActive={deleteActiveChapter}
          onUndo={undo}
          canUndo={canUndo}
          activeChapterId={state.activeChapterId}
          onSelectChapter={selectChapter}
          onReorder={reorderChapters}
          onUpdateAudioTrack={updateAudioTrack}
          onRemoveAudioTrack={removeAudioTrack}
          onSetMasterVolume={setMasterVideoVolume}
        />
      </div>
    </main>
  );
}
