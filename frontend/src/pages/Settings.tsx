import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { SettingsResponse } from '../types';
import { useSEO } from '../hooks/useSEO';
import { useConfig } from '../context/ConfigContext';

export const Settings: React.FC = () => {
  const { demoMode } = useConfig();
  useSEO({
    title: 'Settings — CourseForge',
    description: 'Manage AI models, provider credentials, and speech recognition settings.',
  });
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
      setStatusMessage({ type: 'success', text: 'Settings updated successfully' });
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
      alert('Database restored successfully! The application will now reload.');
      window.location.reload();
    } catch (err: any) {
      alert(err.message || 'Failed to restore database');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="py-10 px-8 md:px-14 max-w-4xl mx-auto space-y-10">
      {/* Header */}
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-2">
          Configuration
        </p>
        <h1 className="font-serif text-4xl md:text-5xl font-normal text-[#1B1A17] tracking-tight">
          Settings.
        </h1>
      </div>

      {statusMessage && (
        <div
          className={`p-4 border text-xs ${
            statusMessage.type === 'success'
              ? 'bg-[#EFE9DD] border-[#1B1A17] text-[#1B1A17]'
              : 'bg-[#FAF8F4] border-[#7A2E2A] text-[#7A2E2A]'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-10">
        {/* Local Ollama Section */}
        <div className="space-y-4">
          <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] pb-2 border-b border-[#E1DBD0]">
            Local Ollama Engine
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1">
              <label className="text-xs text-[#6B655B]">Ollama API URL</label>
              <input
                type="text"
                value={ollamaUrl}
                onChange={e => setOllamaUrl(e.target.value)}
                className="w-full bg-[#EFE9DD] border border-[#E1DBD0] p-2.5 text-xs text-[#1B1A17] focus:outline-none font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[#6B655B]">Default Model</label>
              <select
                value={selectedModel}
                onChange={e => setSelectedModel(e.target.value)}
                className="w-full bg-[#EFE9DD] border border-[#E1DBD0] p-2.5 text-xs text-[#1B1A17] focus:outline-none font-mono"
              >
                {settings?.available_ollama_models.map(m => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Optional OpenAI Provider */}
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-[#E1DBD0]">
            <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B]">
              OpenAI Provider (Optional)
            </p>
            <div className="flex items-center gap-4 text-xs">
              <button
                type="button"
                onClick={() => setActiveProvider('ollama')}
                className={`transition-colors ${activeProvider === 'ollama' ? 'text-[#7A2E2A] underline font-medium' : 'text-[#6B655B]'}`}
              >
                Use Ollama
              </button>
              <button
                type="button"
                onClick={() => setActiveProvider('openai')}
                className={`transition-colors ${activeProvider === 'openai' ? 'text-[#7A2E2A] underline font-medium' : 'text-[#6B655B]'}`}
              >
                Use OpenAI
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-1">
              <label className="text-xs text-[#6B655B]">Base URL</label>
              <input
                type="text"
                value={openaiBase}
                onChange={e => setOpenaiBase(e.target.value)}
                placeholder="https://api.openai.com/v1"
                className="w-full bg-[#EFE9DD] border border-[#E1DBD0] p-2.5 text-xs text-[#1B1A17] focus:outline-none font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#6B655B]">API Key</label>
              <input
                type="password"
                value={openaiKey}
                onChange={e => setOpenaiKey(e.target.value)}
                placeholder={settings?.has_openai_key ? "Configured (••••••••)" : "sk-..."}
                className="w-full bg-[#EFE9DD] border border-[#E1DBD0] p-2.5 text-xs text-[#1B1A17] focus:outline-none font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#6B655B]">Model Name</label>
              <input
                type="text"
                value={openaiModel}
                onChange={e => setOpenaiModel(e.target.value)}
                placeholder="gpt-4o-mini"
                className="w-full bg-[#EFE9DD] border border-[#E1DBD0] p-2.5 text-xs text-[#1B1A17] focus:outline-none font-mono"
              />
            </div>
          </div>
        </div>

        {/* Database Backup & Restore */}
        <div className="space-y-4">
          <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] pb-2 border-b border-[#E1DBD0]">
            Database Backup & Portability
          </p>
          <p className="font-serif text-sm text-[#262522]">
            All course materials, transcripts, notes, and SM-2 schedules are stored in your local SQLite database.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <a
              href={api.getBackupUrl()}
              download
              className="px-5 py-2.5 bg-[#1B1A17] hover:bg-[#2C2B27] text-[#F6F2EA] text-xs font-medium uppercase tracking-wider rounded-none"
            >
              Download Backup (.sqlite)
            </a>

            {!demoMode && (
              <label className="px-5 py-2.5 border border-[#1B1A17] hover:bg-[#EFE9DD] text-[#1B1A17] text-xs font-medium uppercase tracking-wider rounded-none cursor-pointer">
                {restoring ? 'Restoring...' : 'Restore Backup File'}
                <input
                  type="file"
                  accept=".sqlite,.db,.sqlite3"
                  onChange={handleRestoreFile}
                  disabled={restoring}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>

        {/* Submit */}
        <div className="flex items-center justify-between pt-4">
          {demoMode ? (
            <p className="text-xs text-[#7A2E2A] font-serif italic">
              Public demo: settings and credentials are read-only.
            </p>
          ) : (
            <div />
          )}
          <button
            type="submit"
            disabled={demoMode || saving}
            className="px-6 py-3 bg-[#1B1A17] hover:bg-[#2C2B27] text-[#F6F2EA] text-xs font-medium uppercase tracking-wider rounded-none transition-colors disabled:opacity-40"
          >
            {saving ? 'Saving...' : 'Save Configuration'}
          </button>
        </div>
      </form>
    </div>
  );
};
