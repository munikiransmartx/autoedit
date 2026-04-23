export interface Chapter {
  id: string;
  title: string;
  startTime: number;
  endTime: number;
  color: string;
  sourceUrl?: string;
  sourceFilename?: string;
}

export interface TranscriptSegment {
  id: number;
  start: number;
  end: number;
  text: string;
}

export interface VideoMetadata {
  filename: string;
  duration: number;
  width: number;
  height: number;
  fps: number;
  url: string;
}

export interface ChapterDetectionRequest {
  transcript: TranscriptSegment[];
  duration: number;
  instruction?: string;
}

export interface ChapterDetectionResponse {
  chapters: { title: string; start: number; end: number }[];
  summary: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  text: string;
  clipCount?: number;
  timestamp: number;
}

export interface AIEditRequest {
  transcript: TranscriptSegment[];
  instruction: string;
  duration: number;
  currentClips?: { index: number; title: string; start: number; end: number }[];
  history?: { role: "user" | "assistant"; text: string }[];
}

export interface AIEditResponse {
  clips: { start: number; end: number; title?: string; reason: string }[];
  summary: string;
}

export interface AudioTrack {
  id: string;
  name: string;
  filename: string;
  url: string;
  totalDuration: number;
  timelineStart: number;
  timelineEnd: number;
  volume: number;
  muted: boolean;
  source: "upload" | "freesound";
  freesoundId?: number;
}

export interface FreesoundResult {
  id: number;
  name: string;
  tags: string[];
  duration: number;
  previewUrl: string;
  waveformUrl: string;
  username: string;
  license: string;
}

export interface PixabayImageResult {
  id: number;
  type: "photo";
  tags: string;
  previewURL: string;
  largeImageURL: string;
  webformatURL: string;
  imageWidth: number;
  imageHeight: number;
  user: string;
  downloads: number;
  likes: number;
}

export interface PixabayVideoResult {
  id: number;
  type: "film";
  tags: string;
  duration: number;
  previewURL: string;
  videoUrl: string;
  user: string;
  downloads: number;
  likes: number;
}

export interface ExportRequest {
  filename: string;
  chapters: Chapter[];
  audioTracks: AudioTrack[];
  showTitles: boolean;
  masterVideoVolume: number;
}
