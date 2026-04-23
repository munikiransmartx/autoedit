import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs";
import { extractAudio, ensureDirs } from "@/lib/ffmpeg";
import { transcribeWithWhisperAPI } from "@/lib/openai";

export async function POST(req: NextRequest) {
  try {
    ensureDirs();
    const { filename } = await req.json();

    if (!filename) {
      return NextResponse.json({ error: "Filename is required" }, { status: 400 });
    }

    const videoPath = path.join(process.cwd(), "uploads", filename);
    if (!fs.existsSync(videoPath)) {
      return NextResponse.json({ error: "Video not found" }, { status: 404 });
    }

    const audioPath = path.join(
      process.cwd(), "uploads",
      filename.replace(/\.[^.]+$/, ".mp3")
    );

    console.log("Extracting audio...");
    await extractAudio(videoPath, audioPath);

    console.log("Transcribing via OpenAI Whisper API...");
    const segments = await transcribeWithWhisperAPI(audioPath);

    try { fs.unlinkSync(audioPath); } catch {}

    console.log(`Transcription complete: ${segments.length} segments`);
    return NextResponse.json({ segments });
  } catch (error: any) {
    console.error("Transcribe error:", error);
    return NextResponse.json(
      { error: error.message || "Transcription failed" },
      { status: 500 }
    );
  }
}
