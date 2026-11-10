import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  FileText,
  HelpCircle,
  RotateCcw,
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
      <div className="p-8 text-center text-slate-400 text-xs">
        Loading lesson workspace...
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
    <div className="flex flex-col h-screen overflow-hidden bg-[#0B0E14]">
      {/* Top Bar Navigation */}
      <header className="h-13 border-b border-slate-800 bg-[#0E121A] flex items-center justify-between px-5 py-2.5 flex-shrink-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to={`/courses/${courseId}`}
            className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition"
            title="Back to Course"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <span className="text-[10px] font-mono text-slate-400 block truncate">
              {lesson.course_title} · {lesson.module_title}
            </span>
            <h2 className="text-xs font-bold text-slate-100 truncate">
              Lesson {lesson.order_index}: {lesson.title}
            </h2>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleToggleBookmark}
            className={`p-1.5 rounded-md text-xs font-medium transition flex items-center gap-1 border ${
              lesson.is_bookmarked
                ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                : 'text-slate-400 border-slate-800 hover:text-white hover:bg-slate-800'
            }`}
            title="Bookmark lesson"
          >
            <Bookmark className={`w-3.5 h-3.5 ${lesson.is_bookmarked ? 'fill-current' : ''}`} />
          </button>

          <button
            onClick={handleToggleComplete}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition flex items-center gap-1.5 ${
              lesson.is_completed
                ? 'bg-emerald-500 text-slate-950 font-bold'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {lesson.is_completed ? 'Completed' : 'Mark Complete'}
          </button>
        </div>
      </header>

      {/* Main Dual-Pane Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Left Pane: Embedded Video & Transcript */}
        <div className="w-full lg:w-[46%] flex-shrink-0 border-r border-slate-800 bg-[#0E121A] flex flex-col p-4 overflow-y-auto space-y-3.5">
          {/* YouTube Video Player */}
          {lesson.primary_video_id ? (
            <YouTubeEmbed
              videoId={lesson.primary_video_id}
              startSeconds={lesson.video_start_seconds}
              endSeconds={lesson.video_end_seconds}
              seekToSeconds={seekTimestamp}
            />
          ) : (
            <div className="w-full aspect-video rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500 text-xs">
              No video attached to this lesson
            </div>
          )}

          {/* Subtabs for Left Pane */}
          <div className="flex items-center gap-1.5 border-b border-slate-800/80 pb-2">
            <button
              onClick={() => setActiveTab('notes')}
              className="text-[11px] font-semibold text-slate-400 hover:text-white px-2 py-1"
            >
              Key Moments
            </button>
            <button
              onClick={() => setActiveTab('transcript')}
              className={`text-[11px] font-semibold px-2 py-1 transition ${
                activeTab === 'transcript' ? 'text-emerald-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              Transcript ({lesson.transcript_chunks.length})
            </button>
            <button
              onClick={() => setActiveTab('personal')}
              className={`text-[11px] font-semibold px-2 py-1 transition ${
                activeTab === 'personal' ? 'text-emerald-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              Notes ({lesson.personal_notes.length})
            </button>
          </div>

          {/* Subtab Content Area */}
          <div className="flex-1 overflow-y-auto max-h-[360px] pr-1 space-y-1.5">
            {activeTab === 'transcript' && (
              <div className="space-y-1.5">
                {lesson.transcript_chunks.length > 0 ? (
                  lesson.transcript_chunks.map((c, i) => {
                    const m = Math.floor(c.start_seconds / 60);
                    const s = Math.floor(c.start_seconds % 60);
                    const formatted = `${m}:${s < 10 ? '0' : ''}${s}`;

                    return (
                      <div
                        key={i}
                        onClick={() => seekVideo(c.start_seconds)}
                        className="p-2 rounded-md bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800/60 transition cursor-pointer flex items-start gap-2 text-xs group"
                      >
                        <span className="font-mono text-[10px] text-emerald-400 group-hover:underline flex-shrink-0 pt-0.5">
                          [{formatted}]
                        </span>
                        <p className="text-slate-300 leading-relaxed text-[11px]">{c.text}</p>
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
              <div className="space-y-3">
                <form onSubmit={handleAddPersonalNote} className="space-y-1.5">
                  <textarea
                    value={newPersonalNote}
                    onChange={e => setNewPersonalNote(e.target.value)}
                    placeholder="Write a personal note for this lesson..."
                    rows={2}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={!newPersonalNote.trim()}
                      className="px-2.5 py-1 rounded-md bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 font-semibold text-xs transition"
                    >
                      Save Note
                    </button>
                  </div>
                </form>

                <div className="space-y-1.5">
                  {lesson.personal_notes.map(pn => (
                    <div key={pn.id} className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 flex items-start justify-between gap-2 text-xs">
                      <p className="text-slate-300 text-[11px] whitespace-pre-wrap">{pn.note_markdown}</p>
                      <button
                        onClick={() => handleDeletePersonalNote(pn.id)}
                        className="text-slate-500 hover:text-rose-400 text-[10px] flex-shrink-0"
                      >
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab !== 'transcript' && activeTab !== 'personal' && (
              <div className="space-y-1.5">
                {lesson.note?.timestamps && lesson.note.timestamps.length > 0 ? (
                  lesson.note.timestamps.map((ts, idx) => {
                    const m = Math.floor(ts.timestamp_seconds / 60);
                    const s = Math.floor(ts.timestamp_seconds % 60);
                    const formatted = `${m}:${s < 10 ? '0' : ''}${s}`;
                    return (
                      <button
                        key={idx}
                        onClick={() => seekVideo(ts.timestamp_seconds)}
                        className="w-full p-2 rounded-lg bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800/60 transition flex items-center justify-between text-xs group text-left"
                      >
                        <span className="text-slate-300 font-medium group-hover:text-emerald-400 truncate text-[11px]">
                          {ts.label}
                        </span>
                        <span className="font-mono text-[10px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/20">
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

        {/* Right Pane: Reading Surface & Quiz */}
        <div className="flex-1 flex flex-col bg-[#0B0E14] overflow-hidden">
          {/* Header Switcher */}
          <div className="h-11 border-b border-slate-800 px-6 flex items-center gap-6 flex-shrink-0 bg-[#0E121A]">
            <button
              onClick={() => setActiveTab('notes')}
              className={`flex items-center gap-1.5 text-xs font-semibold py-2.5 border-b-2 transition ${
                activeTab === 'notes'
                  ? 'text-emerald-400 border-emerald-400'
                  : 'text-slate-400 border-transparent hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Teaching Notes
            </button>
            <button
              onClick={() => setActiveTab('quiz')}
              className={`flex items-center gap-1.5 text-xs font-semibold py-2.5 border-b-2 transition ${
                activeTab === 'quiz'
                  ? 'text-emerald-400 border-emerald-400'
                  : 'text-slate-400 border-transparent hover:text-white'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              Lesson Quiz {quiz ? `(${quiz.questions.length})` : ''}
            </button>
          </div>

          {/* Reading Surface */}
          <div className="flex-1 p-6 md:p-8 overflow-y-auto space-y-6">
            {activeTab === 'notes' && (
              <div className="space-y-6 max-w-3xl">
                {/* Core Markdown Teaching Notes */}
                {lesson.note?.content_markdown ? (
                  <div className="prose prose-invert prose-emerald max-w-none text-slate-300 prose-headings:font-bold prose-headings:text-slate-100 prose-h1:text-xl prose-h2:text-lg prose-p:leading-relaxed prose-pre:bg-slate-900/90 prose-pre:border prose-pre:border-slate-800 prose-code:text-emerald-400 prose-code:font-mono text-sm">
                    <ReactMarkdown>{lesson.note.content_markdown}</ReactMarkdown>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">No written notes generated for this lesson.</p>
                )}

                {/* Terminology & Definitions */}
                {lesson.note?.definitions && lesson.note.definitions.length > 0 && (
                  <div className="p-4 rounded-xl bg-[#121721] border border-slate-800 space-y-3">
                    <span className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
                      Terminology & Definitions
                    </span>
                    <div className="grid grid-cols-1 gap-2">
                      {lesson.note.definitions.map((def, i) => (
                        <div key={i} className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800/80 space-y-0.5">
                          <span className="text-xs font-bold text-emerald-400">{def.term}</span>
                          <p className="text-xs text-slate-300 leading-relaxed">{def.definition}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Common Pitfalls */}
                {lesson.note?.pitfalls && lesson.note.pitfalls.length > 0 && (
                  <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 space-y-2">
                    <span className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Common Mistakes to Avoid
                    </span>
                    <ul className="space-y-1 text-xs text-amber-200/90 list-disc list-inside">
                      {lesson.note.pitfalls.map((pitfall, i) => (
                        <li key={i}>{pitfall}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Practice Exercises */}
                {lesson.note?.practice_exercises && lesson.note.practice_exercises.length > 0 && (
                  <div className="p-4 rounded-xl bg-[#121721] border border-slate-800 space-y-3">
                    <span className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                      <Lightbulb className="w-3.5 h-3.5 text-emerald-400" />
                      Practice Challenge
                    </span>
                    <div className="space-y-2">
                      {lesson.note.practice_exercises.map((ex, i) => (
                        <div key={i} className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 space-y-1">
                          <p className="text-xs font-medium text-slate-200">{ex.task}</p>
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

            {/* In-Lesson Quiz */}
            {activeTab === 'quiz' && (
              <div className="space-y-5 max-w-2xl">
                <div className="space-y-0.5">
                  <h3 className="text-sm font-bold text-slate-100">Knowledge-Check Assessment</h3>
                  <p className="text-xs text-slate-400">
                    Verify what you've learned. Missed questions will let you replay the exact explanation moment.
                  </p>
                </div>

                {quiz && quiz.questions.length > 0 ? (
                  <div className="space-y-4">
                    {quiz.questions.map((q, idx) => {
                      const evalResult = quizResult?.evaluations.find(e => e.question_id === q.id);

                      return (
                        <div
                          key={q.id}
                          className={`p-4 rounded-xl border transition space-y-3 ${
                            evalResult
                              ? evalResult.is_correct
                                ? 'bg-emerald-950/20 border-emerald-500/40'
                                : 'bg-rose-950/20 border-rose-500/40'
                              : 'bg-[#121721] border-slate-800'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <span className="text-[10px] font-mono text-slate-400 font-semibold">Q{idx + 1}</span>
                            {evalResult && (
                              <span
                                className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.2 rounded ${
                                  evalResult.is_correct
                                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                    : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                                }`}
                              >
                                {evalResult.is_correct ? 'Correct' : 'Incorrect'}
                              </span>
                            )}
                          </div>

                          <h4 className="text-xs font-semibold text-slate-100 leading-snug">
                            {q.question_text}
                          </h4>

                          <div className="space-y-1.5">
                            {q.options.map((opt, optIdx) => {
                              const isSelected = quizAnswers[q.id] === optIdx;
                              return (
                                <button
                                  key={optIdx}
                                  type="button"
                                  onClick={() => setQuizAnswers({ ...quizAnswers, [q.id]: optIdx })}
                                  disabled={quizResult !== null}
                                  className={`w-full p-2.5 rounded-lg border text-xs font-medium text-left transition flex items-center justify-between ${
                                    isSelected
                                      ? 'bg-emerald-500/10 border-emerald-500 text-emerald-300'
                                      : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                                  }`}
                                >
                                  <span>{opt}</span>
                                  {isSelected && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                                </button>
                              );
                            })}
                          </div>

                          {/* Replay Moment Button */}
                          {evalResult && !evalResult.is_correct && evalResult.timestamp_reference !== undefined && (
                            <div className="p-3 rounded-lg bg-slate-900 border border-rose-500/30 space-y-2 animate-in fade-in">
                              <p className="text-xs text-rose-300 leading-relaxed">
                                {evalResult.explanation}
                              </p>
                              <button
                                type="button"
                                onClick={() => seekVideo(evalResult.timestamp_reference!)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-[11px] font-semibold transition"
                              >
                                <RotateCcw className="w-3 h-3" />
                                Replay moment at{' '}
                                {Math.floor(evalResult.timestamp_reference! / 60)}:
                                {Math.floor(evalResult.timestamp_reference! % 60) < 10 ? '0' : ''}
                                {Math.floor(evalResult.timestamp_reference! % 60)}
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

                    <div className="flex justify-end gap-2 pt-1">
                      {quizResult ? (
                        <button
                          type="button"
                          onClick={() => {
                            setQuizResult(null);
                            setQuizAnswers({});
                          }}
                          className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition"
                        >
                          Retake Quiz
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleQuizSubmit}
                          disabled={submittingQuiz || Object.keys(quizAnswers).length === 0}
                          className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 font-semibold text-xs tracking-wide transition"
                        >
                          {submittingQuiz ? 'Evaluating...' : 'Submit Answers'}
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 text-center py-6">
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
