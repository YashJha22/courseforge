import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  Sparkles,
  Send,
  Loader2,
  Clock,
  MessageSquare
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
    <div className="flex flex-col h-screen overflow-hidden bg-[#0B0E14]">
      {/* Top Bar */}
      <header className="h-13 border-b border-slate-800 bg-[#0E121A] flex items-center justify-between px-5 py-2.5 flex-shrink-0 z-10 gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <div>
            <h1 className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
              Course-Aware AI Tutor
            </h1>
            <p className="text-[10px] text-slate-400">Grounded in course transcripts & notes</p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2">
          <select
            value={selectedCourseId || ''}
            onChange={e => {
              setSelectedCourseId(parseInt(e.target.value, 10));
              setChatHistory([]);
              setConversationId(undefined);
            }}
            className="bg-slate-900 border border-slate-800 text-xs text-slate-200 rounded-md px-2.5 py-1 focus:outline-none focus:border-emerald-500"
          >
            {courses.map(c => (
              <option key={c.id} value={c.id}>
                {c.title.length > 36 ? c.title.substring(0, 36) + '...' : c.title}
              </option>
            ))}
          </select>

          <div className="hidden sm:flex items-center gap-1 bg-slate-900 p-0.5 rounded-md border border-slate-800">
            {(
              [
                { id: 'standard', label: 'Standard' },
                { id: 'beginner', label: 'ELI5' },
                { id: 'hint', label: 'Hints' },
                { id: 'practice', label: 'Practice' }
              ] as const
            ).map(m => (
              <button
                key={m.id}
                onClick={() => setMode(m.id)}
                className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                  mode === m.id
                    ? 'bg-slate-800 text-emerald-400 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-5 md:p-6 space-y-4 max-w-3xl w-full mx-auto">
        {chatHistory.length === 0 ? (
          <div className="text-center py-16 space-y-3">
            <MessageSquare className="w-8 h-8 text-slate-500 mx-auto" />
            <div className="space-y-0.5">
              <h3 className="text-sm font-semibold text-slate-200">Ask anything about this course</h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                The tutor searches the actual video transcripts and notes. All explanations cite source timestamps.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5 justify-center max-w-md mx-auto pt-2">
              {[
                'Explain the core concept in simple terms',
                'Give me a real-world code example',
                'Give me a hint on the exercises'
              ].map((suggestion, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setMessage(suggestion)}
                  className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-850 border border-slate-800 text-[11px] text-slate-300 transition"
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
              className={`flex flex-col space-y-1 ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`p-3.5 rounded-lg max-w-[85%] text-xs leading-relaxed space-y-2.5 ${
                  msg.role === 'user'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#121721] border border-slate-800 text-slate-200 shadow-sm'
                }`}
              >
                <div className="prose prose-invert prose-emerald max-w-none text-xs">
                  <ReactMarkdown>{msg.text}</ReactMarkdown>
                </div>

                {/* Citations */}
                {msg.citations && msg.citations.length > 0 && (
                  <div className="pt-2 border-t border-slate-800/80 space-y-1">
                    <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-1 font-semibold">
                      <Clock className="w-3 h-3" />
                      Timestamp Citations
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {msg.citations.map((c, cIdx) => (
                        <div
                          key={cIdx}
                          className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700/80 text-[10px] font-mono text-slate-300 flex items-center gap-1"
                        >
                          <span className="text-emerald-400">[{c.timestamp_formatted}]</span>
                          <span className="truncate max-w-[120px]">{c.video_title}</span>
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
          <div className="flex items-center gap-2 text-xs text-slate-400 p-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
            <span>Consulting transcripts and notes...</span>
          </div>
        )}
      </div>

      {/* Input Form */}
      <footer className="p-3 border-t border-slate-800 bg-[#0E121A] flex-shrink-0">
        <form onSubmit={handleSend} className="max-w-3xl mx-auto flex items-center gap-2">
          <input
            type="text"
            value={message}
            onChange={e => setMessage(e.target.value)}
            placeholder={`Ask a question in ${mode} mode...`}
            className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            disabled={sending}
          />
          <button
            type="submit"
            disabled={!message.trim() || sending}
            className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 font-semibold text-xs transition"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </footer>
    </div>
  );
};
