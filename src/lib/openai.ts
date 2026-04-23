import type {
  TranscriptSegment,
  ChapterDetectionResponse,
  AIEditResponse,
} from "./types";

const MODEL_NAME = process.env.OPENAI_MODEL || "gpt-4o-mini";
const MAX_RETRIES = 3;

function getApiKey(): string {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY not set in environment");
  return key;
}

function buildTranscriptText(transcript: TranscriptSegment[]): string {
  return transcript
    .map((s) => `[${s.start.toFixed(1)}s - ${s.end.toFixed(1)}s]: ${s.text}`)
    .join("\n");
}

function parseJSON<T>(text: string): T {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("Failed to parse AI response as JSON");
  return JSON.parse(match[0]) as T;
}

async function chatCompletion(systemPrompt: string, userPrompt: string): Promise<string> {
  const apiKey = getApiKey();

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: MODEL_NAME,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.3,
        response_format: { type: "json_object" },
      }),
    });

    if (res.status === 429 && attempt < MAX_RETRIES - 1) {
      const retryAfter = res.headers.get("retry-after");
      const waitSec = retryAfter ? parseInt(retryAfter) + 1 : 10;
      console.log(`OpenAI rate limited. Waiting ${waitSec}s before retry ${attempt + 2}/${MAX_RETRIES}...`);
      await new Promise((r) => setTimeout(r, waitSec * 1000));
      continue;
    }

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || `OpenAI API error: ${res.status}`);
    }

    const data = await res.json();
    return data.choices[0]?.message?.content || "";
  }

  throw new Error("Max retries exceeded for OpenAI API");
}

export async function transcribeWithWhisperAPI(audioPath: string): Promise<TranscriptSegment[]> {
  const apiKey = getApiKey();
  const { execSync, spawnSync } = await import("child_process");
  const { statSync } = await import("fs");

  const stats = statSync(audioPath);
  const sizeMB = stats.size / (1024 * 1024);
  console.log(`Audio file: ${audioPath} (${sizeMB.toFixed(1)} MB)`);

  if (sizeMB > 24) {
    console.log("File exceeds 25MB limit — re-encoding with lower bitrate...");
    const compressedPath = audioPath.replace(/\.\w+$/, "_small.mp3");
    execSync(
      `ffmpeg -y -i "${audioPath}" -vn -acodec libmp3lame -ar 16000 -ac 1 -b:a 32k "${compressedPath}"`,
      { timeout: 120000 }
    );
    const newStats = statSync(compressedPath);
    console.log(`Compressed to ${(newStats.size / (1024 * 1024)).toFixed(1)} MB`);
    audioPath = compressedPath;
  }

  const isMP3 = audioPath.endsWith(".mp3");
  const fileName = isMP3 ? "audio.mp3" : "audio.wav";
  const mimeType = isMP3 ? "audio/mpeg" : "audio/wav";

  const curlArgs = [
    "-sS",
    "--http1.1",
    "--max-time", "300",
    "--retry", "3",
    "--retry-delay", "5",
    "--retry-all-errors",
    "-X", "POST",
    "https://api.openai.com/v1/audio/transcriptions",
    "-H", `Authorization: Bearer ${apiKey}`,
    "-F", `file=@${audioPath};type=${mimeType};filename=${fileName}`,
    "-F", "model=whisper-1",
    "-F", "response_format=verbose_json",
    "-F", "timestamp_granularities[]=segment",
  ];

  console.log("Calling Whisper API (HTTP/1.1, up to 3 retries)...");

  const result = spawnSync("curl", curlArgs, {
    maxBuffer: 50 * 1024 * 1024,
    timeout: 360000,
  });

  if (result.error) {
    throw new Error(`curl failed to start: ${result.error.message}`);
  }

  const stderr = (result.stderr || "").toString().trim();
  const stdout = (result.stdout || "").toString().trim();

  if (result.status !== 0) {
    console.error(`curl stderr: ${stderr}`);
    throw new Error(`Whisper API request failed (curl code ${result.status}): ${stderr || stdout || "unknown error"}`);
  }

  if (!stdout) {
    throw new Error(`Whisper API returned empty response. stderr: ${stderr}`);
  }

  console.log(`Whisper API response length: ${stdout.length} chars`);

  let data: any;
  try {
    data = JSON.parse(stdout);
  } catch {
    throw new Error(`Failed to parse Whisper response: ${stdout.slice(0, 500)}`);
  }

  if (data?.error) {
    throw new Error(data.error.message || `Whisper API error: ${JSON.stringify(data.error)}`);
  }

  const segments: TranscriptSegment[] = (data.segments || []).map(
    (seg: any, i: number) => ({
      id: i,
      start: seg.start,
      end: seg.end,
      text: (seg.text || "").trim(),
    })
  );

  console.log(`Transcription complete: ${segments.length} segments`);
  return segments;
}

