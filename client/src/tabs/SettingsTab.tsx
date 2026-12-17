import React, { useEffect, useRef, useState } from 'react';
import {
  Copy,
  Check,
  Upload,
  Download,
  Sparkles,
  Trash2,
  Moon,
  Sun,
  KeyRound,
  Plus,
  X,
  HelpCircle,
  Cloud,
  RefreshCw,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  FileText,
  FileSpreadsheet,
} from 'lucide-react';
import { api, getCustomServerUrl, setCustomServerUrl } from '../api';
import {
  GoogleDriveSyncState,
  disconnectGoogleDrive,
  getGoogleDriveSyncState,
  saveGoogleDriveSyncState,
  syncToGoogleDrive,
} from '../services/googleDriveSync';
import { ImportResult, McpApiKey, OAuthClient, Settings } from '../types';
import { REST_TIMER_PRESETS } from '../utils';

interface SettingsTabProps {
  settings: Settings;
  hasActiveWorkout: boolean;
  onUpdateSettings: (patch: Partial<Settings>) => Promise<void>;
  onDataImported: () => Promise<void>;
  onStartTutorial: () => void;
  onOpenMigrationWizard: () => void;
}

type SetupClientTab = 'gemini' | 'claude' | 'chatgpt' | 'cursor' | 'json';

const SETUP_TABS: { id: SetupClientTab; label: string }[] = [
  { id: 'gemini', label: 'Gemini' },
  { id: 'claude', label: 'Claude' },
  { id: 'chatgpt', label: 'ChatGPT' },
  { id: 'cursor', label: 'Cursor / IDE' },
  { id: 'json', label: 'JSON' },
];

const GEMINI_PROMPT =
  '@Google Drive analyze my KILO — Workouts sheet — what\'s my Bench Press 1RM trend and what should I lift today?';

