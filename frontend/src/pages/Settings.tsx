import React, { useState, useEffect } from 'react';
import {
  Settings as SettingsIcon,
  Server,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Cpu,
  Key,
  Database
} from 'lucide-react';
import { api } from '../services/api';
import { SettingsResponse } from '../types';

export const Settings: React.FC = () => {
  const [settings, setSettings] = useState<SettingsResponse | null>(null);
  const [ollamaUrl, setOllamaUrl] = useState('');
  const [selectedModel, setSelectedModel] = useState('');
  const [activeProvider, setActiveProvider] = useState<'ollama' | 'openai'>('ollama');
  const [openaiBase, setOpenaiBase] = useState('');
  const [openaiKey, setOpenaiKey] = useState('');
  const [openaiModel, setOpenaiModel] = useState('');
  const [whisperFallback, setWhisperFallback] = useState(false);
  const [whisperSize, setWhisperSize] = useState('base');

  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    api.getSettings()
      .then(s => {
        setSettings(s);
        setOllamaUrl(s.ollama_base_url);
        setSelectedModel(s.default_llm_model);
        setActiveProvider(s.active_provider as any);
        setOpenaiBase(s.openai_api_base);
        setOpenaiModel(s.openai_model);
        setWhisperFallback(s.whisper_fallback_enabled);
        setWhisperSize(s.whisper_model_size);
      })
      .catch(console.error);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMessage(null);

    try {
      const updated = await api.updateSettings({
        ollama_base_url: ollamaUrl,
        default_llm_model: selectedModel,
        active_provider: activeProvider,
        openai_api_base: openaiBase,
        openai_api_key: openaiKey || undefined,
        openai_model: openaiModel,
        whisper_fallback_enabled: whisperFallback,
        whisper_model_size: whisperSize
      });
      setSettings(updated);
      setStatusMessage({ type: 'success', text: 'Settings saved successfully!' });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to save settings.' });
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!window.confirm('Restoring will overwrite current local database records with this backup. Continue?')) {
      return;
    }

    setRestoring(true);
    try {
      await api.restoreBackup(file);
      alert('Database restored successfully! The page will now refresh.');
      window.location.reload();
    } catch (err: any) {
      alert(err.message || 'Failed to restore database');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
          Settings & Configuration
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Configure local Ollama, optional API providers, transcription engines, and database backups.
        </p>
      </div>

      {statusMessage && (
        <div
          className={`p-4 rounded-xl text-xs flex items-center gap-2.5 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400'
              : 'bg-rose-500/10 border border-rose-500/20 text-rose-400'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Local AI Engine (Ollama) */}
        <div className="p-6 rounded-2xl bg-[#111827] border border-slate-800 space-y-4">
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base font-bold text-white">Local Ollama Engine</h3>
          </div>
          <p className="text-xs text-slate-400">
            CourseForge is optimized for local inference running on macOS Metal via Ollama.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Ollama API URL</label>
              <input
                type="text"
                value={ollamaUrl}
                onChange={e => setOllamaUrl(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Default Model</label>
              <select
                value={selectedModel}
                onChange={e => setSelectedModel(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                {settings?.available_ollama_models.map(m => (
                  <option key={m} value={m}>
                    {m} (Installed Locally)
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Optional OpenAI-Compatible Provider */}
        <div className="p-6 rounded-2xl bg-[#111827] border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Key className="w-5 h-5 text-emerald-400" />
              <h3 className="text-base font-bold text-white">OpenAI-Compatible Provider (Optional)</h3>
            </div>
            <div className="flex items-center gap-2 bg-slate-900 p-1 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => setActiveProvider('ollama')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                  activeProvider === 'ollama'
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'text-slate-400'
                }`}
              >
                Use Ollama
              </button>
              <button
                type="button"
                onClick={() => setActiveProvider('openai')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                  activeProvider === 'openai'
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'text-slate-400'
                }`}
              >
                Use OpenAI Provider
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">API Base URL</label>
              <input
                type="text"
                value={openaiBase}
                onChange={e => setOpenaiBase(e.target.value)}
                placeholder="https://api.openai.com/v1"
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">API Key</label>
              <input
                type="password"
                value={openaiKey}
                onChange={e => setOpenaiKey(e.target.value)}
                placeholder="sk-..."
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Model Name</label>
              <input
                type="text"
                value={openaiModel}
                onChange={e => setOpenaiModel(e.target.value)}
                placeholder="gpt-4o-mini"
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Database Backup & Restore */}
        <div className="p-6 rounded-2xl bg-[#111827] border border-slate-800 space-y-4">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base font-bold text-white">Local Database Management</h3>
          </div>
          <p className="text-xs text-slate-400">
            All course notes, transcripts, progress, and flashcards reside locally in SQLite.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href={api.getBackupUrl()}
              download
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition border border-slate-700"
            >
              <Download className="w-4 h-4" />
              Download Database Backup (.sqlite)
            </a>

            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition border border-slate-700 cursor-pointer">
              <Upload className="w-4 h-4" />
              {restoring ? 'Restoring...' : 'Restore from Backup File'}
              <input
                type="file"
                accept=".sqlite,.db,.sqlite3"
                onChange={handleRestoreFile}
                disabled={restoring}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* Save button */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 font-bold text-xs tracking-wide transition shadow"
          >
            {saving ? 'Saving...' : 'Save Configuration'}
          </button>
        </div>
      </form>
    </div>
  );
};
