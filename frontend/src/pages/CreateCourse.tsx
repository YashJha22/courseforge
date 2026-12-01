import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { api } from '../services/api';
import { InspectURLResponse, SettingsResponse } from '../types';
import { useSEO } from '../hooks/useSEO';
import { useConfig } from '../context/ConfigContext';

export const CreateCourse: React.FC = () => {
  const { demoMode } = useConfig();
  useSEO({
    title: 'Create Course — CourseForge',
    description: 'Transform any YouTube video or playlist into a structured, timestamped curriculum with AI-generated notes.',
  });
  const navigate = useNavigate();
  const [url, setUrl] = useState('');
  const [inspecting, setInspecting] = useState(false);
  const [inspectData, setInspectData] = useState<InspectURLResponse | null>(null);
  const [selectedVideos, setSelectedVideos] = useState<Set<string>>(new Set());
  const [knowledgeLevel, setKnowledgeLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [dailyMinutes, setDailyMinutes] = useState<number>(45);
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

  const handleInspect = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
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
    setJobStep('Extracting transcripts');
    setJobProgress(15);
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

  // Estimate total days based on duration and daily minutes
  const totalSeconds = inspectData?.videos
    .filter(v => selectedVideos.has(v.video_id))
    .reduce((acc, v) => acc + (v.duration_seconds || 0), 0) || 0;
  const totalMinutes = Math.round(totalSeconds / 60);
  const calculatedDays = Math.max(1, Math.ceil(totalMinutes / (dailyMinutes || 45)));

  return (
    <div className="py-10 px-8 md:px-14 max-w-5xl mx-auto space-y-10">
      {/* Demo Mode Notice + Local GitHub Setup Guide */}
      {demoMode && (
        <div className="p-6 bg-[#EFE9DD] border border-[#E1DBD0] text-[#1B1A17] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCD4C6] pb-3">
            <span className="text-sm font-serif italic text-[#7A2E2A]">
              Public demo: browse the sample courses. Want to generate your own courses for free?
            </span>
            <a
              href="https://github.com/YashJha22/courseforge"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs uppercase tracking-wider font-medium px-3 py-1.5 bg-[#1B1A17] text-[#F6F2EA] hover:bg-[#7A2E2A] transition-colors"
            >
              GitHub Repo &rarr;
            </a>
          </div>
          <p className="text-xs text-[#6B655B] leading-relaxed">
            Course generation uses local AI (<strong>Ollama</strong>) and <code>yt-dlp</code>, which exceed free-tier cloud RAM limits. Clone the repo on your machine and follow these steps to create unlimited courses:
          </p>
          <pre className="p-3.5 bg-[#1B1A17] text-[#F6F2EA] text-[11px] leading-relaxed overflow-x-auto font-mono">
{`# 1. Clone the repository
git clone https://github.com/YashJha22/courseforge.git
cd courseforge

# 2. Setup Python backend & build React frontend
python3 -m venv backend/venv && source backend/venv/bin/activate
pip install -r backend/requirements.txt
cd frontend && npm install --legacy-peer-deps && npm run build && cd ..

# 3. Start local Ollama & run CourseForge
ollama pull qwen2.5-coder:7b
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
# Open http://127.0.0.1:8000 and create courses!`}
          </pre>
        </div>
      )}

      {/* Top Header */}
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-2">
          New Course
        </p>
        <h1 className="font-serif text-4xl md:text-5xl font-normal text-[#1B1A17] tracking-tight">
          Paste a video or playlist.
        </h1>
      </div>

      {/* URL Input */}
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-2">
          YouTube Link
        </p>
        <form onSubmit={handleInspect} className="relative">
          <input
            type="url"
            value={url}
            onChange={e => setUrl(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleInspect();
              }
            }}
            placeholder={demoMode ? "Course creation disabled in public demo" : "youtube.com/playlist?list=..."}
            required
            disabled={demoMode || inspecting || jobStatus === 'processing'}
            className="w-full bg-transparent py-2.5 text-base md:text-lg text-[#1B1A17] placeholder-[#948B83] border-b border-[#1B1A17] focus:outline-none font-serif disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={demoMode || inspecting || jobStatus === 'processing' || !url.trim()}
            className="absolute right-0 bottom-2 text-xs uppercase tracking-wider font-medium text-[#1B1A17] hover:text-[#7A2E2A] disabled:opacity-40"
          >
            {inspecting ? 'Inspecting...' : 'Inspect'}
          </button>
        </form>

        {inspectData && (
          <p className="text-xs text-[#6B655B] mt-2.5">
            {inspectData.is_playlist ? 'Playlist detected' : 'Video detected'} · {inspectData.total_videos} videos · {inspectData.total_duration_formatted} · {inspectData.channel_name}
          </p>
        )}
      </div>

      {error && (
        <div className="p-4 bg-[#EFE9DD] border border-[#BCB7AE] text-xs text-[#7A2E2A]">
          {error}
        </div>
      )}

      {/* Pre-flight Inspection Results & Settings */}
      {inspectData && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 pt-4">
          {/* Left Column: Videos list */}
          <div className="md:col-span-7 space-y-4">
            <div className="pb-2 border-b border-[#E1DBD0] flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B]">
                Videos · {selectedVideos.size} of {inspectData.videos.length} Selected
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
                className="text-xs text-[#6B655B] hover:text-[#1B1A17] underline"
              >
                {selectedVideos.size === inspectData.videos.length ? 'Deselect all' : 'Select all'}
              </button>
            </div>

            <div className="divide-y divide-[#E1DBD0]/70">
              {inspectData.videos.map((v, idx) => {
                const isChecked = selectedVideos.has(v.video_id);
                const orderNum = String(idx + 1).padStart(2, '0');
                return (
                  <div
                    key={v.video_id}
                    onClick={() => toggleVideo(v.video_id)}
                    className="py-3 flex items-center justify-between gap-4 cursor-pointer group"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      {/* Square Checkbox matching design: Terracotta solid when checked */}
                      <div
                        className={`w-3.5 h-3.5 flex-shrink-0 transition-colors ${
                          isChecked
                            ? 'bg-[#7A2E2A] border border-[#7A2E2A]'
                            : 'border border-[#BCB7AE] bg-transparent'
                        }`}
                      />
                      <span className="font-mono text-xs text-[#6B655B] w-5 flex-shrink-0">
                        {orderNum}
                      </span>
                      {/* Video Thumbnail */}
                      <div className="w-16 h-10 bg-[#1B1A17] flex-shrink-0 overflow-hidden">
                        {v.thumbnail_url ? (
                          <img src={v.thumbnail_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full bg-[#1B1A17]" />
                        )}
                      </div>
                      <span className={`font-serif text-base truncate transition-colors ${
                        isChecked ? 'text-[#1B1A17]' : 'text-[#6B655B] line-through opacity-70'
                      }`}>
                        {v.title}
                      </span>
                    </div>

                    <span className="font-mono text-xs text-[#6B655B] flex-shrink-0">
                      {v.duration_formatted}
                    </span>
                  </div>
                );
              })}
            </div>

            <p className="text-xs text-[#6B655B] pt-2">
              Select videos to include · {selectedVideos.size} active
            </p>
          </div>

          {/* Right Column: Settings */}
          <div className="md:col-span-5 space-y-8">
            {/* Level */}
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-3">
                Level
              </p>
              <div className="flex items-center gap-6">
                {(['beginner', 'intermediate', 'advanced'] as const).map(lvl => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setKnowledgeLevel(lvl)}
                    className={`font-serif text-lg capitalize transition-colors ${
                      knowledgeLevel === lvl
                        ? 'text-[#7A2E2A] underline underline-offset-4 font-normal'
                        : 'text-[#1B1A17] hover:text-[#7A2E2A]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            {/* Each Day */}
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-1">
                Each Day
              </p>
              <div className="flex items-baseline gap-2">
                <span className="font-serif text-4xl text-[#1B1A17] font-normal">
                  {dailyMinutes}
                </span>
                <span className="text-sm text-[#6B655B]">minutes</span>
              </div>
              <div className="flex items-center gap-2 mt-2">
                {[30, 45, 60, 90].map(mins => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDailyMinutes(mins)}
                    className={`text-xs px-2.5 py-1 border transition-colors ${
                      dailyMinutes === mins
                        ? 'border-[#1B1A17] bg-[#1B1A17] text-[#F6F2EA]'
                        : 'border-[#BCB7AE] text-[#6B655B] hover:border-[#1B1A17]'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>

            {/* Finish In */}
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-1">
                Finish In
              </p>
              <div className="flex items-baseline gap-2">
                <span className="font-serif text-4xl text-[#1B1A17] font-normal">
                  {calculatedDays}
                </span>
                <span className="text-sm text-[#6B655B]">days</span>
              </div>
            </div>

            {/* Generate Button */}
            <div>
              <button
                type="button"
                onClick={handleGenerate}
                disabled={jobStatus === 'processing'}
                className="w-full bg-[#1B1A17] hover:bg-[#2C2B27] text-[#F6F2EA] text-xs font-medium tracking-wider uppercase py-3.5 px-6 rounded-none transition-colors"
              >
                Generate course
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Building Progress State */}
      {jobStatus === 'processing' && (
        <div className="pt-6 border-t border-[#E1DBD0] space-y-6">
          <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B]">
            Building · Step {jobProgress < 25 ? '1' : jobProgress < 50 ? '2' : jobProgress < 75 ? '3' : '4'} of 4
          </p>

          <div className="divide-y divide-[#E1DBD0]/70 text-sm">
            <div className="py-2.5 flex items-center justify-between">
              <span className="font-serif text-base text-[#1B1A17]">Fetching playlist & metadata</span>
              <span className="text-xs text-[#6B655B]">Done</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="font-serif text-base text-[#7A2E2A]">
                {jobStep || 'Extracting transcripts'}
              </span>
              <span className="text-xs font-mono text-[#7A2E2A]">
                {Math.round(jobProgress)}%
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="font-serif text-base text-[#6B655B]">
                Analysing content · Building curriculum · Writing lessons · Preparing assessments
              </span>
              <span className="text-xs text-[#6B655B]">
                {jobProgress > 50 ? 'In progress' : 'Waiting'}
              </span>
            </div>
          </div>

          {/* Whisper notice / Callout box */}
          <div className="p-4 bg-[#EFE9DD] border border-[#BCB7AE] flex items-center justify-between text-xs text-[#1B1A17]">
            <span>Using Ollama local model with whisper transcription fallback enabled.</span>
            <span className="text-[#6B655B]">Active</span>
          </div>
        </div>
      )}
    </div>
  );
};