export async function detectChapters(
  transcript: TranscriptSegment[],
  videoDuration: number,
  instruction?: string
): Promise<ChapterDetectionResponse> {
  const transcriptText = buildTranscriptText(transcript);

  const customInstruction = instruction
    ? `\nADDITIONAL INSTRUCTION: ${instruction}`
    : "";

  const system = "You are an AI video editor that analyzes transcripts and divides videos into logical chapters. Always respond with valid JSON only.";

  const user = `Analyze this video transcript and divide it into logical chapters based on topic changes, scene shifts, or thematic breaks.

VIDEO DURATION: ${videoDuration.toFixed(1)} seconds

TRANSCRIPT:
${transcriptText}
${customInstruction}

RULES:
- Identify natural topic/scene boundaries in the transcript
- Each chapter should have a clear, concise title (3-6 words)
- Chapters must cover the entire video (no gaps, no overlaps)
- First chapter starts at 0.0, last chapter ends at ${videoDuration.toFixed(1)}
- Aim for 3-8 chapters depending on video length and content variety
- Minimum chapter length: 10 seconds

Respond with JSON:
{
  "chapters": [
    { "title": "Chapter Title Here", "start": 0.0, "end": 45.5 }
  ],
  "summary": "Brief summary of how the video was divided"
}`;

  const text = await chatCompletion(system, user);
  const parsed = parseJSON<ChapterDetectionResponse>(text);

  parsed.chapters = parsed.chapters.map((ch) => ({
    ...ch,
    start: Math.max(0, ch.start),
    end: Math.min(videoDuration, ch.end),
  }));
  parsed.chapters.sort((a, b) => a.start - b.start);

  return parsed;
}

export async function processAIEdit(
  transcript: TranscriptSegment[],
  instruction: string,
  videoDuration: number,
  currentClips?: { index: number; title: string; start: number; end: number; type?: string; externalId?: string; duration?: number }[],
  history?: { role: string; text: string }[]
): Promise<AIEditResponse> {
  const transcriptText = buildTranscriptText(transcript);

  const hasClips = currentClips && currentClips.length > 0;

  const clipsSection = hasClips
    ? `\nCURRENT CLIPS (the user's timeline — clip numbers are 1-indexed):\n${currentClips!.map(
        (c) => {
          const typeLabel = c.type === "external" ? " [EXTERNAL — imported stock/photo/video]" : "";
          return `  Clip #${c.index}: "${c.title}" [${c.start.toFixed(1)}s → ${c.end.toFixed(1)}s] (duration: ${(c.end - c.start).toFixed(1)}s)${typeLabel}${c.externalId ? ` {id: "${c.externalId}"}` : ""}`;
        }
      ).join("\n")}\n\nTotal clips: ${currentClips!.length}\n`
    : "";

  const historySection = history && history.length > 0
    ? `\nCONVERSATION HISTORY (previous instructions and responses in this session):\n${history.map(
        (h) => `  ${h.role === "user" ? "User" : "AI"}: ${h.text}`
      ).join("\n")}\n`
    : "";

  const system = `You are an expert AI video editor that can perform ANY timeline editing operation through natural language. You receive the current clip list and a transcript, and you output the modified clip list.

The timeline may contain TWO types of clips:
1. ORIGINAL clips — segments from the uploaded video (have time ranges in the transcript)
2. EXTERNAL clips — imported stock footage, photos, or other videos (marked with [EXTERNAL]). These have an {id: "..."} you MUST preserve when returning them.

ALL operations work on ALL clips (both original and external):

CLIP MODIFICATION:
- Split a clip into two or more parts ("split clip 2 at the middle", "split clip 3 into 3 equal parts")
- Trim a clip ("remove last 10 seconds from clip 4", "trim the first 5s off clip 1")
- Remove a time range ("remove from 2:12 to 3:20", "cut out 1:00-1:30")
- Extend/shorten a clip ("make clip 2 end 5 seconds earlier")
- Merge adjacent clips ("merge clips 3 and 4 into one")

