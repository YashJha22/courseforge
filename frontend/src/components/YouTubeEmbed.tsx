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
  onTimeUpdate,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);

  useEffect(() => {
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

  useEffect(() => {
    if (seekToSeconds !== null && seekToSeconds !== undefined && playerRef.current && playerRef.current.seekTo) {
      playerRef.current.seekTo(seekToSeconds, true);
      playerRef.current.playVideo();
    }
  }, [seekToSeconds]);

  useEffect(() => {
    if (!onTimeUpdate) return;
    const interval = setInterval(() => {
      if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
        try {
          const t = playerRef.current.getCurrentTime();
          if (typeof t === 'number' && !isNaN(t) && t >= 0) {
            onTimeUpdate(t);
          }
        } catch (_) {}
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [onTimeUpdate]);

  return (
    <div className="w-full aspect-video rounded-lg overflow-hidden bg-black/90 border border-slate-800/80 shadow-md">
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
};
