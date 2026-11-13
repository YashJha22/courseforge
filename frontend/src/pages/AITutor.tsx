import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { CourseResponse, CourseDetailResponse, Citation } from '../types';
import { useSEO } from '../hooks/useSEO';

export const AITutor: React.FC = () => {
  useSEO({
    title: 'AI Tutor — CourseForge',
    description: 'Ask questions, review concepts with timestamp citations, and test your retention with adaptive quizzes.',
  });
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const courseIdParam = searchParams.get('courseId') ? parseInt(searchParams.get('courseId')!, 10) : null;
  const lessonIdParam = searchParams.get('lessonId') ? parseInt(searchParams.get('lessonId')!, 10) : null;

  const [courses, setCourses] = useState<CourseResponse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(courseIdParam);
  const [courseDetail, setCourseDetail] = useState<CourseDetailResponse | null>(null);
  const [selectedLessonId, setSelectedLessonId] = useState<number | null>(lessonIdParam);

  const [mode, setMode] = useState<'standard' | 'quiz' | 'socratic'>('standard');
  const [message, setMessage] = useState('');
  const [chatHistory, setChatHistory] = useState<
    Array<{ role: 'user' | 'assistant'; text: string; citations?: Citation[] }>
  >([]);
  const [conversations, setConversations] = useState<any[]>([]);
  const [conversationId, setConversationId] = useState<number | undefined>(undefined);

  // Status progression: 'idle' | 'retrieving' | 'generating' | 'completed' | 'error'
  const [status, setStatus] = useState<'idle' | 'retrieving' | 'generating' | 'completed' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const chatBottomRef = useRef<HTMLDivElement>(null);

  // 1. Fetch all courses
  useEffect(() => {
    api.getCourses()
      .then(data => {
        setCourses(data);
        if (data.length > 0 && !selectedCourseId) {
          const initialId = courseIdParam || data[0].id;
          setSelectedCourseId(initialId);
        }
      })
      .catch(console.error);
  }, []);

  // 2. When course changes, load full course details (lessons) and conversation history
  useEffect(() => {
    if (!selectedCourseId) return;

    api.getCourseDetail(selectedCourseId)
      .then(detail => {
        setCourseDetail(detail);
        if (lessonIdParam) {
          setSelectedLessonId(lessonIdParam);
        } else if (detail.modules && detail.modules.length > 0 && detail.modules[0].lessons.length > 0) {
          // Default to first lesson if not set
          setSelectedLessonId(prev => prev ?? detail.modules[0].lessons[0].id);
        }
      })
      .catch(console.error);

    // Fetch conversations
    api.getConversations(selectedCourseId)
      .then(convList => {
        setConversations(convList);
        // If there are existing conversations and no current conversation selected, load the latest
        if (convList && convList.length > 0 && !conversationId) {
          const latest = convList[0];
          setConversationId(latest.id);
          if (latest.lesson_id) {
            setSelectedLessonId(latest.lesson_id);
          }
          if (latest.messages && latest.messages.length > 0) {
            setChatHistory(
              latest.messages.map((m: any) => ({
                role: m.role,
                text: m.content,
                citations: m.citations
              }))
            );
          }
        }
      })
      .catch(console.error);
  }, [selectedCourseId]);

  // Scroll to bottom when history changes or status updates
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, status]);

  // Start new conversation thread
  const handleStartNewConversation = () => {
    setConversationId(undefined);
    setChatHistory([]);
    setErrorMessage(null);
    setStatus('idle');
  };

  // Switch to existing conversation thread
  const handleSelectConversation = (conv: any) => {
    setConversationId(conv.id);
    if (conv.lesson_id) {
      setSelectedLessonId(conv.lesson_id);
    }
    setChatHistory(
      (conv.messages || []).map((m: any) => ({
        role: m.role,
        text: m.content,
        citations: m.citations
      }))
    );
    setErrorMessage(null);
    setStatus('idle');
  };

  // Flatten lessons from course detail
  const allLessons = courseDetail?.modules?.flatMap((m: any) => m.lessons) || [];
  const selectedLesson = allLessons.find((l: any) => l.id === selectedLessonId);

  // Send message
  const handleSend = async (e?: React.FormEvent, overrideText?: string) => {
    if (e) e.preventDefault();
    const textToSend = (overrideText || message).trim();
    if (!textToSend || !selectedCourseId || status === 'retrieving' || status === 'generating') return;

    setMessage('');
    setErrorMessage(null);
    setChatHistory(prev => [...prev, { role: 'user', text: textToSend }]);
    setStatus('retrieving');

    // Multi-phase status progression
    const timer = setTimeout(() => {
      setStatus(prev => (prev === 'retrieving' ? 'generating' : prev));
    }, 1500);

    // Safeguard timeout to guarantee no indefinite loading
    const safeguardTimer = setTimeout(() => {
      setStatus(curr => {
        if (curr === 'retrieving' || curr === 'generating') {
          setErrorMessage('Tutor response timed out after 45 seconds. Please ensure Ollama is active and retry.');
          return 'error';
        }
        return curr;
      });
    }, 45000);

    try {
      const res = await api.chatWithTutor({
        course_id: selectedCourseId,
        message: textToSend,
        lesson_id: selectedLessonId || undefined,
        conversation_id: conversationId,
        mode: mode === 'quiz' ? 'quiz' : mode === 'socratic' ? 'socratic' : 'standard'
      });

      clearTimeout(timer);
      clearTimeout(safeguardTimer);
      setConversationId(res.conversation_id);
      setChatHistory(prev => [
        ...prev,
        { role: 'assistant', text: res.reply, citations: res.citations }
      ]);
      setStatus('completed');

      // Refresh conversations list in background
      api.getConversations(selectedCourseId).then(setConversations).catch(() => {});
    } catch (err: any) {
      clearTimeout(timer);
      clearTimeout(safeguardTimer);
      setStatus('error');
      const errDetail = err.message || 'Error connecting to local AI Tutor service.';
      setErrorMessage(errDetail);
      setChatHistory(prev => [
        ...prev,
        {
          role: 'assistant',
          text: `Unable to complete tutor response: ${errDetail}. Please check your connection and try again.`
        }
      ]);
    } finally {
      clearTimeout(timer);
      clearTimeout(safeguardTimer);
      setTimeout(() => {
        setStatus(curr => (curr === 'completed' ? 'idle' : curr));
      }, 1000);
    }
  };

  // Quick suggestions based on mode
  const getSuggestions = () => {
    if (mode === 'quiz') {
      return [
        'Quiz me on this',
        'Test my understanding of key concepts',
        'Ask me a diagnostic challenge question'
      ];
    }
    if (mode === 'socratic') {
      return [
        'Help me understand how this works',
        'Walk me through the reasoning step-by-step',
        'Why would we choose this architecture?'
      ];
    }
    return [
      'Give me an example',
      'Explain how this works internally',
      'What are common pitfalls to avoid?'
    ];
  };

  const selectedCourse = courses.find(c => c.id === selectedCourseId) || courses[0];

  return (
    <div className="py-10 px-8 md:px-14 max-w-6xl mx-auto min-h-screen flex flex-col justify-between">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-12 flex-1">
        {/* Left Column: Course, Lesson, and Earlier Conversations */}
        <div className="md:col-span-4 space-y-8 border-b md:border-b-0 md:border-r border-[#E1DBD0] pr-0 md:pr-8 pb-6 md:pb-0 flex flex-col justify-between">
          <div className="space-y-6">
            {/* Course Selector */}
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-2">
                Course
              </p>
              {courses.length > 1 ? (
                <select
                  value={selectedCourseId || ''}
                  onChange={e => {
                    const cid = parseInt(e.target.value, 10);
                    setSelectedCourseId(cid);
                    setSelectedLessonId(null);
                    setSearchParams({ courseId: cid.toString() });
                    handleStartNewConversation();
                  }}
                  className="font-serif text-lg font-normal text-[#1B1A17] bg-transparent border-b border-[#BCB7AE] pb-1 w-full focus:outline-none"
                >
                  {courses.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              ) : (
                <h2 className="font-serif text-lg font-normal text-[#1B1A17] leading-snug">
                  {selectedCourse?.title || 'FastAPI from Zero to Production'}
                </h2>
              )}
            </div>

            {/* Lesson Context Selector */}
            {allLessons.length > 0 && (
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-2">
                  Active Lesson Context
                </p>
                <select
                  value={selectedLessonId || ''}
                  onChange={e => {
                    const lid = e.target.value ? parseInt(e.target.value, 10) : null;
                    setSelectedLessonId(lid);
                    if (lid && selectedCourseId) {
                      setSearchParams({ courseId: selectedCourseId.toString(), lessonId: lid.toString() });
                    }
                  }}
                  className="font-serif text-sm text-[#262522] bg-transparent border-b border-[#BCB7AE] pb-1 w-full focus:outline-none truncate"
                >
                  <option value="">All Lessons (Entire Course)</option>
                  {allLessons.map((l: any) => (
                    <option key={l.id} value={l.id}>
                      {l.order_index}. {l.title} ({l.estimated_minutes} min)
                    </option>
                  ))}
                </select>
                {selectedLesson && (
                  <p className="text-[10px] text-[#6B655B] mt-1 font-mono">
                    Timestamps: {Math.floor(selectedLesson.video_start_seconds / 60)}:00 – {Math.floor(selectedLesson.video_end_seconds / 60)}:00
                  </p>
                )}
              </div>
            )}

            {/* Conversation Threads (Earlier) */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B]">
                  Earlier
                </p>
                <button
                  type="button"
                  onClick={handleStartNewConversation}
                  className="text-[10px] uppercase tracking-wider font-mono text-[#7A2E2A] hover:underline cursor-pointer"
                >
                  + New Chat
                </button>
              </div>

              {conversations.length > 0 ? (
                <div className="divide-y divide-[#E1DBD0]/70 text-xs max-h-60 overflow-y-auto pr-1">
                  {conversations.map((c) => {
                    const isSelected = conversationId === c.id;
                    return (
                      <div
                        key={c.id}
                        onClick={() => handleSelectConversation(c)}
                        className={`py-2.5 font-serif text-sm cursor-pointer transition-colors ${
                          isSelected
                            ? 'text-[#7A2E2A] font-semibold'
                            : 'text-[#262522] hover:text-[#7A2E2A]'
                        }`}
                      >
                        <p className="truncate">{c.title || 'Conversation'}</p>
                        <span className="text-[9px] font-mono text-[#8C867D]">
                          {new Date(c.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#8C867D] italic">No prior conversations for this course.</p>
              )}
            </div>
          </div>

          {/* Quick Info Box */}
          <div className="p-3 bg-[#EFE9DD]/50 border border-[#E1DBD0] text-[11px] text-[#6B655B] space-y-1">
            <p className="font-semibold text-[#1B1A17] uppercase tracking-wider text-[10px]">Grounded Learning</p>
            <p>Answers and diagnostic questions are grounded in verified transcript timestamps and lesson notes.</p>
          </div>
        </div>

        {/* Right Column: Chat Stream */}
        <div className="md:col-span-8 flex flex-col justify-between space-y-8 min-h-[500px]">
          {/* Top Mode Switcher */}
          <div className="flex items-center gap-8 text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] border-b border-[#E1DBD0] pb-3">
            <button
              onClick={() => setMode('standard')}
              className={`transition-colors ${mode === 'standard' ? 'text-[#7A2E2A] underline underline-offset-8 font-semibold' : 'hover:text-[#1B1A17]'}`}
            >
              Explain
            </button>
            <button
              onClick={() => setMode('quiz')}
              className={`transition-colors ${mode === 'quiz' ? 'text-[#7A2E2A] underline underline-offset-8 font-semibold' : 'hover:text-[#1B1A17]'}`}
            >
              Quiz Me
            </button>
            <button
              onClick={() => setMode('socratic')}
              className={`transition-colors ${mode === 'socratic' ? 'text-[#7A2E2A] underline underline-offset-8 font-semibold' : 'hover:text-[#1B1A17]'}`}
            >
              Socratic
            </button>
          </div>

          {/* Conversation History Stream */}
          <div className="space-y-8 flex-1 overflow-y-auto max-h-[60vh] pr-2">
            {chatHistory.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <p className="font-serif text-2xl text-[#1B1A17]">
                  {mode === 'quiz' ? 'Diagnostic Quiz Ready' : mode === 'socratic' ? 'Socratic Inquiry' : 'Course Tutor'}
                </p>
                <p className="text-sm text-[#6B655B] max-w-md mx-auto leading-relaxed">
                  {mode === 'quiz'
                    ? 'Test your understanding one question at a time. Click "Quiz me on this" to start.'
                    : mode === 'socratic'
                    ? 'Explore concepts through guided inquiry. The tutor will provide progressive hints rather than direct answers.'
                    : 'Ask any question about the lectures, concepts, or code examples.'}
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  {getSuggestions().map((s, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSend(undefined, s)}
                      className="text-xs font-serif text-[#7A2E2A] bg-[#EFE9DD] px-3 py-1.5 border border-[#E1DBD0] hover:border-[#7A2E2A]/50 transition"
                    >
                      {s} →
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              chatHistory.map((msg, idx) => (
                <div key={idx} className="space-y-2">
                  <p className="text-[11px] uppercase tracking-[0.15em] font-medium text-[#6B655B]">
                    {msg.role === 'user' ? 'You' : 'Tutor'}
                  </p>
                  {msg.role === 'user' ? (
                    <h3 className="font-serif text-2xl md:text-3xl font-normal text-[#1B1A17] leading-snug">
                      {msg.text}
                    </h3>
                  ) : (
                    <div>
                      <div className="font-serif text-lg text-[#262522] leading-relaxed whitespace-pre-wrap mb-3">
                        {msg.text}
                      </div>

                      {/* Clickable Citations (Issue 3) */}
                      {msg.citations && msg.citations.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <span className="text-[10px] uppercase font-mono text-[#8C867D]">Verified Sources:</span>
                          {msg.citations.map((c, cIdx) => {
                            const targetLessonId = c.lesson_id || selectedLessonId || (allLessons[0]?.id);
                            const seekSec = Math.floor(c.timestamp_seconds || 0);
                            return (
                              <button
                                type="button"
                                key={cIdx}
                                onClick={() => {
                                  if (selectedCourseId && targetLessonId) {
                                    navigate(`/courses/${selectedCourseId}/lessons/${targetLessonId}?t=${seekSec}`);
                                  }
                                }}
                                className="font-mono text-xs text-[#7A2E2A] hover:text-[#5A201D] bg-[#EFE9DD]/70 hover:bg-[#EFE9DD] px-2 py-0.5 border border-[#E1DBD0] transition-colors cursor-pointer flex items-center gap-1"
                                title={`Jump to ${c.timestamp_formatted || seekSec}s in lesson`}
                              >
                                <span>▶</span>
                                <span>{c.timestamp_formatted || `${Math.floor(seekSec / 60)}:${String(seekSec % 60).padStart(2, '0')}`}</span>
                                {c.video_title && <span className="opacity-70 truncate max-w-[140px]">· {c.video_title}</span>}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}

            {/* Status Indicator (Issue 2) */}
            {(status === 'retrieving' || status === 'generating') && (
              <div className="space-y-2 border-l-2 border-[#7A2E2A] pl-3 py-1">
                <p className="text-[11px] uppercase tracking-[0.15em] font-medium text-[#7A2E2A]">
                  Tutor · {status === 'retrieving' ? 'Retrieving Course Context' : 'Formulating Response'}
                </p>
                <p className="font-serif italic text-base text-[#6B655B]">
                  {status === 'retrieving'
                    ? 'Consulting transcripts and course notes...'
                    : 'Synthesizing verified pedagogical answer with timestamp citations...'}
                </p>
              </div>
            )}

            {status === 'error' && errorMessage && (
              <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-800 space-y-2">
                <p className="font-semibold">Request failed to complete.</p>
                <p>{errorMessage}</p>
                <button
                  type="button"
                  onClick={() => handleSend(undefined, chatHistory[chatHistory.length - 1]?.text)}
                  className="underline text-red-900 font-medium"
                >
                  Retry previous request
                </button>
              </div>
            )}

            <div ref={chatBottomRef} />
          </div>

          {/* Bottom Input Area */}
          <div className="pt-6 border-t border-[#E1DBD0]">
            {/* Quick Answer Pills for Quizzes */}
            {(() => {
              const lastAsst = [...chatHistory].reverse().find(m => m.role === 'assistant');
              const hasMcq = mode === 'quiz' && lastAsst && /[A-D]\)/.test(lastAsst.text);
              if (!hasMcq) return null;
              return (
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-[10px] uppercase font-mono text-[#6B655B] tracking-wider">Answer:</span>
                  {['Option A', 'Option B', 'Option C', 'Option D'].map(opt => (
                    <button
                      key={opt}
                      type="button"
                      disabled={status === 'retrieving' || status === 'generating'}
                      onClick={() => handleSend(undefined, opt)}
                      className="font-serif text-xs px-3 py-1 bg-[#EFE9DD] hover:bg-[#E1DBD0] border border-[#BCB7AE] text-[#1B1A17] font-medium transition-colors disabled:opacity-40"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              );
            })()}

            {/* Quick Action Suggestions */}
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#6B655B] mb-4">
              {getSuggestions().map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={status === 'retrieving' || status === 'generating'}
                  onClick={() => handleSend(undefined, s)}
                  className="hover:text-[#1B1A17] underline text-left disabled:opacity-40"
                >
                  {s}
                </button>
              ))}
            </div>

            <p className="text-[10px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-2">
              Ask about {selectedLesson ? `"${selectedLesson.title}"` : 'this course'}
            </p>

            <form onSubmit={handleSend} className="relative">
              <input
                type="text"
                value={message}
                onChange={e => setMessage(e.target.value)}
                placeholder={
                  mode === 'quiz'
                    ? "Type your answer or 'Quiz me on this'"
                    : mode === 'socratic'
                    ? 'Share your thought or question'
                    : 'Type your question'
                }
                disabled={status === 'retrieving' || status === 'generating'}
                className="w-full bg-transparent py-2.5 text-base text-[#1B1A17] placeholder-[#948B83] border-b border-[#1B1A17] focus:outline-none font-serif pr-16"
              />
              <button
                type="submit"
                disabled={!message.trim() || status === 'retrieving' || status === 'generating'}
                className="absolute right-0 bottom-2 text-xs uppercase tracking-wider font-medium text-[#1B1A17] hover:text-[#7A2E2A] disabled:opacity-30"
              >
                {status === 'retrieving' || status === 'generating' ? '...' : 'Ask'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