CLIP ARRANGEMENT:
- Swap clips ("swap clip 2 and clip 6")
- Move clips ("move clip 5 to position 2", "move clip 1 to the end")
- Reorder ("reverse the order of all clips", "sort clips by duration")
- Remove/delete clips ("delete clip 3", "remove clips 4 and 5")

CLIP METADATA:
- Rename ("rename clip 2 to Introduction", "generate better chapter names for all clips")

CONTENT-BASED EDITING (uses transcript, affects only original clips):
- Find/keep content ("keep only parts where they talk about JavaScript")
- Create highlight reel ("make a 60-second highlight")

EXTERNAL CLIP RULES:
- External clips come from different source files (stock footage, photos, imported videos).
- ALL operations work on external clips: trim, split, delete, swap, move, rename, merge.
- When returning an external clip (modified or not), ALWAYS include "type": "external" and "externalId": "<the original id>".
- When SPLITTING an external clip, each part keeps the same externalId but with adjusted start/end times.
- When TRIMMING an external clip, adjust its start/end time and keep the externalId.
- When MERGING two external clips (or an external + original), keep the externalId of the first external clip.

TIME FORMAT: The user may write times as seconds (45s, 120s), minutes:seconds (2:12, 3:20), or descriptive ("halfway through clip 3", "the last 10 seconds").

CRITICAL: Always return the COMPLETE modified clip list. Never silently drop clips the user didn't ask to remove. The clip numbers the user references match the clip numbers shown above.

Always respond with valid JSON only.`;

  const user = `VIDEO DURATION: ${videoDuration.toFixed(1)} seconds (${Math.floor(videoDuration / 60)}:${Math.floor(videoDuration % 60).toString().padStart(2, "0")})
${clipsSection}${historySection}
TRANSCRIPT:
${transcriptText}

USER INSTRUCTION: "${instruction}"

RULES:
1. Start from the CURRENT CLIPS list. Apply the user's instruction to produce a new clip list.
2. Return ALL clips (both original and external) unless the user explicitly asks to remove/delete some.
3. Preserve clip titles unless the user asks to rename them.
4. When splitting: create new clips with descriptive titles like "Clip Title (Part 1)", "Clip Title (Part 2)".
5. When trimming: adjust the start or end time of the clip. The "reason" should note what was trimmed.
6. When removing a time range: split any clip that contains that range and exclude the removed portion.
7. For ORIGINAL clips: ensure start >= 0, end <= ${videoDuration.toFixed(1)}, start < end. Minimum duration: 0.5s.
8. For EXTERNAL clips: you CAN modify start/end times (trim, split). Always include "type": "external" and "externalId". Minimum duration: 0.5s.
9. The output clip order = the playback order in the timeline.

Respond with JSON:
{
  "clips": [
    { "start": 0.0, "end": 10.5, "title": "Clip name", "reason": "What was done" },
    { "start": 0.0, "end": 5.0, "title": "Stock footage name", "type": "external", "externalId": "abc-123", "reason": "Kept as is" },
    { "start": 0.0, "end": 3.0, "title": "Stock trimmed", "type": "external", "externalId": "abc-123", "reason": "Trimmed last 2s" }
  ],
  "summary": "What was done and why"
}

EXAMPLE — "delete clip 3" where clip 3 is external: return all clips except clip 3.
EXAMPLE — "trim first 5s of clip 3" where clip 3 is external [0→10s]: return clip 3 with start=5.0, end=10.0, keeping type and externalId.
EXAMPLE — "split clip 3 in half" where clip 3 is external [0→10s]: return two clips both with type "external" and same externalId: [0→5] and [5→10].`;

  const text = await chatCompletion(system, user);
  const parsed = parseJSON<AIEditResponse>(text);

  parsed.clips = parsed.clips
    .map((clip: any) => {
      if (clip.type === "external") {
        return { ...clip, start: Math.max(0, clip.start) };
      }
      return {
        ...clip,
        start: Math.max(0, clip.start),
        end: Math.min(videoDuration, clip.end),
      };
    })
    .filter((clip: any) => clip.end - clip.start >= 0.5);

  return parsed;
}
