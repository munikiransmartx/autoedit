"use client";

import React, { useMemo, useRef, useEffect, useCallback } from "react";
import { Player, PlayerRef } from "@remotion/player";
import VideoComposition from "@/remotion/VideoComposition";
import type { CompositionProps } from "@/remotion/VideoComposition";

interface Props {
  videoUrl: string;
  chapters: {
    id: string;
    title: string;
    startTime: number;
    endTime: number;
    color: string;
    sourceUrl?: string;
  }[];
  fps: number;
  width: number;
  height: number;
  audioTracks?: {
    id: string;
    url: string;
    timelineStart: number;
    timelineEnd: number;
    volume: number;
    muted: boolean;
  }[];
  showTitles: boolean;
  masterVideoVolume?: number;
  onTimeUpdate?: (timeInOriginal: number, timeInTimeline: number) => void;
  seekTo?: { time: number; id: number } | null;
  playCommand?: { action: "play" | "pause" | "toggle"; id: number } | null;
}

export default function RemotionPlayerWrapper({
  videoUrl,
  chapters,
  audioTracks,
  fps,
  width,
  height,
  showTitles,
  masterVideoVolume,
  onTimeUpdate,
  seekTo,
  playCommand,
}: Props) {
  const playerRef = useRef<PlayerRef>(null);
  const lastSeekId = useRef<number>(-1);
  const lastPlayId = useRef<number>(-1);
  const lastReportedFrame = useRef<number>(-1);
  const onTimeUpdateRef = useRef(onTimeUpdate);
  onTimeUpdateRef.current = onTimeUpdate;

  const totalDurationSeconds = useMemo(
    () => chapters.reduce((sum, c) => sum + (c.endTime - c.startTime), 0),
    [chapters]
  );

  const durationInFrames = Math.max(1, Math.round(totalDurationSeconds * fps));

  const inputProps: CompositionProps = useMemo(
    () => ({ videoUrl, chapters, audioTracks, fps, showTitles, masterVideoVolume }),
    [videoUrl, chapters, audioTracks, fps, showTitles, masterVideoVolume]
  );

  const frameToOriginalTime = useCallback(
    (frame: number): number => {
      let accumulated = 0;
      for (const ch of chapters) {
        const chFrames = Math.round((ch.endTime - ch.startTime) * fps);
        if (frame <= accumulated + chFrames) {
          return ch.startTime + (frame - accumulated) / fps;
        }
        accumulated += chFrames;
      }
      return chapters.length > 0 ? chapters[chapters.length - 1].endTime : 0;
    },
    [chapters, fps]
  );

  useEffect(() => {
    if (seekTo && seekTo.id !== lastSeekId.current) {
      lastSeekId.current = seekTo.id;
      const frame = Math.round(seekTo.time * fps);
      playerRef.current?.seekTo(Math.min(frame, durationInFrames - 1));
    }
  }, [seekTo, fps, durationInFrames]);

  useEffect(() => {
    if (playCommand && playCommand.id !== lastPlayId.current) {
      lastPlayId.current = playCommand.id;
      const p = playerRef.current;
      if (!p) return;
      if (playCommand.action === "play") p.play();
      else if (playCommand.action === "pause") p.pause();
      else if (playCommand.action === "toggle") {
        p.isPlaying() ? p.pause() : p.play();
      }
    }
  }, [playCommand]);

  // Use Remotion's native timeupdate + seeked events for reliable tracking
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;

    const reportTime = () => {
      const frame = player.getCurrentFrame();
      if (frame === lastReportedFrame.current) return;
      lastReportedFrame.current = frame;
      const originalTime = frameToOriginalTime(frame);
      const timelineTime = frame / fps;
      onTimeUpdateRef.current?.(originalTime, timelineTime);
    };

    const onFrame: Parameters<PlayerRef["addEventListener"]>[1] = () => reportTime();

    player.addEventListener("timeupdate", onFrame);
    player.addEventListener("seeked", onFrame);
    player.addEventListener("play", onFrame);

    return () => {
      player.removeEventListener("timeupdate", onFrame);
      player.removeEventListener("seeked", onFrame);
      player.removeEventListener("play", onFrame);
    };
  }, [frameToOriginalTime, fps]);

  return (
    <Player
      ref={playerRef}
      component={VideoComposition}
      inputProps={inputProps}
      durationInFrames={durationInFrames}
      fps={fps}
      compositionWidth={width}
      compositionHeight={height}
      style={{
        width: "100%",
        height: "100%",
        maxWidth: "100%",
        maxHeight: "100%",
      }}
      controls
      autoPlay={false}
      loop={false}
    />
  );
}
