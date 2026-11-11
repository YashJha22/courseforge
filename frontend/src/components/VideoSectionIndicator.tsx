import React from 'react';
import { Play, RotateCcw, AlertCircle, CheckCircle2, FastForward } from 'lucide-react';
import { formatTimestamp, formatTimeRange, formatSegmentDuration } from '../utils/format';

interface VideoSectionIndicatorProps {
  startSeconds: number;
  endSeconds?: number;
  currentTime: number | null;
  onSeek: (seconds: number) => void;
  onMarkComplete?: () => void;
  isCompleted?: boolean;
}

export const VideoSectionIndicator: React.FC<VideoSectionIndicatorProps> = ({
  startSeconds,
  endSeconds,
  currentTime,
  onSeek,
  onMarkComplete,
  isCompleted = false,
}) => {
  const safeStart = Math.max(0, startSeconds || 0);
  const safeEnd = endSeconds && endSeconds > safeStart ? endSeconds : safeStart + 600; // fallback to +10m
  const segmentDuration = safeEnd - safeStart;

  // Determine state relative to lesson window
  const hasTime = currentTime !== null && !isNaN(currentTime) && currentTime >= 0;
  const isBefore = hasTime && currentTime < safeStart - 2;
  const isAfter = hasTime && currentTime > safeEnd + 2;
  const isInRange = hasTime && !isBefore && !isAfter;
  const isFinished = hasTime && currentTime >= safeEnd;

  // Calculate progress percentage inside this lesson's segment (0 - 100)
  let segmentProgressPct = 0;
  if (hasTime) {
    if (currentTime <= safeStart) {
      segmentProgressPct = 0;
    } else if (currentTime >= safeEnd) {
      segmentProgressPct = 100;
    } else {
      segmentProgressPct = Math.min(100, Math.max(0, ((currentTime - safeStart) / segmentDuration) * 100));
    }
  }

  // Handle clicking on the segment scrubber bar to seek to that relative time
  const handleScrubberClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, clickX / rect.width));
    const targetSecond = safeStart + ratio * segmentDuration;
    onSeek(Math.round(targetSecond));
  };

  const remainingSeconds = hasTime && isInRange ? Math.max(0, Math.round(safeEnd - currentTime)) : 0;

  return (
    <div className="bg-[#EFE9DD] border border-[#E1DBD0] p-4 space-y-3 font-serif">
      {/* Top Banner: Exact Time Window Callout */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="px-2.5 py-1 bg-[#7A2E2A] text-[#F6F2EA] font-mono text-xs font-semibold tracking-wider uppercase">
            Required Video Section
          </span>
          <span className="font-mono text-base font-semibold text-[#1B1A17]">
            {formatTimeRange(safeStart, safeEnd)}
          </span>
          <span className="text-xs text-[#6B655B] font-mono">
            ({formatSegmentDuration(safeStart, safeEnd)} segment)
          </span>
        </div>

        {/* Live Status Badge */}
        <div className="text-xs font-mono">
          {isInRange && (
            <span className="text-[#7A2E2A] font-medium flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#7A2E2A] animate-pulse" />
              <span>
                Playing {formatTimestamp(currentTime)} / {formatTimestamp(safeEnd)} ({formatTimestamp(remainingSeconds)} left)
              </span>
            </span>
          )}

          {isFinished && (
            <span className="text-[#2D5A43] font-medium flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Section completed ({formatTimestamp(safeEnd)} reached)</span>
            </span>
          )}

          {isBefore && (
            <span className="text-[#8C867D] flex items-center gap-1.5">
              <span>At {formatTimestamp(currentTime)} · Before section start</span>
            </span>
          )}

          {isAfter && !isFinished && (
            <span className="text-[#8C867D] flex items-center gap-1.5">
              <span>At {formatTimestamp(currentTime)} · Ahead of section</span>
            </span>
          )}

          {!hasTime && (
            <span className="text-[#8C867D]">
              Click Play to start section at {formatTimestamp(safeStart)}
            </span>
          )}
        </div>
      </div>

      {/* Segment Scrubber / Progress Bar */}
      <div className="space-y-1">
        <div
          onClick={handleScrubberClick}
          className="relative h-3 bg-[#FAF8F4] border border-[#BCB7AE] cursor-pointer group transition-colors hover:border-[#1B1A17]"
          title={`Click to seek within ${formatTimestamp(safeStart)} – ${formatTimestamp(safeEnd)}`}
        >
          {/* Active progress fill */}
          <div
            className={`h-full transition-all duration-200 ${
              isFinished ? 'bg-[#2D5A43]' : 'bg-[#7A2E2A]'
            }`}
            style={{ width: `${segmentProgressPct}%` }}
          />

          {/* Current playhead marker */}
          {hasTime && (
            <div
              className="absolute top-0 bottom-0 w-1 bg-[#1B1A17] -ml-0.5 shadow group-hover:scale-y-125 transition-transform"
              style={{ left: `${segmentProgressPct}%` }}
            />
          )}
        </div>

        {/* Timestamp Boundaries beneath scrubber */}
        <div className="flex justify-between items-center text-[10px] font-mono text-[#6B655B]">
          <button
            type="button"
            onClick={() => onSeek(safeStart)}
            className="hover:text-[#7A2E2A] underline decoration-dotted transition-colors"
            title="Jump to Section Start"
          >
            Start: {formatTimestamp(safeStart)}
          </button>
          <span className="text-[#8C867D]">
            {hasTime && isInRange ? `${Math.round(segmentProgressPct)}% of section watched` : 'Click bar to seek'}
          </span>
          <button
            type="button"
            onClick={() => onSeek(safeEnd)}
            className="hover:text-[#7A2E2A] underline decoration-dotted transition-colors"
            title="Jump to Section End"
          >
            End: {formatTimestamp(safeEnd)}
          </button>
        </div>
      </div>

      {/* Out-of-Bounds Notice (if user scrubbed elsewhere in the video) */}
      {(isBefore || isAfter) && (
        <div className="flex items-center justify-between p-2.5 bg-[#FAF8F4] border border-[#BCB7AE] text-xs">
          <div className="flex items-center gap-2 text-[#7A2E2A]">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>
              You are currently at <strong className="font-mono">{formatTimestamp(currentTime)}</strong>.
              This lesson specifically covers <strong className="font-mono">{formatTimeRange(safeStart, safeEnd)}</strong>.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSeek(safeStart)}
            className="px-2.5 py-1 bg-[#1B1A17] text-[#F6F2EA] text-[11px] font-mono uppercase tracking-wider hover:bg-[#2C2B27] flex items-center gap-1 transition-colors"
          >
            <Play className="w-3 h-3 fill-current" />
            <span>Jump to {formatTimestamp(safeStart)}</span>
          </button>
        </div>
      )}

      {/* Controls & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[#E1DBD0]/60 text-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSeek(safeStart)}
            className="px-2.5 py-1 bg-[#FAF8F4] border border-[#BCB7AE] hover:bg-[#EFE9DD] text-[#1B1A17] font-mono text-[11px] uppercase tracking-wider flex items-center gap-1.5 transition-colors"
            title="Start from beginning of this lesson segment"
          >
            <Play className="w-3 h-3 fill-current text-[#7A2E2A]" />
            <span>Start at {formatTimestamp(safeStart)}</span>
          </button>

          <button
            type="button"
            onClick={() => onSeek(safeStart)}
            className="px-2.5 py-1 bg-[#FAF8F4] border border-[#BCB7AE] hover:bg-[#EFE9DD] text-[#1B1A17] font-mono text-[11px] uppercase tracking-wider flex items-center gap-1.5 transition-colors"
            title="Replay this section"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Replay Section</span>
          </button>

          <button
            type="button"
            onClick={() => onSeek(safeEnd)}
            className="px-2.5 py-1 bg-[#FAF8F4] border border-[#BCB7AE] hover:bg-[#EFE9DD] text-[#6B655B] hover:text-[#1B1A17] font-mono text-[11px] uppercase tracking-wider flex items-center gap-1.5 transition-colors"
            title="Jump to end of section"
          >
            <FastForward className="w-3 h-3" />
            <span>End ({formatTimestamp(safeEnd)})</span>
          </button>
        </div>

        {/* Section completion indicator / action */}
        {onMarkComplete && !isCompleted && isFinished && (
          <button
            type="button"
            onClick={onMarkComplete}
            className="px-3 py-1 bg-[#2D5A43] hover:bg-[#234734] text-[#F6F2EA] font-mono text-[11px] uppercase tracking-wider flex items-center gap-1.5 transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Mark Section Complete</span>
          </button>
        )}
      </div>
    </div>
  );
};
