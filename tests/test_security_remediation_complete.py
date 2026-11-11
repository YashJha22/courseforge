import os
import sys
import time
import glob
import json
import sqlite3
import threading
import urllib.request
import urllib.error
import unittest
from pathlib import Path

BASE_URL = os.environ.get("COURSEFORGE_TEST_URL", "http://127.0.0.1:8000")

class TestSecurityRemediationComplete(unittest.TestCase):

    # -------------------------------------------------------------------------
    # SEC-CF-001: CORS Verification
    # -------------------------------------------------------------------------
    def test_cors_allowed_origin(self):
        """Allowed origin receives access-control-allow-origin and credentials=false."""
        req = urllib.request.Request(
            f"{BASE_URL}/api/courses",
            headers={"Origin": "http://localhost:5173"}
        )
        with urllib.request.urlopen(req) as resp:
            headers = dict(resp.headers)
            self.assertEqual(headers.get("access-control-allow-origin"), "http://localhost:5173")
            self.assertNotEqual(headers.get("access-control-allow-credentials"), "true")

    def test_cors_disallowed_origin_read_blocked(self):
        """Disallowed origin does NOT receive access-control-allow-origin on GET."""
        req = urllib.request.Request(
            f"{BASE_URL}/api/courses",
            headers={"Origin": "http://evil-attacker.com"}
        )
        with urllib.request.urlopen(req) as resp:
            headers = dict(resp.headers)
            self.assertNotIn("access-control-allow-origin", headers)

    # -------------------------------------------------------------------------
    # SEC-CF-012: Host Header Injection & DNS Rebinding Verification
    # -------------------------------------------------------------------------
    def test_trusted_host_allows_localhost(self):
        """Standard localhost and 127.0.0.1 Host headers return HTTP 200."""
        req = urllib.request.Request(
            f"{BASE_URL}/api/health",
            headers={"Host": "127.0.0.1:8000"}
        )
        with urllib.request.urlopen(req) as resp:
            self.assertEqual(resp.status, 200)

    def test_trusted_host_rejects_untrusted_host_header(self):
        """Malicious or DNS-rebound Host headers return HTTP 400 Bad Request."""
        req = urllib.request.Request(
            f"{BASE_URL}/api/health",
            headers={"Host": "evil-rebinding-domain.com"}
        )
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            urllib.request.urlopen(req)
        self.assertEqual(ctx.exception.code, 400)
        self.assertIn("Invalid host", ctx.exception.read().decode())

    # -------------------------------------------------------------------------
    # SEC-CF-013: Cross-Origin Simple Request & CSRF Verification
    # -------------------------------------------------------------------------
    def test_mutating_request_rejected_for_untrusted_origin(self):
        """Cross-origin POST request from untrusted origin returns HTTP 403 Forbidden."""
        req = urllib.request.Request(
            f"{BASE_URL}/api/courses/generate",
            data=json.dumps({"url": "https://www.youtube.com/watch?v=SR5NYCdzKkc"}).encode(),
            headers={
                "Origin": "http://malicious-website.com",
                "Content-Type": "application/json"
            },
            method="POST"
        )
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            urllib.request.urlopen(req)
        self.assertEqual(ctx.exception.code, 403)
        self.assertIn("forbidden", ctx.exception.read().decode().lower())

    def test_mutating_request_allowed_for_trusted_origin(self):
        """Mutating request from trusted origin is permitted."""
        req = urllib.request.Request(
            f"{BASE_URL}/api/courses/inspect",
            data=json.dumps({"url": "https://www.youtube.com/watch?v=SR5NYCdzKkc"}).encode(),
            headers={
                "Origin": "http://localhost:5173",
                "Content-Type": "application/json"
            },
            method="POST"
        )
        with urllib.request.urlopen(req) as resp:
            self.assertEqual(resp.status, 200)

    # -------------------------------------------------------------------------
    # SEC-CF-010: Security Headers & CSP Verification
    # -------------------------------------------------------------------------
    def test_security_headers_present(self):
        """Responses must include CSP, nosniff, SAMEORIGIN, and Referrer-Policy."""
        req = urllib.request.Request(f"{BASE_URL}/api/health")
        with urllib.request.urlopen(req) as resp:
            headers = dict(resp.headers)
            self.assertIn("content-security-policy", headers)
            self.assertIn("default-src 'self'", headers["content-security-policy"])
            self.assertEqual(headers.get("x-content-type-options"), "nosniff")
            self.assertEqual(headers.get("x-frame-options"), "SAMEORIGIN")
            self.assertEqual(headers.get("referrer-policy"), "strict-origin-when-cross-origin")

    # -------------------------------------------------------------------------
    # SEC-CF-002: SSRF & URL Validation
    # -------------------------------------------------------------------------
    def test_ssrf_rejects_private_and_loopback_ips(self):
        """SSRF protection blocks cloud metadata, loopback, and private IPs."""
        from backend.app.services.youtube import validate_and_normalize_youtube_url, validate_ip_not_private
        with self.assertRaises(ValueError):
            validate_ip_not_private("127.0.0.1")
        with self.assertRaises(ValueError):
            validate_ip_not_private("169.254.169.254")
        with self.assertRaises(ValueError):
            validate_ip_not_private("10.0.0.1")
        with self.assertRaises(ValueError):
            validate_and_normalize_youtube_url("http://127.0.0.1:8000")
        with self.assertRaises(ValueError):
            validate_and_normalize_youtube_url("https://attacker.com/watch?v=12345678901")

    # -------------------------------------------------------------------------
    # SEC-CF-004: API Key Protection
    # -------------------------------------------------------------------------
    def test_settings_never_leaks_api_key(self):
        """GET /api/settings response must redact raw API key."""
        req = urllib.request.Request(f"{BASE_URL}/api/settings")
        with urllib.request.urlopen(req) as resp:
            data = json.loads(resp.read().decode())
            self.assertNotIn("openai_api_key", data)
            self.assertIn("has_openai_key", data)

    # -------------------------------------------------------------------------
    # SEC-CF-006 & SEC-CF-007: Database Permissions & Backup Retention
    # -------------------------------------------------------------------------
    def test_database_and_backup_permissions_and_retention(self):
        """Database and backup files must be 0600 and directories 0700 with <= 5 retention."""
        from backend.app.config import DATA_DIR, BACKUPS_DIR
        db_file = DATA_DIR / "courseforge.db"
        if db_file.exists():
            db_mode = oct(os.stat(db_file).st_mode & 0o777)
            self.assertEqual(db_mode, "0o600")

        data_mode = oct(os.stat(DATA_DIR).st_mode & 0o777)
        self.assertEqual(data_mode, "0o700")

        # Verify retention limit on backups
        backups = list(BACKUPS_DIR.glob("courseforge_backup_*.sqlite"))
        self.assertLessEqual(len(backups), 5)
        for b in backups:
            self.assertEqual(oct(os.stat(b).st_mode & 0o777), "0o600")

    # -------------------------------------------------------------------------
    # SEC-CF-014: SQLite Concurrency & Pragmas
    # -------------------------------------------------------------------------
    def test_sqlite_pragmas_wal_foreign_keys(self):
        """SQLite must have WAL mode, busy_timeout=10000, and foreign_keys=1."""
        from backend.app.database import engine
        from sqlalchemy import text
        with engine.connect() as conn:
            fk = conn.execute(text("PRAGMA foreign_keys;")).scalar()
            jm = conn.execute(text("PRAGMA journal_mode;")).scalar()
            bt = conn.execute(text("PRAGMA busy_timeout;")).scalar()
            self.assertEqual(fk, 1)
            self.assertEqual(jm.lower(), "wal")
            self.assertEqual(bt, 10000)

    # -------------------------------------------------------------------------
    # PHASE 2: Lesson Generation Integrity & No Fabricated Data
    # -------------------------------------------------------------------------
    def test_zero_fabricated_content_in_database(self):
        """Database must contain zero dummy console.log or fake MCQ options."""
        from backend.app.database import SessionLocal
        from backend.app.models.models import LessonNote, Question
        db = SessionLocal()
        try:
            notes = [n for n in db.query(LessonNote).all() if "console.log" in str(n.examples_json)]
            questions = [q for q in db.query(Question).all() if "Irrelevant concept" in str(q.options_json)]
            self.assertEqual(len(notes), 0, "Found fabricated console.log in notes!")
            self.assertEqual(len(questions), 0, "Found fabricated MCQ distractors in questions!")
        finally:
            db.close()

if __name__ == "__main__":
    unittest.main()
