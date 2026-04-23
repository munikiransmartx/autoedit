import { NextRequest, NextResponse } from "next/server";

const PIXABAY_API_KEY = process.env.PIXABAY_API_KEY;

export async function GET(req: NextRequest) {
  try {
    if (!PIXABAY_API_KEY) {
      return NextResponse.json({ error: "Pixabay API key not configured" }, { status: 500 });
    }

    const { searchParams } = new URL(req.url);
    const query = searchParams.get("q") || "";
    const type = searchParams.get("type") || "image"; // "image" or "video"
    const page = searchParams.get("page") || "1";
    const perPage = searchParams.get("per_page") || "20";

    if (!query.trim()) {
      return NextResponse.json({ results: [], total: 0 });
    }

    const isVideo = type === "video";
    const baseUrl = isVideo
      ? "https://pixabay.com/api/videos/"
      : "https://pixabay.com/api/";

    const params = new URLSearchParams({
      key: PIXABAY_API_KEY,
      q: query,
      page,
      per_page: perPage,
      safesearch: "true",
    });

    const MAX_RETRIES = 3;
    let data: any = null;
    let lastError = "";

    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        const res = await fetch(`${baseUrl}?${params}`, { cache: "no-store" });
        if (res.ok) {
          data = await res.json();
          break;
        }
        lastError = `${res.status}`;
        if (res.status < 500) {
          return NextResponse.json({ error: `Pixabay API error: ${res.status}` }, { status: 502 });
        }
        await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
      } catch (err: any) {
        lastError = err.message;
        await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
      }
    }

    if (!data) {
      return NextResponse.json({ error: `Pixabay unavailable (${lastError})` }, { status: 502 });
    }

    const hits = data.hits || [];
    let results;

    if (isVideo) {
      results = hits.map((h: any) => ({
        id: h.id,
        type: "film" as const,
        tags: h.tags || "",
        duration: h.duration || 0,
        previewURL: h.videos?.tiny?.thumbnail || h.videos?.small?.thumbnail || "",
        videoUrl: h.videos?.small?.url || h.videos?.tiny?.url || h.videos?.medium?.url || "",
        user: h.user || "",
        downloads: h.downloads || 0,
        likes: h.likes || 0,
      }));
    } else {
      results = hits.map((h: any) => ({
        id: h.id,
        type: "photo" as const,
        tags: h.tags || "",
        previewURL: h.previewURL || "",
        largeImageURL: h.largeImageURL || "",
        webformatURL: h.webformatURL || "",
        imageWidth: h.imageWidth || 0,
        imageHeight: h.imageHeight || 0,
        user: h.user || "",
        downloads: h.downloads || 0,
        likes: h.likes || 0,
      }));
    }

    return NextResponse.json({
      results,
      total: data.totalHits || 0,
      page: parseInt(page),
    });
  } catch (error: any) {
    console.error("Pixabay search error:", error);
    return NextResponse.json({ error: error.message || "Search failed" }, { status: 500 });
  }
}
