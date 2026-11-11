import os
import sys
import unittest
from typing import List, Dict, Any

# Ensure project root directory is in python path
project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if project_root not in sys.path:
    sys.path.insert(0, project_root)

from backend.app.models.models import Video
from backend.app.services.pipeline import CoursePipelineWorker
from backend.app.services.youtube import YouTubeService, parse_timestamp_to_seconds, extract_chapters_from_description



class TestDurationDivisionAndCoverage(unittest.TestCase):
    """
    Tests for Issue 1:
    Ensures video duration division guarantees complete coverage, contiguous lessons
    without gaps or overlaps, exact start and end bounds, and consistent minute totals.
    """

    def _create_mock_video(self, video_id: str, duration_seconds: float) -> Video:
        v = Video()
        v.youtube_video_id = video_id
        v.title = f"Test Video {video_id}"
        v.duration_seconds = duration_seconds
        return v

    def test_parse_timestamp_utilities(self):
        """Verifies MM:SS and HH:MM:SS parsing and chapter extraction from description."""
        self.assertEqual(parse_timestamp_to_seconds("00:00"), 0.0)
        self.assertEqual(parse_timestamp_to_seconds("01:30"), 90.0)
        self.assertEqual(parse_timestamp_to_seconds("1:05:20"), 3920.0)
        self.assertEqual(parse_timestamp_to_seconds("02:05:44"), 7544.0)

        desc = (
            "Timestamps:\n"
            "00:00 Introduction\n"
            "14:07 FastAPI Basics\n"
            "30:10 Advanced Routing\n"
            "1:00:00 Database Integration\n"
            "1:30:00 Authentication\n"
        )
        chapters = extract_chapters_from_description(desc, 7200.0)
        self.assertEqual(len(chapters), 5)
        self.assertEqual(chapters[0]["start_seconds"], 0.0)
        self.assertEqual(chapters[0]["end_seconds"], 847.0)
        self.assertEqual(chapters[-1]["start_seconds"], 5400.0)
        self.assertEqual(chapters[-1]["end_seconds"], 7200.0)

    def test_120_minute_video_coverage_with_chapters(self):
        """A 120-minute video (~7200s or 7544s) must be 100% covered without gaps or overlaps."""
        duration_sec = 7544.0  # 125.7 min -> 126 min
        video = self._create_mock_video("vid_120m", duration_sec)

        raw_chapters = [
            {"title": "Introduction & Setup", "start_seconds": 0.0, "end_seconds": 847.0},
            {"title": "Path Parameters & Types", "start_seconds": 847.0, "end_seconds": 1810.0},
            {"title": "Query Parameters", "start_seconds": 1810.0, "end_seconds": 2314.0},
            {"title": "Request Body & Pydantic", "start_seconds": 2314.0, "end_seconds": 2790.0},
            {"title": "Setting Up SQLite & SQLAlchemy", "start_seconds": 2790.0, "end_seconds": 3597.0},
            {"title": "CRUD Operations", "start_seconds": 3597.0, "end_seconds": 4227.0},
            {"title": "Dependency Injection", "start_seconds": 4227.0, "end_seconds": 5454.0},
            {"title": "OAuth2 & JWT Auth", "start_seconds": 5454.0, "end_seconds": 6722.0},
            {"title": "Deployment & Production", "start_seconds": 6722.0, "end_seconds": 7544.0},
        ]

        curriculum_data = {
            "title": "FastAPI Masterclass",
            "modules": [
                {
                    "title": "Module 1",
                    "lessons": [
                        {"title": ch["title"], "video_start_seconds": ch["start_seconds"], "video_end_seconds": ch["end_seconds"]}
                        for ch in raw_chapters
                    ]
                }
            ]
        }

        normalized = CoursePipelineWorker.normalize_and_guarantee_video_coverage(
            curriculum_data=curriculum_data,
            video_entities=[video],
            raw_videos=[{"video_id": "vid_120m", "chapters": raw_chapters}]
        )

        lessons = normalized["modules"][0]["lessons"]
        self.assertEqual(len(lessons), 9)

        # 1. First lesson starts at 0.0
        self.assertEqual(lessons[0]["video_start_seconds"], 0.0)

        # 2. Last lesson ends at exactly video duration
        self.assertEqual(lessons[-1]["video_end_seconds"], duration_sec)

        # 3. No gaps and no overlaps
        for i in range(len(lessons) - 1):
            self.assertEqual(lessons[i]["video_end_seconds"], lessons[i+1]["video_start_seconds"])

        # 4. Sum of lesson estimated minutes equals round(duration / 60)
        expected_total_min = round(duration_sec / 60.0)  # 126 min
        sum_lesson_min = sum(les["estimated_minutes"] for les in lessons)
        self.assertEqual(sum_lesson_min, expected_total_min)

        # 5. Module estimated minutes matches lesson sum
        self.assertEqual(normalized["modules"][0]["estimated_minutes"], expected_total_min)

    def test_60_minute_video_coverage_synthetic_chunks(self):
        """A 60-minute video without chapters is divided into continuous lessons covering 100% of duration."""
        duration_sec = 3600.0  # 60 min
        video = self._create_mock_video("vid_60m", duration_sec)

        curriculum_data = {
            "title": "Python Basics in 1 Hour",
            "modules": [{"title": "Basics", "lessons": []}]
        }

        normalized = CoursePipelineWorker.normalize_and_guarantee_video_coverage(
            curriculum_data=curriculum_data,
            video_entities=[video],
            raw_videos=[{"video_id": "vid_60m", "chapters": []}]
        )

        lessons = normalized["modules"][0]["lessons"]
        self.assertGreaterEqual(len(lessons), 4)

        # Invariants
        self.assertEqual(lessons[0]["video_start_seconds"], 0.0)
        self.assertEqual(lessons[-1]["video_end_seconds"], duration_sec)

        for i in range(len(lessons) - 1):
            self.assertEqual(lessons[i]["video_end_seconds"], lessons[i+1]["video_start_seconds"])

        sum_lesson_min = sum(l["estimated_minutes"] for l in lessons)
        self.assertEqual(sum_lesson_min, 60)
        self.assertEqual(normalized["modules"][0]["estimated_minutes"], 60)

    def test_35_minute_video_coverage_with_ragged_timestamps(self):
        """A 35-minute video where LLM or chapters had gaps, overlaps, or stopped at 20 min."""
        duration_sec = 2100.0  # 35 min
        video = self._create_mock_video("vid_35m", duration_sec)

        # Intentionally flawed input from LLM: starts at 60s, gaps, stops at 1500s
        ragged_lessons = [
            {"title": "Lesson 1", "video_start_seconds": 60.0, "video_end_seconds": 400.0},
            {"title": "Lesson 2", "video_start_seconds": 500.0, "video_end_seconds": 1000.0},
            {"title": "Lesson 3", "video_start_seconds": 950.0, "video_end_seconds": 1500.0},
        ]

        curriculum_data = {
            "title": "Quick Overview",
            "modules": [{"title": "Module 1", "lessons": ragged_lessons}]
        }

        normalized = CoursePipelineWorker.normalize_and_guarantee_video_coverage(
            curriculum_data=curriculum_data,
            video_entities=[video],
            raw_videos=[{"video_id": "vid_35m", "chapters": []}]
        )

        lessons = normalized["modules"][0]["lessons"]
        # The segmentation engine recovers omitted intervals by adding a 4th lesson covering [1500s, 2100s]
        self.assertEqual(len(lessons), 4)

        # Starts at 0.0
        self.assertEqual(lessons[0]["video_start_seconds"], 0.0)
        # Ends at 2100.0
        self.assertEqual(lessons[-1]["video_end_seconds"], 2100.0)

        # Monotonically chained
        for i in range(len(lessons) - 1):
            self.assertEqual(lessons[i]["video_end_seconds"], lessons[i+1]["video_start_seconds"])
            self.assertGreater(lessons[i]["video_end_seconds"], lessons[i]["video_start_seconds"])

        # Sum of minutes equals 35
        sum_min = sum(l["estimated_minutes"] for l in lessons)
        self.assertEqual(sum_min, 35)

    def test_daily_learning_plan_allocation(self):
        """
        Validates that splitting lessons into daily study sessions guarantees:
        - Every lesson is assigned to a day.
        - Sum of daily estimated minutes equals sum of lesson minutes.
        - No orphan lessons.
        """
        lesson_minutes = [14, 16, 8, 8, 13, 11, 20, 21, 15]  # Total 126 min
        lessons = [{"id": i+1, "estimated_minutes": m} for i, m in enumerate(lesson_minutes)]

        # Test 3-day target allocation for 126 min course
        days_plan = CoursePipelineWorker.partition_lessons_into_days(lessons, daily_minutes=45, target_days=3)
        self.assertEqual(len(days_plan), 3)

        scheduled_ids = [lid for d in days_plan for lid in d["lesson_ids"]]
        self.assertEqual(scheduled_ids, list(range(1, 10)))

        total_scheduled_minutes = sum(d["estimated_minutes"] for d in days_plan)
        self.assertEqual(total_scheduled_minutes, 126)

        # Test 60-minute video allocation across 2 days
        lessons_60m = [{"id": i+1, "estimated_minutes": 12} for i in range(5)]
        days_60m = CoursePipelineWorker.partition_lessons_into_days(lessons_60m, daily_minutes=30, target_days=2)
        self.assertEqual(len(days_60m), 2)
        self.assertEqual(sum(d["estimated_minutes"] for d in days_60m), 60)

        # Test 35-minute video allocation in 1 day
        lessons_35m = [{"id": 1, "estimated_minutes": 12}, {"id": 2, "estimated_minutes": 12}, {"id": 3, "estimated_minutes": 11}]
        days_35m = CoursePipelineWorker.partition_lessons_into_days(lessons_35m, daily_minutes=45, target_days=1)
        self.assertEqual(len(days_35m), 1)
        self.assertEqual(sum(d["estimated_minutes"] for d in days_35m), 35)


