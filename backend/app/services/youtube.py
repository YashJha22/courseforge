import os
from pathlib import Path
import re
import json
import socket
import ipaddress
import urllib.parse
import urllib.request
import asyncio
from typing import Dict, List, Any, Optional, Tuple
import yt_dlp
from youtube_transcript_api import YouTubeTranscriptApi
from backend.app.config import settings, DATA_DIR

ALLOWED_YOUTUBE_HOSTS = {
    "youtube.com",
    "www.youtube.com",
    "m.youtube.com",
    "youtu.be",
    "music.youtube.com",
}

YOUTUBE_VIDEO_ID_REGEX = re.compile(r'^[a-zA-Z0-9_-]{11}$')
YOUTUBE_PLAYLIST_ID_REGEX = re.compile(r'^[a-zA-Z0-9_-]{1,100}$')

MAX_PLAYLIST_VIDEOS = 50
MAX_COURSE_DURATION_SECONDS = 86400  # 24 hours

class RestrictedRedirectHandler(urllib.request.HTTPRedirectHandler):
    """Prevents HTTP redirects from escaping to non-HTTPS, non-YouTube, or private IP destinations."""
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        parsed = urllib.parse.urlsplit(newurl)
        if parsed.scheme.lower() != "https":
            raise ValueError(f"Redirect to non-HTTPS scheme '{parsed.scheme}' blocked.")
        host = (parsed.hostname or "").lower()
        if not (host.endswith(".youtube.com") or host.endswith(".googlevideo.com") or host in ALLOWED_YOUTUBE_HOSTS):
            raise ValueError(f"Redirect to untrusted host '{host}' blocked.")
        for entry in socket.getaddrinfo(host, 443, proto=socket.IPPROTO_TCP):
            validate_ip_not_private(entry[4][0])
        return super().redirect_request(req, fp, code, msg, headers, newurl)

def safe_fetch_subtitle_json(track_url: str) -> Dict[str, Any]:
    """Safely fetch and parse subtitle JSON with scheme, host, IP and redirect validation."""
    parsed = urllib.parse.urlsplit(track_url)
    if parsed.scheme.lower() != "https":
        raise ValueError("Subtitle URL must use HTTPS scheme.")
    host = (parsed.hostname or "").lower()
    if not (host.endswith(".youtube.com") or host.endswith(".googlevideo.com") or host in ALLOWED_YOUTUBE_HOSTS):
        raise ValueError(f"Subtitle host '{host}' is not an authorized YouTube domain.")

    for entry in socket.getaddrinfo(host, 443, proto=socket.IPPROTO_TCP):
        validate_ip_not_private(entry[4][0])

    opener = urllib.request.build_opener(RestrictedRedirectHandler())
    req = urllib.request.Request(track_url, headers={'User-Agent': 'Mozilla/5.0 CourseForge/1.0'})
    with opener.open(req, timeout=10) as resp:
        return json.loads(resp.read().decode('utf-8'))

def get_cookie_file_path() -> Optional[str]:
    """
    Resolves YouTube cookies.txt file path if provided:
    1. If settings.YOUTUBE_COOKIES is populated as raw text in environment,
       safely write it to DATA_DIR / 'cookies.txt'.
    2. If settings.YOUTUBE_COOKIES_FILE is specified and exists, use it.
    3. If DATA_DIR / 'cookies.txt' exists, use it.
    4. If root 'cookies.txt' exists, use it.
    """
    if settings.YOUTUBE_COOKIES and settings.YOUTUBE_COOKIES.strip():
        cookie_path = DATA_DIR / "cookies.txt"
        try:
            with open(cookie_path, "w", encoding="utf-8") as f:
                f.write(settings.YOUTUBE_COOKIES.strip())
            os.chmod(cookie_path, 0o600)
            return str(cookie_path)
        except Exception:
            pass

    if settings.YOUTUBE_COOKIES_FILE and os.path.exists(settings.YOUTUBE_COOKIES_FILE):
        return settings.YOUTUBE_COOKIES_FILE

    default_data_cookies = DATA_DIR / "cookies.txt"
    if default_data_cookies.exists():
        return str(default_data_cookies)

    root_cookies = Path(__file__).resolve().parent.parent.parent.parent / "cookies.txt"
    if root_cookies.exists():
        return str(root_cookies)

    return None

