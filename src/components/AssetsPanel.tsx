"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import type { FreesoundResult, PixabayImageResult, PixabayVideoResult } from "@/lib/types";

type AssetFilter = "all" | "audio" | "video" | "photo" | "ai";

interface Props {
  onAddAudioTrack: (name: string, url: string, filename: string, duration: number, freesoundId?: number) => void;
  onAddStockAsset: (downloadUrl: string, name: string, type: "video" | "photo", duration?: number) => void;
}

const fmt = (s: number) => {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
};

const QUICK_TAGS: Record<AssetFilter, string[]> = {
  all: ["background music", "nature", "cinematic", "ocean", "city", "technology", "abstract", "whoosh"],
  audio: ["background music", "ambient", "cinematic", "nature sounds", "electronic", "whoosh", "click", "explosion", "piano", "guitar"],
  video: ["aerial", "nature", "city timelapse", "ocean waves", "business", "technology", "people", "food", "travel", "smoke"],
  photo: ["landscape", "business", "technology", "abstract", "texture", "office", "people", "food", "architecture", "space"],
  ai: ["portrait", "fantasy landscape", "product mockup", "logo", "illustration", "3d render"],
};

const FILTERS: { key: AssetFilter; label: string; icon: string }[] = [
  { key: "all", label: "All", icon: "" },
  { key: "audio", label: "Audio", icon: "♪" },
  { key: "video", label: "Video", icon: "▶" },
  { key: "photo", label: "Photos", icon: "◻" },
  { key: "ai", label: "AI Generate", icon: "✦" },
];

