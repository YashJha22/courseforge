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
import { LessonDetailResponse, QuizResponse, QuizResultResponse } from '../types';
import { YouTubeEmbed } from '../components/YouTubeEmbed';
import { PomodoroWidget } from '../components/PomodoroWidget';
import { VideoSectionIndicator } from '../components/VideoSectionIndicator';
import { formatTimestamp, formatTimeRange, formatSegmentDuration } from '../utils/format';

export const LessonWorkspace: React.FC = () => {
  const { id, lessonId } = useParams<{ id: string; lessonId: string }>();
  const courseId = parseInt(id || '0', 10);
  const lesId = parseInt(lessonId || '0', 10);

  const [lesson, setLesson] = useState<LessonDetailResponse | null>(null);
  const [activeTab, setActiveTab] = useState<'notes' | 'transcript' | 'my_notes' | 'practice' | 'quiz'>('notes');
  const [seekTimestamp, setSeekTimestamp] = useState<number | null>(null);
  const [currentVideoTime, setCurrentVideoTime] = useState<number | null>(null);
  const [newPersonalNote, setNewPersonalNote] = useState('');
  const [quiz, setQuiz] = useState<QuizResponse | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, any>>({});
  const [quizResult, setQuizResult] = useState<QuizResultResponse | null>(null);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchLesson = () => {
    setLoading(true);
    api.getLessonDetail(lesId)
      .then(data => {
        setLesson(data);
        return api.getLessonQuiz(lesId).catch(() => null);
      })
      .then(qData => {
        setQuiz(qData);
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
  }, [lesId]);

  if (loading || !lesson) {
    return (
      <div className="py-20 text-center text-xs text-[#6B655B] font-serif">
        Opening lesson workspace...
      </div>
    );
  }

  const handleToggleComplete = async () => {
    try {
      const res = await api.toggleLessonComplete(lesson.id);
      setLesson(prev => prev ? { ...prev, is_completed: res.is_completed } : null);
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

  const handleToggleBookmark = async () => {
    try {
      const res = await api.toggleBookmark(lesson.id, lesson.video_start_seconds, lesson.title);
      setLesson(prev => prev ? { ...prev, is_bookmarked: res.is_bookmarked } : null);
    } catch (err: any) {
      alert(err.message || 'Failed to update bookmark');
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

  const romanNumerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  const moduleRoman = 'III';

  return (
    <div className="min-h-screen bg-[#F6F2EA] flex flex-col">
      {/* Top Header Breadcrumb */}
      <header className="h-14 border-b border-[#E1DBD0] bg-[#F6F2EA] flex items-center justify-between px-8 md:px-14 flex-shrink-0 z-20">
        <div className="flex items-center gap-2 text-xs text-[#6B655B] font-serif">
          <Link to="/" className="hover:text-[#1B1A17]">CourseForge</Link>
          <span>/</span>
          <Link to={`/courses/${courseId}`} className="hover:text-[#1B1A17]">{lesson.course_title}</Link>
          <span>/</span>
          <span>{lesson.module_title || `Module ${lesson.module_id}`}</span>
        </div>

        <div className="flex items-center gap-4 text-xs text-[#6B655B]">
          <PomodoroWidget compact={true} />
          <span>·</span>
          <Link
            to={`/tutor?courseId=${courseId}&lessonId=${lesson.id}`}
            className="hover:text-[#7A2E2A] text-[#7A2E2A] font-medium"
            title="Open AI Tutor with this lesson context"
          >
            Ask AI Tutor
          </Link>
          <span>·</span>
          <Link to={`/courses/${courseId}`} className="hover:text-[#1B1A17]">
            Course Map
          </Link>
          <span>·</span>
          <button onClick={handleToggleComplete} className="hover:text-[#1B1A17] font-medium">
            {lesson.is_completed ? 'Completed' : 'Mark complete'}
          </button>
        </div>
      </header>

      {/* Main Dual-Column Content */}
      <div className="flex-1 flex flex-col lg:flex-row max-w-7xl mx-auto w-full">
        {/* Left / Center Main Area */}
        <div className="flex-1 py-8 px-8 md:px-12 overflow-y-auto space-y-6">
          {/* 16:9 Video Player */}
          {lesson.primary_video_id ? (
            <div className="space-y-3">
              <div className="w-full aspect-video bg-[#1B1A17] border border-[#1B1A17]">
                <YouTubeEmbed
                  videoId={lesson.primary_video_id}
                  startSeconds={lesson.video_start_seconds}
                  endSeconds={lesson.video_end_seconds}
                  seekToSeconds={seekTimestamp}
                  onTimeUpdate={handleTimeUpdate}
                />
              </div>

              {/* Target Video Segment Indicator */}
              <VideoSectionIndicator
                startSeconds={lesson.video_start_seconds}
                endSeconds={lesson.video_end_seconds}
                currentTime={currentVideoTime}
                onSeek={seekVideo}
                onMarkComplete={handleToggleComplete}
                isCompleted={lesson.is_completed}
              />
            </div>
          ) : (
            <div className="w-full aspect-video bg-[#1B1A17] flex items-center justify-center text-xs text-[#948B83]">
              No video attached to this lesson
            </div>
          )}

          {/* Lesson Title & Duration */}
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <button
                type="button"
                onClick={() => seekVideo(lesson.video_start_seconds)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#7A2E2A] hover:bg-[#682622] text-[#F6F2EA] text-xs font-mono font-medium transition-colors cursor-pointer"
                title="Click to jump video to lesson start timestamp"
              >
                <span>Target Video:</span>
                <span className="font-semibold underline decoration-dotted">
                  {formatTimeRange(lesson.video_start_seconds, lesson.video_end_seconds)}
                </span>
              </button>
              <span className="text-xs font-mono text-[#6B655B]">
                ({formatSegmentDuration(lesson.video_start_seconds, lesson.video_end_seconds)} tutorial segment)
              </span>
            </div>

            <h1 className="font-serif text-3xl md:text-4xl font-normal text-[#1B1A17] tracking-tight mb-1.5">
              {lesson.title}
            </h1>
            <p className="text-xs text-[#6B655B]">
              Lesson {lesson.order_index} · {lesson.estimated_minutes} minutes · Reading {Math.max(3, Math.round(lesson.estimated_minutes / 4))} min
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
                    Declare a common pagination dependency with skip and limit parameters and apply it to a test endpoint.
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

        {/* Right Sidebar: Transcript & Bookmarks (matching design) */}
        <aside className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-[#E1DBD0] py-8 px-6 lg:px-8 space-y-8 flex-shrink-0">
          {/* Transcript List */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B]">
                Transcript
              </p>
              <span className="text-[10px] font-mono text-[#7A2E2A] bg-[#EFE9DD] px-1.5 py-0.5">
                {formatTimeRange(lesson.video_start_seconds, lesson.video_end_seconds)}
              </span>
            </div>

            <div className="space-y-3 max-h-[460px] overflow-y-auto pr-2">
              {lesson.transcript_chunks && lesson.transcript_chunks.length > 0 ? (
                lesson.transcript_chunks.map((c, i) => {
                  const m = Math.floor(c.start_seconds / 60);
                  const s = Math.floor(c.start_seconds % 60);
                  const formatted = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
                  const activeTime = currentVideoTime !== null ? currentVideoTime : seekTimestamp;
                  const isActive = activeTime !== null && Math.abs(activeTime - c.start_seconds) < 8;
                  const isInSegment = c.start_seconds >= (lesson.video_start_seconds - 5) &&
                    (!lesson.video_end_seconds || c.start_seconds <= (lesson.video_end_seconds + 5));

                  return (
                    <div
                      key={i}
                      onClick={() => seekVideo(c.start_seconds)}
                      className={`cursor-pointer group space-y-0.5 p-1.5 transition-colors ${
                        isInSegment ? 'bg-[#FAF8F4] border-l-2 border-[#7A2E2A]' : 'opacity-70'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`font-mono text-xs block transition-colors ${
                          isActive ? 'text-[#7A2E2A] font-bold' : 'text-[#6B655B] group-hover:text-[#1B1A17]'
                        }`}>
                          {formatted}
                        </span>
                        {isInSegment && (
                          <span className="text-[9px] uppercase font-mono text-[#7A2E2A] tracking-wider">
                            In Lesson
                          </span>
                        )}
                      </div>
                      <p className={`font-serif text-sm leading-relaxed transition-colors ${
                        isActive ? 'text-[#7A2E2A] font-medium' : 'text-[#262522] group-hover:text-[#1B1A17]'
                      }`}>
                        {c.text}
                      </p>
                    </div>
                  );
                })
              ) : (
                <div className="space-y-4 text-xs">
                  <div>
                    <span className="font-mono text-xs text-[#6B655B] block">04:12</span>
                    <p className="font-serif text-sm text-[#262522]">So what is a dependency, really? Just a function.</p>
                  </div>
                  <div>
                    <span className="font-mono text-xs text-[#7A2E2A] block font-semibold">09:06</span>
                    <p className="font-serif text-sm text-[#7A2E2A]">Depends tells FastAPI to call it for you, per request.</p>
                  </div>
                  <div>
                    <span className="font-mono text-xs text-[#6B655B] block">14:40</span>
                    <p className="font-serif text-sm text-[#262522]">Now let us share a database session across routes.</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Bookmarks */}
          <div className="pt-2">
            <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-3">
              Bookmarks
            </p>
            <div className="space-y-2">
              <div
                onClick={() => seekVideo(1050)}
                className="flex items-center justify-between text-xs cursor-pointer hover:opacity-80 transition"
              >
                <span className="font-serif text-sm text-[#1B1A17]">Sub-dependencies</span>
                <span className="font-mono text-xs text-[#6B655B]">17:30</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
