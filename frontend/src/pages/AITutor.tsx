import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  MessageSquare,
  Sparkles,
  Send,
  Loader2,
  BookOpen,
  Clock,
  Layers,
  HelpCircle,
  Lightbulb,
  ExternalLink
} from 'lucide-react';
import { api } from '../services/api';
import { CourseResponse, Citation } from '../types';

export const AITutor: React.FC = () => {
  const [courses, setCourses] = useState<CourseResponse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [mode, setMode] = useState<'standard' | 'beginner' | 'hint' | 'practice'>('standard');
  const [message, setMessage] = useState('');
  const [chatHistory, setChatHistory] = useState<
    Array<{ role: 'user' | 'assistant'; text: string; citations?: Citation[] }>
  >([]);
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

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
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
        mode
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

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-[#0B0F17]">
      {/* Top Configuration Bar */}
      <header className="h-16 border-b border-slate-800 bg-[#0E131F] flex items-center justify-between px-6 flex-shrink-0 z-10 gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-white flex items-center gap-2">
              Course-Aware AI Tutor
            </h1>
            <p className="text-[11px] text-slate-400">Grounded in your course transcripts & notes</p>
          </div>
        </div>

        {/* Course & Mode Selectors */}
        <div className="flex items-center gap-3">
          {/* Course select */}
          <select
            value={selectedCourseId || ''}
            onChange={e => {
              setSelectedCourseId(parseInt(e.target.value, 10));
              setChatHistory([]);
              setConversationId(undefined);
            }}
            className="bg-slate-900 border border-slate-800 text-xs text-slate-200 rounded-xl px-3 py-1.5 focus:outline-none focus:border-emerald-500"
          >
            {courses.map(c => (
              <option key={c.id} value={c.id}>
                {c.title.length > 40 ? c.title.substring(0, 40) + '...' : c.title}
              </option>
            ))}
          </select>

          {/* Mode Pills */}
          <div className="hidden sm:flex items-center gap-1 bg-slate-900/80 p-1 rounded-xl border border-slate-800">
            {(
              [
                { id: 'standard', label: 'Standard' },
                { id: 'beginner', label: 'ELI5' },
                { id: 'hint', label: 'Hint Mode' },
                { id: 'practice', label: 'Practice' }
              ] as const
            ).map(m => (
              <button
                key={m.id}
                onClick={() => setMode(m.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  mode === m.id
                    ? 'bg-emerald-500 text-slate-950 font-bold shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Chat Messages Feed */}
      <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6 max-w-4xl w-full mx-auto">
        {chatHistory.length === 0 ? (
          <div className="text-center py-16 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mx-auto">
              <MessageSquare className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-white">Ask anything about this course</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                The tutor searches the actual video transcripts and lesson notes. Every concept is cited with source timestamps.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 justify-center max-w-lg mx-auto pt-2">
              {[
                'Explain the core concept in simple terms',
                'Give me a real-world code example',
                'Quiz me on the most difficult topic so far',
                'Give me a hint on how to start the exercises'
              ].map((suggestion, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setMessage(suggestion)}
                  className="px-3 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 transition"
                >
                  "{suggestion}"
                </button>
              ))}
            </div>
          </div>
        ) : (
          chatHistory.map((msg, idx) => (
            <div
              key={idx}
              className={`flex flex-col space-y-2 ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`p-4 md:p-5 rounded-2xl max-w-[85%] text-xs leading-relaxed space-y-3 ${
                  msg.role === 'user'
                    ? 'bg-emerald-600 text-white rounded-br-sm'
                    : 'bg-[#111827] border border-slate-800 text-slate-200 rounded-bl-sm shadow-lg'
                }`}
              >
                <div className="prose prose-invert prose-emerald max-w-none text-xs">
                  <ReactMarkdown>{msg.text}</ReactMarkdown>
                </div>

                {/* Citations & Timestamps */}
                {msg.citations && msg.citations.length > 0 && (
                  <div className="pt-3 border-t border-slate-800/80 space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Grounded Timestamp Citations
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {msg.citations.map((c, cIdx) => (
                        <div
                          key={cIdx}
                          className="px-2 py-1 rounded bg-slate-900 border border-slate-700/80 text-[11px] font-mono text-slate-300 flex items-center gap-1.5"
                        >
                          <span className="text-emerald-400">[{c.timestamp_formatted}]</span>
                          <span className="truncate max-w-[140px]">{c.video_title}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {sending && (
          <div className="flex items-center gap-2 text-xs text-slate-400 p-4">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
            <span>Consulting course transcripts and notes...</span>
          </div>
        )}
      </div>

      {/* Input Bar */}
      <footer className="p-4 border-t border-slate-800 bg-[#0E131F] flex-shrink-0">
        <form onSubmit={handleSend} className="max-w-4xl mx-auto flex items-center gap-2">
          <input
            type="text"
            value={message}
            onChange={e => setMessage(e.target.value)}
            placeholder={`Ask a question in ${mode} mode...`}
            className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            disabled={sending}
          />
          <button
            type="submit"
            disabled={!message.trim() || sending}
            className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 font-bold text-xs transition shadow-md shadow-emerald-500/20"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </footer>
    </div>
  );
};
