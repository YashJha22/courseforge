import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Link as LinkIcon,
  Search,
  Sparkles,
  CheckCircle2,
  Clock,
  Layers,
  AlertCircle,
  Loader2,
  ChevronRight,
  Video,
  ListOrdered
} from 'lucide-react';
import { api } from '../services/api';
import { InspectURLResponse, VideoPreviewItem, SettingsResponse } from '../types';
import { ProgressBar } from '../components/ProgressBar';

export const CreateCourse: React.FC = () => {
  const navigate = useNavigate();
  const [url, setUrl] = useState('');
  const [inspecting, setInspecting] = useState(false);
  const [inspectData, setInspectData] = useState<InspectURLResponse | null>(null);
  const [selectedVideos, setSelectedVideos] = useState<Set<string>>(new Set());
  const [knowledgeLevel, setKnowledgeLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [dailyMinutes, setDailyMinutes] = useState<number>(60);
  const [settings, setSettings] = useState<SettingsResponse | null>(null);
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  // Job progress state
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<string>('idle');
  const [jobStep, setJobStep] = useState<string>('');
  const [jobProgress, setJobProgress] = useState<number>(0);
  const [jobLogs, setJobLogs] = useState<string[]>([]);

  useEffect(() => {
    api.getSettings()
      .then(s => {
        setSettings(s);
        setSelectedModel(s.default_llm_model);
      })
      .catch(console.error);
  }, []);

  // Poll job status if jobId is set
  useEffect(() => {
    if (!jobId || jobStatus === 'completed' || jobStatus === 'failed') return;

    const interval = setInterval(async () => {
      try {
        const statusData = await api.getJobStatus(jobId);
        setJobStatus(statusData.status);
        setJobStep(statusData.current_step);
        setJobProgress(statusData.progress_percent);
        setJobLogs(statusData.logs);

        if (statusData.status === 'completed' && statusData.course_id) {
          clearInterval(interval);
          setTimeout(() => {
            navigate(`/courses/${statusData.course_id}`);
          }, 1200);
        } else if (statusData.status === 'failed') {
          clearInterval(interval);
          setError(statusData.error_message || 'Course generation failed');
        }
      } catch (err: any) {
        console.error('Polling error:', err);
      }
    }, 1500);

    return () => clearInterval(interval);
  }, [jobId, jobStatus, navigate]);

  const handleInspect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    setInspecting(true);
    setError(null);
    setInspectData(null);

    try {
      const data = await api.inspectURL(url.trim());
      setInspectData(data);
      // Select all detected videos by default
      setSelectedVideos(new Set(data.videos.map(v => v.video_id)));
    } catch (err: any) {
      setError(err.message || 'Failed to inspect YouTube URL. Ensure URL is valid and accessible.');
    } finally {
      setInspecting(false);
    }
  };

  const toggleVideo = (videoId: string) => {
    const next = new Set(selectedVideos);
    if (next.has(videoId)) {
      next.delete(videoId);
    } else {
      next.add(videoId);
    }
    setSelectedVideos(next);
  };

  const handleGenerate = async () => {
    if (!inspectData) return;
    if (selectedVideos.size === 0) {
      setError('Please select at least one video to include in the course.');
      return;
    }

    setError(null);
    setJobStatus('processing');
    setJobStep('Initializing Pipeline');
    setJobProgress(5);
    setJobLogs(['Preparing background job worker...']);

    try {
      const job = await api.generateCourse({
        url: inspectData.url,
        selected_video_ids: Array.from(selectedVideos),
        knowledge_level: knowledgeLevel,
        daily_minutes: dailyMinutes,
        model_override: selectedModel
      });
      setJobId(job.id);
    } catch (err: any) {
      setError(err.message || 'Failed to trigger course generation.');
      setJobStatus('idle');
    }
  };

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-8">
      {/* Page Title */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
          Create New Course
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Paste any YouTube video or multi-hour playlist to automatically synthesize a structured course with notes, roadmaps, and quizzes.
        </p>
      </div>

      {/* URL Input Form */}
      <form onSubmit={handleInspect} className="space-y-4">
        <div className="p-2 rounded-2xl bg-[#111827] border border-slate-800 flex items-center gap-2 shadow-xl">
          <div className="pl-3 text-slate-400">
            <LinkIcon className="w-5 h-5 text-emerald-400" />
          </div>
          <input
            type="url"
            value={url}
            onChange={e => setUrl(e.target.value)}
            placeholder="Paste YouTube playlist or video URL (e.g. https://www.youtube.com/playlist?list=...)"
            required
            className="flex-1 bg-transparent px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none"
            disabled={inspecting || jobStatus === 'processing'}
          />
          <button
            type="submit"
            disabled={inspecting || jobStatus === 'processing'}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 font-bold text-xs tracking-wide transition flex items-center gap-2 shadow-md shadow-emerald-500/20"
          >
            {inspecting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Inspecting...
              </>
            ) : (
              <>
                <Search className="w-4 h-4" />
                Inspect Link
              </>
            )}
          </button>
        </div>
      </form>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Inspection Preview Section */}
      {inspectData && (
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* Summary Card */}
          <div className="p-6 rounded-2xl bg-[#111827] border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-xl bg-slate-800 flex-shrink-0 overflow-hidden border border-slate-700/60 shadow">
                {inspectData.thumbnail_url ? (
                  <img src={inspectData.thumbnail_url} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-500 text-xs">YT</div>
                )}
              </div>
              <div className="space-y-1">
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  {inspectData.is_playlist ? 'Playlist Detected' : 'Single Video Detected'}
                </span>
                <h3 className="text-lg font-bold text-white line-clamp-1">{inspectData.title}</h3>
                <p className="text-xs text-slate-400">
                  {inspectData.channel_name} · {inspectData.total_videos} {inspectData.total_videos === 1 ? 'video' : 'videos'} · {inspectData.total_duration_formatted}
                </p>
              </div>
            </div>

            <div className="text-right">
              <span className="text-xs text-slate-400">Selected for synthesis</span>
              <p className="text-xl font-bold text-emerald-400">
                {selectedVideos.size} of {inspectData.videos.length} Videos
              </p>
            </div>
          </div>

          {/* Configuration Options */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Knowledge Level */}
            <div className="p-5 rounded-2xl bg-[#111827] border border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <Layers className="w-4 h-4 text-emerald-400" />
                Target Learner Level
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['beginner', 'intermediate', 'advanced'] as const).map(lvl => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setKnowledgeLevel(lvl)}
                    className={`py-2 text-xs font-semibold rounded-lg capitalize border transition ${
                      knowledgeLevel === lvl
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            {/* Daily Commitment */}
            <div className="p-5 rounded-2xl bg-[#111827] border border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <Clock className="w-4 h-4 text-emerald-400" />
                Daily Study Budget
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[30, 60, 90, 120].map(mins => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDailyMinutes(mins)}
                    className={`py-2 text-xs font-semibold rounded-lg border transition ${
                      dailyMinutes === mins
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>

            {/* AI Model Selector */}
            <div className="p-5 rounded-2xl bg-[#111827] border border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                Local AI Model
              </div>
              <select
                value={selectedModel}
                onChange={e => setSelectedModel(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 text-xs text-slate-200 rounded-lg p-2.5 focus:outline-none focus:border-emerald-500"
              >
                {settings?.available_ollama_models.map(m => (
                  <option key={m} value={m}>
                    {m} (Ollama Local)
                  </option>
                ))}
                {settings?.openai_model && (
                  <option value={settings.openai_model}>
                    {settings.openai_model} (OpenAI Provider)
                  </option>
                )}
              </select>
            </div>
          </div>

          {/* Video Selection List */}
          <div className="p-6 rounded-2xl bg-[#111827] border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <ListOrdered className="w-4 h-4 text-emerald-400" />
                Detected Video Playlist ({inspectData.videos.length})
              </h4>
              <button
                type="button"
                onClick={() => {
                  if (selectedVideos.size === inspectData.videos.length) {
                    setSelectedVideos(new Set());
                  } else {
                    setSelectedVideos(new Set(inspectData.videos.map(v => v.video_id)));
                  }
                }}
                className="text-xs text-emerald-400 hover:underline font-medium"
              >
                {selectedVideos.size === inspectData.videos.length ? 'Deselect All' : 'Select All'}
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
              {inspectData.videos.map(v => {
                const isChecked = selectedVideos.has(v.video_id);
                return (
                  <div
                    key={v.video_id}
                    onClick={() => toggleVideo(v.video_id)}
                    className={`p-3 rounded-xl border transition cursor-pointer flex items-center justify-between gap-3 ${
                      isChecked
                        ? 'bg-slate-900/90 border-emerald-500/40 text-slate-200'
                        : 'bg-slate-900/40 border-slate-800/80 text-slate-500 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}} // handled by parent onClick
                        className="rounded border-slate-700 text-emerald-500 focus:ring-emerald-500 h-4 w-4"
                      />
                      <span className="text-xs font-mono text-slate-400 w-6">#{v.order_index}</span>
                      <span className="text-xs font-medium truncate">{v.title}</span>
                    </div>
                    <span className="text-xs font-mono text-slate-400 flex-shrink-0">
                      {v.duration_formatted}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Action Trigger */}
          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={jobStatus === 'processing'}
              className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs tracking-wider uppercase transition shadow-lg shadow-emerald-500/25 flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4 fill-current" />
              Generate Complete Course
            </button>
          </div>
        </div>
      )}

      {/* Generation Progress Modal */}
      {jobStatus === 'processing' && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#111827] border border-slate-800 p-6 space-y-6 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="space-y-2 text-center">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mx-auto">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
              <h3 className="text-lg font-bold text-white">Synthesizing Your Course</h3>
              <p className="text-xs text-emerald-400 font-semibold">{jobStep}</p>
            </div>

            <ProgressBar progress={jobProgress} showText />

            {/* Stepper overview */}
            <div className="space-y-2 text-xs text-slate-400 border-t border-slate-800 pt-4">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>1. YouTube Metadata & Transcript Extraction</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>2. Global Concept Analysis & Curriculum Synthesis</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>3. In-Depth Lesson Teaching Notes & Timestamp Mapping</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>4. Diagnostic Placement Pre-Test & Knowledge Quizzes</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>5. Personalized Daily Roadmap & SM-2 Flashcards</span>
              </div>
            </div>

            {/* Live streaming logs */}
            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] font-mono text-slate-400 h-28 overflow-y-auto space-y-1">
              {jobLogs.map((log, idx) => (
                <div key={idx} className="leading-relaxed">
                  {log}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
