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
  ListOrdered
} from 'lucide-react';
import { api } from '../services/api';
import { InspectURLResponse, SettingsResponse } from '../types';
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
          }, 1000);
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
    <div className="p-6 md:p-8 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="pb-1 border-b border-slate-800/60">
        <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-100">
          Create Course
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Paste any YouTube video or playlist to synthesize structured lessons, notes, and a daily roadmap.
        </p>
      </div>

      {/* URL Input Form */}
      <form onSubmit={handleInspect} className="space-y-3">
        <div className="p-1.5 rounded-xl bg-[#121721] border border-slate-800 flex items-center gap-2">
          <div className="pl-2.5 text-slate-400">
            <LinkIcon className="w-4 h-4 text-emerald-400" />
          </div>
          <input
            type="url"
            value={url}
            onChange={e => setUrl(e.target.value)}
            placeholder="Paste YouTube playlist or video URL..."
            required
            className="flex-1 bg-transparent px-2 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none"
            disabled={inspecting || jobStatus === 'processing'}
          />
          <button
            type="submit"
            disabled={inspecting || jobStatus === 'processing'}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 font-semibold text-xs transition flex items-center gap-1.5"
          >
            {inspecting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Inspecting...</span>
              </>
            ) : (
              <>
                <Search className="w-3.5 h-3.5" />
                <span>Inspect</span>
              </>
            )}
          </button>
        </div>
      </form>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Pre-flight Inspection Results */}
      {inspectData && (
        <div className="space-y-5 animate-in fade-in duration-200">
          {/* Metadata Overview Card */}
          <div className="p-4 rounded-xl bg-[#121721] border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-14 h-14 rounded-lg bg-slate-800 flex-shrink-0 overflow-hidden border border-slate-700/60">
                {inspectData.thumbnail_url ? (
                  <img src={inspectData.thumbnail_url} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-500 text-xs">YT</div>
                )}
              </div>
              <div className="space-y-0.5 min-w-0">
                <span className="text-[10px] font-mono font-semibold px-1.5 py-0.2 rounded bg-slate-800 text-emerald-400 border border-slate-700">
                  {inspectData.is_playlist ? 'Playlist' : 'Single Video'}
                </span>
                <h3 className="text-sm font-bold text-slate-100 truncate">{inspectData.title}</h3>
                <p className="text-[11px] text-slate-400">
                  {inspectData.channel_name} · {inspectData.total_videos} {inspectData.total_videos === 1 ? 'video' : 'videos'} · {inspectData.total_duration_formatted}
                </p>
              </div>
            </div>

            <div className="text-right flex-shrink-0">
              <span className="text-[11px] text-slate-400 block">Selected</span>
              <span className="text-xs font-mono font-bold text-emerald-400">
                {selectedVideos.size} / {inspectData.videos.length} videos
              </span>
            </div>
          </div>

          {/* Configuration Options: Pacing & Model */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Knowledge Level */}
            <div className="p-3.5 rounded-xl bg-[#121721] border border-slate-800 space-y-2">
              <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-emerald-400" />
                Target Level
              </span>
              <div className="grid grid-cols-3 gap-1">
                {(['beginner', 'intermediate', 'advanced'] as const).map(lvl => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setKnowledgeLevel(lvl)}
                    className={`py-1.5 text-xs font-medium rounded-md capitalize transition ${
                      knowledgeLevel === lvl
                        ? 'bg-emerald-500 text-slate-950 font-semibold'
                        : 'bg-slate-900/60 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            {/* Daily Commitment */}
            <div className="p-3.5 rounded-xl bg-[#121721] border border-slate-800 space-y-2">
              <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-emerald-400" />
                Daily Budget
              </span>
              <div className="grid grid-cols-4 gap-1">
                {[30, 60, 90, 120].map(mins => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDailyMinutes(mins)}
                    className={`py-1.5 text-xs font-mono font-medium rounded-md transition ${
                      dailyMinutes === mins
                        ? 'bg-emerald-500 text-slate-950 font-semibold'
                        : 'bg-slate-900/60 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>

            {/* Model Selection */}
            <div className="p-3.5 rounded-xl bg-[#121721] border border-slate-800 space-y-2">
              <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                Local LLM Model
              </span>
              <select
                value={selectedModel}
                onChange={e => setSelectedModel(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 text-xs text-slate-200 rounded-md p-1.5 focus:outline-none focus:border-emerald-500"
              >
                {settings?.available_ollama_models.map(m => (
                  <option key={m} value={m}>
                    {m} (Ollama)
                  </option>
                ))}
                {settings?.openai_model && (
                  <option value={settings.openai_model}>
                    {settings.openai_model} (OpenAI)
                  </option>
                )}
              </select>
            </div>
          </div>

          {/* Video Selection List */}
          <div className="p-4 rounded-xl bg-[#121721] border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <ListOrdered className="w-3.5 h-3.5 text-emerald-400" />
                Playlist Videos ({inspectData.videos.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  if (selectedVideos.size === inspectData.videos.length) {
                    setSelectedVideos(new Set());
                  } else {
                    setSelectedVideos(new Set(inspectData.videos.map(v => v.video_id)));
                  }
                }}
                className="text-[11px] text-emerald-400 hover:underline font-medium"
              >
                {selectedVideos.size === inspectData.videos.length ? 'Deselect All' : 'Select All'}
              </button>
            </div>

            <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
              {inspectData.videos.map(v => {
                const isChecked = selectedVideos.has(v.video_id);
                return (
                  <div
                    key={v.video_id}
                    onClick={() => toggleVideo(v.video_id)}
                    className={`p-2.5 rounded-lg border transition cursor-pointer flex items-center justify-between gap-3 text-xs ${
                      isChecked
                        ? 'bg-slate-900 border-slate-700/80 text-slate-200'
                        : 'bg-slate-950/40 border-slate-800/60 text-slate-500 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}}
                        className="rounded border-slate-700 text-emerald-500 focus:ring-emerald-500 h-3.5 w-3.5"
                      />
                      <span className="font-mono text-[10px] text-slate-400 w-5">#{v.order_index}</span>
                      <span className="truncate font-medium">{v.title}</span>
                    </div>
                    <span className="font-mono text-[10px] text-slate-400 flex-shrink-0">
                      {v.duration_formatted}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Action Trigger */}
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={jobStatus === 'processing'}
              className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold text-xs tracking-wide transition shadow-sm flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 fill-current" />
              Generate Course
            </button>
          </div>
        </div>
      )}

      {/* Progress Dialog */}
      {jobStatus === 'processing' && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-[#121721] border border-slate-800 p-5 space-y-4 shadow-xl">
            <div className="space-y-1 text-center">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mx-auto">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
              <h3 className="text-sm font-bold text-slate-100">Generating Course</h3>
              <p className="text-xs text-emerald-400 font-medium">{jobStep}</p>
            </div>

            <ProgressBar progress={jobProgress} size="sm" showText />

            <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-[10px] font-mono text-slate-400 h-28 overflow-y-auto space-y-0.5">
              {jobLogs.map((log, idx) => (
                <div key={idx} className="leading-tight">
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
