import React, { useMemo, useState } from 'react';
import {
  Plus,
  MoreHorizontal,
  Timer,
  ArrowUp,
  ArrowDown,
  Link2,
  Unlink2,
  Trash2,
  X,
} from 'lucide-react';
import {
  Exercise,
  ExerciseType,
  Routine,
  RoutineFolder,
  SetType,
  Settings,
} from '../types';
import {
  REST_TIMER_PRESETS,
  displayToKg,
  displayToKm,
  formatRestTimer,
  getColumnsForExerciseType,
  getSupersetColor,
  kgToDisplay,
  kmToDisplay,
  uid,
} from '../utils';
import { ExerciseThumbnail } from './ExerciseThumbnail';
import { ExercisePickerModal } from './ExercisePickerModal';
import { FullScreenSheet, useAnimatedPresence } from './MotionSheet';
import { useBackHandler } from '../hooks/useBackHandler';

interface DraftSet {
  localId: string;
  setType: SetType;
  weight: string;
  reps: string;
  distance: string;
  duration: string;
  rpe: string;
}

interface DraftExercise {
  localId: string;
  exerciseId: string;
  exerciseName: string;
  muscleGroup: string;
  equipment: string;
  exerciseType: ExerciseType;
  supersetId: string | null;
  restTimerSeconds: number;
  notes: string;
  sets: DraftSet[];
}

