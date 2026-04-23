"use client";

import { useCallback, useState } from "react";

interface Props {
  onUpload: (file: File) => void;
  isUploading: boolean;
}

export default function VideoUploader({ onUpload, isUploading }: Props) {
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file?.type.startsWith("video/")) onUpload(file);
    },
    [onUpload]
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) onUpload(file);
    },
    [onUpload]
  );

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
      className={`
        flex flex-col items-center justify-center w-full min-h-[420px]
        border-2 border-dashed rounded-2xl transition-all duration-200 cursor-pointer
        ${isDragOver
          ? "border-rose-500 bg-rose-500/10 scale-[1.01]"
          : "border-zinc-700 bg-zinc-900/50 hover:border-zinc-500"
        }
      `}
    >
      {isUploading ? (
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-rose-500/30 border-t-rose-500 rounded-full animate-spin" />
          <p className="text-zinc-400 text-lg">Processing video...</p>
        </div>
      ) : (
        <label className="flex flex-col items-center gap-5 cursor-pointer p-10">
          <div className="w-20 h-20 rounded-2xl bg-zinc-800 flex items-center justify-center">
            <svg className="w-10 h-10 text-rose-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
            </svg>
          </div>
          <div className="text-center">
            <p className="text-zinc-200 text-xl font-semibold">Drop your video here</p>
            <p className="text-zinc-500 mt-1.5">or click to browse &middot; MP4, MOV, WebM</p>
          </div>
          <input type="file" accept="video/*" onChange={handleFileSelect} className="hidden" />
        </label>
      )}
    </div>
  );
}
