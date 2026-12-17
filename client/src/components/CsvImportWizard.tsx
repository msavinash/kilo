import React, { useRef, useState } from 'react';
import {
  X,
  Upload,
  CheckCircle2,
  Sparkles,
  ChevronDown,
  ChevronRight,
  Trophy,
  History,
  Dumbbell,
  AlertCircle,
  FileSpreadsheet,
} from 'lucide-react';
import { api } from '../api';
import { CsvImportPreview, ImportResult } from '../types';
import { formatDateHeader } from '../utils';
import { FullScreenSheet } from './MotionSheet';
import { useBackHandler } from '../hooks/useBackHandler';

interface CsvImportWizardProps {
  isClosing?: boolean;
  onClose: () => void;
  onImported: () => Promise<void>;
  onGoToHistory: () => void;
  onGoToWorkout: () => void;
}

const SAMPLE_WORKOUT_CSV = [
  'title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe',
  'Upper Strength,2026-12-10T17:00:00Z,2026-12-10T17:55:00Z,Felt strong on bench,Bench Press (Barbell),,Pause at bottom,0,warmup,40,10,,,',
  'Upper Strength,2026-12-10T17:00:00Z,2026-12-10T17:55:00Z,Felt strong on bench,Bench Press (Barbell),,,1,normal,75,8,,,8',
  'Upper Strength,2026-12-10T17:00:00Z,2026-12-10T17:55:00Z,Felt strong on bench,Bench Press (Barbell),,,2,normal,80,6,,,9',
  'Upper Strength,2026-12-10T17:00:00Z,2026-12-10T17:55:00Z,Felt strong on bench,Bent Over Row (Barbell),,,0,normal,70,8,,,8',
  'Upper Strength,2026-12-10T17:00:00Z,2026-12-10T17:55:00Z,Felt strong on bench,Bent Over Row (Barbell),,,1,normal,70,8,,,8.5',
  'Upper Strength,2026-12-10T17:00:00Z,2026-12-10T17:55:00Z,Felt strong on bench,Overhead Press (Dumbbell),,,0,normal,20,10,,,8',
  'Upper Strength,2026-12-10T17:00:00Z,2026-12-10T17:55:00Z,Felt strong on bench,Overhead Press (Dumbbell),,,1,normal,20,10,,,8.5',
  'Lower Power,2026-12-12T18:00:00Z,2026-12-12T18:50:00Z,Solid leg session,Squat (Barbell),,,0,warmup,60,8,,,',
  'Lower Power,2026-12-12T18:00:00Z,2026-12-12T18:50:00Z,Solid leg session,Squat (Barbell),,,1,normal,100,5,,,8',
  'Lower Power,2026-12-12T18:00:00Z,2026-12-12T18:50:00Z,Solid leg session,Squat (Barbell),,,2,normal,105,5,,,9',
  'Lower Power,2026-12-12T18:00:00Z,2026-12-12T18:50:00Z,Solid leg session,Romanian Deadlift (Barbell),,,0,normal,85,8,,,8',
  'Lower Power,2026-12-12T18:00:00Z,2026-12-12T18:50:00Z,Solid leg session,Romanian Deadlift (Barbell),,,1,normal,85,8,,,8.5',
  'Upper Strength,2026-12-14T17:15:00Z,2026-12-14T18:10:00Z,New Bench PR!,Bench Press (Barbell),,,0,warmup,40,10,,,',
  'Upper Strength,2026-12-14T17:15:00Z,2026-12-14T18:10:00Z,New Bench PR!,Bench Press (Barbell),,,1,normal,80,8,,,8.5',
  'Upper Strength,2026-12-14T17:15:00Z,2026-12-14T18:10:00Z,New Bench PR!,Bench Press (Barbell),,,2,normal,85,6,,,9.5',
  'Upper Strength,2026-12-14T17:15:00Z,2026-12-14T18:10:00Z,New Bench PR!,Bent Over Row (Barbell),,,0,normal,75,8,,,8.5',
  'Upper Strength,2026-12-14T17:15:00Z,2026-12-14T18:10:00Z,New Bench PR!,Bent Over Row (Barbell),,,1,normal,75,8,,,9',
  'Upper Strength,2026-12-14T17:15:00Z,2026-12-14T18:10:00Z,New Bench PR!,Triceps Rope Pushdown,,,0,normal,27.5,12,,,8',
  'Upper Strength,2026-12-14T17:15:00Z,2026-12-14T18:10:00Z,New Bench PR!,Triceps Rope Pushdown,,,1,normal,27.5,12,,,9',
].join('\n');