def get_proxy_url() -> Optional[str]:
    """Resolves any configured proxy for YouTube scraping."""
    if settings.YOUTUBE_PROXY and settings.YOUTUBE_PROXY.strip():
        return settings.YOUTUBE_PROXY.strip()
    return os.environ.get("HTTPS_PROXY") or os.environ.get("HTTP_PROXY") or None

def get_ydl_base_opts() -> Dict[str, Any]:
    """
    Returns robust yt-dlp options configured with mobile client impersonation
    (android, ios, mweb) to bypass datacenter IP bot challenges.
    """
    cookie_file = get_cookie_file_path()
    proxy = get_proxy_url()

    opts: Dict[str, Any] = {
        'skip_download': True,
        'quiet': True,
        'no_warnings': True,
        'socket_timeout': 15,
        'extractor_args': {
            'youtube': {
                'player_client': ['android', 'ios', 'mweb', 'web'],
                'player_skip': ['webpage', 'configs', 'js'],
            }
        },
        'http_headers': {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Accept-Language': 'en-US,en;q=0.9',
        }
    }
    if cookie_file:
        opts['cookiefile'] = cookie_file
    if proxy:
        opts['proxy'] = proxy

    return opts

def safe_fetch_oembed(url: str) -> Optional[Dict[str, Any]]:
    """
    Safely queries YouTube's official public oEmbed API as a resilient fallback
    when yt-dlp encounters datacenter bot challenges.
    """
    oembed_url = f"https://www.youtube.com/oembed?url={urllib.parse.quote(url)}&format=json"
    req = urllib.request.Request(
        oembed_url,
        headers={'User-Agent': 'Mozilla/5.0 CourseForge/1.0 (Educational Assistant)'}
    )
    try:
        opener = urllib.request.build_opener(RestrictedRedirectHandler())
        with opener.open(req, timeout=10) as resp:
            return json.loads(resp.read().decode('utf-8'))
    except Exception:
        return None

def validate_ip_not_private(ip_str: str):
    """Ensure IP is not loopback, private, link-local, multicast, or reserved."""
    try:
        ip = ipaddress.ip_address(ip_str)
    except ValueError:
        raise ValueError(f"Invalid IP address representation: '{ip_str}'")

    if ip.is_loopback or ip.is_private or ip.is_link_local or ip.is_reserved or ip.is_multicast or ip.is_unspecified:
        raise ValueError(f"Access to private, loopback, or reserved IP address ({ip_str}) is prohibited.")

