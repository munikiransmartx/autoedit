import { NextRequest, NextResponse } from "next/server";
import { processAIEdit } from "@/lib/openai";
import type { AIEditRequest } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { transcript, instruction, duration, currentClips, history } = body;

    if (!transcript || !instruction) {
      return NextResponse.json(
        { error: "Transcript and instruction are required" },
        { status: 400 }
      );
    }

    const result = await processAIEdit(transcript, instruction, duration, currentClips, history);
    return NextResponse.json(result);
  } catch (error: any) {
    console.error("AI Edit error:", error);
    return NextResponse.json(
      { error: error.message || "AI editing failed" },
      { status: 500 }
    );
  }
}
