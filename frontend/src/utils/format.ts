/**
 * Timestamp and time range formatting utilities for CourseForge video tutorials.
 */

/**
 * Format a duration in seconds into MM:SS or H:MM:SS format.
 * Examples:
 *   0 -> "00:00"
 *   847 -> "14:07"
 *   2100 -> "35:00"
 *   3665 -> "1:01:05"
 */
export function formatTimestamp(seconds: number | undefined | null): string {
  if (seconds === undefined || seconds === null || isNaN(seconds) || seconds < 0) {
    return '00:00';
  }

  const totalSecs = Math.floor(seconds);
  const hrs = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;

  const paddedMins = String(mins).padStart(2, '0');
  const paddedSecs = String(secs).padStart(2, '0');

  if (hrs > 0) {
    return `${hrs}:${paddedMins}:${paddedSecs}`;
  }
  return `${paddedMins}:${paddedSecs}`;
}

/**
 * Format a video range as e.g. "35:00 – 40:00".
 */
export function formatTimeRange(
  startSeconds: number | undefined | null,
  endSeconds?: number | null
): string {
  const start = formatTimestamp(startSeconds ?? 0);
  if (endSeconds === undefined || endSeconds === null || endSeconds <= (startSeconds ?? 0)) {
    return `${start}+`;
  }
  const end = formatTimestamp(endSeconds);
  return `${start} – ${end}`;
}

/**
 * Format the duration between two timestamps into human-readable text.
 * e.g. "5m 00s" or "5 min"
 */
export function formatSegmentDuration(
  startSeconds: number | undefined | null,
  endSeconds?: number | null
): string {
  if (endSeconds === undefined || endSeconds === null || endSeconds <= (startSeconds ?? 0)) {
    return '';
  }
  const diffSec = Math.max(0, Math.floor(endSeconds - (startSeconds ?? 0)));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;

  if (mins === 0) {
    return `${secs}s`;
  }
  if (secs === 0) {
    return `${mins} min`;
  }
  return `${mins}m ${secs}s`;
}
