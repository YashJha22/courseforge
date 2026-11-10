import React, { useEffect, useRef } from 'react';

interface YouTubeEmbedProps {
  videoId: string;
  startSeconds?: number;
  endSeconds?: number;
  onTimeUpdate?: (currentTime: number) => void;
  seekToSeconds?: number | null;
}

declare global {
  interface Window {
    onYouTubeIframeAPIReady?: () => void;
    YT?: any;
  }
}

export const YouTubeEmbed: React.FC<YouTubeEmbedProps> = ({
  videoId,
  startSeconds = 0,
  endSeconds,
  seekToSeconds,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);

  useEffect(() => {
    // Load YouTube IFrame API if not already loaded
    if (!window.YT) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);
    }

    const initPlayer = () => {
      if (!window.YT || !window.YT.Player) return;
      if (!containerRef.current) return;

      playerRef.current = new window.YT.Player(containerRef.current, {
        videoId: videoId,
        playerVars: {
          start: Math.floor(startSeconds),
          end: endSeconds ? Math.floor(endSeconds) : undefined,
          autoplay: 0,
          rel: 0,
          modestbranding: 1,
        },
        events: {
          onReady: () => {
            if (seekToSeconds !== undefined && seekToSeconds !== null) {
              playerRef.current?.seekTo(seekToSeconds, true);
            }
          },
        },
      });
    };

    if (window.YT && window.YT.Player) {
      initPlayer();
    } else {
      window.onYouTubeIframeAPIReady = initPlayer;
    }

    return () => {
      if (playerRef.current && playerRef.current.destroy) {
        try {
          playerRef.current.destroy();
        } catch (_) {}
      }
    };
  }, [videoId]);

  // Handle external seek requests (e.g. from quiz replay or transcript clicks)
  useEffect(() => {
    if (seekToSeconds !== null && seekToSeconds !== undefined && playerRef.current && playerRef.current.seekTo) {
      playerRef.current.seekTo(seekToSeconds, true);
      playerRef.current.playVideo();
    }
  }, [seekToSeconds]);

  return (
    <div className="w-full aspect-video rounded-xl overflow-hidden bg-black shadow-lg border border-slate-800">
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
};
