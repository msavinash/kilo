import React, { useMemo, useState } from 'react';
import { Search, X, Plus, Check, Info } from 'lucide-react';
import { Exercise, ExerciseType, Settings } from '../types';
import { EQUIPMENT_LIST, MUSCLE_GROUPS } from '../utils';
import { ExerciseThumbnail } from './ExerciseThumbnail';
import { ExerciseDetailModal } from './ExerciseDetailModal';
import { BottomDrawer, FullScreenSheet, useAnimatedPresence } from './MotionSheet';
import { useBackHandler } from '../hooks/useBackHandler';

interface ExercisePickerModalProps {
  exercises: Exercise[];
  settings?: Settings;
  mode?: 'multi' | 'single';
  title?: string;
  isClosing?: boolean;
  onClose: () => void;
  onConfirm: (selected: Exercise[]) => void;
  onCreateCustom: (payload: {
    name: string;
    muscleGroup: string;
    equipment: string;
    exerciseType: ExerciseType;
  }) => Promise<Exercise>;
}

const EXERCISE_TYPES: { value: ExerciseType; label: string }[] = [
  { value: 'weight_reps', label: 'Weight & Reps' },
  { value: 'bodyweight_reps', label: 'Bodyweight Reps' },
  { value: 'weighted_bodyweight', label: 'Weighted Bodyweight' },
  { value: 'assisted_bodyweight', label: 'Assisted Bodyweight' },
  { value: 'duration', label: 'Duration (Time)' },
  { value: 'distance_duration', label: 'Distance & Duration' },
];

const FALLBACK_SETTINGS: Settings = {
  weightUnit: 'kg',
  distanceUnit: 'km',
  defaultRestTimerSeconds: 90,
  rpeTracking: false,
  theme: 'dark',
};

