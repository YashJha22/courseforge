from datetime import datetime, timezone
from xml.sax.saxutils import escape
from fastapi import APIRouter, Depends, Request, Response
from fastapi.responses import PlainTextResponse, HTMLResponse
from sqlalchemy.orm import Session

from backend.app.config import settings
from backend.app.database import get_db
from backend.app.models.models import Course, Lesson

router = APIRouter(tags=["SEO"])


def _get_base_url(request: Request) -> str:
    if settings.CANONICAL_DOMAIN:
        return settings.CANONICAL_DOMAIN.rstrip("/")
    # Default to the incoming request's base URL (e.g. https://my-app.onrender.com)
    return str(request.base_url).rstrip("/")


@router.get("/robots.txt", response_class=PlainTextResponse)
def get_robots_txt(request: Request):
    """
    Search-engine friendly robots.txt allowing Googlebot and other
    crawlers to index all public courses, roadmaps, and lessons.
    """
    base_url = _get_base_url(request)
    content = (
        "User-agent: *\n"
        "Allow: /\n"
        "Disallow: /api/\n"
        "Disallow: /settings\n\n"
        f"Sitemap: {base_url}/sitemap.xml\n"
    )
    return PlainTextResponse(content=content, media_type="text/plain; charset=utf-8")


@router.get("/sitemap.xml")
def get_sitemap_xml(request: Request, db: Session = Depends(get_db)):
    """
    Generates a dynamic XML sitemap conforming to the Sitemap 0.9 protocol,
    listing the homepage, main sections, and all generated course & lesson URLs.
    """
    base_url = _get_base_url(request)
    now_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    # Static routes
    urls = [
        {"loc": f"{base_url}/", "lastmod": now_date, "changefreq": "daily", "priority": "1.0"},
        {"loc": f"{base_url}/courses", "lastmod": now_date, "changefreq": "daily", "priority": "0.8"},
        {"loc": f"{base_url}/create", "lastmod": now_date, "changefreq": "monthly", "priority": "0.8"},
        {"loc": f"{base_url}/tutor", "lastmod": now_date, "changefreq": "weekly", "priority": "0.7"},
        {"loc": f"{base_url}/revision", "lastmod": now_date, "changefreq": "weekly", "priority": "0.7"},
    ]

    # Query all courses and lessons from the database
    try:
        courses = db.query(Course).all()
        for course in courses:
            course_lastmod = (course.updated_at or course.created_at or datetime.now(timezone.utc)).strftime("%Y-%m-%d")
            urls.append({
                "loc": f"{base_url}/courses/{course.id}",
                "lastmod": course_lastmod,
                "changefreq": "weekly",
                "priority": "0.9"
            })

            # Add lessons for this course
            lessons = db.query(Lesson).filter(Lesson.course_id == course.id).all()
            for lesson in lessons:
                urls.append({
                    "loc": f"{base_url}/courses/{course.id}/lessons/{lesson.id}",
                    "lastmod": course_lastmod,
                    "changefreq": "monthly",
                    "priority": "0.7"
                })
    except Exception:
        pass

    # Build XML document
    xml_lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
    ]
    for item in urls:
        xml_lines.append("  <url>")
        xml_lines.append(f"    <loc>{escape(item['loc'])}</loc>")
        xml_lines.append(f"    <lastmod>{item['lastmod']}</lastmod>")
        xml_lines.append(f"    <changefreq>{item['changefreq']}</changefreq>")
        xml_lines.append(f"    <priority>{item['priority']}</priority>")
        xml_lines.append("  </url>")
    xml_lines.append("</urlset>")

    xml_content = "\n".join(xml_lines)
    return Response(content=xml_content, media_type="application/xml; charset=utf-8")


@router.get("/google{verification_code}.html", response_class=HTMLResponse)
def google_site_verification_file(verification_code: str):
    """
    Handles Google Search Console HTML file verification automatically.
    Returns: google-site-verification: google{verification_code}.html
    """
    sanitized = "".join(c for c in verification_code if c.isalnum() or c in ("-", "_"))
    if not sanitized:
        return Response(status_code=404, content="Invalid verification file request")

    expected = settings.GOOGLE_SITE_VERIFICATION.strip()
    if expected and expected != sanitized:
        return Response(status_code=404, content="Verification code does not match configured code")

    body = f"google-site-verification: google{sanitized}.html"
    return HTMLResponse(content=body, media_type="text/html; charset=utf-8")
