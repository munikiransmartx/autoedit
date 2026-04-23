"use client";

import { useState, useCallback, useRef } from "react";
import { v4 as uuidv4 } from "uuid";
import type { Chapter, VideoMetadata, TranscriptSegment, ChatMessage, AudioTrack } from "@/lib/types";

const CHAPTER_COLORS = [
  "#e11d48", "#2563eb", "#16a34a", "#d97706",
  "#7c3aed", "#0891b2", "#db2777", "#059669",
  "#dc2626", "#4f46e5", "#ca8a04", "#0d9488",
];

const MAX_UNDO = 50;

let colorIndex = 0;
function nextColor(): string {
  const c = CHAPTER_COLORS[colorIndex % CHAPTER_COLORS.length];
  colorIndex++;
  return c;
}

function isResultUnchanged(chapters: Chapter[], videoDuration: number): boolean {
  if (chapters.length === 0) return true;
  if (chapters.length === 1) {
    const ch = chapters[0];
    const coversPct = (ch.endTime - ch.startTime) / videoDuration;
    if (coversPct > 0.95) return true;
  }
  return false;
}

export interface EditorState {
  video: VideoMetadata | null;
  chapters: Chapter[];
  transcript: TranscriptSegment[] | null;
  activeChapterId: string | null;
  showTitles: boolean;
  currentTimelineTime: number;
  currentOriginalTime: number;
  isUploading: boolean;
  isExporting: boolean;
  isTranscribing: boolean;
  isDetectingChapters: boolean;
  isAIEditing: boolean;
  exportUrl: string | null;
  error: string | null;
  aiSummary: string | null;
  chatHistory: ChatMessage[];
  audioTracks: AudioTrack[];
  masterVideoVolume: number;
}

type UndoSnapshot = {
  chapters: Chapter[];
  activeChapterId: string | null;
};

