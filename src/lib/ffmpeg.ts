import { execSync, exec } from "child_process";
import path from "path";
import fs from "fs";
import type { Chapter, AudioTrack } from "./types";

const UPLOADS_DIR = path.join(process.cwd(), "uploads");
const EXPORTS_DIR = path.join(process.cwd(), "exports");

export function ensureDirs() {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.mkdirSync(EXPORTS_DIR, { recursive: true });
}

export function getVideoMetadata(
  filePath: string
): Promise<{ duration: number; width: number; height: number; fps: number }> {
  return new Promise((resolve, reject) => {
    const cmd = `ffprobe -v quiet -print_format json -show_format -show_streams "${filePath}"`;
    exec(cmd, (err, stdout) => {
      if (err) return reject(err);
      try {
        const data = JSON.parse(stdout);
        const vs = data.streams?.find((s: any) => s.codec_type === "video");
        let fps = 30;
        if (vs?.r_frame_rate) {
          const [num, den] = vs.r_frame_rate.split("/").map(Number);
          if (den) fps = Math.round(num / den);
        }
        resolve({
          duration: parseFloat(data.format?.duration || "0"),
          width: vs?.width || 1920,
          height: vs?.height || 1080,
          fps,
        });
      } catch (e) {
        reject(e);
      }
    });
  });
}

export function extractAudio(
  videoPath: string,
  audioPath: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const isMP3 = audioPath.endsWith(".mp3");
    const cmd = isMP3
      ? `ffmpeg -y -i "${videoPath}" -vn -acodec libmp3lame -ar 16000 -ac 1 -b:a 64k "${audioPath}"`
      : `ffmpeg -y -i "${videoPath}" -vn -acodec pcm_s16le -ar 16000 -ac 1 "${audioPath}"`;
    exec(cmd, (err) => (err ? reject(err) : resolve()));
  });
}

export async function exportChapters(
  inputPath: string,
  chapters: Chapter[],
  outputPath: string,
  showTitles: boolean,
  audioTracks: AudioTrack[] = [],
  masterVideoVolume: number = 1.0
): Promise<void> {
  const tempDir = path.join(EXPORTS_DIR, `temp_${Date.now()}`);
  fs.mkdirSync(tempDir, { recursive: true });

  try {
    const clipFiles: string[] = [];

    for (let i = 0; i < chapters.length; i++) {
      const ch = chapters[i];
      const clipPath = path.join(tempDir, `chapter_${i}.mp4`);
      const duration = ch.endTime - ch.startTime;

      const sourcePath = ch.sourceFilename
        ? path.join(process.cwd(), "uploads", ch.sourceFilename)
        : inputPath;

      let vf = "";
      if (showTitles) {
        const safeTitle = ch.title.replace(/'/g, "'\\''").replace(/:/g, "\\:");
        vf = `-vf "drawtext=text='${safeTitle}':fontsize=42:fontcolor=white:borderw=2:bordercolor=black:x=(w-text_w)/2:y=(h-text_h)/2:enable='between(t,0,3)':alpha='if(lt(t\\,0.5)\\,t/0.5\\,if(gt(t\\,2.5)\\,(3-t)/0.5\\,1))'"`;
      }

      const cmd = `ffmpeg -y -i "${sourcePath}" -ss ${ch.startTime} -t ${duration} ${vf} -c:v libx264 -preset ultrafast -c:a aac -strict experimental "${clipPath}"`;
      execSync(cmd, { stdio: "pipe" });
      clipFiles.push(clipPath);
    }

    let videoOnlyPath: string;
    if (clipFiles.length === 1) {
      videoOnlyPath = clipFiles[0];
    } else {
      videoOnlyPath = path.join(tempDir, "video_concat.mp4");
      const listPath = path.join(tempDir, "filelist.txt");
      fs.writeFileSync(
        listPath,
        clipFiles.map((f) => `file '${f}'`).join("\n")
      );
      execSync(
        `ffmpeg -y -f concat -safe 0 -i "${listPath}" -c copy "${videoOnlyPath}"`,
        { stdio: "pipe" }
      );
    }

    const activeAudio = audioTracks.filter((t) => !t.muted);
    if (activeAudio.length === 0 && masterVideoVolume >= 0.99) {
      fs.copyFileSync(videoOnlyPath, outputPath);
    } else {
      let inputs = `-i "${videoOnlyPath}"`;
      let filterParts: string[] = [];
      const uploadsDir = path.join(process.cwd(), "uploads");

      for (let i = 0; i < activeAudio.length; i++) {
        const t = activeAudio[i];
        const audioPath = path.join(uploadsDir, t.filename);
        inputs += ` -i "${audioPath}"`;
      }

      filterParts.push(`[0:a]volume=${masterVideoVolume.toFixed(2)}[vidaudio]`);

      for (let i = 0; i < activeAudio.length; i++) {
        const t = activeAudio[i];
        const delayMs = Math.round(t.timelineStart * 1000);
        const dur = t.timelineEnd - t.timelineStart;
        filterParts.push(
          `[${i + 1}:a]atrim=0:${dur.toFixed(2)},asetpts=PTS-STARTPTS,adelay=${delayMs}|${delayMs},volume=${t.volume.toFixed(2)}[a${i}]`
        );
      }

      const mixInputs = ["[vidaudio]", ...activeAudio.map((_, i) => `[a${i}]`)].join("");
      filterParts.push(
        `${mixInputs}amix=inputs=${activeAudio.length + 1}:duration=longest:dropout_transition=2[aout]`
      );

      const filterComplex = filterParts.join("; ");
      const cmd = `ffmpeg -y ${inputs} -filter_complex "${filterComplex}" -map 0:v -map "[aout]" -c:v copy -c:a aac -strict experimental "${outputPath}"`;

      try {
        execSync(cmd, { stdio: "pipe" });
      } catch {
        fs.copyFileSync(videoOnlyPath, outputPath);
      }
    }
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}
