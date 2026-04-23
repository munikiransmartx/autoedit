import { NextRequest, NextResponse } from "next/server";
import type { FreesoundResult } from "@/lib/types";

const FREESOUND_API_KEY = process.env.FREESOUND_API_KEY;

export async function GET(req: NextRequest) {
  try {
    if (!FREESOUND_API_KEY) {
      return NextResponse.json({ error: "Freesound API key not configured" }, { status: 500 });
    }

    const { searchParams } = new URL(req.url);
    const query = searchParams.get("q") || "";
    const page = searchParams.get("page") || "1";
    const pageSize = searchParams.get("page_size") || "15";
    const filter = searchParams.get("filter") || "";

    if (!query.trim()) {
      return NextResponse.json({ results: [], total: 0 });
    }

    const params = new URLSearchParams({
      token: FREESOUND_API_KEY,
      query,
      fields: "id,name,tags,duration,previews,images,username,license",
      page,
      page_size: pageSize,
      sort: "rating_desc",
    });
    if (filter) params.set("filter", filter);

    const url = `https://freesound.org/apiv2/search/?${params}`;
    console.log(`Freesound search: ${query}`);

    const MAX_RETRIES = 3;
    let lastError = "";
    let data: any = null;

    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (res.ok) {
          data = await res.json();
          break;
        }
        lastError = `${res.status}`;
        if (res.status < 500) {
          const text = await res.text();
          console.error("Freesound error:", res.status, text);
          return NextResponse.json({ error: `Freesound API error: ${res.status}` }, { status: 502 });
        }
        console.warn(`Freesound 5xx (attempt ${attempt + 1}/${MAX_RETRIES}), retrying...`);
        await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
      } catch (fetchErr: any) {
        lastError = fetchErr.message;
        console.warn(`Freesound fetch error (attempt ${attempt + 1}/${MAX_RETRIES}):`, lastError);
        await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
      }
    }

    if (!data) {
      return NextResponse.json({ error: `Freesound unavailable after ${MAX_RETRIES} retries (${lastError})` }, { status: 502 });
    }

    const results: FreesoundResult[] = (data.results || []).map((s: any) => ({
      id: s.id,
      name: s.name,
      tags: s.tags || [],
      duration: s.duration,
      previewUrl: s.previews?.["preview-hq-mp3"] || s.previews?.["preview-lq-mp3"] || "",
      waveformUrl: s.images?.waveform_m || "",
      username: s.username,
      license: s.license,
    }));

    return NextResponse.json({
      results,
      total: data.count || 0,
      page: parseInt(page),
      pageSize: parseInt(pageSize),
    });
  } catch (error: any) {
    console.error("Audio search error:", error);
    return NextResponse.json({ error: error.message || "Search failed" }, { status: 500 });
  }
}
