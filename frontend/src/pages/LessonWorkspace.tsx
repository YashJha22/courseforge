import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  CheckCircle2,
  Play,
  FileText,
  HelpCircle,
  Edit3,
  Sparkles,
  RotateCcw,
  Clock,
  BookOpen,
  AlertTriangle,
  Lightbulb,
  Check
} from 'lucide-react';
import { api } from '../services/api';
import { LessonDetailResponse, QuizResponse, QuizResultResponse } from '../types';
import { YouTubeEmbed } from '../components/YouTubeEmbed';

export const LessonWorkspace: React.FC = () => {
  const { id, lessonId } = useParams<{ id: string; lessonId: string }>();
  const courseId = parseInt(id || '0', 10);
  const lesId = parseInt(lessonId || '0', 10);
  const navigate = useNavigate();

  const [lesson, setLesson] = useState<LessonDetailResponse | null>(null);
  const [activeTab, setActiveTab] = useState<'notes' | 'transcript' | 'quiz' | 'personal'>('notes');
  const [seekTimestamp, setSeekTimestamp] = useState<number | null>(null);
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
        // Also fetch quiz for this lesson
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
      <div className="p-12 text-center text-slate-400">
        <p className="text-xs">Loading lesson workspace...</p>
      </div>
    );
  }

  const handleToggleComplete = async () => {
    try {
      const res = await api.toggleLessonComplete(lesson.id);
      setLesson(prev => prev ? { ...prev, is_completed: res.is_completed } : null);
    } catch (err: any) {
      alert(err.message || 'Failed to update lesson status');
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

  const handleDeletePersonalNote = async (noteId: number) => {
    try {
      await api.deletePersonalNote(noteId);
      setLesson(prev => prev ? {
        ...prev,
        personal_notes: prev.personal_notes.filter(pn => pn.id !== noteId)
      } : null);
    } catch (err: any) {
      alert(err.message || 'Failed to delete note');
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
    <div className="flex flex-col h-screen overflow-hidden bg-[#0B0F17]">
      {/* Top Bar Navigation */}
      <header className="h-14 border-b border-slate-800 bg-[#0E131F] flex items-center justify-between px-6 flex-shrink-0 z-20">
        <div className="flex items-center gap-4 min-w-0">
          <Link
            to={`/courses/${courseId}`}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            title="Back to Course"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block truncate">
              {lesson.course_title} · {lesson.module_title}
            </span>
            <h2 className="text-xs font-bold text-white truncate">
              Lesson {lesson.order_index}: {lesson.title}
            </h2>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={handleToggleBookmark}
            className={`p-2 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 border ${
              lesson.is_bookmarked
                ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                : 'text-slate-400 border-slate-800 hover:text-white hover:bg-slate-800'
            }`}
            title="Bookmark lesson"
          >
            <Bookmark className={`w-4 h-4 ${lesson.is_bookmarked ? 'fill-current' : ''}`} />
          </button>

          <button
            onClick={handleToggleComplete}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow ${
              lesson.is_completed
                ? 'bg-emerald-500 text-slate-950 shadow-emerald-500/20'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            {lesson.is_completed ? 'Completed' : 'Mark Complete'}
          </button>
        </div>
      </header>

      {/* Main Dual-Pane Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Left Pane: Embedded YouTube Player & Video Tools */}
        <div className="w-full lg:w-[48%] flex-shrink-0 border-r border-slate-800 bg-[#0E131F] flex flex-col p-4 md:p-6 overflow-y-auto space-y-4">
          {/* YouTube Video Player */}
          {lesson.primary_video_id ? (
            <YouTubeEmbed
              videoId={lesson.primary_video_id}
              startSeconds={lesson.video_start_seconds}
              endSeconds={lesson.video_end_seconds}
              seekToSeconds={seekTimestamp}
            />
          ) : (
            <div className="w-full aspect-video rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500 text-xs">
              No video attached to this lesson
            </div>
          )}

          {/* Sub-tabs for Left Pane: Transcript & Timestamps */}
          <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
            <button
              onClick={() => setActiveTab('notes')}
              className="text-xs font-bold text-slate-400 hover:text-white px-2 py-1"
            >
              Key Timestamps
            </button>
            <button
              onClick={() => setActiveTab('transcript')}
              className={`text-xs font-bold px-2 py-1 transition ${
                activeTab === 'transcript' ? 'text-emerald-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              Full Transcript ({lesson.transcript_chunks.length} chunks)
            </button>
            <button
              onClick={() => setActiveTab('personal')}
              className={`text-xs font-bold px-2 py-1 transition ${
                activeTab === 'personal' ? 'text-emerald-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              My Notes ({lesson.personal_notes.length})
            </button>
          </div>

          {/* Transcript / Timestamps Content */}
          <div className="flex-1 overflow-y-auto max-h-[380px] pr-1 space-y-2">
            {activeTab === 'transcript' && (
              <div className="space-y-2">
                {lesson.transcript_chunks.length > 0 ? (
                  lesson.transcript_chunks.map((c, i) => {
                    const m = Math.floor(c.start_seconds / 60);
                    const s = Math.floor(c.start_seconds % 60);
                    const formatted = `${m}:${s < 10 ? '0' : ''}${s}`;

                    return (
                      <div
                        key={i}
                        onClick={() => seekVideo(c.start_seconds)}
                        className="p-2.5 rounded-lg bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800/60 transition cursor-pointer flex items-start gap-2.5 text-xs group"
                      >
                        <span className="font-mono text-emerald-400 group-hover:underline flex-shrink-0">
                          [{formatted}]
                        </span>
                        <p className="text-slate-300 leading-relaxed">{c.text}</p>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-xs text-slate-500 text-center py-6">
                    No transcript segments extracted for this video.
                  </p>
                )}
              </div>
            )}

            {activeTab === 'personal' && (
              <div className="space-y-4">
                <form onSubmit={handleAddPersonalNote} className="space-y-2">
                  <textarea
                    value={newPersonalNote}
                    onChange={e => setNewPersonalNote(e.target.value)}
                    placeholder="Write a personal note (pinned to current lesson)..."
                    rows={2}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={!newPersonalNote.trim()}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 font-bold text-xs transition"
                    >
                      Save Note
                    </button>
                  </div>
                </form>

                <div className="space-y-2">
                  {lesson.personal_notes.map(pn => (
                    <div key={pn.id} className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 flex items-start justify-between gap-3 text-xs">
                      <p className="text-slate-200 whitespace-pre-wrap">{pn.note_markdown}</p>
                      <button
                        onClick={() => handleDeletePersonalNote(pn.id)}
                        className="text-slate-500 hover:text-rose-400 text-[10px]"
                      >
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab !== 'transcript' && activeTab !== 'personal' && (
              <div className="space-y-2">
                <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-2">
                  Pinned Key Moments
                </p>
                {lesson.note?.timestamps && lesson.note.timestamps.length > 0 ? (
                  lesson.note.timestamps.map((ts, idx) => {
                    const m = Math.floor(ts.timestamp_seconds / 60);
                    const s = Math.floor(ts.timestamp_seconds % 60);
                    const formatted = `${m}:${s < 10 ? '0' : ''}${s}`;
                    return (
                      <button
                        key={idx}
                        onClick={() => seekVideo(ts.timestamp_seconds)}
                        className="w-full p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-800 border border-slate-800/80 transition flex items-center justify-between text-xs group text-left"
                      >
                        <span className="text-slate-200 font-medium group-hover:text-emerald-400 transition">
                          {ts.label}
                        </span>
                        <span className="font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                          {formatted}
                        </span>
                      </button>
                    );
                  })
                ) : (
                  <p className="text-xs text-slate-500 text-center py-4">No key timestamps tagged.</p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Pane: Deep Educational Teaching Material & In-Lesson Quiz */}
        <div className="flex-1 flex flex-col bg-[#0B0F17] overflow-hidden">
          {/* Header Switcher */}
          <div className="h-12 border-b border-slate-800 px-6 flex items-center gap-6 flex-shrink-0 bg-[#0E131F]">
            <button
              onClick={() => setActiveTab('notes')}
              className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider py-3 border-b-2 transition ${
                activeTab === 'notes'
                  ? 'text-emerald-400 border-emerald-400'
                  : 'text-slate-400 border-transparent hover:text-white'
              }`}
            >
              <FileText className="w-4 h-4" />
              Teaching Notes
            </button>
            <button
              onClick={() => setActiveTab('quiz')}
              className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider py-3 border-b-2 transition ${
                activeTab === 'quiz'
                  ? 'text-emerald-400 border-emerald-400'
                  : 'text-slate-400 border-transparent hover:text-white'
              }`}
            >
              <HelpCircle className="w-4 h-4" />
              Lesson Quiz {quiz ? `(${quiz.questions.length})` : ''}
            </button>
          </div>

          {/* Right Pane Scrollable Content */}
          <div className="flex-1 p-6 md:p-8 overflow-y-auto space-y-8">
            {/* TAB: TEACHING NOTES */}
            {activeTab === 'notes' && (
              <div className="space-y-8 max-w-3xl">
                {/* Core Markdown Study Material */}
                {lesson.note?.content_markdown ? (
                  <div className="prose prose-invert prose-emerald max-w-none prose-headings:font-bold prose-headings:tracking-tight prose-h1:text-2xl prose-h2:text-xl prose-p:text-slate-300 prose-p:leading-relaxed prose-pre:bg-slate-900 prose-pre:border prose-pre:border-slate-800 prose-code:text-emerald-400">
                    <ReactMarkdown>{lesson.note.content_markdown}</ReactMarkdown>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">No written notes generated for this lesson.</p>
                )}

                {/* Core Definitions Section */}
                {lesson.note?.definitions && lesson.note.definitions.length > 0 && (
                  <div className="p-6 rounded-2xl bg-[#111827] border border-slate-800 space-y-4">
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-emerald-400" />
                      Essential Terminology & Definitions
                    </h3>
                    <div className="grid grid-cols-1 gap-3">
                      {lesson.note.definitions.map((def, i) => (
                        <div key={i} className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800/80 space-y-1">
                          <span className="text-xs font-bold text-emerald-400">{def.term}</span>
                          <p className="text-xs text-slate-300 leading-relaxed">{def.definition}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Pitfalls & Gotchas */}
                {lesson.note?.pitfalls && lesson.note.pitfalls.length > 0 && (
                  <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/20 space-y-3">
                    <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4" />
                      Common Mistakes to Avoid
                    </h4>
                    <ul className="space-y-1.5 text-xs text-amber-200/90 list-disc list-inside">
                      {lesson.note.pitfalls.map((pitfall, i) => (
                        <li key={i}>{pitfall}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Practice Exercises */}
                {lesson.note?.practice_exercises && lesson.note.practice_exercises.length > 0 && (
                  <div className="p-6 rounded-2xl bg-[#111827] border border-slate-800 space-y-4">
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                      <Lightbulb className="w-4 h-4 text-emerald-400" />
                      Practice Exercises
                    </h3>
                    <div className="space-y-3">
                      {lesson.note.practice_exercises.map((ex, i) => (
                        <div key={i} className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
                          <p className="text-xs font-semibold text-slate-200">{ex.task}</p>
                          {ex.hint && (
                            <p className="text-[11px] text-slate-400 italic">Hint: {ex.hint}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB: IN-LESSON QUIZ (WITH REPLAY AT MOMENT!) */}
            {activeTab === 'quiz' && (
              <div className="space-y-6 max-w-2xl">
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-white">Knowledge-Check Assessment</h3>
                  <p className="text-xs text-slate-400">
                    Verify your understanding. Getting a question wrong will let you replay the exact moment of explanation.
                  </p>
                </div>

                {quiz && quiz.questions.length > 0 ? (
                  <div className="space-y-6">
                    {quiz.questions.map((q, idx) => {
                      const evalResult = quizResult?.evaluations.find(e => e.question_id === q.id);
                      const isAnswered = quizAnswers[q.id] !== undefined;

                      return (
                        <div
                          key={q.id}
                          className={`p-6 rounded-2xl border transition space-y-4 ${
                            evalResult
                              ? evalResult.is_correct
                                ? 'bg-emerald-950/20 border-emerald-500/40'
                                : 'bg-rose-950/20 border-rose-500/40'
                              : 'bg-[#111827] border-slate-800'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-4">
                            <span className="text-xs font-bold text-slate-400 font-mono">Q{idx + 1}</span>
                            {evalResult && (
                              <span
                                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                                  evalResult.is_correct
                                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                    : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                                }`}
                              >
                                {evalResult.is_correct ? 'Correct' : 'Incorrect'}
                              </span>
                            )}
                          </div>

                          <h4 className="text-sm font-semibold text-white leading-relaxed">
                            {q.question_text}
                          </h4>

                          {/* Options */}
                          <div className="space-y-2">
                            {q.options.map((opt, optIdx) => {
                              const isSelected = quizAnswers[q.id] === optIdx;
                              return (
                                <button
                                  key={optIdx}
                                  type="button"
                                  onClick={() => setQuizAnswers({ ...quizAnswers, [q.id]: optIdx })}
                                  disabled={quizResult !== null}
                                  className={`w-full p-3 rounded-xl border text-xs font-medium text-left transition flex items-center justify-between ${
                                    isSelected
                                      ? 'bg-emerald-500/10 border-emerald-500 text-emerald-300'
                                      : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                                  }`}
                                >
                                  <span>{opt}</span>
                                  {isSelected && <Check className="w-4 h-4 text-emerald-400" />}
                                </button>
                              );
                            })}
                          </div>

                          {/* Replay Moment CTA on Error! (CourseIt Signature Feature) */}
                          {evalResult && !evalResult.is_correct && evalResult.timestamp_reference !== undefined && (
                            <div className="p-4 rounded-xl bg-slate-900 border border-rose-500/30 space-y-2.5 animate-in fade-in">
                              <p className="text-xs text-rose-300 leading-relaxed">
                                {evalResult.explanation}
                              </p>
                              <button
                                type="button"
                                onClick={() => seekVideo(evalResult.timestamp_reference!)}
                                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-xs font-bold transition"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                Replay moment at{' '}
                                {Math.floor(evalResult.timestamp_reference! / 60)}:
                                {Math.floor(evalResult.timestamp_reference! % 60) < 10 ? '0' : ''}
                                {Math.floor(evalResult.timestamp_reference! % 60)} that explains this
                              </button>
                            </div>
                          )}

                          {evalResult && evalResult.is_correct && (
                            <p className="text-xs text-emerald-400 leading-relaxed">
                              {evalResult.explanation}
                            </p>
                          )}
                        </div>
                      );
                    })}

                    <div className="flex justify-end gap-3 pt-2">
                      {quizResult ? (
                        <button
                          type="button"
                          onClick={() => {
                            setQuizResult(null);
                            setQuizAnswers({});
                          }}
                          className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition"
                        >
                          Retake Quiz
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleQuizSubmit}
                          disabled={submittingQuiz || Object.keys(quizAnswers).length === 0}
                          className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 font-bold text-xs tracking-wide transition shadow"
                        >
                          {submittingQuiz ? 'Evaluating...' : 'Submit Answers'}
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 text-center py-8">
                    No quiz questions generated for this lesson.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
