import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import {
  Bookmark,
  CheckCircle2,
  RotateCcw,
  Check
} from 'lucide-react';
import { api } from '../services/api';
import { LessonDetailResponse, QuizResponse, QuizResultResponse, CourseDetailResponse } from '../types';
import { YouTubeEmbed } from '../components/YouTubeEmbed';
import { formatTimestamp, formatTimeRange } from '../utils/format';
import { useSEO } from '../hooks/useSEO';

export const LessonWorkspace: React.FC = () => {
  const { id, lessonId } = useParams<{ id: string; lessonId: string }>();
  const courseId = parseInt(id || '0', 10);
  const lesId = parseInt(lessonId || '0', 10);

  const [lesson, setLesson] = useState<LessonDetailResponse | null>(null);
  const [courseDetail, setCourseDetail] = useState<CourseDetailResponse | null>(null);
  const [activeTab, setActiveTab] = useState<'notes' | 'transcript' | 'my_notes' | 'practice' | 'quiz'>('notes');
  const [sidebarTab, setSidebarTab] = useState<'transcript' | 'curriculum'>('transcript');
  const [seekTimestamp, setSeekTimestamp] = useState<number | null>(null);
  const [currentVideoTime, setCurrentVideoTime] = useState<number | null>(null);
  const [newPersonalNote, setNewPersonalNote] = useState('');
  const [quiz, setQuiz] = useState<QuizResponse | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, any>>({});
  const [quizResult, setQuizResult] = useState<QuizResultResponse | null>(null);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [loading, setLoading] = useState(true);

  useSEO({
    title: lesson ? `${lesson.title} — ${courseDetail?.title || 'CourseForge'}` : 'Lesson Workspace — CourseForge',
    description: lesson?.summary || 'Interactive lesson workspace with video player, synchronized transcript, notes, and quiz.',
  });

  const fetchLesson = () => {
    setLoading(true);
    api.getLessonDetail(lesId)
      .then(data => {
        setLesson(data);
        return Promise.all([
          api.getLessonQuiz(lesId).catch(() => null),
          api.getCourseDetail(data.course_id || courseId).catch(() => null)
        ]);
      })
      .then(([qData, cData]) => {
        setQuiz(qData);
        if (cData) setCourseDetail(cData);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (lesId) {
      setQuizResult(null);
      setQuizAnswers({});
      fetchLesson();
    }
  }, [lesId, courseId]);

  if (loading || !lesson) {
    return (
      <div className="py-20 text-center text-xs text-[#6B655B] font-serif">
        Opening lesson workspace...
      </div>
    );
  }

  // Derive lesson order and navigation from course curriculum
  const allLessons = courseDetail?.modules?.flatMap((m) =>
    m.lessons.map(l => ({ ...l, moduleOrder: m.order_index, moduleTitle: m.title }))
  ) || [];

  const currentIndex = allLessons.findIndex(l => l.id === lesId);
  const prevLesson = currentIndex > 0 ? allLessons[currentIndex - 1] : null;
  const nextLesson = currentIndex >= 0 && currentIndex < allLessons.length - 1 ? allLessons[currentIndex + 1] : null;

  const completedCount = allLessons.filter(l => l.is_completed).length;
  const totalCount = allLessons.length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const handleToggleComplete = async () => {
    try {
      const res = await api.toggleLessonComplete(lesson.id);
      setLesson(prev => prev ? { ...prev, is_completed: res.is_completed } : null);
      if (courseDetail) {
        setCourseDetail(prev => prev ? {
          ...prev,
          modules: prev.modules.map(mod => ({
            ...mod,
            lessons: mod.lessons.map(l => l.id === lesson.id ? { ...l, is_completed: res.is_completed } : l)
          }))
        } : null);
      }
      if (res.is_completed) {
        const totalSec = lesson.video_end_seconds && lesson.video_end_seconds > lesson.video_start_seconds
          ? lesson.video_end_seconds - lesson.video_start_seconds
          : (lesson.estimated_minutes * 60 || 600);
        localStorage.setItem(`courseforge_playback_${lesson.id}`, String(totalSec));
      } else {
        localStorage.removeItem(`courseforge_playback_${lesson.id}`);
      }
    } catch (err: any) {
      alert(err.message || 'Failed to update lesson status');
    }
  };

  const handleTimeUpdate = (currentTime: number) => {
    setCurrentVideoTime(currentTime);
    if (lesson && !lesson.is_completed && currentTime > 0) {
      const offset = lesson.video_start_seconds || 0;
      const lessonPlayedSec = Math.max(0, currentTime - offset);
      localStorage.setItem(`courseforge_playback_${lesson.id}`, String(lessonPlayedSec));
    }
  };

  const handleAddPersonalNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPersonalNote.trim()) return;

    try {
      const created = await api.addPersonalNote(lesson.id, newPersonalNote.trim(), lesson.video_start_seconds);
      setLesson(prev => prev ? {
        ...prev,
        personal_notes: [...prev.personal_notes, created]
      } : null);
      setNewPersonalNote('');
    } catch (err: any) {
      alert(err.message || 'Failed to save note');
    }
  };

  const handleQuizSubmit = async () => {
    if (!quiz) return;
    setSubmittingQuiz(true);
    try {
      const result = await api.submitQuiz(quiz.id, quizAnswers);
      setQuizResult(result);
    } catch (err: any) {
      alert(err.message || 'Failed to submit quiz');
    } finally {
      setSubmittingQuiz(false);
    }
  };

  const seekVideo = (seconds: number) => {
    setSeekTimestamp(seconds);
  };

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#F6F2EA] overflow-y-auto lg:overflow-hidden">
      {/* Top Header Breadcrumb & Controls (matching Lesson workspace.png) */}
      <header className="min-h-14 py-2 border-b border-[#E1DBD0] bg-[#F6F2EA] flex flex-wrap items-center justify-between px-4 sm:px-6 md:px-12 flex-shrink-0 z-20 gap-2">
        <div className="flex items-center gap-2 text-xs text-[#6B655B] font-serif truncate max-w-full sm:max-w-[50%]">
          <Link to="/" className="hover:text-[#1B1A17] flex-shrink-0">CourseForge</Link>
          <span className="flex-shrink-0">/</span>
          <Link to={`/courses/${courseId}`} className="hover:text-[#1B1A17] truncate">{lesson.course_title}</Link>
          <span className="flex-shrink-0">/</span>
          <span className="truncate">{lesson.module_title || `Module ${lesson.module_id}`}</span>
        </div>

        <div className="flex items-center gap-3 md:gap-4 text-xs text-[#6B655B] flex-shrink-0 font-serif">
          {prevLesson ? (
            <Link
              to={`/courses/${courseId}/lessons/${prevLesson.id}`}
              className="hover:text-[#1B1A17] transition-colors"
              title={`Previous: ${prevLesson.title}`}
            >
              Previous
            </Link>
          ) : (
            <span className="text-[#BCB7AE] cursor-default">Previous</span>
          )}

          <span>·</span>

          {nextLesson ? (
            <Link
              to={`/courses/${courseId}/lessons/${nextLesson.id}`}
              className="hover:text-[#7A2E2A] text-[#1B1A17] font-medium transition-colors"
              title={`Next: ${nextLesson.title}`}
            >
              Next lesson
            </Link>
          ) : (
            <span className="text-[#BCB7AE] cursor-default">Next lesson</span>
          )}

          <span>·</span>

          <button
            onClick={handleToggleComplete}
            className={`font-medium transition-colors ${
              lesson.is_completed ? 'text-[#2D5A43]' : 'hover:text-[#1B1A17]'
            }`}
          >
            {lesson.is_completed ? 'Completed' : 'Mark complete'}
          </button>

          <span>·</span>

          <Link
            to={`/tutor?courseId=${courseId}&lessonId=${lesson.id}`}
            className="hover:text-[#7A2E2A] text-[#7A2E2A] font-medium transition-colors hidden sm:inline"
            title="Open AI Tutor with this lesson context"
          >
            Ask AI Tutor
          </Link>
        </div>
      </header>

      {/* Main Dual-Column Content */}
      <div className="flex-1 flex flex-col lg:flex-row lg:overflow-hidden max-w-7xl mx-auto w-full">
        {/* Left / Center Main Area: Video Player & Reading Notes */}
        <div className="flex-1 py-6 md:py-8 px-4 sm:px-6 md:px-12 lg:overflow-y-auto space-y-6">
          {/* 16:9 Video Player */}
          {lesson.primary_video_id ? (
            <div className="w-full aspect-video bg-black border border-[#1B1A17]">
              <YouTubeEmbed
                videoId={lesson.primary_video_id}
                startSeconds={lesson.video_start_seconds}
                endSeconds={lesson.video_end_seconds}
                seekToSeconds={seekTimestamp}
                onTimeUpdate={handleTimeUpdate}
              />
            </div>
          ) : (
            <div className="w-full aspect-video bg-[#1B1A17] flex items-center justify-center text-xs text-[#948B83]">
              No video attached to this lesson
            </div>
          )}

          {/* Lesson Title & Subtitle with Timestamps */}
          <div>
            <h1 className="font-serif text-3xl md:text-4xl font-normal text-[#1B1A17] tracking-tight mb-2">
              {lesson.title}
            </h1>
            <p className="text-xs text-[#6B655B] font-serif flex flex-wrap items-center gap-1.5">
              <span>Lesson {lesson.order_index} · {lesson.estimated_minutes} minutes</span>
              {lesson.video_start_seconds !== undefined && (
                <>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={() => seekVideo(lesson.video_start_seconds)}
                    className="font-mono text-[#7A2E2A] hover:underline cursor-pointer"
                    title="Seek video to lesson start"
                  >
                    [{formatTimeRange(lesson.video_start_seconds, lesson.video_end_seconds)}]
                  </button>
                </>
              )}
              <span>·</span>
              <span>Reading {Math.max(3, Math.round(lesson.estimated_minutes / 4))} min</span>
            </p>
          </div>

          {/* Tabs: NOTES  TRANSCRIPT  MY NOTES  PRACTICE  QUIZ */}
          <div className="flex items-center gap-8 text-[11px] uppercase tracking-[0.15em] font-medium text-[#6B655B] border-b border-[#E1DBD0] pb-2">
            <button
              onClick={() => setActiveTab('notes')}
              className={`transition-colors ${activeTab === 'notes' ? 'text-[#7A2E2A] underline underline-offset-4' : 'hover:text-[#1B1A17]'}`}
            >
              Notes
            </button>
            <button
              onClick={() => setActiveTab('transcript')}
              className={`transition-colors ${activeTab === 'transcript' ? 'text-[#7A2E2A] underline underline-offset-4' : 'hover:text-[#1B1A17]'}`}
            >
              Transcript
            </button>
            <button
              onClick={() => setActiveTab('my_notes')}
              className={`transition-colors ${activeTab === 'my_notes' ? 'text-[#7A2E2A] underline underline-offset-4' : 'hover:text-[#1B1A17]'}`}
            >
              My Notes ({lesson.personal_notes.length})
            </button>
            <button
              onClick={() => setActiveTab('practice')}
              className={`transition-colors ${activeTab === 'practice' ? 'text-[#7A2E2A] underline underline-offset-4' : 'hover:text-[#1B1A17]'}`}
            >
              Practice
            </button>
            <button
              onClick={() => setActiveTab('quiz')}
              className={`transition-colors ${activeTab === 'quiz' ? 'text-[#7A2E2A] underline underline-offset-4' : 'hover:text-[#1B1A17]'}`}
            >
              Quiz {quiz ? `(${quiz.questions.length})` : ''}
            </button>
          </div>

          {/* Tab Content: Teaching Notes (Editorial Serif & Definition Box) */}
          {activeTab === 'notes' && (
            <div className="space-y-6 pt-2">
              {/* Teaching Notes Prose */}
              {lesson.note?.content_markdown ? (
                <div className="font-serif text-[17px] text-[#262522] leading-relaxed space-y-4">
                  <ReactMarkdown
                    components={{
                      h1: ({ children }) => <h2 className="font-serif text-3xl font-normal text-[#1B1A17] mt-8 mb-4">{children}</h2>,
                      h2: ({ children }) => <h3 className="font-serif text-2xl font-normal text-[#1B1A17] mt-8 mb-3">{children}</h3>,
                      h3: ({ children }) => <h4 className="font-serif text-xl font-normal text-[#1B1A17] mt-6 mb-2">{children}</h4>,
                      p: ({ children }) => <p className="mb-4">{children}</p>,
                      code: ({ children, className }) => {
                        return (
                          <pre className="bg-[#EFE9DD] border border-[#E1DBD0] p-4 my-4 overflow-x-auto font-mono text-sm text-[#1B1A17] rounded-none">
                            <code>{children}</code>
                          </pre>
                        );
                      }
                    }}
                  >
                    {lesson.note.content_markdown}
                  </ReactMarkdown>
                </div>
              ) : (
                <p className="font-serif text-[17px] text-[#262522] leading-relaxed italic">
                  {lesson.summary || 'Teaching notes are being prepared for this lesson.'}
                </p>
              )}

              {/* DEFINITION Callout Box (if definitions exist) */}
              {lesson.note?.definitions && lesson.note.definitions.length > 0 && (
                lesson.note.definitions.map((def, idx) => (
                  <div key={idx} className="p-6 bg-[#EFE9DD] border border-[#E1DBD0] space-y-2">
                    <p className="text-[10px] uppercase tracking-[0.2em] font-medium text-[#6B655B]">
                      Definition · {def.term}
                    </p>
                    <p className="font-serif italic text-base text-[#1B1A17] leading-relaxed">
                      {def.definition}
                    </p>
                  </div>
                ))
              )}

              {/* Common Pitfalls / Mistakes */}
              {lesson.note?.pitfalls && lesson.note.pitfalls.length > 0 && (
                <div className="p-6 bg-[#FAF8F4] border border-[#E1DBD0] space-y-2">
                  <p className="text-[10px] uppercase tracking-[0.2em] font-medium text-[#7A2E2A]">
                    Common Pitfalls
                  </p>
                  <ul className="font-serif text-sm text-[#262522] space-y-1.5 list-disc list-inside">
                    {lesson.note.pitfalls.map((pitfall, i) => (
                      <li key={i}>{pitfall}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Tab Content: Transcript in main body */}
          {activeTab === 'transcript' && (
            <div className="space-y-4 pt-2">
              <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B]">
                Full Lesson Transcript
              </p>
              <div className="space-y-3 font-serif">
                {lesson.transcript_chunks && lesson.transcript_chunks.length > 0 ? (
                  lesson.transcript_chunks.map((c, i) => (
                    <div
                      key={i}
                      onClick={() => seekVideo(c.start_seconds)}
                      className="p-3 bg-[#EFE9DD]/50 hover:bg-[#EFE9DD] border border-[#E1DBD0] transition cursor-pointer flex gap-3 text-sm"
                    >
                      <span className="font-mono text-xs text-[#7A2E2A] flex-shrink-0">
                        [{formatTimestamp(c.start_seconds)}]
                      </span>
                      <p className="text-[#262522]">{c.text}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[#6B655B] italic">No transcript chunks recorded for this segment.</p>
                )}
              </div>
            </div>
          )}

          {/* Tab Content: Practice */}
          {activeTab === 'practice' && (
            <div className="space-y-4 pt-2">
              <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B]">
                Practice Challenge
              </p>
              {lesson.note?.practice_exercises && lesson.note.practice_exercises.length > 0 ? (
                lesson.note.practice_exercises.map((ex, i) => (
                  <div key={i} className="p-5 bg-[#EFE9DD] border border-[#E1DBD0] space-y-2">
                    <p className="font-serif text-base text-[#1B1A17]">{ex.task}</p>
                    {ex.hint && (
                      <p className="font-serif italic text-xs text-[#6B655B]">Hint: {ex.hint}</p>
                    )}
                  </div>
                ))
              ) : (
                <div className="p-5 bg-[#EFE9DD] border border-[#E1DBD0]">
                  <p className="font-serif text-base text-[#1B1A17]">
                    Declare a common dependency function and apply it to a test endpoint.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Tab Content: Personal Notes */}
          {activeTab === 'my_notes' && (
            <div className="space-y-4 pt-2">
              <form onSubmit={handleAddPersonalNote} className="space-y-2">
                <textarea
                  value={newPersonalNote}
                  onChange={e => setNewPersonalNote(e.target.value)}
                  placeholder="Record your observation or note..."
                  rows={3}
                  className="w-full bg-[#EFE9DD] border border-[#E1DBD0] p-3 text-sm text-[#1B1A17] placeholder-[#948B83] focus:outline-none font-serif"
                />
                <button
                  type="submit"
                  disabled={!newPersonalNote.trim()}
                  className="bg-[#1B1A17] hover:bg-[#2C2B27] text-[#F6F2EA] text-xs font-medium uppercase px-4 py-2"
                >
                  Save Note
                </button>
              </form>

              <div className="divide-y divide-[#E1DBD0]">
                {lesson.personal_notes.map(pn => (
                  <div key={pn.id} className="py-3 flex justify-between items-start text-sm">
                    <p className="font-serif text-[#262522] whitespace-pre-wrap">{pn.note_markdown}</p>
                    <button
                      onClick={() => api.deletePersonalNote(pn.id).then(fetchLesson)}
                      className="text-xs text-[#6B655B] hover:text-[#7A2E2A] ml-4"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab Content: Quiz */}
          {activeTab === 'quiz' && (
            <div className="space-y-6 pt-2">
              <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B]">
                Quiz Assessment
              </p>

              {quiz && quiz.questions.length > 0 ? (
                <div className="space-y-6">
                  {quiz.questions.map((q, idx) => {
                    const evalResult = quizResult?.evaluations.find(e => e.question_id === q.id);

                    return (
                      <div key={q.id} className="p-6 bg-[#EFE9DD] border border-[#E1DBD0] space-y-4">
                        <p className="font-serif text-lg text-[#1B1A17]">
                          {idx + 1}. {q.question_text}
                        </p>

                        <div className="space-y-2">
                          {q.options.map((opt, optIdx) => {
                            const isSelected = quizAnswers[q.id] === optIdx;
                            return (
                              <button
                                key={optIdx}
                                type="button"
                                onClick={() => setQuizAnswers({ ...quizAnswers, [q.id]: optIdx })}
                                disabled={quizResult !== null}
                                className={`w-full p-3 text-left font-serif text-sm border transition flex items-center justify-between ${
                                  isSelected
                                    ? 'bg-[#1B1A17] text-[#F6F2EA] border-[#1B1A17]'
                                    : 'bg-[#F6F2EA] text-[#1B1A17] border-[#BCB7AE] hover:border-[#1B1A17]'
                                }`}
                              >
                                <span>{opt}</span>
                                {isSelected && <Check className="w-3.5 h-3.5" />}
                              </button>
                            );
                          })}
                        </div>

                        {evalResult && (
                          <div className="pt-2 text-xs">
                            <p className={evalResult.is_correct ? 'text-[#1B1A17]' : 'text-[#7A2E2A]'}>
                              {evalResult.explanation}
                            </p>
                            {!evalResult.is_correct && evalResult.timestamp_reference !== undefined && (
                              <button
                                type="button"
                                onClick={() => seekVideo(evalResult.timestamp_reference!)}
                                className="mt-2 text-xs underline text-[#7A2E2A] flex items-center gap-1"
                              >
                                <RotateCcw className="w-3 h-3" />
                                Replay moment at {Math.floor(evalResult.timestamp_reference / 60)}:
                                {String(Math.floor(evalResult.timestamp_reference % 60)).padStart(2, '0')}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  <div className="flex justify-end gap-3">
                    {quizResult ? (
                      <button
                        type="button"
                        onClick={() => {
                          setQuizResult(null);
                          setQuizAnswers({});
                        }}
                        className="bg-[#1B1A17] text-[#F6F2EA] text-xs uppercase px-5 py-2.5 font-medium"
                      >
                        Retake Quiz
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleQuizSubmit}
                        disabled={submittingQuiz || Object.keys(quizAnswers).length === 0}
                        className="bg-[#1B1A17] text-[#F6F2EA] text-xs uppercase px-5 py-2.5 font-medium"
                      >
                        {submittingQuiz ? 'Evaluating...' : 'Submit Answers'}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#6B655B]">No quiz questions available for this lesson.</p>
              )}
            </div>
          )}
        </div>

        {/* Right Sidebar: Dual Tabs (TRANSCRIPT & CURRICULUM) */}
        <aside className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-[#E1DBD0] flex flex-col flex-shrink-0 bg-[#F6F2EA] lg:overflow-hidden">
          {/* Sidebar Tab Switcher */}
          <div className="flex items-center border-b border-[#E1DBD0] text-[11px] uppercase font-mono tracking-wider flex-shrink-0 px-4 sm:px-6 pt-5 pb-2 justify-between">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setSidebarTab('transcript')}
                className={`transition-colors pb-1 ${
                  sidebarTab === 'transcript'
                    ? 'text-[#7A2E2A] border-b-2 border-[#7A2E2A] font-semibold'
                    : 'text-[#6B655B] hover:text-[#1B1A17]'
                }`}
              >
                Transcript
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab('curriculum')}
                className={`transition-colors pb-1 ${
                  sidebarTab === 'curriculum'
                    ? 'text-[#7A2E2A] border-b-2 border-[#7A2E2A] font-semibold'
                    : 'text-[#6B655B] hover:text-[#1B1A17]'
                }`}
              >
                Curriculum
              </button>
            </div>
            {sidebarTab === 'transcript' && lesson.video_start_seconds !== undefined && (
              <span className="text-[10px] text-[#8C867D]">
                {formatTimestamp(lesson.video_start_seconds)} – {formatTimestamp(lesson.video_end_seconds)}
              </span>
            )}
          </div>

          {/* Sidebar Scrollable Body */}
          <div className="lg:flex-1 lg:overflow-y-auto p-4 sm:p-6 space-y-6">
            {sidebarTab === 'transcript' ? (
              <>
                {/* Transcript List */}
                <div className="space-y-4">
                  {lesson.transcript_chunks && lesson.transcript_chunks.length > 0 ? (
                    lesson.transcript_chunks.map((c, i) => {
                      const m = Math.floor(c.start_seconds / 60);
                      const s = Math.floor(c.start_seconds % 60);
                      const formatted = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
                      const activeTime = currentVideoTime !== null ? currentVideoTime : seekTimestamp;
                      const isActive = activeTime !== null && Math.abs(activeTime - c.start_seconds) < 8;

                      return (
                        <div
                          key={i}
                          onClick={() => seekVideo(c.start_seconds)}
                          className="cursor-pointer group space-y-0.5"
                        >
                          <span className={`font-mono text-xs block transition-colors ${
                            isActive ? 'text-[#7A2E2A] font-semibold' : 'text-[#6B655B] group-hover:text-[#1B1A17]'
                          }`}>
                            {formatted}
                          </span>
                          <p className={`font-serif text-sm leading-relaxed transition-colors ${
                            isActive ? 'text-[#7A2E2A]' : 'text-[#262522] group-hover:text-[#1B1A17]'
                          }`}>
                            {c.text}
                          </p>
                        </div>
                      );
                    })
                  ) : (
                    <div className="space-y-4 text-xs font-serif text-[#6B655B]">
                      <p>Transcript segments synchronized with playback.</p>
                    </div>
                  )}
                </div>

                {/* Bookmarks Section */}
                <div className="pt-4 border-t border-[#E1DBD0]">
                  <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-3">
                    Bookmarks
                  </p>
                  <div className="space-y-2">
                    <div
                      onClick={() => seekVideo(lesson.video_start_seconds)}
                      className="flex items-center justify-between text-xs cursor-pointer hover:opacity-80 transition"
                    >
                      <span className="font-serif text-sm text-[#1B1A17]">{lesson.title}</span>
                      <span className="font-mono text-xs text-[#6B655B]">{formatTimestamp(lesson.video_start_seconds)}</span>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              /* Curriculum / Modules & Lessons */
              <div className="space-y-6">
                {/* Course Progress Indicator */}
                <div className="space-y-2 pb-4 border-b border-[#E1DBD0]">
                  <div className="flex justify-between items-center text-xs font-serif">
                    <span className="text-[#1B1A17] font-medium">Course Progress</span>
                    <span className="text-[#6B655B] font-mono">{progressPct}%</span>
                  </div>
                  <div className="w-full bg-[#E1DBD0] h-[2px]">
                    <div
                      className="bg-[#7A2E2A] h-[2px] transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[#6B655B] font-serif">
                    {completedCount} of {totalCount} lessons completed
                  </p>
                </div>

                {/* Modules & Lessons Hierarchy */}
                {courseDetail?.modules && courseDetail.modules.length > 0 ? (
                  courseDetail.modules.map((mod) => (
                    <div key={mod.id} className="space-y-2">
                      <p className="text-[10px] uppercase font-mono tracking-wider text-[#6B655B] font-medium">
                        Module {mod.order_index}: {mod.title}
                      </p>
                      <div className="space-y-1">
                        {mod.lessons.map(les => {
                          const isCurrent = les.id === lesId;
                          return (
                            <Link
                              key={les.id}
                              to={`/courses/${courseId}/lessons/${les.id}`}
                              className={`p-2 flex items-center justify-between text-xs transition block ${
                                isCurrent
                                  ? 'bg-[#EFE9DD] border-l-2 border-[#7A2E2A] text-[#7A2E2A] font-semibold'
                                  : 'hover:bg-[#EFE9DD]/50 text-[#262522]'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0 pr-2">
                                <span className="font-mono text-[11px] text-[#6B655B] flex-shrink-0">
                                  {les.order_index}.
                                </span>
                                <span className="font-serif truncate">{les.title}</span>
                              </div>
                              <div className="flex items-center gap-1.5 flex-shrink-0 text-[10px] font-mono">
                                {les.is_completed ? (
                                  <span className="text-[#2D5A43] font-medium">Done</span>
                                ) : isCurrent ? (
                                  <span className="text-[#7A2E2A] font-medium">Current</span>
                                ) : (
                                  <span className="text-[#8C867D]">{les.estimated_minutes}m</span>
                                )}
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[#6B655B] font-serif">Loading course curriculum...</p>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