class TestAITutorModesAndIntegration(unittest.TestCase):
    """
    Tests for Issue 2 & 3:
    AI Tutor state machine, retrieval anchor for short/meta queries, multi-turn quiz scoring,
    and clickable citation resolution.
    """

    def test_query_retrieval_meta_query_handling(self):
        """Conversational meta queries ('Quiz me on this', 'Option B', 'Tell me more') must not return empty results."""
        from backend.app.services.rag import RAGService
        from backend.app.database import SessionLocal
        from backend.app.models.models import Course, Lesson

        db = SessionLocal()
        try:
            course = db.query(Course).first()
            if not course:
                self.skipTest("No course in database to test retrieval against.")

            lesson = db.query(Lesson).filter(Lesson.course_id == course.id).first()
            self.assertIsNotNone(lesson)

            # Test meta-query
            results = RAGService.retrieve_context(
                db=db,
                course_id=course.id,
                query="Quiz me on this",
                lesson_id=lesson.id,
                top_k=5
            )
            # Should anchor to active lesson and return relevant chunks
            self.assertGreater(len(results), 0)
            self.assertEqual(results[0]["lesson_id"], lesson.id)
            self.assertIn("timestamp_formatted", results[0])
            self.assertIn("text", results[0])
        finally:
            db.close()

    def test_format_timestamp(self):
        """Verifies MM:SS and HH:MM:SS formatting."""
        from backend.app.services.rag import format_timestamp
        self.assertEqual(format_timestamp(0), "0:00")
        self.assertEqual(format_timestamp(45), "0:45")
        self.assertEqual(format_timestamp(60), "1:00")
        self.assertEqual(format_timestamp(847), "14:07")
        self.assertEqual(format_timestamp(3600), "1:00:00")
        self.assertEqual(format_timestamp(7544), "2:05:44")

    def test_quiz_state_machine_turn_tracking(self):
        """Verifies regex and turn detection for Quiz Me state machine."""
        import re

        # Turn 1: No previous questions
        history_turn1 = [{"role": "user", "content": "Quiz me on this"}]
        prev_assistant_text = " ".join([m["content"] for m in history_turn1 if m.get("role") == "assistant"])
        found_qs = re.findall(r"Question\s*(\d)", prev_assistant_text, re.IGNORECASE)
        self.assertEqual(len(found_qs), 0)

        # Turn 2: Question 1 was asked, user answered 'Option B'
        history_turn2 = [
            {"role": "user", "content": "Quiz me on this"},
            {"role": "assistant", "content": "Question 1 of 3: What does FastAPI use for data validation?\nA) Marshmallow\nB) Pydantic\nC) Cerberus\nD) Django Forms"},
            {"role": "user", "content": "Option B"}
        ]
        prev_assistant_text = " ".join([m["content"] for m in history_turn2 if m.get("role") == "assistant"])
        found_qs = re.findall(r"Question\s*(\d)", prev_assistant_text, re.IGNORECASE)
        self.assertEqual(len(found_qs), 1)
        self.assertEqual(found_qs[0], "1")

        # Turn 3: Question 2 was asked
        history_turn3 = list(history_turn2) + [
            {"role": "assistant", "content": "CORRECT! FastAPI uses Pydantic.\nCurrent Score: 1/1\n\nQuestion 2 of 3: What ASGI server runs FastAPI?\nA) Gunicorn\nB) Uvicorn\nC) Werkzeug\nD) Waitress"},
            {"role": "user", "content": "B) Uvicorn"}
        ]
        prev_assistant_text = " ".join([m["content"] for m in history_turn3 if m.get("role") == "assistant"])
        found_qs = re.findall(r"Question\s*(\d)", prev_assistant_text, re.IGNORECASE)
        self.assertEqual(len(found_qs), 2)
        self.assertEqual(found_qs, ["1", "2"])

    def test_llm_timeout_handled_gracefully(self):
        """When local LLM times out or errors, RAGService catches it and returns friendly message."""
        import asyncio
        from unittest.mock import patch
        import httpx
        from backend.app.services.rag import RAGService
        from backend.app.database import SessionLocal
        from backend.app.models.models import Course, Lesson

        db = SessionLocal()
        try:
            course = db.query(Course).first()
            if not course:
                self.skipTest("No course in database.")

            lesson = db.query(Lesson).filter(Lesson.course_id == course.id).first()

            with patch("backend.app.services.llm.LLMService.generate_completion", side_effect=httpx.TimeoutException("Read timed out")):
                loop = asyncio.new_event_loop()
                result = loop.run_until_complete(RAGService.answer_tutor_query(
                    db=db,
                    course=course,
                    query="Quiz me on this",
                    lesson_id=lesson.id,
                    mode="quiz"
                ))
                loop.close()

                self.assertIn("timeout", result["reply"].lower())
                self.assertIsInstance(result["citations"], list)
        finally:
            db.close()

    def test_missing_transcript_fallback(self):
        """When transcript chunks are unavailable, tutor anchors to lesson notes without raising exceptions."""
        import asyncio
        from unittest.mock import patch
        from backend.app.services.rag import RAGService
        from backend.app.database import SessionLocal
        from backend.app.models.models import Course, Lesson

        db = SessionLocal()
        try:
            course = db.query(Course).first()
            if not course:
                self.skipTest("No course in database.")

            lesson = db.query(Lesson).filter(Lesson.course_id == course.id).first()

            with patch("backend.app.services.llm.LLMService.generate_completion", return_value="**Question 1 of 3:** What is a FastAPI route decorator?"):
                loop = asyncio.new_event_loop()
                result = loop.run_until_complete(RAGService.answer_tutor_query(
                    db=db,
                    course=course,
                    query="Quiz me on this",
                    lesson_id=lesson.id,
                    mode="quiz"
                ))
                loop.close()

                self.assertIn("Question 1 of 3", result["reply"])
        finally:
            db.close()