export const SettingsTab: React.FC<SettingsTabProps> = ({
  settings,
  hasActiveWorkout,
  onUpdateSettings,
  onDataImported,
  onStartTutorial,
  onOpenMigrationWizard,
}) => {
  // Zero-Server Google Drive Sync state
  const [driveState, setDriveState] = useState<GoogleDriveSyncState>(() => getGoogleDriveSyncState());
  const [clientIdInput, setClientIdInput] = useState(() => getGoogleDriveSyncState().clientId);
  const [showClientIdConfig, setShowClientIdConfig] = useState(false);
  const [syncingDrive, setSyncingDrive] = useState(false);
  const [driveStatusMsg, setDriveStatusMsg] = useState('');
  const [driveError, setDriveError] = useState('');

  // Copy states
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  // Advanced Self-Hosted MCP section (collapsed by default)
  const [showAdvancedMcp, setShowAdvancedMcp] = useState(false);
  const [customServerInput, setCustomServerInput] = useState(() => getCustomServerUrl());
  const [setupTab, setSetupTab] = useState<SetupClientTab>('gemini');
  const [oauthClients, setOauthClients] = useState<OAuthClient[]>([]);
  const [mcpKeys, setMcpKeys] = useState<McpApiKey[]>([]);
  const [newKeyName, setNewKeyName] = useState('');
  const [generatingKey, setGeneratingKey] = useState(false);
  const [keyError, setKeyError] = useState('');
  const [revealedToken, setRevealedToken] = useState<{ name: string; token: string } | null>(null);

  // CSV Import
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [importError, setImportError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const effectiveMcpOrigin = customServerInput.trim().replace(/\/+$/, '') || window.location.origin;
  const mcpEndpoint = `${effectiveMcpOrigin}/mcp`;

  const jsonSnippet = JSON.stringify(
    {
      mcpServers: {
        kilo: {
          url: mcpEndpoint,
          headers: {
            Authorization: `Bearer ${revealedToken?.token || '<YOUR_API_KEY>'}`,
          },
        },
      },
    },
    null,
    2
  );

  const loadRemoteConnections = () => {
    api
      .listOAuthClients()
      .then((list) => setOauthClients(list))
      .catch(() => setOauthClients([]));
    api
      .listMcpKeys()
      .then((list) => setMcpKeys(list))
      .catch(() => setMcpKeys([]));
  };

  useEffect(() => {
    if (showAdvancedMcp) {
      loadRemoteConnections();
    }
  }, [showAdvancedMcp]);

  const copyText = async (text: string, onSuccess: () => void) => {
    try {
      await navigator.clipboard.writeText(text);
      onSuccess();
    } catch {
      // Fallback textarea copy
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        onSuccess();
      } catch {
        // ignore
      }
      document.body.removeChild(ta);
    }
  };

  const handleCopyAiSummary = () => {
    const md = api.buildAiMarkdownSummary();
    copyText(md, () => {
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2500);
    });
  };

  const handleSyncDrive = async () => {
    setSyncingDrive(true);
    setDriveError('');
    setDriveStatusMsg('');
    try {
      const updated = await syncToGoogleDrive({
        interactive: true,
        clientId: clientIdInput.trim(),
      });
      setDriveState(updated);
      setDriveStatusMsg('Synced Workouts, Sets, Routines & PRs to Google Drive!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Drive sync failed';
      setDriveError(msg);
      if (msg.includes('Client ID')) {
        setShowClientIdConfig(true);
      }
    } finally {
      setSyncingDrive(false);
    }
  };

  const handleDisconnectDrive = () => {
    setDriveState(disconnectGoogleDrive());
    setDriveStatusMsg('');
    setDriveError('');
  };

  const handleSaveCustomServer = () => {
    setCustomServerUrl(customServerInput);
    loadRemoteConnections();
  };

  const handleGenerateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newKeyName.trim();
    if (!trimmed) return;
    setGeneratingKey(true);
    setKeyError('');
    try {
      const created = await api.createMcpKey(trimmed);
      setRevealedToken({ name: created.key.name, token: created.token });
      setNewKeyName('');
      loadRemoteConnections();
    } catch (err) {
      setKeyError(err instanceof Error ? err.message : 'Failed to generate key');
    } finally {
      setGeneratingKey(false);
    }
  };

  const handleRevokeKey = async (id: string) => {
    await api.revokeMcpKey(id);
    loadRemoteConnections();
  };

  const handleRevokeClient = async (clientId: string) => {
    await api.revokeOAuthClient(clientId);
    loadRemoteConnections();
  };

  const handleCsvFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportError('');
    setImportResult(null);
    try {
      const text = await file.text();
      const result = await api.importWorkoutCsv(text);
      setImportResult(result);
      await onDataImported();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to import CSV');
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const triggerDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const formatLastUsed = (iso: string | null) => {
    if (!iso) return 'Never used';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Recently';
    return `Used ${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  };

  return (
    <div className={`px-4 pt-4 space-y-5 ${hasActiveWorkout ? 'pb-36' : 'pb-24'}`}>
      <header className="flex items-center justify-between pt-safe">
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <button
          type="button"
          onClick={onStartTutorial}
          aria-label="Start Interactive Tutorial"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--accent-primary)',
          }}
        >
          <HelpCircle className="w-4 h-4" />
          <span>Tutorial</span>
        </button>
      </header>

      {/* Primary AI Integration Card: Zero-Server AI Sync */}
      <section className="space-y-2" data-tour="ai-sync-card">
        <h2 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
          Zero-Server AI Sync
        </h2>
        <div
          className="rounded-2xl p-4 border space-y-4 overflow-hidden"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          {/* Header */}
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FF5A1F]/15 text-[#FF5A1F] flex items-center justify-center shrink-0 mt-0.5">
              <Cloud className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold leading-snug">
                Zero-Server AI Sync (Google Drive → Gemini, Claude, ChatGPT)
              </div>
              <div className="text-[11px] leading-snug mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Auto-syncs a <strong style={{ color: 'var(--text-primary)' }}>KILO — Workouts</strong> Google Sheet in your Drive with zero backend hosting.
              </div>
            </div>
          </div>

          {/* 1-Tap Copy AI Summary (works immediately without any OAuth setup!) */}
          <button
            type="button"
            onClick={handleCopyAiSummary}
            className="w-full py-2.5 px-3 rounded-xl bg-[#FF5A1F] hover:bg-[#FF703B] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            {copiedSummary ? <Check className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
            <span>
              {copiedSummary
                ? 'Copied Markdown Summary!'
                : 'Copy AI Summary for Gemini / Claude / ChatGPT'}
            </span>
          </button>

          {/* 1-Line Gemini Prompt */}
          <div
            className="rounded-xl p-3 space-y-2"
            style={{ backgroundColor: 'var(--bg-elevated)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#FF5A1F] inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> Ask Gemini Directly
              </span>
              <button
                type="button"
                onClick={() =>
                  copyText(GEMINI_PROMPT, () => {
                    setCopiedPrompt(true);
                    setTimeout(() => setCopiedPrompt(false), 2000);
                  })
                }
                className="text-[11px] font-semibold text-[#FF5A1F] inline-flex items-center gap-1"
              >
                {copiedPrompt ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedPrompt ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <p className="text-xs italic leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              &ldquo;{GEMINI_PROMPT}&rdquo;
            </p>
          </div>

          {/* Google Drive Sync Controls */}
          <div className="pt-2 border-t space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold">Google Drive Auto-Sync</span>
              <button
                type="button"
                onClick={() => setShowClientIdConfig((v) => !v)}
                className="text-[11px] font-semibold text-[#FF5A1F]"
              >
                {showClientIdConfig ? 'Hide Client ID' : 'Configure Client ID'}
              </button>
            </div>

            {showClientIdConfig && (
              <div className="space-y-1.5">
                <input
                  type="text"
                  value={clientIdInput}
                  onChange={(e) => {
                    setClientIdInput(e.target.value);
                    setDriveState(saveGoogleDriveSyncState({ clientId: e.target.value }));
                  }}
                  placeholder="Google OAuth Client ID (*.apps.googleusercontent.com)"
                  className="w-full px-3 py-2 rounded-xl text-xs outline-none font-mono"
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                />
                <p className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
                  Uses client-side Google Identity Services (drive.file + spreadsheets). Zero server required.
                </p>
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={syncingDrive}
                onClick={handleSyncDrive}
                className="flex-1 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
                style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#FF5A1F] ${syncingDrive ? 'animate-spin' : ''}`} />
                <span>
                  {syncingDrive
                    ? 'Syncing...'
                    : driveState.spreadsheetId
                      ? 'Sync Now'
                      : 'Connect Google Drive'}
                </span>
              </button>
              {driveState.spreadsheetUrl && (
                <a
                  href={driveState.spreadsheetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 text-[#FF5A1F]"
                  style={{ backgroundColor: 'rgba(255, 90, 31, 0.14)' }}
                >
                  <span>Sheet</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              {driveState.spreadsheetId && (
                <button
                  type="button"
                  onClick={handleDisconnectDrive}
                  aria-label="Disconnect Google Drive"
                  className="p-2.5 rounded-xl text-[#FF453A]"
                  style={{ backgroundColor: 'rgba(255, 69, 58, 0.14)' }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {driveState.lastSyncedAt && (
              <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                <span>Last synced: {new Date(driveState.lastSyncedAt).toLocaleString()}</span>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <span>Auto-sync</span>
                  <input
                    type="checkbox"
                    checked={driveState.autoSyncEnabled}
                    onChange={(e) =>
                      setDriveState(saveGoogleDriveSyncState({ autoSyncEnabled: e.target.checked }))
                    }
                    className="accent-[#FF5A1F]"
                  />
                </label>
              </div>
            )}

            {driveStatusMsg && (
              <div className="p-2.5 rounded-xl text-xs bg-[#30D158]/15 text-[#30D158]">
                {driveStatusMsg}
              </div>
            )}
            {driveError && (
              <div className="p-2.5 rounded-xl text-xs bg-[#FF453A]/15 text-[#FF453A]">
                {driveError}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Preferences Card */}
      <section className="space-y-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
          Preferences
        </h2>
        <div
          className="rounded-2xl border divide-y overflow-hidden"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          {/* Weight Unit */}
          <div className="flex items-center justify-between px-4 py-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <span className="text-sm font-medium">Weight Unit</span>
            <div className="flex rounded-lg p-0.5" style={{ backgroundColor: 'var(--bg-input)' }}>
              {(['kg', 'lbs'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => onUpdateSettings({ weightUnit: u })}
                  className="px-3 py-1 rounded-md text-xs font-semibold uppercase"
                  style={{
                    backgroundColor: settings.weightUnit === u ? '#FF5A1F' : 'transparent',
                    color: settings.weightUnit === u ? '#ffffff' : 'var(--text-secondary)',
                  }}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          {/* Distance Unit */}
          <div className="flex items-center justify-between px-4 py-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <span className="text-sm font-medium">Distance Unit</span>
            <div className="flex rounded-lg p-0.5" style={{ backgroundColor: 'var(--bg-input)' }}>
              {(['km', 'miles'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => onUpdateSettings({ distanceUnit: u })}
                  className="px-3 py-1 rounded-md text-xs font-semibold"
                  style={{
                    backgroundColor: settings.distanceUnit === u ? '#FF5A1F' : 'transparent',
                    color: settings.distanceUnit === u ? '#ffffff' : 'var(--text-secondary)',
                  }}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          {/* Default Rest Timer */}
          <div className="flex items-center justify-between px-4 py-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <span className="text-sm font-medium">Default Rest Timer</span>
            <select
              value={settings.defaultRestTimerSeconds}
              onChange={(e) =>
                onUpdateSettings({ defaultRestTimerSeconds: parseInt(e.target.value, 10) })
              }
              className="text-sm font-semibold bg-transparent outline-none text-[#FF5A1F]"
            >
              {REST_TIMER_PRESETS.map((p) => (
                <option key={p.seconds} value={p.seconds}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          {/* RPE Tracking */}
          <label
            className="flex items-center justify-between px-4 py-3 cursor-pointer"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <div className="text-sm font-medium">RPE Tracking</div>
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                Show RPE (6–10) column when logging sets
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.rpeTracking}
              onChange={(e) => onUpdateSettings({ rpeTracking: e.target.checked })}
              className="w-5 h-5 accent-[#FF5A1F]"
            />
          </label>

          {/* Theme */}
          <div className="flex items-center justify-between px-4 py-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <span className="text-sm font-medium">Appearance</span>
            <div className="flex rounded-lg p-0.5" style={{ backgroundColor: 'var(--bg-input)' }}>
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'dark' })}
                className="px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1"
                style={{
                  backgroundColor: settings.theme === 'dark' ? '#FF5A1F' : 'transparent',
                  color: settings.theme === 'dark' ? '#ffffff' : 'var(--text-secondary)',
                }}
              >
                <Moon className="w-3 h-3" /> Dark
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'light' })}
                className="px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1"
                style={{
                  backgroundColor: settings.theme === 'light' ? '#FF5A1F' : 'transparent',
                  color: settings.theme === 'light' ? '#ffffff' : 'var(--text-secondary)',
                }}
              >
                <Sun className="w-3 h-3" /> Light
              </button>
            </div>
          </div>

          {/* Interactive Tutorial launcher */}
          <button
            type="button"
            onClick={onStartTutorial}
            className="w-full flex items-center justify-between px-4 py-3 text-left"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <div className="text-sm font-medium">Interactive Tutorial</div>
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                60-second spotlight walkthrough of logging &amp; AI sync
              </div>
            </div>
            <span className="text-xs font-semibold text-[#FF5A1F]">Start</span>
          </button>
        </div>
      </section>

      {/* Import / Export Card (100% Client-Side) */}
      <section className="space-y-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
          Import &amp; Export Data
        </h2>
        <div
          className="rounded-2xl p-4 border space-y-3"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleCsvFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={onOpenMigrationWizard}
            className="w-full py-3 rounded-xl bg-[#FF5A1F] hover:bg-[#FF703B] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Import Workout CSV (Guided Wizard)</span>
          </button>

          <button
            type="button"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
            style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
          >
            <Upload className="w-3.5 h-3.5 text-[#FF5A1F]" />
            <span>{importing ? 'Importing Workout CSV...' : 'Quick Upload CSV File'}</span>
          </button>

          {importResult && (
            <div className="p-3 rounded-xl text-xs bg-[#30D158]/15 text-[#30D158] font-medium">
              Imported {importResult.importedWorkouts} workouts, {importResult.importedSets} sets
              {importResult.createdCustomExercises?.length > 0
                ? `, and ${importResult.createdCustomExercises.length} new exercises`
                : ''}
              .
            </div>
          )}

          {importError && (
            <div className="p-3 rounded-xl text-xs bg-[#FF453A]/15 text-[#FF453A]">
              {importError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() =>
                triggerDownload(api.exportWorkoutCsv(), 'kilo-workouts.csv', 'text/csv;charset=utf-8')
              }
              className="py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
              style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
            >
              <Download className="w-3.5 h-3.5 text-[#FF5A1F]" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() =>
                triggerDownload(
                  api.exportAllJson(),
                  'kilo-backup.json',
                  'application/json;charset=utf-8'
                )
              }
              className="py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
              style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
            >
              <Download className="w-3.5 h-3.5 text-[#FF5A1F]" />
              <span>Export JSON</span>
            </button>
          </div>
        </div>
      </section>

      {/* Collapsible Advanced / Self-Hosted Universal MCP Section */}
      <section className="space-y-2">
        <button
          type="button"
          onClick={() => setShowAdvancedMcp((v) => !v)}
          className="w-full flex items-center justify-between px-4 py-3 rounded-2xl border text-left"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <div className="text-sm font-semibold">Advanced / Self-Hosted MCP</div>
            <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Optional two-way OAuth 2.1 + Personal API Keys MCP server
            </div>
          </div>
          {showAdvancedMcp ? (
            <ChevronDown className="w-4 h-4 shrink-0" style={{ color: 'var(--text-secondary)' }} />
          ) : (
            <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--text-secondary)' }} />
          )}
        </button>

        {showAdvancedMcp && (
          <div
            className="rounded-2xl p-4 border space-y-4 overflow-hidden"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          >
            {/* Optional Custom MCP Server URL */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                Custom MCP Server URL (Optional)
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="url"
                  value={customServerInput}
                  onChange={(e) => setCustomServerInput(e.target.value)}
                  placeholder="https://my-kilo.example.com"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl text-xs outline-none font-mono"
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                />
                <button
                  type="button"
                  onClick={handleSaveCustomServer}
                  className="px-3 py-2 rounded-xl bg-[#FF5A1F] text-white text-xs font-semibold shrink-0"
                >
                  Save
                </button>
              </div>
            </div>

            {/* Live MCP Endpoint URL */}
            <div className="space-y-1">
              <div className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                MCP Server Endpoint URL
              </div>
              <div
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl"
                style={{ backgroundColor: 'var(--bg-input)' }}
              >
                <code className="text-xs font-mono truncate text-[#FF5A1F]">{mcpEndpoint}</code>
                <button
                  type="button"
                  onClick={() =>
                    copyText(mcpEndpoint, () => {
                      setCopiedUrl(true);
                      setTimeout(() => setCopiedUrl(false), 2000);
                    })
                  }
                  className="px-2.5 py-1 rounded-lg bg-[#FF5A1F] text-white text-xs font-semibold flex items-center gap-1 shrink-0"
                >
                  {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedUrl ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* Quick Setup Tabs */}
            <div className="space-y-2.5">
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {SETUP_TABS.map((t) => {
                  const active = setupTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSetupTab(t.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                      style={{
                        backgroundColor: active ? '#FF5A1F' : 'var(--bg-input)',
                        color: active ? '#ffffff' : 'var(--text-secondary)',
                      }}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              <div
                className="rounded-xl p-3 text-xs space-y-2"
                style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
              >
                {setupTab === 'gemini' && (
                  <ol className="space-y-1.5 list-decimal list-inside leading-relaxed">
                    <li>Open Google Gemini → Settings → Connected Apps → Add Custom App.</li>
                    <li>Paste the MCP URL above (leave Client ID &amp; Secret blank for OAuth 2.1 DCR).</li>
                    <li>Approve access on your KILO authorization screen.</li>
                  </ol>
                )}
                {setupTab === 'claude' && (
                  <ol className="space-y-1.5 list-decimal list-inside leading-relaxed">
                    <li>Claude.ai: Settings → Connectors → Add Custom Connector → paste MCP URL.</li>
                    <li>Claude Desktop / Code: Generate an API Key below and use the JSON tab.</li>
                  </ol>
                )}
                {setupTab === 'chatgpt' && (
                  <ol className="space-y-1.5 list-decimal list-inside leading-relaxed">
                    <li>Open ChatGPT → Settings → Connectors → Add Custom MCP.</li>
                    <li>Paste the MCP URL above and authenticate via OAuth 2.1.</li>
                  </ol>
                )}
                {(setupTab === 'cursor' || setupTab === 'json') && (
                  <div className="space-y-2">
                    <pre
                      className="p-2.5 rounded-lg text-[11px] font-mono overflow-x-auto leading-relaxed"
                      style={{ backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)' }}
                    >
                      {jsonSnippet}
                    </pre>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(jsonSnippet, () => {
                          setCopiedJson(true);
                          setTimeout(() => setCopiedJson(false), 2000);
                        })
                      }
                      className="w-full py-1.5 rounded-lg bg-[#FF5A1F]/15 text-[#FF5A1F] text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      {copiedJson ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedJson ? 'Copied JSON Config' : 'Copy JSON Config'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Personal API Keys */}
            <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#FF5A1F]" />
                <span className="text-xs font-semibold">Personal API Keys ({mcpKeys.length})</span>
              </div>
              <form onSubmit={handleGenerateKey} className="flex items-center gap-2">
                <input
                  type="text"
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  placeholder='Key name (e.g. "Cursor")'
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                />
                <button
                  type="submit"
                  disabled={generatingKey || !newKeyName.trim()}
                  className="px-3 py-2 rounded-xl bg-[#FF5A1F] text-white text-xs font-semibold flex items-center gap-1 shrink-0 disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{generatingKey ? '...' : 'Generate'}</span>
                </button>
              </form>

              {keyError && (
                <div className="p-2.5 rounded-xl text-xs bg-[#FF453A]/15 text-[#FF453A]">
                  {keyError}
                </div>
              )}

              {revealedToken && (
                <div className="p-3 rounded-xl border border-[#30D158]/40 bg-[#30D158]/10 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#30D158]">
                      {revealedToken.name} — Copy now, it won&apos;t be shown again
                    </span>
                    <button
                      type="button"
                      onClick={() => setRevealedToken(null)}
                      className="text-[#30D158]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <code
                      className="flex-1 min-w-0 text-[11px] font-mono break-all px-2 py-1.5 rounded-lg"
                      style={{ backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)' }}
                    >
                      {revealedToken.token}
                    </code>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(revealedToken.token, () => {
                          setCopiedToken(true);
                          setTimeout(() => setCopiedToken(false), 2000);
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-[#30D158] text-black text-xs font-bold flex items-center gap-1 shrink-0"
                    >
                      {copiedToken ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedToken ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
              )}

              {mcpKeys.map((k) => (
                <div
                  key={k.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs"
                  style={{ backgroundColor: 'var(--bg-input)' }}
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{k.name}</div>
                    <div className="text-[10px] font-mono truncate" style={{ color: 'var(--text-secondary)' }}>
                      {k.keyPrefix} · {formatLastUsed(k.lastUsedAt)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRevokeKey(k.id)}
                    className="px-2.5 py-1 rounded-lg text-[#FF453A] bg-[#FF453A]/15 font-semibold flex items-center gap-1 shrink-0"
                  >
                    <Trash2 className="w-3 h-3" /> Revoke
                  </button>
                </div>
              ))}
            </div>

            {/* Connected OAuth Clients */}
            <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Connected OAuth Clients ({oauthClients.length})
              </div>
              {oauthClients.length === 0 ? (
                <div className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
                  No OAuth AI clients connected yet.
                </div>
              ) : (
                oauthClients.map((c) => (
                  <div
                    key={c.clientId}
                    className="flex items-center justify-between px-3 py-2 rounded-xl text-xs"
                    style={{ backgroundColor: 'var(--bg-input)' }}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-semibold truncate">{c.clientName || c.clientId}</div>
                      <div className="text-[10px] truncate" style={{ color: 'var(--text-secondary)' }}>
                        {c.clientId}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRevokeClient(c.clientId)}
                      className="px-2.5 py-1 rounded-lg text-[#FF453A] bg-[#FF453A]/15 font-semibold flex items-center gap-1 shrink-0"
                    >
                      <Trash2 className="w-3 h-3" /> Revoke
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
