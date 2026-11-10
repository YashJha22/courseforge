import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { CourseResponse, Citation } from '../types';

export const AITutor: React.FC = () => {
  const [courses, setCourses] = useState<CourseResponse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [mode, setMode] = useState<'standard' | 'quiz' | 'socratic'>('standard');
  const [message, setMessage] = useState('');
  const [chatHistory, setChatHistory] = useState<
    Array<{ role: 'user' | 'assistant'; text: string; citations?: Citation[] }>
  >([
    {
      role: 'user',
      text: 'Why would I use Depends instead of calling the function myself?'
    },
    {
      role: 'assistant',
      text: 'Because FastAPI manages the call for you: it runs once per request, can be overridden in tests, and can itself depend on other functions, such as a database session.',
      citations: [
        { video_id: 'vid1', video_title: '3.2', timestamp_seconds: 546, timestamp_formatted: '3.2 · 09:06' },
        { video_id: 'vid1', video_title: '3.2', timestamp_seconds: 1050, timestamp_formatted: '3.2 · 17:30' }
      ]
    }
  ]);
  const [sending, setSending] = useState(false);
  const [conversationId, setConversationId] = useState<number | undefined>(undefined);

  useEffect(() => {
    api.getCourses()
      .then(data => {
        setCourses(data);
        if (data.length > 0) {
          setSelectedCourseId(data[0].id);
        }
      })
      .catch(console.error);
  }, []);

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!message.trim() || !selectedCourseId || sending) return;

    const userText = message.trim();
    setMessage('');
    setChatHistory(prev => [...prev, { role: 'user', text: userText }]);
    setSending(true);

    try {
      const res = await api.chatWithTutor({
        course_id: selectedCourseId,
        message: userText,
        conversation_id: conversationId,
        mode: mode === 'quiz' ? 'practice' : mode === 'socratic' ? 'hint' : 'standard'
      });
      setConversationId(res.conversation_id);
      setChatHistory(prev => [
        ...prev,
        { role: 'assistant', text: res.reply, citations: res.citations }
      ]);
    } catch (err: any) {
      setChatHistory(prev => [
        ...prev,
        {
          role: 'assistant',
          text: `Error connecting to AI Tutor: ${err.message || 'Please check your local Ollama connection.'}`
        }
      ]);
    } finally {
      setSending(false);
    }
  };

  const selectedCourse = courses.find(c => c.id === selectedCourseId) || courses[0];

  return (
    <div className="py-10 px-8 md:px-14 max-w-6xl mx-auto min-h-screen flex flex-col justify-between">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-12">
        {/* Left Column: Course & Earlier */}
        <div className="md:col-span-4 space-y-8 border-b md:border-b-0 md:border-r border-[#E1DBD0] pr-0 md:pr-8 pb-6 md:pb-0">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-2">
              Course
            </p>
            {courses.length > 1 ? (
              <select
                value={selectedCourseId || ''}
                onChange={e => setSelectedCourseId(parseInt(e.target.value, 10))}
                className="font-serif text-xl font-normal text-[#1B1A17] bg-transparent border-b border-[#BCB7AE] pb-1 w-full focus:outline-none"
              >
                {courses.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            ) : (
              <h2 className="font-serif text-xl font-normal text-[#1B1A17] leading-snug">
                {selectedCourse?.title || 'FastAPI from Zero to Production'}
              </h2>
            )}
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-3">
              Earlier
            </p>
            <div className="divide-y divide-[#E1DBD0]/70 text-xs">
              <div
                onClick={() => setMessage('What is the difference between sync and async routes?')}
                className="py-2.5 font-serif text-sm text-[#262522] hover:text-[#7A2E2A] cursor-pointer transition-colors"
              >
                Sync vs async routes
              </div>
              <div
                onClick={() => setMessage('How do Pydantic v2 validators work?')}
                className="py-2.5 font-serif text-sm text-[#262522] hover:text-[#7A2E2A] cursor-pointer transition-colors"
              >
                Pydantic v2 validators
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Chat Stream */}
        <div className="md:col-span-8 flex flex-col justify-between space-y-8 min-h-[500px]">
          {/* Top Mode Switcher */}
          <div className="flex items-center gap-8 text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B]">
            <button
              onClick={() => setMode('standard')}
              className={`transition-colors ${mode === 'standard' ? 'text-[#7A2E2A] underline underline-offset-4' : 'hover:text-[#1B1A17]'}`}
            >
              Explain
            </button>
            <button
              onClick={() => setMode('quiz')}
              className={`transition-colors ${mode === 'quiz' ? 'text-[#7A2E2A] underline underline-offset-4' : 'hover:text-[#1B1A17]'}`}
            >
              Quiz Me
            </button>
            <button
              onClick={() => setMode('socratic')}
              className={`transition-colors ${mode === 'socratic' ? 'text-[#7A2E2A] underline underline-offset-4' : 'hover:text-[#1B1A17]'}`}
            >
              Socratic
            </button>
          </div>

          {/* Conversation History */}
          <div className="space-y-8 flex-1">
            {chatHistory.map((msg, idx) => (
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
                    <p className="font-serif text-lg text-[#262522] leading-relaxed mb-3">
                      {msg.text}
                    </p>
                    {msg.citations && msg.citations.length > 0 && (
                      <div className="flex flex-wrap gap-3">
                        {msg.citations.map((c, cIdx) => (
                          <span
                            key={cIdx}
                            className="font-mono text-xs text-[#6B655B] hover:text-[#7A2E2A] underline cursor-pointer"
                          >
                            {c.timestamp_formatted || `${c.video_title} · ${Math.floor(c.timestamp_seconds / 60)}:${String(c.timestamp_seconds % 60).padStart(2, '0')}`}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="space-y-2">
                <p className="text-[11px] uppercase tracking-[0.15em] font-medium text-[#6B655B]">Tutor</p>
                <p className="font-serif italic text-base text-[#6B655B]">Consulting transcripts and course notes...</p>
              </div>
            )}
          </div>

          {/* Bottom Input Area */}
          <div className="pt-6 border-t border-[#E1DBD0]">
            <div className="flex items-center gap-6 text-xs text-[#6B655B] mb-4">
              <button
                type="button"
                onClick={() => setMessage('Give me an example')}
                className="hover:text-[#1B1A17] underline"
              >
                Give me an example
              </button>
              <button
                type="button"
                onClick={() => setMessage('Quiz me on this')}
                className="hover:text-[#1B1A17] underline"
              >
                Quiz me on this
              </button>
            </div>

            <p className="text-[10px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-2">
              Ask about this course
            </p>

            <form onSubmit={handleSend} className="relative">
              <input
                type="text"
                value={message}
                onChange={e => setMessage(e.target.value)}
                placeholder="Type your question"
                disabled={sending}
                className="w-full bg-transparent py-2.5 text-base text-[#1B1A17] placeholder-[#948B83] border-b border-[#1B1A17] focus:outline-none font-serif"
              />
              <button
                type="submit"
                disabled={!message.trim() || sending}
                className="absolute right-0 bottom-2 text-xs uppercase tracking-wider font-medium text-[#1B1A17] hover:text-[#7A2E2A] disabled:opacity-30"
              >
                Ask
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
