import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs";
import { v4 as uuidv4 } from "uuid";
import { ensureDirs } from "@/lib/ffmpeg";

export async function POST(req: NextRequest) {
  try {
    ensureDirs();
    const { previewUrl, name, freesoundId } = await req.json();

    if (!previewUrl) {
      return NextResponse.json({ error: "Preview URL is required" }, { status: 400 });
    }

    const res = await fetch(previewUrl);
    if (!res.ok) throw new Error(`Failed to download audio: ${res.status}`);

    const buffer = Buffer.from(await res.arrayBuffer());
    const filename = `audio_${uuidv4()}.mp3`;
    const filePath = path.join(process.cwd(), "uploads", filename);
    fs.writeFileSync(filePath, buffer);

    const { execSync } = await import("child_process");
    let duration = 0;
    try {
      const probe = execSync(
        `ffprobe -v quiet -print_format json -show_format "${filePath}"`,
        { encoding: "utf-8" }
      );
      const data = JSON.parse(probe);
      duration = parseFloat(data.format?.duration || "0");
    } catch {
      duration = 30;
    }

    return NextResponse.json({
      filename,
      url: `/api/upload/${filename}`,
      duration,
      name: name || "Audio track",
      freesoundId,
    });
  } catch (error: any) {
    console.error("Audio download error:", error);
    return NextResponse.json({ error: error.message || "Download failed" }, { status: 500 });
  }
}
