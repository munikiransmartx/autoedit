import { NextRequest, NextResponse } from "next/server";
import { detectChapters } from "@/lib/openai";
import type { ChapterDetectionRequest } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const body: ChapterDetectionRequest = await req.json();
    const { transcript, duration, instruction } = body;

    if (!transcript || !duration) {
      return NextResponse.json(
        { error: "Transcript and duration are required" },
        { status: 400 }
      );
    }

    const result = await detectChapters(transcript, duration, instruction);
    return NextResponse.json(result);
  } catch (error: any) {
    console.error("AI Chapters error:", error);
    return NextResponse.json(
      { error: error.message || "Chapter detection failed" },
      { status: 500 }
    );
  }
}
