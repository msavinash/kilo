import React, { useMemo, useState } from 'react';
import {
  Plus,
  FolderPlus,
  ChevronDown,
  ChevronRight,
  MoreHorizontal,
  Copy,
  Pencil,
  Trash2,
  ClipboardList,
  X,
  HelpCircle,
  Sparkles,
  FileSpreadsheet,
} from 'lucide-react';
import { Exercise, Routine, RoutineFolder } from '../types';

interface WorkoutTabProps {
  routines: Routine[];
  folders: RoutineFolder[];
  exercises: Exercise[];
  hasActiveWorkout: boolean;
  onStartEmptyWorkout: () => void;
  onStartRoutine: (routine: Routine) => void;
  onNewRoutine: () => void;
  onEditRoutine: (routine: Routine) => void;
  onDuplicateRoutine: (routine: Routine) => Promise<void>;
  onDeleteRoutine: (id: string) => Promise<void>;
  onCreateFolder: (name: string) => Promise<void>;
  onDeleteFolder: (id: string) => Promise<void>;
  onStartTutorial: () => void;
  onOpenMigrationWizard: () => void;
  showWelcomeBanner: boolean;
  onDismissWelcomeBanner: () => void;
}

export const WorkoutTab: React.FC<WorkoutTabProps> = ({
  routines,
  folders,
  exercises,
  hasActiveWorkout,
  onStartEmptyWorkout,
  onStartRoutine,
  onNewRoutine,
  onEditRoutine,
  onDuplicateRoutine,
  onDeleteRoutine,
  onCreateFolder,
  onDeleteFolder,
  onStartTutorial,
  onOpenMigrationWizard,
  showWelcomeBanner,
  onDismissWelcomeBanner,
}) => {
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
  const [menuRoutine, setMenuRoutine] = useState<Routine | null>(null);
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);

  const exerciseMap = useMemo(() => new Map(exercises.map((e) => [e.id, e.name])), [exercises]);

  const unfolderedRoutines = useMemo(
    () => routines.filter((r) => !r.folderId || !folders.some((f) => f.id === r.folderId)),
    [routines, folders]
  );

  const toggleFolder = (id: string) => {
    setCollapsedFolders((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const getExercisePreview = (r: Routine): string => {
    if (!r.exercises || r.exercises.length === 0) return 'No exercises yet';
    return r.exercises
      .map((re) => re.exerciseName || exerciseMap.get(re.exerciseId) || 'Exercise')
      .join(', ');
  };

  const handleCreateFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim()) return;
    setCreatingFolder(true);
    try {
      await onCreateFolder(folderName.trim());
      setFolderName('');
      setShowNewFolder(false);
    } finally {
      setCreatingFolder(false);
    }
  };

  const renderRoutineCard = (r: Routine) => (
    <div
      key={r.id}
      className="rounded-2xl p-4 border space-y-3"
      style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-bold truncate">{r.title}</h3>
          <p className="text-xs line-clamp-2 mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {getExercisePreview(r)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMenuRoutine(r)}
          aria-label="Routine options"
          className="p-1.5 -mr-1.5 rounded-lg"
          style={{ color: 'var(--text-secondary)' }}
        >
          <MoreHorizontal className="w-5 h-5" />
        </button>
      </div>

      <button
        type="button"
        onClick={() => onStartRoutine(r)}
        className="w-full py-2.5 rounded-xl bg-[#FF5A1F] hover:bg-[#FF703B] text-white text-sm font-semibold transition-colors"
      >
        Start Routine
      </button>
    </div>
  );

  return (
    <div className={`px-4 pt-4 space-y-6 ${hasActiveWorkout ? 'pb-36' : 'pb-24'}`}>
      {/* Top Header */}
      <header className="flex items-center justify-between pt-safe">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#111318] border border-[#2A2E39] flex items-center justify-center shrink-0 shadow-xs">
            <svg viewBox="0 0 128 128" className="w-6 h-6" aria-hidden="true">
              <circle cx="64" cy="64" r="46" fill="none" stroke="#FF5A1F" strokeWidth="11" />
              <path
                d="M50 42 V86 M50 65 L78 42 M58 59 L80 86"
                stroke="#F4F5F8"
                strokeWidth="10"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </svg>
          </div>
          <div className="flex items-baseline gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight">KILO</h1>
            <span className="text-[11px] font-mono uppercase tracking-widest" style={{ color: 'var(--text-tertiary)' }}>
              Ledger
            </span>
          </div>
        </div>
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

      {/* First-Visit Dismissible Welcome Card */}
      {showWelcomeBanner && (
        <div
          className="rounded-2xl p-4 border space-y-3"
          style={{
            backgroundColor: 'rgba(255, 90, 31, 0.1)',
            borderColor: 'rgba(255, 90, 31, 0.3)',
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#FF5A1F] shrink-0" />
              <div className="text-sm font-bold">New here? Take the 60-second tour</div>
            </div>
            <button
              type="button"
              onClick={onDismissWelcomeBanner}
              aria-label="Dismiss welcome card"
              style={{ color: 'var(--text-secondary)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Learn how to log sets, trigger rest timers &amp; PRs, and sync workouts to Gemini with zero servers.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onStartTutorial}
              className="px-3.5 py-2 rounded-xl bg-[#FF5A1F] text-white text-xs font-semibold"
            >
              Start Interactive Tutorial
            </button>
            <button
              type="button"
              onClick={onDismissWelcomeBanner}
              className="px-3 py-2 rounded-xl text-xs font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Quick Start */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
          Quick Start
        </h2>
        <button
          type="button"
          data-tour="start-empty-workout"
          onClick={onStartEmptyWorkout}
          className="w-full py-3.5 px-4 rounded-2xl border flex items-center justify-center gap-2 font-semibold text-sm transition-colors"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <Plus className="w-4 h-4 text-[#FF5A1F]" />
          <span>Start Empty Workout</span>
        </button>

        <button
          type="button"
          onClick={onOpenMigrationWizard}
          className="w-full py-2.5 px-4 rounded-xl border flex items-center justify-between text-xs font-semibold transition-colors"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          <span className="inline-flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[#FF5A1F]" />
            <span>Have a workout CSV? Import history &amp; routines</span>
          </span>
          <span className="text-[#FF5A1F] shrink-0">Import →</span>
        </button>
      </section>

      {/* Routines Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Routines</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onNewRoutine}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <ClipboardList className="w-3.5 h-3.5 text-[#FF5A1F]" />
              <span>New Routine</span>
            </button>
            <button
              type="button"
              onClick={() => setShowNewFolder(true)}
              aria-label="New Folder"
              className="p-2 rounded-xl border"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <FolderPlus className="w-4 h-4 text-[#FF5A1F]" />
            </button>
          </div>
        </div>

        {/* Folders */}
        {folders.map((folder) => {
          const folderRoutines = routines.filter((r) => r.folderId === folder.id);
          const collapsed = !!collapsedFolders[folder.id];
          return (
            <div key={folder.id} className="space-y-2.5">
              <div className="flex items-center justify-between py-1">
                <button
                  type="button"
                  onClick={() => toggleFolder(folder.id)}
                  className="flex items-center gap-1.5 text-sm font-semibold"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {collapsed ? (
                    <ChevronRight className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                  <span>
                    {folder.name} ({folderRoutines.length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteFolder(folder.id)}
                  aria-label="Delete folder"
                  className="p-1 opacity-60 hover:opacity-100 text-[#FF453A]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              {!collapsed && (
                <div className="space-y-3">
                  {folderRoutines.length === 0 ? (
                    <div
                      className="rounded-xl p-3 text-xs text-center border border-dashed"
                      style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-tertiary)' }}
                    >
                      No routines in this folder yet
                    </div>
                  ) : (
                    folderRoutines.map(renderRoutineCard)
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* My Routines (unfoldered) */}
        <div className="space-y-3">
          {folders.length > 0 && unfolderedRoutines.length > 0 && (
            <div className="text-xs font-semibold uppercase tracking-wider pt-1" style={{ color: 'var(--text-secondary)' }}>
              My Routines ({unfolderedRoutines.length})
            </div>
          )}
          {unfolderedRoutines.map(renderRoutineCard)}
        </div>

        {routines.length === 0 && (
          <div
            className="rounded-2xl p-6 text-center space-y-2 border"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          >
            <p className="text-sm font-medium">No routines yet</p>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Create a routine to quickly start your Push, Pull, or Leg days.
            </p>
          </div>
        )}
      </section>

      {/* Routine Options Sheet */}
      {menuRoutine && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex items-end justify-center"
          onClick={() => setMenuRoutine(null)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl p-4 pb-safe space-y-1 border-t"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-xs font-semibold px-3 py-2 truncate" style={{ color: 'var(--text-secondary)' }}>
              {menuRoutine.title}
            </div>
            <button
              type="button"
              onClick={() => {
                const target = menuRoutine;
                setMenuRoutine(null);
                onEditRoutine(target);
              }}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium"
            >
              <Pencil className="w-4 h-4 text-[#FF5A1F]" />
              <span>Edit Routine</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                const target = menuRoutine;
                setMenuRoutine(null);
                await onDuplicateRoutine(target);
              }}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium"
            >
              <Copy className="w-4 h-4 text-[#FF5A1F]" />
              <span>Duplicate Routine</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                const target = menuRoutine;
                setMenuRoutine(null);
                await onDeleteRoutine(target.id);
              }}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium text-[#FF453A]"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete Routine</span>
            </button>
          </div>
        </div>
      )}

      {/* New Folder Modal */}
      {showNewFolder && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-6"
          onClick={() => setShowNewFolder(false)}
        >
          <form
            onSubmit={handleCreateFolderSubmit}
            className="w-full max-w-xs rounded-2xl p-5 space-y-4 border"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">New Folder</h3>
              <button type="button" onClick={() => setShowNewFolder(false)}>
                <X className="w-5 h-5" style={{ color: 'var(--text-secondary)' }} />
              </button>
            </div>
            <input
              type="text"
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              placeholder="e.g. PPL Split"
              autoFocus
              className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
              style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
            />
            <button
              type="submit"
              disabled={creatingFolder || !folderName.trim()}
              className="w-full py-2.5 rounded-xl bg-[#FF5A1F] text-white text-sm font-semibold disabled:opacity-50"
            >
              {creatingFolder ? 'Creating...' : 'Create Folder'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
