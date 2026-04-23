import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs";
import { v4 as uuidv4 } from "uuid";
import { getVideoMetadata, ensureDirs } from "@/lib/ffmpeg";
import type { VideoMetadata } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    ensureDirs();
    const formData = await req.formData();
    const file = formData.get("video") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No video file provided" }, { status: 400 });
    }

    const ext = path.extname(file.name) || ".mp4";
    const id = uuidv4();
    const filename = `${id}${ext}`;
    const filePath = path.join(process.cwd(), "uploads", filename);

    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(filePath, buffer);

    const meta = await getVideoMetadata(filePath);

    const response: VideoMetadata = {
      filename,
      duration: meta.duration,
      width: meta.width,
      height: meta.height,
      fps: meta.fps,
      url: `/api/upload/${filename}`,
    };

    return NextResponse.json(response);
  } catch (error: any) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: error.message || "Upload failed" }, { status: 500 });
  }
}