export default function AssetsPanel({ onAddAudioTrack, onAddStockAsset }: Props) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<AssetFilter>("all");
  const [audioResults, setAudioResults] = useState<FreesoundResult[]>([]);
  const [videoResults, setVideoResults] = useState<PixabayVideoResult[]>([]);
  const [photoResults, setPhotoResults] = useState<PixabayImageResult[]>([]);
  const [totals, setTotals] = useState({ audio: 0, video: 0, photo: 0 });
  const [pages, setPages] = useState({ audio: 1, video: 1, photo: 1 });
  const [loadingMore, setLoadingMore] = useState<"audio" | "video" | "photo" | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [playingId, setPlayingId] = useState<number | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewMedia, setPreviewMedia] = useState<{ url: string; type: "image" | "video" } | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const search = useCallback(async (q: string, f: AssetFilter) => {
    if (!q.trim()) return;
    setIsSearching(true);
    setError(null);
    setPages({ audio: 1, video: 1, photo: 1 });

    const searches: Promise<void>[] = [];

    const shouldSearchAudio = f === "all" || f === "audio";
    const shouldSearchVideo = f === "all" || f === "video";
    const shouldSearchPhoto = f === "all" || f === "photo";

    if (shouldSearchAudio) {
      searches.push(
        fetch(`/api/audio/search?q=${encodeURIComponent(q)}&page_size=10`)
          .then(async (res) => {
            if (!res.ok) throw new Error("Audio search failed");
            const data = await res.json();
            setAudioResults(data.results || []);
            setTotals((t) => ({ ...t, audio: data.total || 0 }));
          })
          .catch(() => {
            setAudioResults([]);
            setTotals((t) => ({ ...t, audio: 0 }));
          })
      );
    }

    if (shouldSearchVideo) {
      searches.push(
        fetch(`/api/pixabay/search?q=${encodeURIComponent(q)}&type=video&per_page=10`)
          .then(async (res) => {
            if (!res.ok) throw new Error("Video search failed");
            const data = await res.json();
            setVideoResults(data.results || []);
            setTotals((t) => ({ ...t, video: data.total || 0 }));
          })
          .catch(() => {
            setVideoResults([]);
            setTotals((t) => ({ ...t, video: 0 }));
          })
      );
    }

    if (shouldSearchPhoto) {
      searches.push(
        fetch(`/api/pixabay/search?q=${encodeURIComponent(q)}&type=image&per_page=10`)
          .then(async (res) => {
            if (!res.ok) throw new Error("Photo search failed");
            const data = await res.json();
            setPhotoResults(data.results || []);
            setTotals((t) => ({ ...t, photo: data.total || 0 }));
          })
          .catch(() => {
            setPhotoResults([]);
            setTotals((t) => ({ ...t, photo: 0 }));
          })
      );
    }

    await Promise.allSettled(searches);
    setIsSearching(false);
  }, []);

  const loadMore = useCallback(async (type: "audio" | "video" | "photo") => {
    if (!query.trim() || loadingMore) return;
    setLoadingMore(type);
    const nextPage = pages[type] + 1;

    try {
      if (type === "audio") {
        const res = await fetch(`/api/audio/search?q=${encodeURIComponent(query)}&page_size=10&page=${nextPage}`);
        if (res.ok) {
          const data = await res.json();
          setAudioResults((prev) => [...prev, ...(data.results || [])]);
          setPages((p) => ({ ...p, audio: nextPage }));
        }
      } else if (type === "video") {
        const res = await fetch(`/api/pixabay/search?q=${encodeURIComponent(query)}&type=video&per_page=10&page=${nextPage}`);
        if (res.ok) {
          const data = await res.json();
          setVideoResults((prev) => [...prev, ...(data.results || [])]);
          setPages((p) => ({ ...p, video: nextPage }));
        }
      } else {
        const res = await fetch(`/api/pixabay/search?q=${encodeURIComponent(query)}&type=image&per_page=10&page=${nextPage}`);
        if (res.ok) {
          const data = await res.json();
          setPhotoResults((prev) => [...prev, ...(data.results || [])]);
          setPages((p) => ({ ...p, photo: nextPage }));
        }
      }
    } catch {
      // silent fail on load more
    } finally {
      setLoadingMore(null);
    }
  }, [query, pages, loadingMore]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    search(query, filter);
  };

  const handleFilterChange = (f: AssetFilter) => {
    setFilter(f);
    if (query.trim()) search(query, f);
  };

  const quickSearch = (term: string) => {
    setQuery(term);
    search(term, filter);
  };

  const togglePlay = useCallback((result: FreesoundResult) => {
    if (playingId === result.id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }
    if (audioRef.current) audioRef.current.pause();
    const audio = new Audio(result.previewUrl);
    audio.onended = () => setPlayingId(null);
    audio.play();
    audioRef.current = audio;
    setPlayingId(result.id);
  }, [playingId]);

  const handleAddAudio = useCallback(async (result: FreesoundResult) => {
    setDownloadingId(result.id);
    try {
      const res = await fetch("/api/audio/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ previewUrl: result.previewUrl, name: result.name, freesoundId: result.id }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Download failed");
      const data = await res.json();
      onAddAudioTrack(data.name, data.url, data.filename, data.duration, result.id);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setDownloadingId(null);
    }
  }, [onAddAudioTrack]);

  useEffect(() => {
    return () => { audioRef.current?.pause(); };
  }, []);

  const showAudio = filter === "all" || filter === "audio";
  const showVideo = filter === "all" || filter === "video";
  const showPhoto = filter === "all" || filter === "photo";
  const showAI = filter === "all" || filter === "ai";
  const hasResults = audioResults.length > 0 || videoResults.length > 0 || photoResults.length > 0;

  return (
    <div className="flex flex-col h-full">
      {/* Search bar */}
      <div className="px-3 py-2 border-b border-[#2a2a3e] shrink-0">
        <form onSubmit={handleSearch} className="flex gap-1.5">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              filter === "audio" ? "Search sounds & music..." :
              filter === "video" ? "Search stock footage..." :
              filter === "photo" ? "Search stock photos..." :
              filter === "ai" ? "Describe what to generate..." :
              "Search assets..."
            }
            className="flex-1 px-2.5 py-1.5 bg-[#161625] border border-[#2a2a3e] rounded text-gray-300 text-xs placeholder:text-gray-600 outline-none focus:border-blue-600 transition-colors"
          />
          <button
            type="submit"
            disabled={isSearching || !query.trim()}
            className="px-3 py-1.5 bg-blue-600 text-white rounded text-xs font-semibold hover:bg-blue-700 disabled:opacity-30 transition-all"
          >
            {isSearching ? (
              <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
              </svg>
            )}
          </button>
        </form>

        {/* Filter tabs */}
        <div className="flex gap-1 mt-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => handleFilterChange(f.key)}
              className={`px-2 py-1 rounded text-[10px] font-semibold transition-colors ${
                filter === f.key
                  ? "bg-blue-600 text-white"
                  : "bg-[#2a2a3e] text-gray-400 hover:text-white hover:bg-[#3a3a4e]"
              }`}
            >
              {f.icon && <span className="mr-0.5">{f.icon}</span>}
              {f.label}
            </button>
          ))}
        </div>

        {/* Quick search tags — contextual per filter */}
        <div className="flex flex-wrap gap-1 mt-1.5">
          {QUICK_TAGS[filter].map((tag) => (
            <button
              key={tag}
              onClick={() => quickSearch(tag)}
              className="px-2 py-0.5 bg-[#2a2a3e] text-gray-400 rounded text-[9px] hover:text-white hover:bg-[#3a3a4e] transition-colors"
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="px-3 py-1.5 bg-red-900/20 text-red-400 text-[10px] border-b border-red-800/30 shrink-0">
          {error}
        </div>
      )}

      {/* Preview overlay */}
      {previewMedia && (
        <div className="absolute inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setPreviewMedia(null)}>
          <div className="relative max-w-full max-h-full" onClick={(e) => e.stopPropagation()}>
            {previewMedia.type === "image" ? (
              <img src={previewMedia.url} alt="Preview" className="max-w-full max-h-[300px] rounded" />
            ) : (
              <video src={previewMedia.url} controls autoPlay className="max-w-full max-h-[300px] rounded" />
            )}
            <button
              onClick={() => setPreviewMedia(null)}
              className="absolute -top-2 -right-2 w-6 h-6 bg-red-600 text-white rounded-full flex items-center justify-center text-xs"
            >
              X
            </button>
          </div>
        </div>
      )}

      {/* Results */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {!hasResults && !isSearching && (
          <div className="flex flex-col items-center justify-center h-full text-center gap-2 py-8 px-4">
            <svg className="w-8 h-8 text-gray-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
            </svg>
            <p className="text-gray-500 text-xs">Search for audio, video & photos</p>
            <p className="text-gray-600 text-[10px]">Audio from Freesound · Video & Photos from Pixabay</p>
          </div>
        )}

        {isSearching && (
          <div className="flex items-center justify-center py-12">
            <div className="w-5 h-5 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
          </div>
        )}

        {hasResults && !isSearching && (
          <div className="px-2 py-1 space-y-2">
            {/* Audio results */}
            {showAudio && audioResults.length > 0 && (
              <section>
                <div className="flex items-center gap-1.5 px-1 py-1.5">
                  <span className="text-purple-400 text-[10px]">♪</span>
                  <span className="text-[10px] text-gray-400 font-semibold uppercase tracking-wide">Audio</span>
                  <span className="text-[9px] text-gray-600">({totals.audio})</span>
                  <span className="text-[8px] text-gray-600 ml-auto">Freesound</span>
                </div>
                {audioResults.map((r) => (
                  <AudioCard
                    key={`a-${r.id}`}
                    result={r}
                    isPlaying={playingId === r.id}
                    isDownloading={downloadingId === r.id}
                    onTogglePlay={() => togglePlay(r)}
                    onAdd={() => handleAddAudio(r)}
                  />
                ))}
                {audioResults.length < totals.audio && (
                  <button
                    onClick={() => loadMore("audio")}
                    disabled={loadingMore === "audio"}
                    className="w-full py-1.5 mt-1 text-[10px] text-purple-400 hover:text-purple-300 font-semibold bg-[#1e1e30] rounded hover:bg-[#252540] disabled:opacity-50 transition-colors"
                  >
                    {loadingMore === "audio" ? "Loading..." : `Load More (${audioResults.length} of ${totals.audio})`}
                  </button>
                )}
              </section>
            )}

            {/* Video results */}
            {showVideo && videoResults.length > 0 && (
              <section>
                <div className="flex items-center gap-1.5 px-1 py-1.5">
                  <span className="text-blue-400 text-[10px]">▶</span>
                  <span className="text-[10px] text-gray-400 font-semibold uppercase tracking-wide">Stock Video</span>
                  <span className="text-[9px] text-gray-600">({totals.video})</span>
                  <span className="text-[8px] text-gray-600 ml-auto">Pixabay</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 px-1">
                  {videoResults.map((r) => (
                    <VideoCard
                      key={`v-${r.id}`}
                      result={r}
                      isAdding={downloadingId === `v-${r.id}`}
                      onPreview={() => setPreviewMedia({ url: r.videoUrl, type: "video" })}
                      onAdd={() => {
                        setDownloadingId(`v-${r.id}`);
                        onAddStockAsset(r.videoUrl, r.tags.split(",")[0]?.trim() || "Stock Video", "video");
                        setTimeout(() => setDownloadingId(null), 8000);
                      }}
                    />
                  ))}
                </div>
                {videoResults.length < totals.video && (
                  <button
                    onClick={() => loadMore("video")}
                    disabled={loadingMore === "video"}
                    className="w-full py-1.5 mt-1.5 text-[10px] text-blue-400 hover:text-blue-300 font-semibold bg-[#1e1e30] rounded hover:bg-[#252540] disabled:opacity-50 transition-colors"
                  >
                    {loadingMore === "video" ? "Loading..." : `Load More (${videoResults.length} of ${totals.video})`}
                  </button>
                )}
              </section>
            )}

            {/* Photo results */}
            {showPhoto && photoResults.length > 0 && (
              <section>
                <div className="flex items-center gap-1.5 px-1 py-1.5">
                  <span className="text-green-400 text-[10px]">◻</span>
                  <span className="text-[10px] text-gray-400 font-semibold uppercase tracking-wide">Stock Photos</span>
                  <span className="text-[9px] text-gray-600">({totals.photo})</span>
                  <span className="text-[8px] text-gray-600 ml-auto">Pixabay</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 px-1">
                  {photoResults.map((r) => (
                    <PhotoCard
                      key={`p-${r.id}`}
                      result={r}
                      isAdding={downloadingId === `p-${r.id}`}
                      onPreview={() => setPreviewMedia({ url: r.webformatURL, type: "image" })}
                      onAdd={(dur: number) => {
                        setDownloadingId(`p-${r.id}`);
                        onAddStockAsset(r.largeImageURL, r.tags.split(",")[0]?.trim() || "Stock Photo", "photo", dur);
                        setTimeout(() => setDownloadingId(null), 10000);
                      }}
                    />
                  ))}
                </div>
                {photoResults.length < totals.photo && (
                  <button
                    onClick={() => loadMore("photo")}
                    disabled={loadingMore === "photo"}
                    className="w-full py-1.5 mt-1.5 text-[10px] text-green-400 hover:text-green-300 font-semibold bg-[#1e1e30] rounded hover:bg-[#252540] disabled:opacity-50 transition-colors"
                  >
                    {loadingMore === "photo" ? "Loading..." : `Load More (${photoResults.length} of ${totals.photo})`}
                  </button>
                )}
              </section>
            )}

            {/* AI Generate placeholder */}
            {showAI && filter === "ai" && (
              <section>
                <div className="flex items-center gap-1.5 px-1 py-1.5">
                  <span className="text-amber-400 text-[10px]">✦</span>
                  <span className="text-[10px] text-gray-400 font-semibold uppercase tracking-wide">AI Generate</span>
                </div>
                <div className="flex flex-col items-center py-8 px-4 text-center">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/20 to-purple-500/20 flex items-center justify-center mb-3">
                    <span className="text-xl">✦</span>
                  </div>
                  <p className="text-gray-400 text-xs font-medium">AI Generation Coming Soon</p>
                  <p className="text-gray-600 text-[10px] mt-1 max-w-[200px]">
                    Generate custom photos, videos, and graphics from text descriptions using AI.
                  </p>
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      {/* Attribution */}
      <div className="px-3 py-1 border-t border-[#2a2a3e] shrink-0">
        <p className="text-[9px] text-gray-600 text-center">
          Audio: <a href="https://freesound.org" target="_blank" rel="noopener" className="text-purple-500 hover:underline">Freesound</a>
          {" · "}
          Video/Photos: <a href="https://pixabay.com" target="_blank" rel="noopener" className="text-blue-500 hover:underline">Pixabay</a>
        </p>
      </div>
    </div>
  );
}


function AudioCard({
  result, isPlaying, isDownloading, onTogglePlay, onAdd,
}: {
  result: FreesoundResult;
  isPlaying: boolean;
  isDownloading: boolean;
  onTogglePlay: () => void;
  onAdd: () => void;
}) {
  return (
    <div className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-[#1e1e30] transition-colors group mb-0.5">
      <button
        onClick={onTogglePlay}
        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
          isPlaying ? "bg-purple-600 text-white" : "bg-[#2a2a3e] text-gray-400 hover:text-white hover:bg-[#3a3a4e]"
        }`}
      >
        {isPlaying ? (
          <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
            <rect x="6" y="4" width="4" height="16" rx="1" />
            <rect x="14" y="4" width="4" height="16" rx="1" />
          </svg>
        ) : (
          <svg className="w-3 h-3 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M8 5v14l11-7z" />
          </svg>
        )}
      </button>
      <div className="flex-1 min-w-0">
        <p className="text-white text-[11px] font-medium truncate">{result.name}</p>
        <div className="flex items-center gap-2">
          <span className="text-gray-500 text-[9px] font-mono">{fmt(result.duration)}</span>
          <span className="text-gray-600 text-[9px] truncate">by {result.username}</span>
        </div>
      </div>
      <button
        onClick={onAdd}
        disabled={isDownloading}
        className="px-2 py-1 bg-purple-600/80 text-white rounded text-[9px] font-semibold hover:bg-purple-600 disabled:opacity-50 transition-colors opacity-0 group-hover:opacity-100 shrink-0"
        title="Add to audio timeline"
      >
        {isDownloading ? (
          <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
        ) : (
          "+ Add"
        )}
      </button>
    </div>
  );
}


function VideoCard({
  result, isAdding, onPreview, onAdd,
}: {
  result: PixabayVideoResult;
  isAdding: boolean;
  onPreview: () => void;
  onAdd: () => void;
}) {
  return (
    <div className="rounded overflow-hidden bg-[#1a1a2a] border border-[#2a2a3e] group hover:border-blue-600/50 transition-colors">
      <div className="relative aspect-video bg-black cursor-pointer" onClick={onPreview}>
        {result.previewURL ? (
          <img src={result.previewURL} alt={result.tags} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-600 text-[10px]">No preview</div>
        )}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
          <svg className="w-6 h-6 text-white opacity-0 group-hover:opacity-80 transition-opacity" fill="currentColor" viewBox="0 0 24 24">
            <path d="M8 5v14l11-7z" />
          </svg>
        </div>
        {result.duration > 0 && (
          <span className="absolute bottom-1 left-1 bg-black/70 text-white text-[8px] px-1 rounded font-mono">
            {fmt(result.duration)}
          </span>
        )}
      </div>
      <div className="px-1.5 py-1.5">
        <p className="text-gray-300 text-[9px] truncate">{result.tags.split(",")[0]}</p>
        <span className="text-gray-600 text-[8px]">{result.user}</span>
        <button
          onClick={(e) => { e.stopPropagation(); onAdd(); }}
          disabled={isAdding}
          className="w-full mt-1 py-1 bg-blue-600 text-white rounded text-[9px] font-semibold hover:bg-blue-500 disabled:opacity-50 flex items-center justify-center gap-1 transition-colors"
        >
          {isAdding ? (
            <><div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Adding...</>
          ) : (
            "+ Add to Timeline"
          )}
        </button>
      </div>
    </div>
  );
}


function PhotoCard({
  result, isAdding, onPreview, onAdd,
}: {
  result: PixabayImageResult;
  isAdding: boolean;
  onPreview: () => void;
  onAdd: (duration: number) => void;
}) {
  const [dur, setDur] = useState(5);
  return (
    <div className="rounded overflow-hidden bg-[#1a1a2a] border border-[#2a2a3e] group hover:border-green-600/50 transition-colors">
      <div className="relative aspect-[4/3] bg-black cursor-pointer" onClick={onPreview}>
        <img src={result.previewURL} alt={result.tags} className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
          <svg className="w-5 h-5 text-white opacity-0 group-hover:opacity-80 transition-opacity" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607zM10.5 7.5v6m3-3h-6" />
          </svg>
        </div>
        <span className="absolute bottom-1 left-1 bg-black/70 text-white text-[7px] px-1 rounded font-mono">
          {result.imageWidth}x{result.imageHeight}
        </span>
      </div>
      <div className="px-1.5 py-1.5">
        <p className="text-gray-300 text-[9px] truncate">{result.tags.split(",")[0]}</p>
        <span className="text-gray-600 text-[8px]">{result.user}</span>
        <div className="flex items-center gap-1 mt-1">
          <span className="text-[8px] text-gray-500">Duration:</span>
          {[3, 5, 10].map((d) => (
            <button
              key={d}
              onClick={(e) => { e.stopPropagation(); setDur(d); }}
              className={`text-[8px] px-1.5 py-0.5 rounded font-mono transition-colors ${
                dur === d ? "bg-green-600 text-white" : "bg-[#2a2a3e] text-gray-400 hover:bg-[#3a3a4e]"
              }`}
            >
              {d}s
            </button>
          ))}
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); onAdd(dur); }}
          disabled={isAdding}
          className="w-full mt-1 py-1 bg-green-600 text-white rounded text-[9px] font-semibold hover:bg-green-500 disabled:opacity-50 flex items-center justify-center gap-1 transition-colors"
        >
          {isAdding ? (
            <><div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Adding...</>
          ) : (
            `+ Add to Timeline (${dur}s)`
          )}
        </button>
      </div>
    </div>
  );
}
