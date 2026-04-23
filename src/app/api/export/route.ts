import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs";
import { v4 as uuidv4 } from "uuid";
import { exportChapters, ensureDirs } from "@/lib/ffmpeg";
import type { ExportRequest } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    ensureDirs();
    const body: ExportRequest = await req.json();
    const { filename, chapters, audioTracks, showTitles, masterVideoVolume } = body;

    if (!filename || !chapters || chapters.length === 0) {
      return NextResponse.json(
        { error: "Filename and chapters are required" },
        { status: 400 }
      );
    }

    const inputPath = path.join(process.cwd(), "uploads", filename);
    if (!fs.existsSync(inputPath)) {
      return NextResponse.json({ error: "Source video not found" }, { status: 404 });
    }

    const outputFilename = `export_${uuidv4()}.mp4`;
    const outputPath = path.join(process.cwd(), "exports", outputFilename);

    await exportChapters(inputPath, chapters, outputPath, showTitles, audioTracks || [], masterVideoVolume ?? 1.0);

    return NextResponse.json({
      url: `/api/export/${outputFilename}`,
      filename: outputFilename,
    });
  } catch (error: any) {
    console.error("Export error:", error);
    return NextResponse.json(
      { error: error.message || "Export failed" },
      { status: 500 }
    );
  }
}