def validate_and_normalize_youtube_url(url: str) -> str:
    """
    Strict URL validation for SSRF mitigation:
    - Enforces HTTPS scheme.
    - Matches only permitted YouTube hostnames.
    - Prohibits embedded credentials/userinfo.
    - Prohibits non-standard ports.
    - Resolves DNS and blocks loopback, private (RFC 1918), link-local, and reserved IP ranges.
    - Enforces canonical path & parameter structures (/watch, /playlist, /shorts/, youtu.be).
    - Returns a canonical sanitized YouTube URL.
    """
    if not url or not isinstance(url, str):
        raise ValueError("URL must be a non-empty string.")

    url = url.strip()
    parsed = urllib.parse.urlsplit(url)

    if parsed.scheme.lower() != "https":
        raise ValueError(f"Invalid protocol '{parsed.scheme}'. Only HTTPS is permitted.")

    if parsed.username or parsed.password:
        raise ValueError("Embedded credentials in URL are prohibited.")

    if parsed.port not in (None, 443):
        raise ValueError(f"Custom port '{parsed.port}' is prohibited. Only standard HTTPS (port 443) is allowed.")

    hostname = (parsed.hostname or "").lower()
    if not hostname or hostname not in ALLOWED_YOUTUBE_HOSTS:
        raise ValueError(f"Disallowed host '{hostname}'. Only official YouTube domains are permitted.")

    # DNS Resolution and IP boundary check
    try:
        addrinfo = socket.getaddrinfo(hostname, 443, proto=socket.IPPROTO_TCP)
        if not addrinfo:
            raise ValueError(f"DNS resolution returned no addresses for {hostname}.")
        for entry in addrinfo:
            ip_str = entry[4][0]
            validate_ip_not_private(ip_str)
    except socket.gaierror as e:
        raise ValueError(f"DNS resolution failed for {hostname}: {str(e)}")

    path = parsed.path
    query = urllib.parse.parse_qs(parsed.query)

    if hostname == "youtu.be":
        video_id = path.lstrip("/").split("/")[0]
        if not YOUTUBE_VIDEO_ID_REGEX.match(video_id):
            raise ValueError(f"Invalid youtu.be video ID format: '{video_id}'.")
        return f"https://youtu.be/{video_id}"

    # For youtube.com domains
    if path == "/watch":
        v_ids = query.get("v")
        if not v_ids or not YOUTUBE_VIDEO_ID_REGEX.match(v_ids[0]):
            raise ValueError("Missing or invalid 'v' video ID parameter for YouTube watch URL.")
        clean_url = f"https://www.youtube.com/watch?v={v_ids[0]}"
        if "list" in query and YOUTUBE_PLAYLIST_ID_REGEX.match(query["list"][0]):
            clean_url += f"&list={query['list'][0]}"
        return clean_url
    elif path == "/playlist":
        lists = query.get("list")
        if not lists or not YOUTUBE_PLAYLIST_ID_REGEX.match(lists[0]):
            raise ValueError("Missing or invalid 'list' playlist ID parameter for YouTube playlist URL.")
        return f"https://www.youtube.com/playlist?list={lists[0]}"
    elif path.startswith("/shorts/"):
        video_id = path[len("/shorts/"):].split("/")[0]
        if not YOUTUBE_VIDEO_ID_REGEX.match(video_id):
            raise ValueError(f"Invalid YouTube shorts video ID: '{video_id}'.")
        return f"https://www.youtube.com/shorts/{video_id}"
    elif path.startswith("/embed/"):
        video_id = path[len("/embed/"):].split("/")[0]
        if not YOUTUBE_VIDEO_ID_REGEX.match(video_id):
            raise ValueError(f"Invalid YouTube embed video ID: '{video_id}'.")
        return f"https://www.youtube.com/embed/{video_id}"
    else:
        raise ValueError(f"Unsupported YouTube path '{path}'. Only /watch, /playlist, /shorts/, and youtu.be links are supported.")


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

def parse_timestamp_to_seconds(ts_str: str) -> float:
    """Parses 'MM:SS' or 'HH:MM:SS' strings into total seconds."""
    parts = [float(p) for p in ts_str.strip().split(':')]
    if len(parts) == 3:
        return parts[0] * 3600.0 + parts[1] * 60.0 + parts[2]
    elif len(parts) == 2:
        return parts[0] * 60.0 + parts[1]
    return float(parts[0])

def extract_chapters_from_description(description: str, total_duration: float) -> List[Dict[str, Any]]:
    """
    Extract timestamped chapter markings from video descriptions (e.g. '02:15 Setting up environment').
    """
    if not description or total_duration <= 0:
        return []

    pattern = re.compile(
        r'(?:^|\n)\s*(?:\[|\()?((?:\d{1,2}:)?\d{1,2}:\d{2})(?:\]|\))?\s*[-–—:]?\s*([^\n\r]+)',
        re.MULTILINE
    )
    matches = pattern.findall(description)
    if not matches:
        return []

    parsed = []
    for ts_str, raw_title in matches:
        title = re.sub(r'https?://\S+', '', raw_title).strip()
        title = re.sub(r'[\s\-–—:]+$', '', title).strip()
        if not title:
            title = f"Section at {ts_str}"
        try:
            sec = parse_timestamp_to_seconds(ts_str)
            if 0.0 <= sec < total_duration:
                parsed.append((sec, title))
        except Exception:
            continue

    if not parsed:
        return []

    parsed.sort(key=lambda x: x[0])

    # Ensure chapter 0 starts at 0.0 if first is close to 0
    if parsed[0][0] > 0 and parsed[0][0] <= 60.0:
        parsed[0] = (0.0, parsed[0][1])
    elif parsed[0][0] > 60.0:
        parsed.insert(0, (0.0, "Introduction & Overview"))

    chapters = []
    for i in range(len(parsed)):
        start = parsed[i][0]
        end = parsed[i+1][0] if i + 1 < len(parsed) else float(total_duration)
        if end > start:
            chapters.append({
                "title": parsed[i][1],
                "start_seconds": round(start, 2),
                "end_seconds": round(end, 2)
            })
    return chapters

