import React, { useState } from 'react';
import { ChevronLeft, Trophy, Trash2, BookmarkPlus, Pencil, Check } from 'lucide-react';
import { Settings, Workout } from '../types';
import {
  formatDateHeader,
  formatDurationShort,
  formatTimeShort,
  formatVolume,
  formatWeight,
} from '../utils';
import { ExerciseThumbnail } from './ExerciseThumbnail';
import { useBackHandler } from '../hooks/useBackHandler';

interface WorkoutDetailModalProps {
  workout: Workout;
  settings: Settings;
  onClose: () => void;
  onDelete: (id: string) => Promise<void>;
  onSaveAsRoutine: (workout: Workout) => Promise<void>;
  onUpdateMeta: (id: string, title: string, description: string) => Promise<void>;
}

export const WorkoutDetailModal: React.FC<WorkoutDetailModalProps> = ({
  workout,
  settings,
  onClose,
  onDelete,
  onSaveAsRoutine,
  onUpdateMeta,
}) => {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(workout.title);
  const [description, setDescription] = useState(workout.description || '');
  const [savingMeta, setSavingMeta] = useState(false);
  const [savedRoutineMsg, setSavedRoutineMsg] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  useBackHandler(true, onClose);
  useBackHandler(confirmDelete, () => setConfirmDelete(false));

  const unit = settings.weightUnit;

  const totalVolumeKg =
    workout.totalVolumeKg ??
    workout.exercises.reduce(
      (acc, ex) =>
        acc +
        ex.sets.reduce(
          (sAcc, s) => sAcc + (s.weightKg && s.reps ? s.weightKg * s.reps : 0),
          0
        ),
      0
    );

  const totalSets =
    workout.totalSets ?? workout.exercises.reduce((acc, ex) => acc + ex.sets.length, 0);

  const prCount =
    workout.prCount ??
    workout.exercises.reduce(
      (acc, ex) =>
        acc + ex.sets.filter((s) => s.isPrWeight || s.isPr1rm || s.isPrVolume).length,
      0
    );

  const handleSaveMeta = async () => {
    setSavingMeta(true);
    try {
      await onUpdateMeta(workout.id, title.trim() || 'Workout', description.trim());
      setEditing(false);
    } finally {
      setSavingMeta(false);
    }
  };

  const handleSaveRoutine = async () => {
    await onSaveAsRoutine(workout);
    setSavedRoutineMsg(true);
    setTimeout(() => setSavedRoutineMsg(false), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col max-w-md mx-auto"
      style={{ backgroundColor: 'var(--bg-primary)' }}
    >
      {/* Header */}
      <header
        className="flex items-center justify-between px-4 py-3 border-b pt-safe shrink-0"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <button type="button" onClick={onClose} className="p-1 -ml-1 text-[#0A84FF]">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h2 className="text-base font-semibold">Workout Detail</h2>
        <button
          type="button"
          onClick={() => (editing ? handleSaveMeta() : setEditing(true))}
          disabled={savingMeta}
          className="text-sm font-semibold text-[#0A84FF] flex items-center gap-1"
        >
          {editing ? (
            <>
              <Check className="w-4 h-4" />
              <span>Save</span>
            </>
          ) : (
            <>
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </>
          )}
        </button>
      </header>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 pb-16">
        {/* Title & Date */}
        <div
          className="rounded-2xl p-4 border space-y-2.5"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          {editing ? (
            <div className="space-y-2">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-base font-bold outline-none"
                style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
              />
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Workout notes..."
                className="w-full px-3 py-2 rounded-xl text-xs outline-none resize-none"
                style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
              />
            </div>
          ) : (
            <>
              <h3 className="text-lg font-bold">{workout.title}</h3>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {formatDateHeader(workout.startTime)} · {formatTimeShort(workout.startTime)}
              </div>
              {workout.description && (
                <p className="text-xs pt-1" style={{ color: 'var(--text-secondary)' }}>
                  {workout.description}
                </p>
              )}
            </>
          )}

          {/* Metrics */}
          <div className="grid grid-cols-4 gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <div>
              <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                Duration
              </div>
              <div className="text-xs font-bold tabular-nums">
                {formatDurationShort(workout.durationSeconds)}
              </div>
            </div>
            <div>
              <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                Volume
              </div>
              <div className="text-xs font-bold tabular-nums">
                {formatVolume(totalVolumeKg, unit)}
              </div>
            </div>
            <div>
              <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                Sets
              </div>
              <div className="text-xs font-bold tabular-nums">{totalSets}</div>
            </div>
            <div>
              <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                Records
              </div>
              <div className="text-xs font-bold tabular-nums text-[#FF9F0A] flex items-center gap-1">
                <Trophy className="w-3 h-3" /> {prCount}
              </div>
            </div>
          </div>
        </div>

        {/* Exercises */}
        {workout.exercises.map((ex, idx) => (
          <div
            key={ex.id || idx}
            className="rounded-2xl p-4 border space-y-2.5"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-2.5">
              <ExerciseThumbnail
                exerciseName={ex.exerciseName || ex.exerciseId}
                muscleGroup={ex.muscleGroup}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-[#0A84FF] truncate">
                  {ex.exerciseName || ex.exerciseId}
                </div>
                {ex.notes && (
                  <div className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                    {ex.notes}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              {ex.sets.map((s, sIdx) => {
                const isPr = s.isPrWeight || s.isPr1rm || s.isPrVolume;
                return (
                  <div
                    key={s.id || sIdx}
                    className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-lg tabular-nums"
                    style={{ backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <span
                      className="font-bold w-6"
                      style={{
                        color:
                          s.setType === 'warmup'
                            ? '#FF9F0A'
                            : s.setType === 'failure'
                              ? '#FF453A'
                              : s.setType === 'dropset'
                                ? '#64D2FF'
                                : 'var(--text-secondary)',
                      }}
                    >
                      {s.setType === 'warmup'
                        ? 'W'
                        : s.setType === 'failure'
                          ? 'F'
                          : s.setType === 'dropset'
                            ? 'D'
                            : sIdx + 1}
                    </span>
                    <span className="flex-1 font-semibold">
                      {s.weightKg !== null ? `${formatWeight(s.weightKg, unit)} × ` : ''}
                      {s.reps !== null
                        ? `${s.reps} reps`
                        : s.durationSeconds !== null
                          ? `${s.durationSeconds}s`
                          : '—'}
                      {s.rpe ? ` · RPE ${s.rpe}` : ''}
                    </span>
                    {isPr && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#FF9F0A] bg-[#FF9F0A]/15 px-1.5 py-0.5 rounded">
                        <Trophy className="w-3 h-3" /> PR
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {/* Actions */}
        <div className="space-y-2 pt-2">
          <button
            type="button"
            onClick={handleSaveRoutine}
            className="w-full py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 text-[#0A84FF]"
            style={{ backgroundColor: 'rgba(10, 132, 255, 0.14)' }}
          >
            <BookmarkPlus className="w-4 h-4" />
            <span>{savedRoutineMsg ? 'Saved as Routine!' : 'Save as Routine'}</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="w-full py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 text-[#FF453A]"
            style={{ backgroundColor: 'rgba(255, 69, 58, 0.14)' }}
          >
            <Trash2 className="w-4 h-4" />
            <span>Delete Workout</span>
          </button>
        </div>
      </div>

      {confirmDelete && (
        <div className="fixed inset-0 z-60 bg-black/70 flex items-center justify-center p-6">
          <div
            className="w-full max-w-xs rounded-2xl p-5 space-y-4 border"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="text-center space-y-1">
              <h3 className="text-base font-semibold">Delete Workout?</h3>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                This workout will be permanently removed from your history.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={async () => {
                  await onDelete(workout.id);
                  onClose();
                }}
                className="w-full py-2.5 rounded-xl bg-[#FF453A] text-white text-sm font-semibold"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="w-full py-2.5 rounded-xl text-sm font-semibold"
                style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
