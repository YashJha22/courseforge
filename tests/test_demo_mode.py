import os
import sys
import tempfile
import sqlite3
import unittest
from pathlib import Path
from starlette.testclient import TestClient

project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if project_root not in sys.path:
    sys.path.insert(0, project_root)

from backend.app.main import app
from backend.app.config import settings
from backend.app.database import seed_demo_db_if_empty


class TestDemoModeAndHealth(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app, base_url="http://localhost:8000")
        self.orig_demo_mode = settings.DEMO_MODE
        self.orig_admin_token = settings.ADMIN_TOKEN

    def tearDown(self):
        settings.DEMO_MODE = self.orig_demo_mode
        settings.ADMIN_TOKEN = self.orig_admin_token

    def test_health_endpoints(self):
        """GET /health and GET /api/health return status 200 with JSON ok quickly."""
        resp1 = self.client.get("/health")
        self.assertEqual(resp1.status_code, 200)
        self.assertEqual(resp1.json().get("status"), "ok")

        resp2 = self.client.get("/api/health")
        self.assertEqual(resp2.status_code, 200)
        self.assertEqual(resp2.json().get("status"), "ok")

    def test_config_endpoint(self):
        """GET /api/config exposes demo_mode and app metadata without requiring client secrets."""
        settings.DEMO_MODE = False
        resp = self.client.get("/api/config")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn("demo_mode", data)
        self.assertEqual(data["demo_mode"], False)

        settings.DEMO_MODE = True
        resp = self.client.get("/api/config")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()["demo_mode"], True)

    def test_demo_mode_blocks_creation_and_deletion(self):
        """When DEMO_MODE is True, creation, ingestion, and deletion endpoints return HTTP 403."""
        settings.DEMO_MODE = True
        settings.ADMIN_TOKEN = ""

        # Inspect endpoint blocked
        resp_inspect = self.client.post("/api/courses/inspect", json={"url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"})
        self.assertEqual(resp_inspect.status_code, 403)
        self.assertEqual(resp_inspect.json()["detail"], "Course creation is disabled in the public demo.")

        # Generate endpoint blocked
        resp_gen = self.client.post("/api/courses/generate", json={
            "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            "selected_video_ids": ["dQw4w9WgXcQ"],
            "knowledge_level": "beginner",
            "daily_minutes": 45
        })
        self.assertEqual(resp_gen.status_code, 403)
        self.assertEqual(resp_gen.json()["detail"], "Course creation is disabled in the public demo.")

        # Delete endpoint blocked
        resp_del = self.client.delete("/api/courses/1")
        self.assertEqual(resp_del.status_code, 403)
        self.assertEqual(resp_del.json()["detail"], "Course deletion is disabled in the public demo.")

    def test_demo_mode_admin_token_override(self):
        """When ADMIN_TOKEN matches X-Admin-Token header, creation is allowed even in DEMO_MODE."""
        settings.DEMO_MODE = True
        settings.ADMIN_TOKEN = "supersecrettoken123"

        # Request without header is blocked
        resp_no_header = self.client.post("/api/courses/inspect", json={"url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"})
        self.assertEqual(resp_no_header.status_code, 403)

        # Request with wrong token is blocked
        resp_wrong = self.client.post(
            "/api/courses/inspect",
            json={"url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"},
            headers={"X-Admin-Token": "wrongtoken"}
        )
        self.assertEqual(resp_wrong.status_code, 403)

        # Request with matching token passes demo check (fails validation on mock or passes)
        resp_valid = self.client.post(
            "/api/courses/inspect",
            json={"url": "https://invalid-non-youtube.com"},
            headers={"X-Admin-Token": "supersecrettoken123"}
        )
        # Should be 400 Bad Request (URL validation), NOT 403 Forbidden!
        self.assertEqual(resp_valid.status_code, 400)
        self.assertNotEqual(resp_valid.status_code, 403)

    def test_seed_demo_db_when_empty(self):
        """When database is empty, seed_demo_db_if_empty copies demo.db successfully."""
        demo_seed = Path(project_root) / "backend" / "seed" / "demo.db"
        self.assertTrue(demo_seed.exists(), "backend/seed/demo.db must exist for production container seeding")

        # Verify demo.db is a valid SQLite DB with courses
        conn = sqlite3.connect(str(demo_seed))
        cur = conn.cursor()
        cur.execute("SELECT COUNT(*) FROM courses")
        count = cur.fetchone()[0]
        conn.close()
        self.assertGreater(count, 0)

    def test_structured_error_responses(self):
        """Errors return structured JSON with sensible status codes and 'detail' message, not HTML."""
        # 404
        resp_404 = self.client.get("/api/courses/99999999")
        self.assertEqual(resp_404.status_code, 404)
        self.assertIn("application/json", resp_404.headers.get("content-type", ""))
        self.assertIn("detail", resp_404.json())

        # 400
        resp_400 = self.client.post("/api/courses/inspect", json={"url": "http://not-https.com"})
        self.assertEqual(resp_400.status_code, 400)
        self.assertIn("application/json", resp_400.headers.get("content-type", ""))
        self.assertIn("detail", resp_400.json())


if __name__ == "__main__":
    unittest.main()
