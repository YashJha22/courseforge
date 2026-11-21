import os
import sys
import unittest
from unittest.mock import patch, MagicMock

project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if project_root not in sys.path:
    sys.path.insert(0, project_root)

from backend.app.config import settings, DATA_DIR
from backend.app.services.youtube import (
    YouTubeService,
    get_ydl_base_opts,
    get_cookie_file_path,
    get_proxy_url,
    safe_fetch_oembed
)


class TestYouTubeResilience(unittest.TestCase):
    def test_ydl_base_opts_has_mobile_player_clients(self):
        """yt-dlp options must include android/ios clients to bypass datacenter IP bot challenges."""
        opts = get_ydl_base_opts()
        self.assertTrue(opts.get('skip_download'))
        extractor_args = opts.get('extractor_args', {}).get('youtube', {})
        clients = extractor_args.get('player_client', [])
        self.assertIn('android', clients)
        self.assertIn('ios', clients)
        self.assertIn('User-Agent', opts.get('http_headers', {}))

    def test_cookie_file_path_resolution_from_env_string(self):
        """YOUTUBE_COOKIES env string is safely persisted to DATA_DIR/cookies.txt."""
        orig_cookies = settings.YOUTUBE_COOKIES
        try:
            settings.YOUTUBE_COOKIES = "# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tTRUE\t2147483647\tTEST\t123"
            path = get_cookie_file_path()
            self.assertIsNotNone(path)
            self.assertTrue(os.path.exists(path))
            with open(path, "r", encoding="utf-8") as f:
                content = f.read()
            self.assertIn("TEST", content)
        finally:
            settings.YOUTUBE_COOKIES = orig_cookies

    def test_proxy_url_resolution(self):
        """YOUTUBE_PROXY is resolved and attached to extractor options."""
        orig_proxy = settings.YOUTUBE_PROXY
        try:
            settings.YOUTUBE_PROXY = "http://user:pass@127.0.0.1:8888"
            self.assertEqual(get_proxy_url(), "http://user:pass@127.0.0.1:8888")
            opts = get_ydl_base_opts()
            self.assertEqual(opts.get('proxy'), "http://user:pass@127.0.0.1:8888")
        finally:
            settings.YOUTUBE_PROXY = orig_proxy

    def test_oembed_fallback_on_bot_challenge(self):
        """When yt-dlp raises a bot challenge on inspect_url, oEmbed extracts video metadata safely."""
        import yt_dlp
        with patch.object(yt_dlp.YoutubeDL, "extract_info", side_effect=Exception("Sign in to confirm you're not a bot")):
            with patch("backend.app.services.youtube.safe_fetch_oembed") as mock_oembed:
                mock_oembed.return_value = {
                    "title": "Fallback Video Title",
                    "author_name": "Fallback Channel",
                    "thumbnail_url": "https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg"
                }
                res = YouTubeService.inspect_url("https://www.youtube.com/watch?v=dQw4w9WgXcQ")
                self.assertEqual(res["title"], "Fallback Video Title")
                self.assertEqual(res["channel_name"], "Fallback Channel")
                self.assertEqual(len(res["videos"]), 1)
                self.assertEqual(res["videos"][0]["video_id"], "dQw4w9WgXcQ")

    def test_extract_transcript_real_sample(self):
        """Real sample extraction using the enhanced pipeline extracts valid snippets."""
        snippets, lang, is_whisper = YouTubeService.extract_transcript("dQw4w9WgXcQ")
        self.assertFalse(is_whisper)
        self.assertGreater(len(snippets), 0)
        self.assertIn("start", snippets[0])
        self.assertIn("duration", snippets[0])
        self.assertIn("text", snippets[0])


if __name__ == "__main__":
    unittest.main()