export const ExercisePickerModal: React.FC<ExercisePickerModalProps> = ({
  exercises,
  settings = FALLBACK_SETTINGS,
  mode = 'multi',
  title = 'Add Exercise',
  isClosing = false,
  onClose,
  onConfirm,
  onCreateCustom,
}) => {
  const [query, setQuery] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState<string>('All');
  const [selectedEquipment, setSelectedEquipment] = useState<string>('All');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [previewExercise, setPreviewExercise] = useState<Exercise | null>(null);
  const { renderedItem: renderedPreview, isClosing: isPreviewClosing } =
    useAnimatedPresence(previewExercise);

  // Custom exercise form
  const [showCreate, setShowCreate] = useState(false);
  useBackHandler(!isClosing, onClose);
  useBackHandler(showCreate, () => setShowCreate(false));
  const [newName, setNewName] = useState('');
  const [newMuscle, setNewMuscle] = useState('Chest');
  const [newEquipment, setNewEquipment] = useState('Barbell');
  const [newType, setNewType] = useState<ExerciseType>('weight_reps');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (selectedMuscle !== 'All' && ex.muscleGroup !== selectedMuscle) return false;
      if (selectedEquipment !== 'All' && ex.equipment !== selectedEquipment) return false;
      if (q) {
        const hay = `${ex.name} ${ex.muscleGroup} ${ex.equipment}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [exercises, query, selectedMuscle, selectedEquipment]);

  const toggleSelect = (ex: Exercise) => {
    if (mode === 'single') {
      onConfirm([ex]);
      return;
    }
    setSelectedIds((prev) =>
      prev.includes(ex.id) ? prev.filter((id) => id !== ex.id) : [...prev, ex.id]
    );
  };

  const handleConfirm = () => {
    const map = new Map(exercises.map((e) => [e.id, e]));
    const list = selectedIds.map((id) => map.get(id)).filter(Boolean) as Exercise[];
    if (list.length > 0) onConfirm(list);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setCreateError('Exercise name is required');
      return;
    }
    setCreating(true);
    setCreateError('');
    try {
      const created = await onCreateCustom({
        name: newName.trim(),
        muscleGroup: newMuscle,
        equipment: newEquipment,
        exerciseType: newType,
      });
      setShowCreate(false);
      setNewName('');
      if (mode === 'single') {
        onConfirm([created]);
      } else {
        setSelectedIds((prev) => [...prev, created.id]);
      }
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create exercise');
    } finally {
      setCreating(false);
    }
  };

  return (
    <FullScreenSheet isClosing={isClosing} zClass="z-50">
      {/* Top Bar */}
      <div
        className="flex items-center justify-between px-4 py-3 border-b pt-safe shrink-0"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <button
          type="button"
          onClick={onClose}
          className="text-sm font-medium px-1 py-1 pressable"
          style={{ color: 'var(--accent-primary)' }}
        >
          Cancel
        </button>
        <h2 className="text-base font-semibold">{title}</h2>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="text-sm font-medium flex items-center gap-1 px-1 py-1 pressable"
          style={{ color: 'var(--accent-primary)' }}
        >
          <Plus className="w-4 h-4" />
          <span>Create</span>
        </button>
      </div>

      {/* Search + Filters */}
      <div className="px-4 pt-3 pb-2 space-y-2.5 shrink-0">
        <div
          className="flex items-center gap-2 px-3 py-2.5 rounded-xl"
          style={{ backgroundColor: 'var(--bg-input)' }}
        >
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--text-secondary)' }} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search exercise..."
            className="w-full bg-transparent text-sm outline-none"
            style={{ color: 'var(--text-primary)' }}
          />
          {query && (
            <button type="button" onClick={() => setQuery('')}>
              <X className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />
            </button>
          )}
        </div>

        {/* Equipment pills */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {['All', ...EQUIPMENT_LIST].map((eq) => {
            const active = selectedEquipment === eq;
            return (
              <button
                key={eq}
                type="button"
                onClick={() => setSelectedEquipment(eq)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors shrink-0"
                style={{
                  backgroundColor: active ? 'var(--accent-fill)' : 'var(--bg-elevated)',
                  color: active ? '#ffffff' : 'var(--text-secondary)',
                }}
              >
                {eq === 'All' ? 'All Equipment' : eq}
              </button>
            );
          })}
        </div>

        {/* Muscle group pills */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {['All', ...MUSCLE_GROUPS].map((mg) => {
            const active = selectedMuscle === mg;
            return (
              <button
                key={mg}
                type="button"
                onClick={() => setSelectedMuscle(mg)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors shrink-0"
                style={{
                  backgroundColor: active ? 'var(--accent-fill)' : 'var(--bg-elevated)',
                  color: active ? '#ffffff' : 'var(--text-secondary)',
                }}
              >
                {mg === 'All' ? 'All Muscles' : mg}
              </button>
            );
          })}
        </div>
      </div>

      {/* Exercise List */}
      <div className="flex-1 min-h-0 overscroll-y-contain overflow-y-auto px-4 pb-24">
        <div className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color: 'var(--text-secondary)' }}>
          {filtered.length} Exercises
        </div>
        <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
          {filtered.map((ex) => {
            const isSelected = selectedIds.includes(ex.id);
            return (
              <div
                key={ex.id}
                role="button"
                tabIndex={0}
                onClick={() => toggleSelect(ex)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggleSelect(ex);
                  }
                }}
                className="w-full flex items-center gap-3 py-2.5 text-left active:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: isSelected ? 'var(--accent-tint)' : 'transparent',
                }}
              >
                <div
                  className="w-1 self-stretch rounded-full shrink-0"
                  style={{ backgroundColor: isSelected ? 'var(--accent-primary)' : 'transparent' }}
                />
                <ExerciseThumbnail
                  exerciseName={ex.name}
                  muscleGroup={ex.muscleGroup}
                  size="md"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                    {ex.name}
                  </div>
                  <div className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                    {ex.muscleGroup} · {ex.equipment}
                    {ex.isCustom ? ' · Custom' : ''}
                  </div>
                </div>
                {mode === 'multi' && isSelected && (
                  <div
                    className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--accent-fill)' }}
                  >
                    <Check className="w-3.5 h-3.5 text-white" />
                  </div>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreviewExercise(ex);
                  }}
                  aria-label={`Inspect ${ex.name}`}
                  className="p-2 rounded-full shrink-0 pressable"
                  style={{ color: 'var(--text-tertiary)' }}
                >
                  <Info className="w-4 h-4" />
                </button>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="py-12 text-center space-y-3">
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                No exercises match your filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setNewName(query);
                  setShowCreate(true);
                }}
                className="px-4 py-2 rounded-xl text-white text-sm font-semibold pressable"
                style={{ backgroundColor: 'var(--accent-fill)' }}
              >
                + Create Custom Exercise
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Multi-select CTA */}
      {mode === 'multi' && selectedIds.length > 0 && (
        <div
          className="fixed bottom-0 left-0 right-0 max-w-md mx-auto p-4 pb-safe border-t"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={handleConfirm}
            className="w-full py-3.5 rounded-xl text-white font-semibold text-sm pressable"
            style={{ backgroundColor: 'var(--accent-fill)' }}
          >
            Add {selectedIds.length} {selectedIds.length === 1 ? 'Exercise' : 'Exercises'}
          </button>
        </div>
      )}

      {/* Create Custom Exercise Sheet */}
      <BottomDrawer open={showCreate} onClose={() => setShowCreate(false)} zClass="z-[65]">
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold">Create Custom Exercise</h3>
            <button type="button" onClick={() => setShowCreate(false)}>
              <X className="w-5 h-5" style={{ color: 'var(--text-secondary)' }} />
            </button>
          </div>

            {createError && (
              <div className="text-xs text-[#FF453A] bg-[#FF453A]/15 px-3 py-2 rounded-lg">
                {createError}
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Exercise Name
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Incline Cable Fly"
                className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                autoFocus
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Muscle Group
                </label>
                <select
                  value={newMuscle}
                  onChange={(e) => setNewMuscle(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                >
                  {MUSCLE_GROUPS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Equipment
                </label>
                <select
                  value={newEquipment}
                  onChange={(e) => setNewEquipment(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                >
                  {EQUIPMENT_LIST.map((eq) => (
                    <option key={eq} value={eq}>
                      {eq}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Exercise Type
              </label>
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as ExerciseType)}
                className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
              >
                {EXERCISE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={creating}
              className="w-full py-3 rounded-xl text-white font-semibold text-sm disabled:opacity-50 pressable"
              style={{ backgroundColor: 'var(--accent-fill)' }}
            >
              {creating ? 'Creating...' : 'Save Exercise'}
            </button>
          </form>
      </BottomDrawer>

      {/* Instant 1-Tap Exercise Video & Form Preview inside Picker */}
      {renderedPreview && (
        <ExerciseDetailModal
          exercise={renderedPreview}
          settings={settings}
          isClosing={isPreviewClosing}
          onClose={() => setPreviewExercise(null)}
        />
      )}
    </FullScreenSheet>
  );
};
