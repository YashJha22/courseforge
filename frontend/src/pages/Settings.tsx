import React, { useState, useEffect } from 'react';
import {
  Cpu,
  Key,
  Database,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle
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
      setStatusMessage({ type: 'success', text: 'Settings saved successfully' });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to save settings.' });
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!window.confirm('Restoring will overwrite current database records with this backup. Continue?')) {
      return;
    }

    setRestoring(true);
    try {
      await api.restoreBackup(file);
      alert('Database restored successfully! The page will now reload.');
      window.location.reload();
    } catch (err: any) {
      alert(err.message || 'Failed to restore database');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="p-6 md:p-8 max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="pb-1 border-b border-slate-800/60">
        <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-100">
          Settings
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Configure local Ollama, optional API providers, and manage database backups.
        </p>
      </div>

      {statusMessage && (
        <div
          className={`p-3 rounded-lg text-xs flex items-center gap-2 ${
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

      <form onSubmit={handleSave} className="space-y-4">
        {/* Local Ollama Section */}
        <div className="p-4 rounded-xl bg-[#121721] border border-slate-800 space-y-3">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-emerald-400" />
            <h3 className="text-xs font-bold text-slate-200">Local Ollama Engine</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-400">API Endpoint URL</label>
              <input
                type="text"
                value={ollamaUrl}
                onChange={e => setOllamaUrl(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-400">Default Model</label>
              <select
                value={selectedModel}
                onChange={e => setSelectedModel(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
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

        {/* Optional OpenAI Provider */}
        <div className="p-4 rounded-xl bg-[#121721] border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Key className="w-4 h-4 text-emerald-400" />
              <h3 className="text-xs font-bold text-slate-200">OpenAI-Compatible Provider (Optional)</h3>
            </div>
            <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded-md border border-slate-800 text-[11px]">
              <button
                type="button"
                onClick={() => setActiveProvider('ollama')}
                className={`px-2 py-0.5 rounded font-medium transition ${
                  activeProvider === 'ollama'
                    ? 'bg-slate-800 text-emerald-400 font-semibold'
                    : 'text-slate-400'
                }`}
              >
                Ollama
              </button>
              <button
                type="button"
                onClick={() => setActiveProvider('openai')}
                className={`px-2 py-0.5 rounded font-medium transition ${
                  activeProvider === 'openai'
                    ? 'bg-slate-800 text-emerald-400 font-semibold'
                    : 'text-slate-400'
                }`}
              >
                OpenAI
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-400">Base URL</label>
              <input
                type="text"
                value={openaiBase}
                onChange={e => setOpenaiBase(e.target.value)}
                placeholder="https://api.openai.com/v1"
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-400">API Key</label>
              <input
                type="password"
                value={openaiKey}
                onChange={e => setOpenaiKey(e.target.value)}
                placeholder="sk-..."
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-400">Model Name</label>
              <input
                type="text"
                value={openaiModel}
                onChange={e => setOpenaiModel(e.target.value)}
                placeholder="gpt-4o-mini"
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Database Backup & Restore */}
        <div className="p-4 rounded-xl bg-[#121721] border border-slate-800 space-y-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-emerald-400" />
            <h3 className="text-xs font-bold text-slate-200">Local Database</h3>
          </div>
          <p className="text-xs text-slate-400">
            All course materials, transcripts, notes, and SM-2 schedules are stored in your local SQLite database.
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <a
              href={api.getBackupUrl()}
              download
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-200 font-medium text-xs transition border border-slate-700/80"
            >
              <Download className="w-3.5 h-3.5" />
              Download Backup (.sqlite)
            </a>

            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-200 font-medium text-xs transition border border-slate-700/80 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {restoring ? 'Restoring...' : 'Restore Backup File'}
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

        {/* Submit */}
        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 font-semibold text-xs tracking-wide transition shadow-sm"
          >
            {saving ? 'Saving...' : 'Save Configuration'}
          </button>
        </div>
      </form>
    </div>
  );
};
