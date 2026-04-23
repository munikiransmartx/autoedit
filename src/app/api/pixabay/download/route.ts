import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs";
import { v4 as uuidv4 } from "uuid";
import { execSync } from "child_process";
import { ensureDirs } from "@/lib/ffmpeg";

export async function POST(req: NextRequest) {
  try {
    ensureDirs();
    const { url, name, type, duration: requestedDuration } = await req.json();

    if (!url) {
      return NextResponse.json({ error: "URL is required" }, { status: 400 });
    }

    const uploadsDir = path.join(process.cwd(), "uploads");
    const id = uuidv4();

    if (type === "photo") {
      const imgExt = url.match(/\.(jpe?g|png|webp)/i)?.[0] || ".jpg";
      const imgFilename = `img_${id}${imgExt}`;
      const imgPath = path.join(uploadsDir, imgFilename);

      const res = await fetch(url);
      if (!res.ok) throw new Error(`Failed to download image: ${res.status}`);
      fs.writeFileSync(imgPath, Buffer.from(await res.arrayBuffer()));

      const videoFilename = `stock_${id}.mp4`;
      const videoPath = path.join(uploadsDir, videoFilename);
      const duration = requestedDuration || 5;

      execSync(
        `ffmpeg -y -loop 1 -i "${imgPath}" -t ${duration} -vf "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:black" -c:v libx264 -preset ultrafast -pix_fmt yuv420p -r 30 "${videoPath}"`,
        { stdio: "pipe" }
      );

      fs.unlinkSync(imgPath);

      return NextResponse.json({
        filename: videoFilename,
        url: `/api/upload/${videoFilename}`,
        duration,
        width: 1920,
        height: 1080,
        fps: 30,
        name: name || "Stock Photo",
      });
    } else {
      const videoFilename = `stock_${id}.mp4`;
      const videoPath = path.join(uploadsDir, videoFilename);

      const res = await fetch(url);
      if (!res.ok) throw new Error(`Failed to download video: ${res.status}`);
      fs.writeFileSync(videoPath, Buffer.from(await res.arrayBuffer()));

      let duration = 10;
      let width = 1920;
      let height = 1080;
      let fps = 30;

      try {
        const probe = execSync(
          `ffprobe -v quiet -print_format json -show_format -show_streams "${videoPath}"`,
          { encoding: "utf-8" }
        );
        const data = JSON.parse(probe);
        duration = parseFloat(data.format?.duration || "10");
        const vStream = data.streams?.find((s: any) => s.codec_type === "video");
        if (vStream) {
          width = vStream.width || 1920;
          height = vStream.height || 1080;
          const [num, den] = (vStream.r_frame_rate || "30/1").split("/");
          fps = Math.round(parseInt(num) / (parseInt(den) || 1)) || 30;
        }
      } catch {
        // fallback defaults are fine
      }

      return NextResponse.json({
        filename: videoFilename,
        url: `/api/upload/${videoFilename}`,
        duration,
        width,
        height,
        fps,
        name: name || "Stock Video",
      });
    }
  } catch (error: any) {
    console.error("Pixabay download error:", error);
    return NextResponse.json({ error: error.message || "Download failed" }, { status: 500 });
  }
}
