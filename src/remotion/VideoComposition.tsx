import React from "react";
import { AbsoluteFill, Sequence, Video, Audio } from "remotion";
import ChapterTitle from "./ChapterTitle";

export interface CompositionProps {
  videoUrl: string;
  chapters: {
    id: string;
    title: string;
    startTime: number;
    endTime: number;
    color: string;
    sourceUrl?: string;
  }[];
  audioTracks?: {
    id: string;
    url: string;
    timelineStart: number;
    timelineEnd: number;
    volume: number;
    muted: boolean;
  }[];
  fps: number;
  showTitles: boolean;
  masterVideoVolume?: number;
}

const VideoComposition: React.FC<CompositionProps> = ({
  videoUrl,
  chapters,
  audioTracks,
  fps,
  showTitles,
  masterVideoVolume = 1,
}) => {
  let currentFrame = 0;

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {chapters.map((chapter) => {
        const durationSeconds = chapter.endTime - chapter.startTime;
        const durationInFrames = Math.max(1, Math.round(durationSeconds * fps));
        const startFrom = Math.round(chapter.startTime * fps);
        const sequenceFrom = currentFrame;
        currentFrame += durationInFrames;

        const src = chapter.sourceUrl || videoUrl;

        return (
          <Sequence
            key={chapter.id}
            from={sequenceFrom}
            durationInFrames={durationInFrames}
          >
            <AbsoluteFill>
              <Video
                src={src}
                startFrom={startFrom}
                volume={masterVideoVolume}
                style={{ width: "100%", height: "100%", objectFit: "contain" }}
              />
              {showTitles && (
                <ChapterTitle title={chapter.title} color={chapter.color} />
              )}
            </AbsoluteFill>
          </Sequence>
        );
      })}

      {/* Audio tracks */}
      {audioTracks?.map((track) => {
        if (track.muted) return null;
        const fromFrame = Math.round(track.timelineStart * fps);
        const durationFrames = Math.max(1, Math.round((track.timelineEnd - track.timelineStart) * fps));
        return (
          <Sequence key={track.id} from={fromFrame} durationInFrames={durationFrames}>
            <Audio src={track.url} volume={track.volume} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

export default VideoComposition;
