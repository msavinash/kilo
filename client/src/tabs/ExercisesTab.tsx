import React, { useMemo, useState } from 'react';
import { Search, Plus, X, ChevronRight, HelpCircle } from 'lucide-react';
import { Exercise, ExerciseType } from '../types';
import { EQUIPMENT_LIST, MUSCLE_GROUPS } from '../utils';
import { ExerciseThumbnail } from '../components/ExerciseThumbnail';
import { useBackHandler } from '../hooks/useBackHandler';

interface ExercisesTabProps {
  exercises: Exercise[];
  hasActiveWorkout: boolean;
  onSelectExercise: (ex: Exercise) => void;
  onCreateCustom: (payload: {
    name: string;
    muscleGroup: string;
    equipment: string;
    exerciseType: ExerciseType;
  }) => Promise<Exercise>;
  onStartTutorial: () => void;
}

const EXERCISE_TYPES: { value: ExerciseType; label: string }[] = [
  { value: 'weight_reps', label: 'Weight & Reps' },
  { value: 'bodyweight_reps', label: 'Bodyweight Reps' },
  { value: 'weighted_bodyweight', label: 'Weighted Bodyweight' },
  { value: 'assisted_bodyweight', label: 'Assisted Bodyweight' },
  { value: 'duration', label: 'Duration (Time)' },
  { value: 'distance_duration', label: 'Distance & Duration' },
];

export const ExercisesTab: React.FC<ExercisesTabProps> = ({
  exercises,
  hasActiveWorkout,
  onSelectExercise,
  onCreateCustom,
  onStartTutorial,
}) => {
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('All');
  const [equipment, setEquipment] = useState('All');
  const [showCreate, setShowCreate] = useState(false);
  useBackHandler(showCreate, () => setShowCreate(false));

  const [newName, setNewName] = useState('');
  const [newMuscle, setNewMuscle] = useState('Chest');
  const [newEquipment, setNewEquipment] = useState('Barbell');
  const [newType, setNewType] = useState<ExerciseType>('weight_reps');
  const [creating, setCreating] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (muscle !== 'All' && ex.muscleGroup !== muscle) return false;
      if (equipment !== 'All' && ex.equipment !== equipment) return false;
      if (q) {
        const hay = `${ex.name} ${ex.muscleGroup} ${ex.equipment}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [exercises, query, muscle, equipment]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const created = await onCreateCustom({
        name: newName.trim(),
        muscleGroup: newMuscle,
        equipment: newEquipment,
        exerciseType: newType,
      });
      setNewName('');
      setShowCreate(false);
      onSelectExercise(created);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className={`px-4 pt-4 space-y-3 ${hasActiveWorkout ? 'pb-36' : 'pb-24'}`}>
      <header className="flex items-center justify-between pt-safe">
        <h1 className="text-2xl font-bold tracking-tight">Exercises</h1>
        <div className="flex items-center gap-2">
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
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="px-3 py-1.5 rounded-xl bg-[#FF5A1F] text-white text-xs font-semibold flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Custom</span>
          </button>
        </div>
      </header>

      {/* Search */}
      <div
        className="flex items-center gap-2 px-3 py-2.5 rounded-xl"
        style={{ backgroundColor: 'var(--bg-input)' }}
      >
        <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--text-secondary)' }} />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search 150+ exercises..."
          className="w-full bg-transparent text-sm outline-none"
          style={{ color: 'var(--text-primary)' }}
        />
        {query && (
          <button type="button" onClick={() => setQuery('')}>
            <X className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />
          </button>
        )}
      </div>

      {/* Equipment Filter */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {['All', ...EQUIPMENT_LIST].map((eq) => (
          <button
            key={eq}
            type="button"
            onClick={() => setEquipment(eq)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0"
            style={{
              backgroundColor: equipment === eq ? 'var(--accent-primary)' : 'var(--bg-card)',
              color: equipment === eq ? '#ffffff' : 'var(--text-secondary)',
            }}
          >
            {eq === 'All' ? 'All Equipment' : eq}
          </button>
        ))}
      </div>

      {/* Muscle Group Filter */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {['All', ...MUSCLE_GROUPS].map((mg) => (
          <button
            key={mg}
            type="button"
            onClick={() => setMuscle(mg)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0"
            style={{
              backgroundColor: muscle === mg ? 'var(--accent-primary)' : 'var(--bg-card)',
              color: muscle === mg ? '#ffffff' : 'var(--text-secondary)',
            }}
          >
            {mg === 'All' ? 'All Muscles' : mg}
          </button>
        ))}
      </div>

      <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
        {filtered.length} exercises
      </div>

      {/* List */}
      <div
        className="rounded-2xl border divide-y overflow-hidden"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        {filtered.map((ex) => (
          <button
            key={ex.id}
            type="button"
            onClick={() => onSelectExercise(ex)}
            className="w-full flex items-center gap-3 px-3.5 py-3 text-left transition-colors"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <ExerciseThumbnail
              exerciseName={ex.name}
              muscleGroup={ex.muscleGroup}
              size="md"
            />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium truncate">{ex.name}</div>
              <div className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                {ex.muscleGroup} · {ex.equipment}
                {ex.isCustom ? ' · Custom' : ''}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--text-tertiary)' }} />
          </button>
        ))}
        {filtered.length === 0 && (
          <div className="py-10 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
            No exercises found.
          </div>
        )}
      </div>

      {/* Create Custom Exercise Modal */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center"
          onClick={() => setShowCreate(false)}
        >
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-t-2xl p-5 pb-safe space-y-4 border-t"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">Create Custom Exercise</h3>
              <button type="button" onClick={() => setShowCreate(false)}>
                <X className="w-5 h-5" style={{ color: 'var(--text-secondary)' }} />
              </button>
            </div>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Exercise Name"
              autoFocus
              className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
              style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={newMuscle}
                onChange={(e) => setNewMuscle(e.target.value)}
                className="px-3 py-2.5 rounded-xl text-sm outline-none"
                style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
              >
                {MUSCLE_GROUPS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                value={newEquipment}
                onChange={(e) => setNewEquipment(e.target.value)}
                className="px-3 py-2.5 rounded-xl text-sm outline-none"
                style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
              >
                {EQUIPMENT_LIST.map((eq) => (
                  <option key={eq} value={eq}>
                    {eq}
                  </option>
                ))}
              </select>
            </div>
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
            <button
              type="submit"
              disabled={creating || !newName.trim()}
              className="w-full py-3 rounded-xl bg-[#FF5A1F] text-white text-sm font-semibold disabled:opacity-50"
            >
              {creating ? 'Saving...' : 'Save Exercise'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
