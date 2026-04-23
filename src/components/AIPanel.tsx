"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import type { TranscriptSegment, ChatMessage } from "@/lib/types";

interface Props {
  transcript: TranscriptSegment[] | null;
  isTranscribing: boolean;
  isDetectingChapters: boolean;
  isAIEditing: boolean;
  aiSummary: string | null;
  chatHistory: ChatMessage[];
  onTranscribe: () => void;
  onDetectChapters: (instruction?: string) => void;
  onAIEdit: (instruction: string) => void;
}

const INITIAL_VISIBLE = 30;
const LOAD_MORE_STEP = 50;

function formatTimestamp(s: number): string {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function AIPanel({
  transcript,
  isTranscribing,
  isDetectingChapters,
  isAIEditing,
  chatHistory,
  onTranscribe,
  onDetectChapters,
  onAIEdit,
}: Props) {
  const [instruction, setInstruction] = useState("");
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);
  const [showTranscript, setShowTranscript] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory.length]);

  const handleSubmit = () => {
    if (!instruction.trim()) return;
    onAIEdit(instruction.trim());
    setInstruction("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const downloadTranscript = useCallback(() => {
    if (!transcript) return;
    const srt = transcript
      .map((seg, i) => {
        const fmtSrt = (t: number) => {
          const h = Math.floor(t / 3600);
          const m = Math.floor((t % 3600) / 60);
          const s = Math.floor(t % 60);
          const ms = Math.round((t % 1) * 1000);
          return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")},${ms.toString().padStart(3, "0")}`;
        };
        return `${i + 1}\n${fmtSrt(seg.start)} --> ${fmtSrt(seg.end)}\n${seg.text}\n`;
      })
      .join("\n");
    const plainText = transcript.map((seg) => `[${formatTimestamp(seg.start)}] ${seg.text}`).join("\n");
    const blob = new Blob([`=== PLAIN TEXT ===\n\n${plainText}\n\n\n=== SRT ===\n\n${srt}`], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "transcript.txt";
    a.click();
    URL.revokeObjectURL(url);
  }, [transcript]);

  const isProcessing = isAIEditing || isDetectingChapters;
  const remaining = transcript ? transcript.length - visibleCount : 0;

  return (
    <div className="flex flex-col h-full">
      {/* Transcribe bar */}
      <div className="px-3 py-2 border-b border-[#2a2a3e] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-green-600 text-white text-[9px] font-bold flex items-center justify-center shrink-0">1</div>
          <span className="text-gray-300 text-xs font-semibold">Transcribe</span>
          <div className="flex-1" />
          {transcript && (
            <>
              <button onClick={downloadTranscript} className="text-gray-500 hover:text-gray-300 transition-colors" title="Download">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                </svg>
              </button>
              <button onClick={() => setShowTranscript(!showTranscript)} className="text-gray-500 hover:text-gray-300 text-[10px]">
                {showTranscript ? "Hide" : "Show"}
              </button>
            </>
          )}
        </div>
        <button
          onClick={onTranscribe}
          disabled={isTranscribing || !!transcript}
          className={`w-full mt-1.5 py-1.5 rounded text-[11px] font-medium transition-all ${
            transcript ? "bg-green-900/30 text-green-400 border border-green-800"
              : isTranscribing ? "bg-[#2a2a3e] text-gray-400 cursor-wait"
              : "bg-green-600 text-white hover:bg-green-700"
          }`}
        >
          {transcript ? `Done (${transcript.length} segments)` : isTranscribing ? "Transcribing..." : "Transcribe"}
        </button>
        {isTranscribing && (
          <div className="flex items-center gap-2 mt-1.5">
            <div className="w-3 h-3 border-2 border-green-500/30 border-t-green-500 rounded-full animate-spin" />
            <span className="text-gray-500 text-[10px]">Whisper is transcribing...</span>
          </div>
        )}
      </div>

      {/* Transcript (collapsible) */}
      {showTranscript && transcript && (
        <div className="px-3 py-2 border-b border-[#2a2a3e] max-h-40 overflow-y-auto shrink-0">
          <div className="space-y-0.5">
            {transcript.slice(0, visibleCount).map((seg) => (
              <div key={seg.id} className="flex gap-1.5 text-[10px] leading-relaxed">
                <span className="text-blue-400 shrink-0 font-mono">[{formatTimestamp(seg.start)}]</span>
                <span className="text-gray-400">{seg.text}</span>
              </div>
            ))}
          </div>
          {remaining > 0 && (
            <button onClick={() => setVisibleCount((c) => c + LOAD_MORE_STEP)} className="w-full mt-1 py-1 bg-[#2a2a3e] text-gray-300 rounded text-[10px] hover:bg-[#3a3a4e] border border-[#3a3a4e]">
              Show more ({Math.min(LOAD_MORE_STEP, remaining)})
            </button>
          )}
        </div>
      )}

      {/* Chat history */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2">
        {chatHistory.length === 0 && transcript && (
          <div className="flex flex-col items-center justify-center h-full text-center gap-2 py-8">
            <svg className="w-6 h-6 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" />
            </svg>
            <p className="text-gray-500 text-xs">Type an instruction below</p>
            <p className="text-gray-600 text-[10px] max-w-[200px]">e.g. "Generate 6 chapters", "Delete clip 3", "Swap clip 2 and 5"</p>
          </div>
        )}
        {chatHistory.length === 0 && !transcript && (
          <div className="flex items-center justify-center h-full">
            <p className="text-gray-600 text-xs">Transcribe first to use AI editing</p>
          </div>
        )}

        {chatHistory.map((msg, i) => (
          <div key={i} className={`mb-2 ${msg.role === "user" ? "flex justify-end" : "flex justify-start"}`}>
            <div className={`max-w-[90%] rounded-lg px-2.5 py-1.5 ${
              msg.role === "user" ? "bg-blue-600/30 border border-blue-700/50"
                : msg.text.startsWith("Error:") ? "bg-red-900/30 border border-red-800/50"
                : "bg-[#2a2a3e] border border-[#3a3a4e]"
            }`}>
              <p className={`text-[11px] leading-relaxed ${
                msg.role === "user" ? "text-blue-200"
                  : msg.text.startsWith("Error:") ? "text-red-400"
                  : "text-gray-300"
              }`}>{msg.text}</p>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[9px] text-gray-600">{formatTime(msg.timestamp)}</span>
                {msg.clipCount !== undefined && (
                  <span className="text-[9px] text-green-500">{msg.clipCount} clips</span>
                )}
              </div>
            </div>
          </div>
        ))}

        {isProcessing && (
          <div className="flex justify-start mb-2">
            <div className="bg-[#2a2a3e] border border-[#3a3a4e] rounded-lg px-3 py-2 flex items-center gap-2">
              <div className="w-3 h-3 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
              <span className="text-gray-400 text-[11px]">Thinking...</span>
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Input */}
      <div className="px-3 py-2 border-t border-[#2a2a3e] shrink-0">
        <div className="flex gap-1.5">
          <textarea
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={transcript ? "Type an editing instruction..." : "Transcribe first"}
            disabled={!transcript || isProcessing}
            rows={2}
            className="flex-1 px-2.5 py-1.5 bg-[#161625] border border-[#2a2a3e] rounded text-gray-300 text-xs placeholder:text-gray-600 resize-none outline-none focus:border-blue-600 disabled:opacity-40 transition-colors"
          />
          <div className="flex flex-col gap-1">
            <button
              onClick={handleSubmit}
              disabled={!transcript || !instruction.trim() || isProcessing}
              className="px-2.5 py-1.5 bg-blue-600 text-white rounded text-[10px] font-semibold hover:bg-blue-700 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
              title="AI Edit"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
              </svg>
            </button>
            <button
              onClick={() => onDetectChapters(instruction.trim() || undefined)}
              disabled={!transcript || isProcessing}
              className="px-2.5 py-1.5 bg-purple-600 text-white rounded text-[10px] font-semibold hover:bg-purple-700 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
              title="Detect Chapters"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25H12" />
              </svg>
            </button>
          </div>
        </div>
        <div className="flex items-center gap-3 mt-1 text-[9px] text-gray-600">
          <span>Enter to send</span>
          <span className="flex items-center gap-0.5"><span className="w-2 h-2 rounded-sm bg-blue-600 inline-block" /> Edit</span>
          <span className="flex items-center gap-0.5"><span className="w-2 h-2 rounded-sm bg-purple-600 inline-block" /> Chapters</span>
        </div>
      </div>
    </div>
  );
}