def clean_course_description(raw: Optional[str], fallback_title: str = "") -> str:
    """
    Cleans raw video/playlist descriptions:
    - Strips raw URLs and link dumps
    - Strips promotional/social/sponsor text and affiliate links
    - Strips timestamps and chapter listings
    - Strips hashtags and leading emoji clutter
    - Extracts substantive course introduction sentences
    """
    if not raw or not raw.strip():
        return f"A structured learning course based on {fallback_title}." if fallback_title else ""

    paragraphs = [p.strip() for p in raw.split('\n\n') if p.strip()]
    cleaned_paras = []

    promo_triggers = [
        'sponsor', 'patreon', 'subscribe', 'follow me', 'follow us', 'connect with',
        'social media', 'discord', 'telegram', 'newsletter', 'merch', 'discount code',
        'coupon', 'affiliate', 'mentorship', 'video resources', 'timestamps', 'chapters',
        'code in this video', 'github.com', 'tinyurl.com', 'bit.ly', 'hashtags',
        'check it out here', 'learn more here', 'resources', 'docs'
    ]

    timestamp_pattern = re.compile(r'^\s*(?:\d{1,2}:)?\d{1,2}:\d{2}\b')
    url_pattern = re.compile(r'https?://\S+|www\.\S+')
    emoji_prefix_pattern = re.compile(r'^[\U00010000-\U0010ffff\u2600-\u27bf\u2300-\u23ff\s]+')

    for para in paragraphs:
        lines = [line.strip() for line in para.split('\n') if line.strip()]
        valid_lines = []
        for line in lines:
            line_clean = emoji_prefix_pattern.sub('', line).strip()
            if not line_clean:
                continue
            if timestamp_pattern.match(line_clean):
                continue
            if line_clean.startswith('#'):
                continue
            if url_pattern.search(line_clean):
                residual = url_pattern.sub('', line_clean).strip().rstrip(':-–— ')
                if len(residual) < 15 or len(residual.split()) <= 3:
                    continue
            lower_line = line_clean.lower()
            if any(trigger in lower_line for trigger in promo_triggers):
                continue
            line_without_urls = url_pattern.sub('', line_clean).strip()
            line_without_urls = re.sub(r'[\s\-:–—]+$', '', line_without_urls).strip()
            if len(line_without_urls) > 15:
                valid_lines.append(line_without_urls)

        if valid_lines:
            cleaned_para = ' '.join(valid_lines)
            cleaned_para = re.sub(r'\s+', ' ', cleaned_para).strip()
            if len(cleaned_para) > 30:
                cleaned_paras.append(cleaned_para)

    if cleaned_paras:
        return '\n\n'.join(cleaned_paras)
    return f"A structured learning course based on {fallback_title}." if fallback_title else ""