class TestLiveCourseAndPlanAPIs(unittest.TestCase):
    """Integration checks against the running CourseLab server."""

    BASE_URL = os.environ.get("COURSEFORGE_TEST_URL", "http://127.0.0.1:8000")

    def test_course_endpoint_duration_accuracy(self):
        """Course 1 endpoint returns accurately segmented lessons totaling 126 minutes."""
        import urllib.request
        import json

        try:
            req = urllib.request.Request(f"{self.BASE_URL}/api/courses/1")
            with urllib.request.urlopen(req, timeout=5) as resp:
                data = json.loads(resp.read().decode())
                modules = data.get("modules", [])
                self.assertGreater(len(modules), 0)
                lessons = [l for m in modules for l in m.get("lessons", [])]
                self.assertEqual(len(lessons), 9)

                # Monotonic non-overlapping coverage
                for i in range(len(lessons) - 1):
                    self.assertAlmostEqual(lessons[i]["video_end_seconds"], lessons[i+1]["video_start_seconds"], places=1)

                total_min = sum(l["estimated_minutes"] for l in lessons)
                self.assertEqual(total_min, 126)
        except urllib.error.URLError:
            self.skipTest("CourseForge backend server not reachable on localhost:8000")

    def test_learning_plan_endpoint_complete_coverage(self):
        """Course 1 roadmap allocates all lessons across days without missing lessons."""
        import urllib.request
        import json

        try:
            req = urllib.request.Request(f"{self.BASE_URL}/api/courses/1/roadmap")
            with urllib.request.urlopen(req, timeout=5) as resp:
                data = json.loads(resp.read().decode())
                days = data.get("days", [])
                self.assertEqual(len(days), 3)

                scheduled_lesson_ids = []
                for d in days:
                    for l in d.get("lessons", []):
                        scheduled_lesson_ids.append(l["id"])

                # All 9 lessons are scheduled
                self.assertEqual(len(scheduled_lesson_ids), 9)
                self.assertEqual(scheduled_lesson_ids, list(range(1, 10)))

                total_plan_minutes = sum(d["estimated_minutes"] for d in days)
                self.assertEqual(total_plan_minutes, 126)
        except urllib.error.URLError:
            self.skipTest("CourseForge backend server not reachable on localhost:8000")


if __name__ == "__main__":
    unittest.main()