interface RoutineEditorModalProps {
  routine: Routine | null; // null = create new
  folders: RoutineFolder[];
  exercises: Exercise[];
  settings: Settings;
  isClosing?: boolean;
  onClose: () => void;
  onSave: (payload: Omit<Routine, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  onCreateCustomExercise: (payload: {
    name: string;
    muscleGroup: string;
    equipment: string;
    exerciseType: ExerciseType;
  }) => Promise<Exercise>;
}

export const RoutineEditorModal: React.FC<RoutineEditorModalProps> = ({
  routine,
  folders,
  exercises,
  settings,
  isClosing = false,
  onClose,
  onSave,
  onCreateCustomExercise,
}) => {
  const exerciseMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  useBackHandler(!isClosing, onClose);

  const [title, setTitle] = useState(routine?.title || '');
  const [notes, setNotes] = useState(routine?.notes || '');
  const [folderId, setFolderId] = useState<string | null>(routine?.folderId || null);
  const [items, setItems] = useState<DraftExercise[]>(() => {
    if (!routine) return [];
    return routine.exercises.map((re) => {
      const ex = exerciseMap.get(re.exerciseId);
      return {
        localId: uid(),
        exerciseId: re.exerciseId,
        exerciseName: re.exerciseName || ex?.name || 'Exercise',
        muscleGroup: re.muscleGroup || ex?.muscleGroup || 'Other',
        equipment: re.equipment || ex?.equipment || 'Other',
        exerciseType: re.exerciseType || ex?.exerciseType || 'weight_reps',
        supersetId: re.supersetId || null,
        restTimerSeconds: re.restTimerSeconds ?? settings.defaultRestTimerSeconds,
        notes: re.notes || '',
        sets: (re.sets || []).map((s) => ({
          localId: uid(),
          setType: s.setType || 'normal',
          weight: s.weightKg != null ? String(kgToDisplay(s.weightKg, settings.weightUnit)) : '',
          reps: s.reps != null ? String(s.reps) : '',
          distance: s.distanceKm != null ? String(kmToDisplay(s.distanceKm, settings.distanceUnit)) : '',
          duration: s.durationSeconds != null ? String(s.durationSeconds) : '',
          rpe: s.rpe != null ? String(s.rpe) : '',
        })),
      };
    });
  });

  const [showAddExercise, setShowAddExercise] = useState(false);
  const [menuLocalId, setMenuLocalId] = useState<string | null>(null);
  const [restPickerLocalId, setRestPickerLocalId] = useState<string | null>(null);
  const [supersetPickerLocalId, setSupersetPickerLocalId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const allSupersetIds = useMemo(() => {
    const ids: string[] = [];
    items.forEach((e) => {
      if (e.supersetId && !ids.includes(e.supersetId)) ids.push(e.supersetId);
    });
    return ids;
  }, [items]);

  const handleAddExercises = (selected: Exercise[]) => {
    const added: DraftExercise[] = selected.map((ex) => ({
      localId: uid(),
      exerciseId: ex.id,
      exerciseName: ex.name,
      muscleGroup: ex.muscleGroup,
      equipment: ex.equipment,
      exerciseType: ex.exerciseType,
      supersetId: null,
      restTimerSeconds: settings.defaultRestTimerSeconds,
      notes: '',
      sets: [
        { localId: uid(), setType: 'normal', weight: '', reps: '10', distance: '', duration: '', rpe: '' },
        { localId: uid(), setType: 'normal', weight: '', reps: '10', distance: '', duration: '', rpe: '' },
        { localId: uid(), setType: 'normal', weight: '', reps: '10', distance: '', duration: '', rpe: '' },
      ],
    }));
    setItems((prev) => [...prev, ...added]);
    setShowAddExercise(false);
  };

  const handleSave = async () => {
    if (!title.trim()) {
      setError('Please enter a routine title');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(
        {
          title: title.trim(),
          notes: notes.trim(),
          folderId,
          exercises: items.map((item, idx) => ({
            exerciseId: item.exerciseId,
            sortOrder: idx,
            supersetId: item.supersetId,
            restTimerSeconds: item.restTimerSeconds,
            notes: item.notes,
            sets: item.sets.map((s, sIdx) => ({
              setIndex: sIdx,
              setType: s.setType,
              weightKg: displayToKg(s.weight, settings.weightUnit),
              reps: s.reps ? parseInt(s.reps, 10) || null : null,
              distanceKm: displayToKm(s.distance, settings.distanceUnit),
              durationSeconds: s.duration ? parseInt(s.duration, 10) || null : null,
              rpe: s.rpe ? parseFloat(s.rpe) || null : null,
            })),
          })),
        },
        routine?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save routine');
      setSaving(false);
    }
  };

  const activeMenuItem = items.find((i) => i.localId === menuLocalId);
  const { renderedItem: renderedAddPicker, isClosing: isAddPickerClosing } =
    useAnimatedPresence(showAddExercise ? true : null, 195);

  return (
    <FullScreenSheet isClosing={isClosing} zClass="z-50">
      {/* Header */}
      <header
        className="flex items-center justify-between px-4 py-3 border-b pt-safe shrink-0"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <button type="button" onClick={onClose} className="text-sm font-medium text-[#DC5A24]">
          Cancel
        </button>
        <h2 className="text-base font-semibold">{routine ? 'Edit Routine' : 'Create Routine'}</h2>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="px-4 py-1.5 rounded-lg bg-[#C2410C] text-white text-sm font-semibold disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save'}
        </button>
      </header>

      <div className="flex-1 min-h-0 overscroll-y-contain overflow-y-auto px-3 py-3 space-y-4 pb-16">
        {error && (
          <div className="p-3 rounded-xl text-xs text-[#FF453A] bg-[#FF453A]/15">{error}</div>
        )}

        {/* Title & Folder */}
        <div
          className="rounded-2xl p-3.5 border space-y-3"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Routine title (e.g. Push Day)"
            className="w-full bg-transparent text-lg font-bold outline-none"
            style={{ color: 'var(--text-primary)' }}
          />
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Routine notes (optional)"
            className="w-full bg-transparent text-xs outline-none"
            style={{ color: 'var(--text-secondary)' }}
          />
          {folders.length > 0 && (
            <div className="flex items-center justify-between pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Folder
              </span>
              <select
                value={folderId || ''}
                onChange={(e) => setFolderId(e.target.value || null)}
                className="text-xs font-semibold bg-transparent outline-none text-[#DC5A24]"
              >
                <option value="">No Folder</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Exercise Cards */}
        {items.map((ex) => {
          const ssColor = getSupersetColor(ex.supersetId, allSupersetIds);
          const cols = getColumnsForExerciseType(
            ex.exerciseType,
            settings.weightUnit,
            settings.distanceUnit
          );

          return (
            <div
              key={ex.localId}
              className="rounded-2xl overflow-hidden border relative"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            >
              {ssColor && (
                <div className="absolute left-0 top-0 bottom-0 w-1" style={{ backgroundColor: ssColor }} />
              )}
              <div className={`p-3.5 space-y-2.5 ${ssColor ? 'pl-4' : ''}`}>
                <div className="flex items-center gap-2.5">
                  <ExerciseThumbnail
                    exerciseName={ex.exerciseName}
                    muscleGroup={ex.muscleGroup}
                    size="sm"
                  />
                  <div className="flex-1 text-[15px] font-semibold text-[#DC5A24] truncate">
                    {ex.exerciseName}
                  </div>
                  <button
                    type="button"
                    onClick={() => setMenuLocalId(ex.localId)}
                    className="p-1.5"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <MoreHorizontal className="w-5 h-5" />
                  </button>
                </div>

                <input
                  type="text"
                  value={ex.notes}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((i) => (i.localId === ex.localId ? { ...i, notes: e.target.value } : i))
                    )
                  }
                  placeholder="Add notes here..."
                  className="w-full bg-transparent text-xs outline-none"
                  style={{ color: 'var(--text-secondary)' }}
                />

                <button
                  type="button"
                  onClick={() => setRestPickerLocalId(ex.localId)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DC5A24]"
                >
                  <Timer className="w-3.5 h-3.5" />
                  <span>Rest Timer: {formatRestTimer(ex.restTimerSeconds)}</span>
                </button>

                {/* Table Header */}
                <div
                  className="grid items-center gap-2 text-[10px] font-semibold uppercase tracking-wider pt-1"
                  style={{
                    color: 'var(--text-secondary)',
                    gridTemplateColumns: cols.col1 ? '40px 1fr 1fr 32px' : '40px 1fr 32px',
                  }}
                >
                  <div className="text-center">SET</div>
                  {cols.col1 && <div className="text-center">{cols.col1Label}</div>}
                  <div className="text-center">{cols.col2Label}</div>
                  <div />
                </div>

                <div className="space-y-1.5">
                  {ex.sets.map((s, sIdx) => (
                    <div
                      key={s.localId}
                      className="grid items-center gap-2"
                      style={{
                        gridTemplateColumns: cols.col1 ? '40px 1fr 1fr 32px' : '40px 1fr 32px',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          const order: SetType[] = ['normal', 'warmup', 'failure', 'dropset'];
                          const next = order[(order.indexOf(s.setType) + 1) % order.length];
                          setItems((prev) =>
                            prev.map((i) =>
                              i.localId === ex.localId
                                ? {
                                    ...i,
                                    sets: i.sets.map((st) =>
                                      st.localId === s.localId ? { ...st, setType: next } : st
                                    ),
                                  }
                                : i
                            )
                          );
                        }}
                        className="h-8 rounded-lg text-xs font-bold"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          color:
                            s.setType === 'warmup'
                              ? '#FF9F0A'
                              : s.setType === 'failure'
                                ? '#FF453A'
                                : s.setType === 'dropset'
                                  ? '#F59E0B'
                                  : 'var(--text-primary)',
                        }}
                      >
                        {s.setType === 'warmup'
                          ? 'W'
                          : s.setType === 'failure'
                            ? 'F'
                            : s.setType === 'dropset'
                              ? 'D'
                              : sIdx + 1}
                      </button>

                      {cols.col1 === 'weight' && (
                        <input
                          type="text"
                          inputMode="decimal"
                          value={s.weight}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((i) =>
                                i.localId === ex.localId
                                  ? {
                                      ...i,
                                      sets: i.sets.map((st) =>
                                        st.localId === s.localId ? { ...st, weight: e.target.value } : st
                                      ),
                                    }
                                  : i
                              )
                            )
                          }
                          placeholder="—"
                          className="w-full h-8 rounded-lg text-center text-sm font-semibold tabular-nums outline-none"
                          style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                        />
                      )}

                      {cols.col1 === 'distance' && (
                        <input
                          type="text"
                          inputMode="decimal"
                          value={s.distance}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((i) =>
                                i.localId === ex.localId
                                  ? {
                                      ...i,
                                      sets: i.sets.map((st) =>
                                        st.localId === s.localId ? { ...st, distance: e.target.value } : st
                                      ),
                                    }
                                  : i
                              )
                            )
                          }
                          placeholder="—"
                          className="w-full h-8 rounded-lg text-center text-sm font-semibold tabular-nums outline-none"
                          style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                        />
                      )}

                      <input
                        type="text"
                        inputMode="numeric"
                        value={cols.col2 === 'reps' ? s.reps : s.duration}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((i) =>
                              i.localId === ex.localId
                                ? {
                                    ...i,
                                    sets: i.sets.map((st) =>
                                      st.localId === s.localId
                                        ? cols.col2 === 'reps'
                                          ? { ...st, reps: e.target.value }
                                          : { ...st, duration: e.target.value }
                                        : st
                                    ),
                                  }
                                : i
                            )
                          )
                        }
                        placeholder="—"
                        className="w-full h-8 rounded-lg text-center text-sm font-semibold tabular-nums outline-none"
                        style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setItems((prev) =>
                            prev.map((i) =>
                              i.localId === ex.localId
                                ? { ...i, sets: i.sets.filter((st) => st.localId !== s.localId) }
                                : i
                            )
                          )
                        }
                        className="h-8 flex items-center justify-center text-[#FF453A]/80"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setItems((prev) =>
                      prev.map((i) => {
                        if (i.localId !== ex.localId) return i;
                        const last = i.sets[i.sets.length - 1];
                        return {
                          ...i,
                          sets: [
                            ...i.sets,
                            {
                              localId: uid(),
                              setType: 'normal',
                              weight: last?.weight || '',
                              reps: last?.reps || '10',
                              distance: last?.distance || '',
                              duration: last?.duration || '',
                              rpe: '',
                            },
                          ],
                        };
                      })
                    )
                  }
                  className="w-full py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1"
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Set</span>
                </button>
              </div>
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => setShowAddExercise(true)}
          className="w-full py-3 rounded-xl bg-[#C2410C] hover:bg-[#A9380A] text-white font-semibold text-sm flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>Add Exercise</span>
        </button>
      </div>

      {/* Exercise Options Sheet */}
      {activeMenuItem && (
        <div
          className="fixed inset-0 z-60 bg-black/65 flex items-end justify-center"
          onClick={() => setMenuLocalId(null)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl p-4 pb-safe space-y-1 border-t"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-xs font-semibold px-3 py-2 truncate" style={{ color: 'var(--text-secondary)' }}>
              {activeMenuItem.exerciseName}
            </div>
            <button
              type="button"
              onClick={() => {
                setItems((prev) => {
                  const idx = prev.findIndex((i) => i.localId === activeMenuItem.localId);
                  if (idx <= 0) return prev;
                  const copy = [...prev];
                  const [moved] = copy.splice(idx, 1);
                  copy.splice(idx - 1, 0, moved);
                  return copy;
                });
                setMenuLocalId(null);
              }}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium"
            >
              <ArrowUp className="w-4 h-4 text-[#DC5A24]" />
              <span>Move Up</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setItems((prev) => {
                  const idx = prev.findIndex((i) => i.localId === activeMenuItem.localId);
                  if (idx < 0 || idx >= prev.length - 1) return prev;
                  const copy = [...prev];
                  const [moved] = copy.splice(idx, 1);
                  copy.splice(idx + 1, 0, moved);
                  return copy;
                });
                setMenuLocalId(null);
              }}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium"
            >
              <ArrowDown className="w-4 h-4 text-[#DC5A24]" />
              <span>Move Down</span>
            </button>
            {activeMenuItem.supersetId ? (
              <button
                type="button"
                onClick={() => {
                  setItems((prev) =>
                    prev.map((i) =>
                      i.localId === activeMenuItem.localId ? { ...i, supersetId: null } : i
                    )
                  );
                  setMenuLocalId(null);
                }}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium"
              >
                <Unlink2 className="w-4 h-4 text-[#FF9F0A]" />
                <span>Remove from Superset</span>
              </button>
            ) : (
              items.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setSupersetPickerLocalId(activeMenuItem.localId);
                    setMenuLocalId(null);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium"
                >
                  <Link2 className="w-4 h-4 text-[#BF5AF2]" />
                  <span>Add to Superset</span>
                </button>
              )
            )}
            <button
              type="button"
              onClick={() => {
                setItems((prev) => prev.filter((i) => i.localId !== activeMenuItem.localId));
                setMenuLocalId(null);
              }}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium text-[#FF453A]"
            >
              <Trash2 className="w-4 h-4" />
              <span>Remove Exercise</span>
            </button>
          </div>
        </div>
      )}

      {/* Superset Partner Sheet */}
      {supersetPickerLocalId && (
        <div
          className="fixed inset-0 z-60 bg-black/65 flex items-end justify-center"
          onClick={() => setSupersetPickerLocalId(null)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl p-4 pb-safe space-y-2 border-t"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-sm font-semibold px-1 pb-1">Select Superset Partner</div>
            {items
              .filter((i) => i.localId !== supersetPickerLocalId)
              .map((i) => (
                <button
                  key={i.localId}
                  type="button"
                  onClick={() => {
                    const ssId = i.supersetId || `ss-${uid()}`;
                    setItems((prev) =>
                      prev.map((item) =>
                        item.localId === supersetPickerLocalId || item.localId === i.localId
                          ? { ...item, supersetId: ssId }
                          : item
                      )
                    );
                    setSupersetPickerLocalId(null);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium"
                  style={{ backgroundColor: 'var(--bg-input)' }}
                >
                  <ExerciseThumbnail
                    exerciseName={i.exerciseName}
                    muscleGroup={i.muscleGroup}
                    size="sm"
                  />
                  <span className="truncate">{i.exerciseName}</span>
                </button>
              ))}
          </div>
        </div>
      )}

      {/* Rest Timer Picker */}
      {restPickerLocalId && (
        <div
          className="fixed inset-0 z-60 bg-black/65 flex items-end justify-center"
          onClick={() => setRestPickerLocalId(null)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl p-4 pb-safe space-y-3 border-t"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-sm font-semibold">Rest Timer</div>
            <div className="grid grid-cols-3 gap-2">
              {REST_TIMER_PRESETS.map((p) => (
                <button
                  key={p.seconds}
                  type="button"
                  onClick={() => {
                    setItems((prev) =>
                      prev.map((i) =>
                        i.localId === restPickerLocalId ? { ...i, restTimerSeconds: p.seconds } : i
                      )
                    );
                    setRestPickerLocalId(null);
                  }}
                  className="py-2.5 rounded-xl text-sm font-semibold tabular-nums"
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {renderedAddPicker && (
        <ExercisePickerModal
          exercises={exercises}
          settings={settings}
          mode="multi"
          title="Add Exercise"
          isClosing={isAddPickerClosing}
          onClose={() => setShowAddExercise(false)}
          onConfirm={handleAddExercises}
          onCreateCustom={onCreateCustomExercise}
        />
      )}
    </FullScreenSheet>
  );
};