export const CsvImportWizard: React.FC<CsvImportWizardProps> = ({
  isClosing = false,
  onClose,
  onImported,
  onGoToHistory,
  onGoToWorkout,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  useBackHandler(!isClosing, () => {
    if (step === 2) {
      setStep(1);
    } else {
      onClose();
    }
  });
  const [csvText, setCsvText] = useState('');
  const [fileName, setFileName] = useState('');
  const [showPaste, setShowPaste] = useState(false);
  const [preview, setPreview] = useState<CsvImportPreview | null>(null);
  const [autoCreateRoutines, setAutoCreateRoutines] = useState(true);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const runPreview = (rawCsv: string, label: string) => {
    setError('');
    try {
      const p = api.previewWorkoutCsv(rawCsv);
      setCsvText(rawCsv);
      setFileName(label);
      setPreview(p);
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse CSV file');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      runPreview(text, file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to read CSV file');
    }
  };

  const handleConfirmImport = async () => {
    if (!csvText.trim()) return;
    setImporting(true);
    setError('');
    try {
      const res = await api.importWorkoutCsv(csvText, {
        autoCreateRoutines,
        skipDuplicates,
      });
      setResult(res);
      await onImported();
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  const effectiveImportCount = preview
    ? skipDuplicates
      ? preview.newWorkoutsCount
      : preview.workoutsCount
    : 0;

  return (
    <FullScreenSheet isClosing={isClosing} zClass="z-50">
      {/* Header */}
      <header
        className="flex items-center justify-between px-4 py-3 border-b pt-safe shrink-0"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-5 h-5 text-[#DC5A24]" />
          <h2 className="text-base font-bold">Import Workout CSV</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close CSV importer"
          className="p-1.5 rounded-lg"
          style={{ color: 'var(--text-secondary)' }}
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      {/* Stepper Bar */}
      <div
        className="grid grid-cols-3 gap-1.5 px-4 py-2.5 border-b shrink-0 text-center"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        {[
          { num: 1, label: '1. Select CSV' },
          { num: 2, label: '2. Preview' },
          { num: 3, label: '3. Complete' },
        ].map((s) => (
          <div
            key={s.num}
            className="text-[11px] font-semibold py-1 rounded-lg"
            style={{
              backgroundColor: step === s.num ? 'rgba(194, 65, 12, 0.16)' : 'transparent',
              color:
                step === s.num
                  ? '#C84B16'
                  : step > s.num
                    ? '#22C55E'
                    : 'var(--text-tertiary)',
            }}
          >
            {s.label}
          </div>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 overscroll-y-contain overflow-y-auto p-4 space-y-4 pb-12">
        {error && (
          <div className="p-3 rounded-xl text-xs bg-[#EF4444]/15 text-[#EF4444] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* STEP 1: CSV FORMAT GUIDE & UPLOAD */}
        {step === 1 && (
          <>
            <div
              className="rounded-2xl p-4 border space-y-3"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="text-xs font-bold uppercase tracking-wider text-[#DC5A24]">
                Bring your training log into KILO
              </div>
              <ol className="space-y-3 text-xs leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#C2410C] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                    1
                  </span>
                  <span>
                    Export your workout log CSV from your previous tracker or personal spreadsheet
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#C2410C] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                    2
                  </span>
                  <span>
                    Supports both metric (<code className="px-1 py-0.5 rounded bg-white/10">weight_kg</code>) and imperial (<code className="px-1 py-0.5 rounded bg-white/10">weight_lbs</code>) columns automatically
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#C2410C] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                    3
                  </span>
                  <span>
                    Select your <code className="px-1 py-0.5 rounded bg-white/10">.csv</code> file below to preview workouts, PRs, and routines before importing
                  </span>
                </li>
              </ol>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-3.5 rounded-2xl bg-[#C2410C] hover:bg-[#A9380A] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Upload className="w-4 h-4" />
                <span>Choose Workout CSV File</span>
              </button>

              <button
                type="button"
                onClick={() => runPreview(SAMPLE_WORKOUT_CSV, 'sample_kilo_workouts.csv')}
                className="w-full py-3 rounded-2xl border font-semibold text-xs flex items-center justify-center gap-2 text-[#DC5A24]"
                style={{
                  backgroundColor: 'rgba(194, 65, 12, 0.1)',
                  borderColor: 'rgba(194, 65, 12, 0.3)',
                }}
              >
                <Sparkles className="w-4 h-4" />
                <span>Try with Sample Training Log</span>
              </button>
            </div>

            {/* Collapsible Paste CSV */}
            <div
              className="rounded-2xl border overflow-hidden"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="button"
                onClick={() => setShowPaste((v) => !v)}
                className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold"
                style={{ color: 'var(--text-secondary)' }}
              >
                <span>Or Paste CSV Text</span>
                {showPaste ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
              {showPaste && (
                <div className="px-4 pb-4 space-y-2.5">
                  <textarea
                    rows={5}
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                    placeholder="title,start_time,end_time,description,exercise_title,..."
                    className="w-full p-3 rounded-xl text-xs font-mono outline-none resize-none"
                    style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                  />
                  <button
                    type="button"
                    disabled={!csvText.trim()}
                    onClick={() => runPreview(csvText, 'pasted_workouts.csv')}
                    className="w-full py-2.5 rounded-xl bg-[#C2410C] text-white text-xs font-semibold disabled:opacity-50"
                  >
                    Preview Pasted CSV
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        {/* STEP 2: INSTANT PREVIEW & SMART ROUTINE BUILDER */}
        {step === 2 && preview && (
          <>
            <div
              className="rounded-2xl p-4 border space-y-3"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#DC5A24]">
                  Ready to Import
                </span>
                <span className="text-[11px] font-mono truncate max-w-[180px]" style={{ color: 'var(--text-secondary)' }}>
                  {fileName}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl p-2.5" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <div className="text-lg font-bold tabular-nums text-[#DC5A24]">
                    {preview.workoutsCount}
                  </div>
                  <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                    Workouts
                  </div>
                </div>
                <div className="rounded-xl p-2.5" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <div className="text-lg font-bold tabular-nums">{preview.setsCount}</div>
                  <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                    Total Sets
                  </div>
                </div>
                <div className="rounded-xl p-2.5" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <div className="text-lg font-bold tabular-nums text-[#22C55E]">
                    {preview.matchedExercisesCount}
                  </div>
                  <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                    Matched Ex.
                  </div>
                </div>
              </div>

              {preview.dateStart && preview.dateEnd && (
                <div className="text-xs flex items-center justify-between pt-1" style={{ color: 'var(--text-secondary)' }}>
                  <span>Date Span</span>
                  <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {formatDateHeader(preview.dateStart)}
                    {preview.dateStart !== preview.dateEnd
                      ? ` → ${formatDateHeader(preview.dateEnd)}`
                      : ''}
                  </span>
                </div>
              )}

              {preview.newCustomExercises.length > 0 && (
                <div className="text-xs pt-2 border-t space-y-1" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div style={{ color: 'var(--text-secondary)' }}>
                    New custom exercises to create ({preview.newCustomExercises.length}):
                  </div>
                  <div className="text-[11px] font-medium text-[#F59E0B]">
                    {preview.newCustomExercises.join(', ')}
                  </div>
                </div>
              )}

              {preview.duplicateWorkoutsCount > 0 && (
                <div className="p-2.5 rounded-xl text-xs bg-[#F59E0B]/15 text-[#F59E0B]">
                  {preview.duplicateWorkoutsCount} workout(s) already exist in your ledger and will be skipped if duplicate protection is enabled.
                </div>
              )}
            </div>

            {/* Smart Routine Builder Toggle */}
            <label
              className="flex items-start justify-between gap-3 p-4 rounded-2xl border cursor-pointer"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="space-y-1">
                <div className="text-sm font-semibold">Auto-create Routines from imported sessions</div>
                <div className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {preview.routineTitlesToCreate.length > 0
                    ? `Will build ${preview.routineTitlesToCreate.length} routine(s): ${preview.routineTitlesToCreate.join(', ')}`
                    : 'Matching routines already exist in your library.'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={autoCreateRoutines}
                onChange={(e) => setAutoCreateRoutines(e.target.checked)}
                className="w-5 h-5 mt-0.5 accent-[#C2410C] shrink-0"
              />
            </label>

            {/* Duplicate Skip Toggle */}
            <label
              className="flex items-center justify-between gap-3 p-4 rounded-2xl border cursor-pointer"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            >
              <div>
                <div className="text-sm font-semibold">Skip duplicate workouts</div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Safe to re-import updated CSV files anytime
                </div>
              </div>
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={(e) => setSkipDuplicates(e.target.checked)}
                className="w-5 h-5 accent-[#C2410C] shrink-0"
              />
            </label>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-3 rounded-xl text-sm font-semibold"
                style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
              >
                Back
              </button>
              <button
                type="button"
                disabled={importing}
                onClick={handleConfirmImport}
                className="flex-1 py-3 rounded-xl bg-[#C2410C] hover:bg-[#A9380A] text-white text-sm font-semibold disabled:opacity-50"
              >
                {importing
                  ? 'Importing...'
                  : effectiveImportCount > 0
                    ? `Import ${effectiveImportCount} ${effectiveImportCount === 1 ? 'Workout' : 'Workouts'}`
                    : 'Run Import (0 New)'}
              </button>
            </div>
          </>
        )}

        {/* STEP 3: SUCCESS CELEBRATION */}
        {step === 3 && result && (
          <div className="space-y-4">
            <div
              className="rounded-2xl p-6 border text-center space-y-3"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="w-14 h-14 rounded-full bg-[#22C55E]/15 text-[#22C55E] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold">Import Complete!</h3>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Your training history is now stored 100% locally in KILO on your device.
              </p>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <div className="text-xl font-bold tabular-nums text-[#DC5A24]">
                    {result.importedWorkouts}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    Workouts Imported
                  </div>
                </div>
                <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <div className="text-xl font-bold tabular-nums">{result.importedSets}</div>
                  <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    Sets Logged
                  </div>
                </div>
                <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <div className="text-xl font-bold tabular-nums text-[#22C55E]">
                    {result.createdRoutines?.length || 0}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    Routines Created
                  </div>
                </div>
                <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <div className="text-xl font-bold tabular-nums text-[#F59E0B] inline-flex items-center gap-1">
                    <Trophy className="w-4 h-4" /> {result.totalPrsCalculated || 0}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    PRs Calculated
                  </div>
                </div>
              </div>

              {(result.skippedDuplicates || 0) > 0 && (
                <div className="text-xs text-[#F59E0B] pt-1">
                  Skipped {result.skippedDuplicates} duplicate workout(s) already in your ledger.
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToHistory();
                }}
                className="w-full py-3.5 rounded-xl bg-[#C2410C] text-white font-semibold text-sm flex items-center justify-center gap-2"
              >
                <History className="w-4 h-4" />
                <span>View Imported History</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToWorkout();
                }}
                className="w-full py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2"
                style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)' }}
              >
                <Dumbbell className="w-4 h-4 text-[#DC5A24]" />
                <span>Start a Routine</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </FullScreenSheet>
  );
};
