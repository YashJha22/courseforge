import os
import sys
import unittest
from starlette.testclient import TestClient

project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if project_root not in sys.path:
    sys.path.insert(0, project_root)

from backend.app.main import app
from backend.app.config import settings


class TestSEOEndpoints(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app, base_url="http://localhost:8000")

    def test_robots_txt(self):
        """robots.txt must be accessible, allow crawling, and declare sitemap."""
        response = self.client.get("/robots.txt")
        self.assertEqual(response.status_code, 200)
        self.assertIn("text/plain", response.headers.get("content-type", ""))
        content = response.text
        self.assertIn("User-agent: *", content)
        self.assertIn("Allow: /", content)
        self.assertIn("Disallow: /api/", content)
        self.assertIn("Sitemap: http://localhost:8000/sitemap.xml", content)

    def test_sitemap_xml(self):
        """sitemap.xml must be valid XML with standard 0.9 schema and list essential routes."""
        response = self.client.get("/sitemap.xml")
        self.assertEqual(response.status_code, 200)
        self.assertIn("application/xml", response.headers.get("content-type", ""))
        content = response.text
        self.assertIn('<?xml version="1.0" encoding="UTF-8"?>', content)
        self.assertIn('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', content)
        self.assertIn("<loc>http://localhost:8000/</loc>", content)
        self.assertIn("<loc>http://localhost:8000/courses</loc>", content)
        self.assertIn("<priority>1.0</priority>", content)

    def test_google_site_verification_file(self):
        """Google Search Console HTML verification file must return exact verification token string."""
        response = self.client.get("/google9876543210fedcba.html")
        self.assertEqual(response.status_code, 200)
        self.assertIn("text/html", response.headers.get("content-type", ""))
        self.assertEqual(response.text.strip(), "google-site-verification: google9876543210fedcba.html")

    def test_canonical_domain_override(self):
        """When CANONICAL_DOMAIN is configured, sitemap and robots.txt use the custom domain."""
        orig_canonical = settings.CANONICAL_DOMAIN
        try:
            settings.CANONICAL_DOMAIN = "https://learn.mycourseforge.com"
            # robots.txt
            resp_robots = self.client.get("/robots.txt")
            self.assertIn("Sitemap: https://learn.mycourseforge.com/sitemap.xml", resp_robots.text)

            # sitemap.xml
            resp_sitemap = self.client.get("/sitemap.xml")
            self.assertIn("<loc>https://learn.mycourseforge.com/</loc>", resp_sitemap.text)
            self.assertIn("<loc>https://learn.mycourseforge.com/courses</loc>", resp_sitemap.text)
        finally:
            settings.CANONICAL_DOMAIN = orig_canonical


if __name__ == "__main__":
    unittest.main()