class YouTubeService:
    @staticmethod
    def inspect_url(url: str) -> Dict[str, Any]:
        """
        Extract playlist or video metadata using yt-dlp without downloading media.
        Enforces strict SSRF validation, allowed YouTube extractors only, and size limits.
        Falls back to Google oEmbed if datacenter IP bot challenges occur.
        """
        clean_url = validate_and_normalize_youtube_url(url)
        is_playlist_url = "/playlist" in clean_url or "list=" in clean_url

        ydl_opts = get_ydl_base_opts()
        ydl_opts.update({
            'allowed_extractors': ['youtube', 'youtube:playlist', 'youtube:tab'],
            'extract_flat': 'in_playlist',
            'playlistend': MAX_PLAYLIST_VIDEOS,
        })

        info = None
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            try:
                info = ydl.extract_info(clean_url, download=False)
            except Exception as e:
                err_msg = str(e)
                # Resilient fallback: If single video inspection is blocked on cloud IP
                if not is_playlist_url:
                    oembed_data = safe_fetch_oembed(clean_url)
                    if oembed_data:
                        v_id = extract_video_id(clean_url)
                        if v_id:
                            return {
                                "url": clean_url,
                                "title": oembed_data.get('title') or "Untitled Video Course",
                                "description": f"Course based on {oembed_data.get('title') or 'video'}.",
                                "is_playlist": False,
                                "channel_name": oembed_data.get('author_name') or "YouTube Creator",
                                "thumbnail_url": oembed_data.get('thumbnail_url') or f"https://img.youtube.com/vi/{v_id}/hqdefault.jpg",
                                "total_videos": 1,
                                "total_duration_seconds": 600,
                                "total_duration_formatted": "10m",
                                "videos": [{
                                    "video_id": v_id,
                                    "title": oembed_data.get('title') or "Untitled Video Course",
                                    "duration_seconds": 600,
                                    "duration_formatted": "10m",
                                    "order_index": 1,
                                    "thumbnail_url": oembed_data.get('thumbnail_url') or f"https://img.youtube.com/vi/{v_id}/hqdefault.jpg",
                                    "has_captions": True,
                                    "caption_languages": ["en"],
                                    "chapters": []
                                }]
                            }
                raise ValueError(f"Failed to inspect YouTube URL: {err_msg}")

        if not info:
            raise ValueError("No video or playlist information could be extracted.")

        is_playlist = 'entries' in info and info['entries'] is not None

        if is_playlist:
            raw_entries = list(info.get('entries') or [])[:MAX_PLAYLIST_VIDEOS]
            valid_videos = []
            total_duration = 0
            order_idx = 1

            for entry in raw_entries:
                if not entry:
                    continue
                v_id = entry.get('id')
                if not v_id or not YOUTUBE_VIDEO_ID_REGEX.match(v_id):
                    continue
                title = entry.get('title') or f"Video {order_idx}"
                duration = int(entry.get('duration') or 0)
                total_duration += duration
                thumb = entry.get('thumbnail') or f"https://img.youtube.com/vi/{v_id}/hqdefault.jpg"

                raw_entry_ch = entry.get('chapters') or []
                chapters = [
                    {
                        "title": ch.get("title") or f"Part {c_idx+1}",
                        "start_seconds": round(float(ch.get("start_time", 0.0)), 2),
                        "end_seconds": round(float(ch.get("end_time", duration)), 2)
                    }
                    for c_idx, ch in enumerate(raw_entry_ch)
                    if float(ch.get("end_time", duration)) > float(ch.get("start_time", 0.0))
                ]
                if not chapters and entry.get('description'):
                    chapters = extract_chapters_from_description(entry.get('description', ''), duration)

                valid_videos.append({
                    "video_id": v_id,
                    "title": title,
                    "duration_seconds": duration,
                    "duration_formatted": format_duration(duration),
                    "order_index": order_idx,
                    "thumbnail_url": thumb,
                    "has_captions": True,
                    "caption_languages": ["en"],
                    "chapters": chapters
                })
                order_idx += 1

            if not valid_videos:
                raise ValueError("No valid accessible videos found in playlist.")

            if total_duration > MAX_COURSE_DURATION_SECONDS:
                raise ValueError(f"Course duration ({total_duration // 3600} hours) exceeds maximum allowed limit of {MAX_COURSE_DURATION_SECONDS // 3600} hours.")

            return {
                "url": clean_url,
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
            v_id = info.get('id') or extract_video_id(clean_url)
            if not v_id or not YOUTUBE_VIDEO_ID_REGEX.match(v_id):
                raise ValueError(f"Could not extract a valid YouTube video ID from {clean_url}.")
            duration = int(info.get('duration') or 0)
            if duration > MAX_COURSE_DURATION_SECONDS:
                raise ValueError(f"Video duration ({duration // 3600} hours) exceeds maximum allowed limit of {MAX_COURSE_DURATION_SECONDS // 3600} hours.")
            thumb = info.get('thumbnail') or f"https://img.youtube.com/vi/{v_id}/hqdefault.jpg"

            raw_ch = info.get('chapters') or []
            chapters = [
                {
                    "title": ch.get("title") or f"Chapter {c_idx+1}",
                    "start_seconds": round(float(ch.get("start_time", 0.0)), 2),
                    "end_seconds": round(float(ch.get("end_time", duration)), 2)
                }
                for c_idx, ch in enumerate(raw_ch)
                if float(ch.get("end_time", duration)) > float(ch.get("start_time", 0.0))
            ]
            if not chapters and info.get('description'):
                chapters = extract_chapters_from_description(info.get('description', ''), duration)

            video_item = {
                "video_id": v_id,
                "title": info.get('title') or "Untitled Video Course",
                "duration_seconds": duration,
                "duration_formatted": format_duration(duration),
                "order_index": 1,
                "thumbnail_url": thumb,
                "has_captions": True,
                "caption_languages": ["en"],
                "chapters": chapters
            }

            return {
                "url": clean_url,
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
        Extract subtitles with exact start timestamps and duration using a multi-tiered
        resilient pipeline that circumvents datacenter IP blocking.
        Returns (timed_snippets, language, is_whisper).
        """
        if not video_id or not YOUTUBE_VIDEO_ID_REGEX.match(video_id):
            raise ValueError(f"Invalid video_id format '{video_id}' for transcript extraction.")

        cookie_file = get_cookie_file_path()
        proxy = get_proxy_url()

        # -------------------------------------------------------------
        # Attempt 1: youtube-transcript-api with requests.Session and browser headers
        # -------------------------------------------------------------
        try:
            import requests
            session = requests.Session()
            session.headers.update({
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
                'Accept-Language': 'en-US,en;q=0.9',
            })
            if proxy:
                session.proxies = {'http': proxy, 'https': proxy}
            if cookie_file and os.path.exists(cookie_file):
                try:
                    import http.cookiejar
                    jar = http.cookiejar.MozillaCookieJar(cookie_file)
                    jar.load(ignore_discard=True, ignore_expires=True)
                    session.cookies.update(jar)
                except Exception:
                    pass

            api = YouTubeTranscriptApi(http_client=session)
            transcript_list = None
            if hasattr(api, 'list'):
                transcript_list = api.list(video_id)
            elif hasattr(YouTubeTranscriptApi, 'list_transcripts'):
                transcript_list = YouTubeTranscriptApi.list_transcripts(video_id)

            if transcript_list:
                transcript = None
                try:
                    transcript = transcript_list.find_transcript(['en', 'en-US', 'en-GB'])
                except Exception:
                    pass

                if not transcript:
                    try:
                        transcript = transcript_list.find_generated_transcript(['en', 'en-US', 'en-GB'])
                    except Exception:
                        pass

                if not transcript:
                    for t in transcript_list:
                        if getattr(t, 'is_translatable', False):
                            try:
                                transcript = t.translate('en')
                                break
                            except Exception:
                                pass

                if not transcript:
                    for t in transcript_list:
                        transcript = t
                        break

                if transcript:
                    data = transcript.fetch()
                    clean_snippets = []
                    for item in data:
                        text = getattr(item, 'text', None) if not isinstance(item, dict) else item.get('text', '')
                        start = getattr(item, 'start', None) if not isinstance(item, dict) else item.get('start', 0.0)
                        dur = getattr(item, 'duration', None) if not isinstance(item, dict) else item.get('duration', 0.0)
                        if text and text.strip():
                            clean_snippets.append({
                                'start': float(start or 0.0),
                                'duration': float(dur or 0.0),
                                'text': text.strip()
                            })
                    if clean_snippets:
                        lang_code = getattr(transcript, 'language_code', 'en')
                        return clean_snippets, lang_code, False
        except Exception:
            pass

        # -------------------------------------------------------------
        # Attempt 2: yt-dlp with mobile client impersonation (Android/iOS)
        # -------------------------------------------------------------
        try:
            ydl_opts = get_ydl_base_opts()
            ydl_opts.update({
                'writesubtitles': True,
                'writeautomaticsub': True,
            })
            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                info = ydl.extract_info(f"https://www.youtube.com/watch?v={video_id}", download=False)
                all_subs = info.get('subtitles') or {}
                auto_subs = info.get('automatic_captions') or {}

                en_key = next((k for k in all_subs if k.startswith('en')), None) or \
                         next((k for k in auto_subs if k.startswith('en')), None) or \
                         (list(all_subs.keys())[0] if all_subs else None) or \
                         (list(auto_subs.keys())[0] if auto_subs else None)

                chosen_source = all_subs.get(en_key) if en_key in all_subs else auto_subs.get(en_key)

                if chosen_source:
                    track = next((f for f in chosen_source if f.get('ext') == 'json3'), None) or \
                            next((f for f in chosen_source if f.get('ext') == 'srv3'), None) or \
                            chosen_source[0]

                    if track and track.get('url'):
                        raw_data = safe_fetch_subtitle_json(track['url'])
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
