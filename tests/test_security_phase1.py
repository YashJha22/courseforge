import os
import sys
import tempfile
import sqlite3
import urllib.request
import urllib.error
import json
import unittest

BASE_URL = os.environ.get("COURSEFORGE_TEST_URL", "http://127.0.0.1:8000")

class TestSecurityPhase1(unittest.TestCase):

    # -------------------------------------------------------------------------
    # 1. SEC-CF-001: CORS Tests
    # -------------------------------------------------------------------------
    def test_cors_allowed_origin_get(self):
        """Allowed origin (localhost:5173) must receive allow-origin and credentials=false."""
        req = urllib.request.Request(
            f"{BASE_URL}/api/courses",
            headers={"Origin": "http://localhost:5173"}
        )
        with urllib.request.urlopen(req) as resp:
            headers = dict(resp.headers)
            self.assertEqual(headers.get("access-control-allow-origin"), "http://localhost:5173")
            self.assertNotEqual(headers.get("access-control-allow-credentials"), "true")

    def test_cors_malicious_origin_get(self):
        """Untrusted origin must NOT receive access-control-allow-origin header on GET."""
        req = urllib.request.Request(
            f"{BASE_URL}/api/courses",
            headers={"Origin": "http://malicious-site.example.com"}
        )
        with urllib.request.urlopen(req) as resp:
            headers = dict(resp.headers)
            self.assertNotIn("access-control-allow-origin", headers)

    def test_cors_malicious_origin_options_preflight(self):
        """Untrusted preflight OPTIONS request must be rejected with 400 Bad Request."""
        req = urllib.request.Request(
            f"{BASE_URL}/api/courses/1",
            headers={
                "Origin": "http://malicious-site.example.com",
                "Access-Control-Request-Method": "DELETE"
            },
            method="OPTIONS"
        )
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            urllib.request.urlopen(req)
        self.assertEqual(ctx.exception.code, 400)
        self.assertNotIn("access-control-allow-origin", dict(ctx.exception.headers))

    def test_cors_allowed_origin_options_preflight(self):
        """Allowed preflight OPTIONS from 127.0.0.1:5173 must return allow-origin header."""
        req = urllib.request.Request(
            f"{BASE_URL}/api/courses/1",
            headers={
                "Origin": "http://127.0.0.1:5173",
                "Access-Control-Request-Method": "DELETE"
            },
            method="OPTIONS"
        )
        with urllib.request.urlopen(req) as resp:
            headers = dict(resp.headers)
            self.assertEqual(headers.get("access-control-allow-origin"), "http://127.0.0.1:5173")
            self.assertIn("DELETE", headers.get("access-control-allow-methods", ""))

    # -------------------------------------------------------------------------
    # 2. SEC-CF-002: SSRF & URL Validation Tests
    # -------------------------------------------------------------------------
    def test_ssrf_rejects_localhost_in_inspect(self):
        """Inspecting localhost or internal port must return HTTP 400."""
        req = urllib.request.Request(
            f"{BASE_URL}/api/courses/inspect",
            data=json.dumps({"url": "http://127.0.0.1:8000/api/health"}).encode(),
            headers={"Content-Type": "application/json"},
            method="POST"
        )
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            urllib.request.urlopen(req)
        self.assertEqual(ctx.exception.code, 400)

    def test_ssrf_rejects_untrusted_domain_in_inspect(self):
        """Inspecting non-YouTube domain must return HTTP 400."""
        req = urllib.request.Request(
            f"{BASE_URL}/api/courses/inspect",
            data=json.dumps({"url": "https://attacker.example.com/watch?v=SR5NYCdzKkc"}).encode(),
            headers={"Content-Type": "application/json"},
            method="POST"
        )
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            urllib.request.urlopen(req)
        self.assertEqual(ctx.exception.code, 400)

    def test_ssrf_rejects_non_https_scheme(self):
        """Inspecting http:// scheme YouTube URL must return HTTP 400."""
        req = urllib.request.Request(
            f"{BASE_URL}/api/courses/inspect",
            data=json.dumps({"url": "http://www.youtube.com/watch?v=SR5NYCdzKkc"}).encode(),
            headers={"Content-Type": "application/json"},
            method="POST"
        )
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            urllib.request.urlopen(req)
        self.assertEqual(ctx.exception.code, 400)

    def test_ssrf_rejects_malicious_paths(self):
        """Inspecting non-whitelisted paths (e.g. /redirect) must return HTTP 400."""
        req = urllib.request.Request(
            f"{BASE_URL}/api/courses/inspect",
            data=json.dumps({"url": "https://www.youtube.com/redirect?q=http://127.0.0.1"}).encode(),
            headers={"Content-Type": "application/json"},
            method="POST"
        )
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            urllib.request.urlopen(req)
        self.assertEqual(ctx.exception.code, 400)

    # -------------------------------------------------------------------------
    # 3. SEC-CF-003: Database Restore Tests
    # -------------------------------------------------------------------------
    def test_restore_rejects_non_sqlite_extension(self):
        """Uploading file with invalid extension must return 400."""
        boundary = "----WebKitFormBoundary7MA4YWxkTrZu0gW"
        body = (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="file"; filename="test.txt"\r\n'
            f"Content-Type: text/plain\r\n\r\n"
            f"Not a database\r\n"
            f"--{boundary}--\r\n"
        ).encode()
        req = urllib.request.Request(
            f"{BASE_URL}/api/settings/restore",
            data=body,
            headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
            method="POST"
        )
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            urllib.request.urlopen(req)
        self.assertEqual(ctx.exception.code, 400)

    def test_restore_rejects_missing_magic_header(self):
        """Uploading text file named fake.db must fail SQLite3 magic header check."""
        boundary = "----WebKitFormBoundary7MA4YWxkTrZu0gW"
        fake_content = ("This is just plain text, not a sqlite database at all!\n" * 5).encode()
        body = (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="file"; filename="fake.db"\r\n'
            f"Content-Type: application/octet-stream\r\n\r\n"
        ).encode() + fake_content + f"\r\n--{boundary}--\r\n".encode()
        req = urllib.request.Request(
            f"{BASE_URL}/api/settings/restore",
            data=body,
            headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
            method="POST"
        )
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            urllib.request.urlopen(req)
        self.assertEqual(ctx.exception.code, 400)
        self.assertIn("magic header", ctx.exception.read().decode().lower())

    def test_restore_rejects_arbitrary_sqlite_without_core_tables(self):
        """Uploading arbitrary SQLite database lacking courses/lessons/modules must be rejected."""
        with tempfile.NamedTemporaryFile(suffix=".sqlite", delete=False) as tf:
            temp_db_path = tf.name

        try:
            conn = sqlite3.connect(temp_db_path)
            conn.execute("CREATE TABLE random_notes (id INTEGER PRIMARY KEY, note TEXT);")
            conn.commit()
            conn.close()

            with open(temp_db_path, "rb") as f:
                content = f.read()

            boundary = "----WebKitFormBoundary7MA4YWxkTrZu0gW"
            body = (
                f"--{boundary}\r\n"
                f'Content-Disposition: form-data; name="file"; filename="random.sqlite"\r\n'
                f"Content-Type: application/octet-stream\r\n\r\n"
            ).encode() + content + f"\r\n--{boundary}--\r\n".encode()

            req = urllib.request.Request(
                f"{BASE_URL}/api/settings/restore",
                data=body,
                headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
                method="POST"
            )
            with self.assertRaises(urllib.error.HTTPError) as ctx:
                urllib.request.urlopen(req)
            self.assertEqual(ctx.exception.code, 400)
            self.assertIn("missing required tables", ctx.exception.read().decode().lower())
        finally:
            if os.path.exists(temp_db_path):
                os.remove(temp_db_path)

    # -------------------------------------------------------------------------
    # 4. SEC-CF-004: Settings & API Key Redirection Tests
    # -------------------------------------------------------------------------
    def test_settings_rejects_malicious_api_base(self):
        """Setting openai_api_base to untrusted plain HTTP or private IP must be rejected."""
        bad_urls = [
            "http://attacker.com/v1",
            "https://192.168.1.1/v1",
            "https://169.254.169.254/v1",
            "file:///etc/passwd"
        ]
        for bad_url in bad_urls:
            req = urllib.request.Request(
                f"{BASE_URL}/api/settings",
                data=json.dumps({"openai_api_base": bad_url}).encode(),
                headers={"Content-Type": "application/json"},
                method="POST"
            )
            with self.assertRaises(urllib.error.HTTPError) as ctx:
                urllib.request.urlopen(req)
            self.assertEqual(ctx.exception.code, 400, f"Failed to reject bad base URL: {bad_url}")

    def test_settings_never_exposes_raw_api_key(self):
        """GET /api/settings must return has_openai_key boolean and never raw API key."""
        req = urllib.request.Request(f"{BASE_URL}/api/settings")
        with urllib.request.urlopen(req) as resp:
            data = json.loads(resp.read().decode())
            self.assertIn("has_openai_key", data)
            self.assertNotIn("openai_api_key", data)
            self.assertIsInstance(data["has_openai_key"], bool)

if __name__ == "__main__":
    unittest.main()
