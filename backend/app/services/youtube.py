import re
import json
import urllib.request
import asyncio
from typing import Dict, List, Any, Optional, Tuple
import yt_dlp
from youtube_transcript_api import YouTubeTranscriptApi
from backend.app.config import settings

def format_duration(seconds: int) -> str:
    if seconds < 0:
        return "0m"
    hours = seconds // 3600
    minutes = (seconds % 3600) // 60
    rem_seconds = seconds % 60
    if hours > 0:
        return f"{hours}h {minutes:02d}m"
    return f"{minutes}m {rem_seconds:02d}s" if minutes < 10 else f"{minutes}m"

def extract_video_id(url: str) -> Optional[str]:
    patterns = [
        r"(?:v=|\/)([0-9A-Za-z_-]{11}).*",
        r"youtu\.be\/([0-9A-Za-z_-]{11})",
        r"youtube\.com\/embed\/([0-9A-Za-z_-]{11})",
        r"youtube\.com\/shorts\/([0-9A-Za-z_-]{11})"
    ]
    for pattern in patterns:
        match = re.search(pattern, url)
        if match:
            return match.group(1)
    return None

class YouTubeService:
    @staticmethod
    def inspect_url(url: str) -> Dict[str, Any]:
        """
        Extract playlist or video metadata using yt-dlp without downloading media.
        """
        ydl_opts = {
            'extract_flat': 'in_playlist',
            'skip_download': True,
            'quiet': True,
            'no_warnings': True,
            'ignoreerrors': True,
        }

        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            try:
                info = ydl.extract_info(url, download=False)
            except Exception as e:
                raise ValueError(f"Failed to inspect YouTube URL: {str(e)}")

        if not info:
            raise ValueError("No video or playlist information could be extracted.")

        is_playlist = 'entries' in info and info['entries'] is not None

        if is_playlist:
            raw_entries = list(info.get('entries') or [])
            valid_videos = []
            total_duration = 0
            order_idx = 1

            for entry in raw_entries:
                if not entry:
                    continue
                v_id = entry.get('id')
                if not v_id:
                    continue
                title = entry.get('title') or f"Video {order_idx}"
                duration = int(entry.get('duration') or 0)
                total_duration += duration
                thumb = entry.get('thumbnail') or f"https://img.youtube.com/vi/{v_id}/hqdefault.jpg"

                valid_videos.append({
                    "video_id": v_id,
                    "title": title,
                    "duration_seconds": duration,
                    "duration_formatted": format_duration(duration),
                    "order_index": order_idx,
                    "thumbnail_url": thumb,
                    "has_captions": True,
                    "caption_languages": ["en"]
                })
                order_idx += 1

            if not valid_videos:
                raise ValueError("No valid accessible videos found in playlist.")

            return {
                "url": url,
                "title": info.get('title') or "Untitled Playlist Course",
                "description": info.get('description') or "",
                "is_playlist": True,
                "channel_name": info.get('uploader') or info.get('channel') or "YouTube Creator",
                "thumbnail_url": valid_videos[0]["thumbnail_url"] if valid_videos else "",
                "total_videos": len(valid_videos),
                "total_duration_seconds": total_duration,
                "total_duration_formatted": format_duration(total_duration),
                "videos": valid_videos
            }
        else:
            # Single video
            v_id = info.get('id') or extract_video_id(url)
            duration = int(info.get('duration') or 0)
            thumb = info.get('thumbnail') or f"https://img.youtube.com/vi/{v_id}/hqdefault.jpg"

            video_item = {
                "video_id": v_id,
                "title": info.get('title') or "Untitled Video Course",
                "duration_seconds": duration,
                "duration_formatted": format_duration(duration),
                "order_index": 1,
                "thumbnail_url": thumb,
                "has_captions": True,
                "caption_languages": ["en"]
            }

            return {
                "url": url,
                "title": info.get('title') or "Untitled Video Course",
                "description": info.get('description') or "",
                "is_playlist": False,
                "channel_name": info.get('uploader') or info.get('channel') or "YouTube Creator",
                "thumbnail_url": thumb,
                "total_videos": 1,
                "total_duration_seconds": duration,
                "total_duration_formatted": format_duration(duration),
                "videos": [video_item]
            }

    @staticmethod
    def extract_transcript(video_id: str) -> Tuple[List[Dict[str, Any]], str, bool]:
        """
        Extract subtitles with exact start timestamps and duration.
        Returns (timed_snippets, language, is_whisper).
        """
        # Attempt 1: youtube-transcript-api
        try:
            transcript_list = YouTubeTranscriptApi.list_transcripts(video_id)
            transcript = None
            try:
                transcript = transcript_list.find_transcript(['en', 'en-US', 'en-GB'])
            except Exception:
                try:
                    transcript = transcript_list.find_generated_transcript(['en'])
                except Exception:
                    for t in transcript_list:
                        transcript = t
                        break

            if transcript:
                data = transcript.fetch()
                clean_snippets = []
                for item in data:
                    text = item.get('text', '').strip()
                    if text:
                        clean_snippets.append({
                            'start': float(item.get('start', 0.0)),
                            'duration': float(item.get('duration', 0.0)),
                            'text': text
                        })
                if clean_snippets:
                    return clean_snippets, transcript.language_code, False
        except Exception:
            pass

        # Attempt 2: yt-dlp json3 subtitle tracks (extracts native/auto captions)
        try:
            ydl_opts = {
                'skip_download': True,
                'writesubtitles': True,
                'writeautomaticsub': True,
                'quiet': True,
                'no_warnings': True,
            }
            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                info = ydl.extract_info(f"https://www.youtube.com/watch?v={video_id}", download=False)
                all_subs = info.get('subtitles') or {}
                auto_subs = info.get('automatic_captions') or {}

                # Look for English caption tracks
                en_key = next((k for k in all_subs if k.startswith('en')), None) or \
                         next((k for k in auto_subs if k.startswith('en')), None)

                chosen_source = all_subs.get(en_key) if en_key in all_subs else auto_subs.get(en_key)

                if chosen_source:
                    json3_track = next((f for f in chosen_source if f.get('ext') == 'json3'), None)
                    if json3_track and json3_track.get('url'):
                        req = urllib.request.Request(
                            json3_track['url'],
                            headers={'User-Agent': 'Mozilla/5.0'}
                        )
                        raw_data = json.loads(urllib.request.urlopen(req, timeout=10).read().decode('utf-8'))
                        snippets = []
                        for ev in raw_data.get('events', []):
                            start_s = float(ev.get('tStartMs', 0)) / 1000.0
                            dur_s = float(ev.get('dDurationMs', 2000)) / 1000.0
                            segs = ev.get('segs', [])
                            text = ''.join([s.get('utf8', '') for s in segs]).replace('\n', ' ').strip()
                            if text:
                                snippets.append({
                                    'start': start_s,
                                    'duration': dur_s,
                                    'text': text
                                })
                        if snippets:
                            return snippets, en_key or 'en', False
        except Exception:
            pass

        # If no transcript could be extracted
        return [], "none", False

    @staticmethod
    def chunk_transcript(snippets: List[Dict[str, Any]], target_chunk_words: int = 400) -> List[Dict[str, Any]]:
        """
        Groups timed transcript segments into continuous semantic chunks with start and end timestamps.
        """
        if not snippets:
            return []

        chunks = []
        current_words = []
        start_time = snippets[0]['start']
        end_time = start_time
        chunk_idx = 0

        for s in snippets:
            words = s['text'].split()
            current_words.extend(words)
            end_time = s['start'] + s.get('duration', 2.0)

            if len(current_words) >= target_chunk_words:
                chunks.append({
                    'chunk_index': chunk_idx,
                    'start_seconds': round(start_time, 2),
                    'end_seconds': round(end_time, 2),
                    'text': ' '.join(current_words)
                })
                chunk_idx += 1
                current_words = []
                start_time = end_time

        if current_words:
            chunks.append({
                'chunk_index': chunk_idx,
                'start_seconds': round(start_time, 2),
                'end_seconds': round(end_time, 2),
                'text': ' '.join(current_words)
            })

        return chunks