export function useVideoEditor() {
  const [state, setState] = useState<EditorState>({
    video: null,
    chapters: [],
    transcript: null,
    activeChapterId: null,
    showTitles: true,
    currentTimelineTime: 0,
    currentOriginalTime: 0,
    isUploading: false,
    isExporting: false,
    isTranscribing: false,
    isDetectingChapters: false,
    isAIEditing: false,
    exportUrl: null,
    error: null,
    aiSummary: null,
    chatHistory: [],
    audioTracks: [],
    masterVideoVolume: 1.0,
  });

  const undoStack = useRef<UndoSnapshot[]>([]);

  const pushUndo = useCallback((s: EditorState) => {
    undoStack.current.push({
      chapters: s.chapters.map((c) => ({ ...c })),
      activeChapterId: s.activeChapterId,
    });
    if (undoStack.current.length > MAX_UNDO) {
      undoStack.current.shift();
    }
  }, []);

  const canUndo = undoStack.current.length > 0;

  const undo = useCallback(() => {
    const snapshot = undoStack.current.pop();
    if (!snapshot) return;
    setState((s) => ({
      ...s,
      chapters: snapshot.chapters,
      activeChapterId: snapshot.activeChapterId,
    }));
  }, []);

  const setError = useCallback((error: string | null) => {
    setState((s) => ({ ...s, error }));
    if (error) setTimeout(() => setState((s) => ({ ...s, error: null })), 6000);
  }, []);

  const updateTime = useCallback((originalTime: number, timelineTime: number) => {
    setState((s) => {
      const roundedTimeline = Math.round(timelineTime * 10) / 10;
      const roundedOriginal = Math.round(originalTime * 10) / 10;
      if (
        Math.abs(s.currentTimelineTime - roundedTimeline) < 0.05 &&
        Math.abs(s.currentOriginalTime - roundedOriginal) < 0.05
      ) {
        return s;
      }
      return { ...s, currentOriginalTime: roundedOriginal, currentTimelineTime: roundedTimeline };
    });
  }, []);

  // --- Upload ---
  const uploadVideo = useCallback(async (file: File) => {
    setState((s) => ({ ...s, isUploading: true, error: null }));
    try {
      const formData = new FormData();
      formData.append("video", file);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      if (!res.ok) throw new Error((await res.json()).error || "Upload failed");
      const metadata: VideoMetadata = await res.json();
      colorIndex = 0;
      undoStack.current = [];

      setState((s) => ({
        ...s,
        video: metadata,
        chapters: [{
          id: uuidv4(),
          title: "Full Video",
          startTime: 0,
          endTime: metadata.duration,
          color: nextColor(),
        }],
        transcript: null,
        exportUrl: null,
        aiSummary: null,
        isUploading: false,
      }));
    } catch (err: any) {
      setError(err.message);
      setState((s) => ({ ...s, isUploading: false }));
    }
  }, [setError]);

  // --- Manual Editing (all push undo) ---
  const splitChapterAtTime = useCallback((timelineTime: number) => {
    setState((s) => {
      let accumulated = 0;
      for (let i = 0; i < s.chapters.length; i++) {
        const ch = s.chapters[i];
        const chDuration = ch.endTime - ch.startTime;

        if (timelineTime > accumulated + 0.5 && timelineTime < accumulated + chDuration - 0.5) {
          pushUndo(s);
          const splitOriginalTime = ch.startTime + (timelineTime - accumulated);

          const newChapters = [...s.chapters];
          newChapters.splice(i, 1,
            {
              ...ch,
              endTime: splitOriginalTime,
            },
            {
              id: uuidv4(),
              title: `${ch.title} (split)`,
              startTime: splitOriginalTime,
              endTime: ch.endTime,
              color: nextColor(),
            }
          );
          return { ...s, chapters: newChapters };
        }
        accumulated += chDuration;
      }
      return s;
    });
  }, [pushUndo]);

  const deleteChapter = useCallback((id: string) => {
    setState((s) => {
      pushUndo(s);
      return {
        ...s,
        chapters: s.chapters.filter((c) => c.id !== id),
        activeChapterId: s.activeChapterId === id ? null : s.activeChapterId,
      };
    });
  }, [pushUndo]);

  const deleteActiveChapter = useCallback(() => {
    setState((s) => {
      if (!s.activeChapterId) return s;
      pushUndo(s);
      return {
        ...s,
        chapters: s.chapters.filter((c) => c.id !== s.activeChapterId),
        activeChapterId: null,
      };
    });
  }, [pushUndo]);

  const renameChapter = useCallback((id: string, title: string) => {
    setState((s) => ({
      ...s,
      chapters: s.chapters.map((c) => (c.id === id ? { ...c, title } : c)),
    }));
  }, []);

  const reorderChapters = useCallback((fromIndex: number, toIndex: number) => {
    setState((s) => {
      pushUndo(s);
      const chs = [...s.chapters];
      const [moved] = chs.splice(fromIndex, 1);
      chs.splice(toIndex, 0, moved);
      return { ...s, chapters: chs };
    });
  }, [pushUndo]);

  const insertChapter = useCallback((afterIndex: number, startTime: number, endTime: number, title: string) => {
    setState((s) => {
      pushUndo(s);
      const newChapter: Chapter = {
        id: uuidv4(),
        title,
        startTime,
        endTime,
        color: nextColor(),
      };
      const chs = [...s.chapters];
      chs.splice(afterIndex + 1, 0, newChapter);
      return { ...s, chapters: chs, activeChapterId: newChapter.id };
    });
  }, [pushUndo]);

  const insertExternalVideo = useCallback(async (afterIndex: number, file: File) => {
    setState((s) => ({ ...s, isUploading: true, error: null }));
    try {
      const formData = new FormData();
      formData.append("video", file);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      if (!res.ok) throw new Error((await res.json()).error || "Upload failed");
      const meta: VideoMetadata = await res.json();

      setState((s) => {
        pushUndo(s);
        const newChapter: Chapter = {
          id: uuidv4(),
          title: file.name.replace(/\.\w+$/, ""),
          startTime: 0,
          endTime: meta.duration,
          color: nextColor(),
          sourceUrl: meta.url,
          sourceFilename: meta.filename,
        };
        const chs = [...s.chapters];
        chs.splice(afterIndex + 1, 0, newChapter);
        return { ...s, chapters: chs, activeChapterId: newChapter.id, isUploading: false };
      });
    } catch (err: any) {
      setError(err.message);
      setState((s) => ({ ...s, isUploading: false }));
    }
  }, [pushUndo, setError]);

  const insertStockAsset = useCallback(async (downloadUrl: string, name: string, assetType: "video" | "photo", duration?: number) => {
    setState((s) => ({ ...s, isUploading: true, error: null }));
    try {
      const res = await fetch("/api/pixabay/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: downloadUrl, name, type: assetType, duration }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Download failed");
      const meta = await res.json();

      setState((s) => {
        pushUndo(s);
        const newChapter: Chapter = {
          id: uuidv4(),
          title: meta.name || name,
          startTime: 0,
          endTime: meta.duration,
          color: nextColor(),
          sourceUrl: meta.url,
          sourceFilename: meta.filename,
        };
        const activeIdx = s.activeChapterId
          ? s.chapters.findIndex((c) => c.id === s.activeChapterId)
          : s.chapters.length - 1;
        const insertAt = activeIdx >= 0 ? activeIdx + 1 : s.chapters.length;
        const chs = [...s.chapters];
        chs.splice(insertAt, 0, newChapter);
        return { ...s, chapters: chs, activeChapterId: newChapter.id, isUploading: false };
      });
    } catch (err: any) {
      setError(err.message);
      setState((s) => ({ ...s, isUploading: false }));
    }
  }, [pushUndo, setError]);

  const selectChapter = useCallback((id: string) => {
    setState((s) => ({ ...s, activeChapterId: s.activeChapterId === id ? null : id }));
  }, []);

  const toggleTitles = useCallback(() => {
    setState((s) => ({ ...s, showTitles: !s.showTitles }));
  }, []);

  // --- Transcription ---
  const transcribe = useCallback(async () => {
    if (!state.video) return;
    setState((s) => ({ ...s, isTranscribing: true, error: null }));
    try {
      const res = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename: state.video.filename }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Transcription failed");
      const { segments } = await res.json();
      setState((s) => ({ ...s, transcript: segments, isTranscribing: false }));
    } catch (err: any) {
      setError(err.message);
      setState((s) => ({ ...s, isTranscribing: false }));
    }
  }, [state.video, setError]);

  // --- AI Chapters ---
  const detectChapters = useCallback(async (instruction?: string) => {
    if (!state.video || !state.transcript) return;

    const userMsg: ChatMessage = { role: "user", text: instruction ? `[Detect Chapters] ${instruction}` : "[Detect Chapters]", timestamp: Date.now() };
    setState((s) => ({ ...s, isDetectingChapters: true, error: null, chatHistory: [...s.chatHistory, userMsg] }));

    try {
      const res = await fetch("/api/ai-chapters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: state.transcript,
          duration: state.video.duration,
          instruction,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Chapter detection failed");
      const result = await res.json();

      const detectedChapters: Chapter[] = (result.chapters || []).map((c: any) => ({
        id: uuidv4(),
        title: c.title,
        startTime: c.start,
        endTime: c.end,
        color: nextColor(),
      }));

      const isNoOp = isResultUnchanged(detectedChapters, state.video.duration);
      const summaryText = result.summary || (isNoOp ? "Could not detect chapters." : "Done");
      const aiMsg: ChatMessage = { role: "assistant", text: summaryText, clipCount: isNoOp ? undefined : detectedChapters.length, timestamp: Date.now() };

      if (isNoOp) {
        setState((s) => ({
          ...s,
          isDetectingChapters: false,
          aiSummary: summaryText,
          chatHistory: [...s.chatHistory, aiMsg],
        }));
      } else {
        setState((s) => {
          pushUndo(s);
          colorIndex = 0;
          // Preserve external clips (stock footage, photos, imported videos)
          const externalClips = s.chapters.filter((ch) => ch.sourceFilename || ch.sourceUrl);
          const mergedChapters = [...detectedChapters, ...externalClips];
          return {
            ...s,
            chapters: mergedChapters,
            isDetectingChapters: false,
            aiSummary: summaryText,
            activeChapterId: null,
            chatHistory: [...s.chatHistory, aiMsg],
          };
        });
      }
    } catch (err: any) {
      setError(err.message);
      setState((s) => ({
        ...s,
        isDetectingChapters: false,
        chatHistory: [...s.chatHistory, { role: "assistant" as const, text: `Error: ${err.message}`, timestamp: Date.now() }],
      }));
    }
  }, [state.video, state.transcript, state.chatHistory, setError, pushUndo]);

  // --- AI Edit ---
  const aiEdit = useCallback(async (instruction: string) => {
    if (!state.video || !state.transcript) return;

    const userMsg: ChatMessage = { role: "user", text: instruction, timestamp: Date.now() };
    setState((s) => ({ ...s, isAIEditing: true, error: null, chatHistory: [...s.chatHistory, userMsg] }));

    try {
      // Build a lookup of external chapters by a stable key so AI can reference them
      const externalLookup: Record<string, Chapter> = {};

      const allClips = state.chapters.map((ch, i) => {
        const isExternal = !!(ch.sourceFilename || ch.sourceUrl);
        if (isExternal) {
          externalLookup[ch.id] = ch;
        }
        return {
          index: i + 1,
          title: ch.title,
          start: ch.startTime,
          end: ch.endTime,
          type: isExternal ? "external" as const : "original" as const,
          externalId: isExternal ? ch.id : undefined,
          duration: ch.endTime - ch.startTime,
        };
      });

      const historyForApi = state.chatHistory.map((m) => ({ role: m.role, text: m.text }));

      const res = await fetch("/api/ai-edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: state.transcript,
          instruction,
          duration: state.video.duration,
          currentClips: allClips,
          history: historyForApi,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "AI editing failed");
      const result = await res.json();

      // Reconstruct chapters from AI response, preserving external clip source data
      const newChapters: Chapter[] = (result.clips || []).map((c: any) => {
        if (c.type === "external" && c.externalId && externalLookup[c.externalId]) {
          const preserved = externalLookup[c.externalId];
          return {
            id: uuidv4(),
            title: c.title || preserved.title,
            startTime: c.start ?? preserved.startTime,
            endTime: c.end ?? preserved.endTime,
            color: preserved.color,
            sourceUrl: preserved.sourceUrl,
            sourceFilename: preserved.sourceFilename,
          };
        }
        return {
          id: uuidv4(),
          title: c.title || c.reason || `Clip ${colorIndex + 1}`,
          startTime: c.start,
          endTime: c.end,
          color: nextColor(),
        };
      });

      const summaryText = result.summary || "Done";
      const aiMsg: ChatMessage = { role: "assistant", text: summaryText, clipCount: newChapters.length, timestamp: Date.now() };

      if (newChapters.length === 0) {
        setState((s) => ({
          ...s,
          isAIEditing: false,
          aiSummary: "AI returned no clips. Your clips were kept unchanged.",
          chatHistory: [...s.chatHistory, { ...aiMsg, text: "No valid clips returned. Your clips were kept unchanged." }],
        }));
      } else {
        setState((s) => {
          pushUndo(s);
          return {
            ...s,
            chapters: newChapters,
            isAIEditing: false,
            aiSummary: summaryText,
            activeChapterId: null,
            chatHistory: [...s.chatHistory, aiMsg],
          };
        });
      }
    } catch (err: any) {
      setError(err.message);
      setState((s) => ({
        ...s,
        isAIEditing: false,
        chatHistory: [...s.chatHistory, { role: "assistant" as const, text: `Error: ${err.message}`, timestamp: Date.now() }],
      }));
    }
  }, [state.video, state.transcript, state.chapters, state.chatHistory, setError, pushUndo]);

  // --- Export ---
  const exportVideo = useCallback(async () => {
    if (!state.video || state.chapters.length === 0) return;
    setState((s) => ({ ...s, isExporting: true, error: null, exportUrl: null }));
    try {
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: state.video.filename,
          chapters: state.chapters,
          audioTracks: state.audioTracks,
          showTitles: state.showTitles,
          masterVideoVolume: state.masterVideoVolume,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Export failed");
      const { url } = await res.json();
      setState((s) => ({ ...s, exportUrl: url, isExporting: false }));
    } catch (err: any) {
      setError(err.message);
      setState((s) => ({ ...s, isExporting: false }));
    }
  }, [state.video, state.chapters, state.audioTracks, state.showTitles, state.masterVideoVolume, setError]);

  const resetEditor = useCallback(() => {
    colorIndex = 0;
    undoStack.current = [];
    setState({
      video: null, chapters: [], transcript: null, activeChapterId: null,
      showTitles: true, currentTimelineTime: 0, currentOriginalTime: 0,
      isUploading: false, isExporting: false, isTranscribing: false,
      isDetectingChapters: false, isAIEditing: false,
      exportUrl: null, error: null, aiSummary: null, chatHistory: [],
      audioTracks: [], masterVideoVolume: 1.0,
    });
  }, []);

  // --- Audio Track Management ---
  const addAudioTrack = useCallback((name: string, url: string, filename: string, duration: number, freesoundId?: number) => {
    const totalDur = state.chapters.reduce((s, c) => s + (c.endTime - c.startTime), 0);
    const track: AudioTrack = {
      id: uuidv4(),
      name,
      filename,
      url,
      totalDuration: duration,
      timelineStart: 0,
      timelineEnd: Math.min(duration, totalDur),
      volume: 0.7,
      muted: false,
      source: freesoundId ? "freesound" : "upload",
      freesoundId,
    };
    setState((s) => ({ ...s, audioTracks: [...s.audioTracks, track] }));
  }, [state.chapters]);

  const removeAudioTrack = useCallback((id: string) => {
    setState((s) => ({ ...s, audioTracks: s.audioTracks.filter((t) => t.id !== id) }));
  }, []);

  const updateAudioTrack = useCallback((id: string, updates: Partial<AudioTrack>) => {
    setState((s) => ({
      ...s,
      audioTracks: s.audioTracks.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    }));
  }, []);

  const setMasterVideoVolume = useCallback((vol: number) => {
    setState((s) => ({ ...s, masterVideoVolume: Math.max(0, Math.min(1, vol)) }));
  }, []);

  const totalDuration = state.chapters.reduce(
    (sum, c) => sum + (c.endTime - c.startTime), 0
  );

  return {
    state, totalDuration, updateTime,
    uploadVideo, transcribe, detectChapters, aiEdit,
    splitChapterAtTime, deleteChapter, deleteActiveChapter,
    renameChapter, reorderChapters, insertChapter, insertExternalVideo, insertStockAsset, selectChapter,
    toggleTitles, exportVideo, resetEditor,
    undo, canUndo,
    addAudioTrack, removeAudioTrack, updateAudioTrack, setMasterVideoVolume,
  };
}
