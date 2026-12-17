import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  MoreHorizontal,
  Timer,
  Plus,
  Check,
  Trophy,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  Link2,
  Unlink2,
  Trash2,
  X,
  Dumbbell,
} from 'lucide-react';
import {
  ActiveExercise,
  ActiveSet,
  ActiveWorkoutState,
  Exercise,
  ExerciseType,
  PreviousSet,
  SetType,
  Settings,
} from '../types';
import {
  REST_TIMER_PRESETS,
  calc1RM,
  displayToKg,
  displayToKm,
  formatDurationClock,
  formatRestTimer,
  formatVolume,
  getColumnsForExerciseType,
  getSupersetColor,
  kgToDisplay,
  kmToDisplay,
  uid,
} from '../utils';
import { api } from '../api';
import { ExerciseThumbnail } from './ExerciseThumbnail';
import { ExercisePickerModal } from './ExercisePickerModal';
import { ExerciseDetailModal } from './ExerciseDetailModal';
import { FullScreenSheet, useAnimatedPresence } from './MotionSheet';
import { useBackHandler } from '../hooks/useBackHandler';

interface ActiveWorkoutViewProps {
  workout: ActiveWorkoutState;
  settings: Settings;
  exercises: Exercise[];
  elapsedSeconds: number;
  isClosing?: boolean;
  restTimer: {
    remainingSeconds: number;
    totalSeconds: number;
    exerciseName: string;
  } | null;
  onUpdateWorkout: (updater: (prev: ActiveWorkoutState) => ActiveWorkoutState) => void;
  onStartRestTimer: (seconds: number, exerciseName: string) => void;
  onAdjustRestTimer: (delta: number) => void;
  onSkipRestTimer: () => void;
  onMinimize: () => void;
  onDiscard: () => void;
  onFinishSave: (options: {
    title: string;
    description: string;
    startTime: string;
    endTime: string;
    updateRoutine: boolean;
  }) => Promise<void>;
  onCreateCustomExercise: (payload: {
    name: string;
    muscleGroup: string;
    equipment: string;
    exerciseType: ExerciseType;
  }) => Promise<Exercise>;
}

export const ActiveWorkoutView: React.FC<ActiveWorkoutViewProps> = ({
  workout,
  settings,
  exercises,
  elapsedSeconds,
  isClosing = false,
  restTimer,
  onUpdateWorkout,
  onStartRestTimer,
  onAdjustRestTimer,
  onSkipRestTimer,
  onMinimize,
  onDiscard,
  onFinishSave,
  onCreateCustomExercise,
}) => {
  const [showAddExercise, setShowAddExercise] = useState(false);
  const [replaceTargetLocalId, setReplaceTargetLocalId] = useState<string | null>(null);
  const [detailExercise, setDetailExercise] = useState<Exercise | null>(null);
  const [exerciseMenuLocalId, setExerciseMenuLocalId] = useState<string | null>(null);
  const [supersetPickerForLocalId, setSupersetPickerForLocalId] = useState<string | null>(null);
  const [restPickerForLocalId, setRestPickerForLocalId] = useState<string | null>(null);
  const [setTypePicker, setSetTypePicker] = useState<{
    exerciseLocalId: string;
    setLocalId: string;
    currentType: SetType;
  } | null>(null);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [showFinishScreen, setShowFinishScreen] = useState(false);

  const { renderedItem: renderedAddPicker, isClosing: isAddPickerClosing } =
    useAnimatedPresence(showAddExercise ? true : null, 195);
  const { renderedItem: renderedReplaceId, isClosing: isReplacePickerClosing } =
    useAnimatedPresence(replaceTargetLocalId, 195);
  const { renderedItem: renderedDetailEx, isClosing: isDetailExClosing } =
    useAnimatedPresence(detailExercise, 190);

  useBackHandler(!isClosing, onMinimize);
  useBackHandler(showFinishScreen, () => setShowFinishScreen(false));
  useBackHandler(showDiscardConfirm, () => setShowDiscardConfirm(false));

  // Finish screen fields
  const [finishTitle, setFinishTitle] = useState(workout.title);
  const [finishDescription, setFinishDescription] = useState(workout.description);
  const [updateRoutine, setUpdateRoutine] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  // Cache previous best stats per exercise for live PR badges
  const [bestByExercise, setBestByExercise] = useState<
    Record<string, { heaviestWeightKg: number; best1rmKg: number }>
  >({});

  // Fetch previous sets & PR baselines for exercises missing them
  useEffect(() => {
    const missing = workout.exercises.filter((ex) => ex.previousSets === undefined);
    if (missing.length === 0) return;

    missing.forEach((ex) => {
      api
        .getPreviousSets(ex.exerciseId)
        .then((prevSets) => {
          onUpdateWorkout((curr) => ({
            ...curr,
            exercises: curr.exercises.map((item) =>
              item.localId === ex.localId ? { ...item, previousSets: prevSets } : item
            ),
          }));
        })
        .catch(() => {
          onUpdateWorkout((curr) => ({
            ...curr,
            exercises: curr.exercises.map((item) =>
              item.localId === ex.localId ? { ...item, previousSets: [] } : item
            ),
          }));
        });
    });
  }, [workout.exercises, onUpdateWorkout]);

  useEffect(() => {
    const uniqueIds = Array.from(new Set(workout.exercises.map((e) => e.exerciseId)));
    uniqueIds.forEach((id) => {
      if (bestByExercise[id]) return;
      api
        .getExerciseStats(id)
        .then((st) => {
          setBestByExercise((prev) => ({
            ...prev,
            [id]: {
              heaviestWeightKg: st.bestWeightKg || 0,
              best1rmKg: st.best1rmKg || 0,
            },
          }));
        })
        .catch(() => {
          setBestByExercise((prev) => ({
            ...prev,
            [id]: { heaviestWeightKg: 0, best1rmKg: 0 },
          }));
        });
    });
  }, [workout.exercises, bestByExercise]);

  // Live metrics
  const { totalVolumeKg, completedSetsCount, livePrCount } = useMemo(() => {
    let vol = 0;
    let setsCount = 0;
    let prs = 0;

    workout.exercises.forEach((ex) => {
      const baseline = bestByExercise[ex.exerciseId];
      ex.sets.forEach((s) => {
        if (!s.completed) return;
        setsCount += 1;
        const wKg = displayToKg(s.weight, settings.weightUnit) || 0;
        const reps = parseInt(s.reps, 10) || 0;
        if (wKg > 0 && reps > 0) {
          vol += wKg * reps;
          if (baseline && s.setType !== 'warmup') {
            const est1rm = calc1RM(wKg, reps);
            if (
              (baseline.heaviestWeightKg > 0 && wKg > baseline.heaviestWeightKg) ||
              (baseline.best1rmKg > 0 && est1rm > baseline.best1rmKg)
            ) {
              prs += 1;
            }
          }
        }
      });
    });

    return { totalVolumeKg: vol, completedSetsCount: setsCount, livePrCount: prs };
  }, [workout.exercises, settings.weightUnit, bestByExercise]);

  const allSupersetIds = useMemo(() => {
    const ids: string[] = [];
    workout.exercises.forEach((e) => {
      if (e.supersetId && !ids.includes(e.supersetId)) ids.push(e.supersetId);
    });
    return ids;
  }, [workout.exercises]);

  const isSetLivePr = (ex: ActiveExercise, s: ActiveSet): boolean => {
    if (!s.completed || s.setType === 'warmup') return false;
    const baseline = bestByExercise[ex.exerciseId];
    if (!baseline) return false;
    const wKg = displayToKg(s.weight, settings.weightUnit) || 0;
    const reps = parseInt(s.reps, 10) || 0;
    if (wKg <= 0 || reps <= 0) return false;
    const est1rm = calc1RM(wKg, reps);
    return (
      (baseline.heaviestWeightKg > 0 && wKg > baseline.heaviestWeightKg) ||
      (baseline.best1rmKg > 0 && est1rm > baseline.best1rmKg)
    );
  };

  const handleAddExercises = (selected: Exercise[]) => {
    const newItems: ActiveExercise[] = selected.map((ex) => ({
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
        {
          localId: uid(),
          setType: 'normal',
          weight: '',
          reps: '',
          distance: '',
          duration: '',
          rpe: '',
          completed: false,
        },
      ],
      previousSets: undefined,
    }));

    onUpdateWorkout((curr) => ({
      ...curr,
      exercises: [...curr.exercises, ...newItems],
    }));
    setShowAddExercise(false);
  };

  const handleReplaceExercise = (selected: Exercise[]) => {
    if (!replaceTargetLocalId || selected.length === 0) return;
    const ex = selected[0];
    onUpdateWorkout((curr) => ({
      ...curr,
      exercises: curr.exercises.map((item) =>
        item.localId === replaceTargetLocalId
          ? {
              ...item,
              exerciseId: ex.id,
              exerciseName: ex.name,
              muscleGroup: ex.muscleGroup,
              equipment: ex.equipment,
              exerciseType: ex.exerciseType,
              previousSets: undefined,
            }
          : item
      ),
    }));
    setReplaceTargetLocalId(null);
  };

  const handleMoveExercise = (localId: string, dir: -1 | 1) => {
    onUpdateWorkout((curr) => {
      const idx = curr.exercises.findIndex((e) => e.localId === localId);
      const nextIdx = idx + dir;
      if (idx < 0 || nextIdx < 0 || nextIdx >= curr.exercises.length) return curr;
      const copy = [...curr.exercises];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return { ...curr, exercises: copy };
    });
    setExerciseMenuLocalId(null);
  };

  const handleRemoveExercise = (localId: string) => {
    onUpdateWorkout((curr) => ({
      ...curr,
      exercises: curr.exercises.filter((e) => e.localId !== localId),
    }));
    setExerciseMenuLocalId(null);
  };

  const handleLinkSuperset = (sourceLocalId: string, targetLocalId: string) => {
    onUpdateWorkout((curr) => {
      const target = curr.exercises.find((e) => e.localId === targetLocalId);
      const source = curr.exercises.find((e) => e.localId === sourceLocalId);
      const ssId = target?.supersetId || source?.supersetId || `ss-${uid()}`;
      return {
        ...curr,
        exercises: curr.exercises.map((e) =>
          e.localId === sourceLocalId || e.localId === targetLocalId
            ? { ...e, supersetId: ssId }
            : e
        ),
      };
    });
    setSupersetPickerForLocalId(null);
    setExerciseMenuLocalId(null);
  };

  const handleRemoveSuperset = (localId: string) => {
    onUpdateWorkout((curr) => ({
      ...curr,
      exercises: curr.exercises.map((e) =>
        e.localId === localId ? { ...e, supersetId: null } : e
      ),
    }));
    setExerciseMenuLocalId(null);
  };

  const handleAddSet = (exerciseLocalId: string) => {
    onUpdateWorkout((curr) => ({
      ...curr,
      exercises: curr.exercises.map((ex) => {
        if (ex.localId !== exerciseLocalId) return ex;
        const lastSet = ex.sets[ex.sets.length - 1];
        return {
          ...ex,
          sets: [
            ...ex.sets,
            {
              localId: uid(),
              setType: 'normal',
              weight: lastSet?.weight || '',
              reps: lastSet?.reps || '',
              distance: lastSet?.distance || '',
              duration: lastSet?.duration || '',
              rpe: '',
              completed: false,
            },
          ],
        };
      }),
    }));
  };

  const handleUpdateSet = (
    exerciseLocalId: string,
    setLocalId: string,
    patch: Partial<ActiveSet>
  ) => {
    onUpdateWorkout((curr) => ({
      ...curr,
      exercises: curr.exercises.map((ex) => {
        if (ex.localId !== exerciseLocalId) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s) => (s.localId === setLocalId ? { ...s, ...patch } : s)),
        };
      }),
    }));
  };

  const handleDeleteSet = (exerciseLocalId: string, setLocalId: string) => {
    onUpdateWorkout((curr) => ({
      ...curr,
      exercises: curr.exercises.map((ex) => {
        if (ex.localId !== exerciseLocalId) return ex;
        return { ...ex, sets: ex.sets.filter((s) => s.localId !== setLocalId) };
      }),
    }));
    setSetTypePicker(null);
  };

  const handleToggleComplete = (ex: ActiveExercise, s: ActiveSet) => {
    const nextCompleted = !s.completed;
    handleUpdateSet(ex.localId, s.localId, { completed: nextCompleted });
    if (nextCompleted && ex.restTimerSeconds > 0) {
      onStartRestTimer(ex.restTimerSeconds, ex.exerciseName);
    }
  };

  const handleCopyPrevious = (ex: ActiveExercise, s: ActiveSet, prev: PreviousSet) => {
    const wDisplay = kgToDisplay(prev.weightKg, settings.weightUnit);
    const dDisplay = kmToDisplay(prev.distanceKm, settings.distanceUnit);
    handleUpdateSet(ex.localId, s.localId, {
      weight: wDisplay !== null ? String(wDisplay) : s.weight,
      reps: prev.reps !== null ? String(prev.reps) : s.reps,
      distance: dDisplay !== null ? String(dDisplay) : s.distance,
      duration: prev.durationSeconds !== null ? String(prev.durationSeconds) : s.duration,
    });
  };

  const formatPreviousCell = (prev: PreviousSet | undefined, type: ExerciseType): string => {
    if (!prev) return '—';
    if (type === 'duration') {
      return prev.durationSeconds ? `${prev.durationSeconds}s` : '—';
    }
    if (type === 'distance_duration') {
      const d = kmToDisplay(prev.distanceKm, settings.distanceUnit);
      return `${d ?? 0}${settings.distanceUnit} × ${prev.durationSeconds ?? 0}s`;
    }
    if (type === 'bodyweight_reps') {
      return prev.reps !== null ? `${prev.reps} reps` : '—';
    }
    const w = kgToDisplay(prev.weightKg, settings.weightUnit);
    if (w !== null && prev.reps !== null) {
      return `${w}${settings.weightUnit} × ${prev.reps}`;
    }
    if (prev.reps !== null) return `${prev.reps} reps`;
    return '—';
  };

  const getSetLabel = (sets: ActiveSet[], idx: number): { text: string; color: string } => {
    const s = sets[idx];
    if (s.setType === 'warmup') return { text: 'W', color: '#FF9F0A' };
    if (s.setType === 'failure') return { text: 'F', color: '#FF453A' };
    if (s.setType === 'dropset') return { text: 'D', color: '#F59E0B' };
    // Count normal sets up to idx
    let normalCount = 0;
    for (let i = 0; i <= idx; i++) {
      if (sets[i].setType !== 'warmup') normalCount++;
    }
    return { text: String(normalCount), color: 'var(--text-primary)' };
  };

  const openFinishScreen = () => {
    setFinishTitle(workout.title || 'Workout');
    setFinishDescription(workout.description || '');
    setSaveError('');
    setShowFinishScreen(true);
  };

  const handleSaveWorkout = async () => {
    setSaving(true);
    setSaveError('');
    try {
      await onFinishSave({
        title: finishTitle.trim() || 'Workout',
        description: finishDescription.trim(),
        startTime: workout.startTime,
        endTime: new Date().toISOString(),
        updateRoutine,
      });
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save workout');
      setSaving(false);
    }
  };

  const activeMenuExercise = workout.exercises.find((e) => e.localId === exerciseMenuLocalId);

  return (
    <FullScreenSheet isClosing={isClosing} zClass="z-40">
      {/* Sticky Top Bar */}
      <header
        className="flex items-center justify-between px-4 py-3 border-b pt-safe shrink-0"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <button
          type="button"
          onClick={onMinimize}
          aria-label="Minimize workout"
          className="p-1.5 -ml-1.5 rounded-lg"
          style={{ color: 'var(--text-primary)' }}
        >
          <ChevronDown className="w-6 h-6" />
        </button>

        <div className="text-center">
          <div className="text-sm font-semibold leading-tight">Log Workout</div>
          <div className="text-xs font-medium tabular-nums text-[#DC5A24]">
            {formatDurationClock(elapsedSeconds)}
          </div>
        </div>

        <button
          type="button"
          data-tour="finish-workout-btn"
          onClick={openFinishScreen}
          className="px-4 py-1.5 rounded-lg bg-[#C2410C] hover:bg-[#A9380A] text-white text-sm font-semibold transition-colors"
        >
          Finish
        </button>
      </header>

      {/* Live Metrics Strip */}
      <div
        data-tour="metrics-strip"
        className="grid grid-cols-3 px-4 py-2.5 border-b shrink-0 text-left"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div>
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            Duration
          </div>
          <div className="text-sm font-semibold tabular-nums text-[#DC5A24]">
            {formatDurationClock(elapsedSeconds)}
          </div>
        </div>
        <div>
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            Volume
          </div>
          <div className="text-sm font-semibold tabular-nums">
            {formatVolume(totalVolumeKg, settings.weightUnit)}
          </div>
        </div>
        <div>
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            Sets
          </div>
          <div className="text-sm font-semibold tabular-nums flex items-center gap-1.5">
            <span>{completedSetsCount}</span>
            {livePrCount > 0 && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#FF9F0A] bg-[#FF9F0A]/15 px-1.5 py-0.5 rounded">
                <Trophy className="w-2.5 h-2.5" /> {livePrCount}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Scrollable Exercise Cards */}
      <div className={`flex-1 min-h-0 overscroll-y-contain overflow-y-auto px-3 py-3 space-y-4 ${restTimer ? 'pb-36' : 'pb-16'}`}>
        {workout.exercises.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center bg-[#C2410C]/18 text-[#DC5A24]">
              <Dumbbell className="w-7 h-7" />
            </div>
            <h3 className="text-base font-semibold">Get Started</h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Add an exercise to start logging sets, reps, weight, and rest timers.
            </p>
          </div>
        ) : (
          workout.exercises.map((ex, exIdx) => {
            const supersetColor = getSupersetColor(ex.supersetId, allSupersetIds);
            const cols = getColumnsForExerciseType(
              ex.exerciseType,
              settings.weightUnit,
              settings.distanceUnit
            );
            const fullEx = exercises.find((e) => e.id === ex.exerciseId);

            return (
              <div
                key={ex.localId}
                className="rounded-2xl overflow-hidden border relative"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {/* Superset left color bar */}
                {supersetColor && (
                  <div
                    className="absolute left-0 top-0 bottom-0 w-1"
                    style={{ backgroundColor: supersetColor }}
                  />
                )}

                <div className={`p-3.5 space-y-2.5 ${supersetColor ? 'pl-4' : ''}`}>
                  {/* Card Header */}
                  <div className="flex items-center gap-2.5">
                    <ExerciseThumbnail
                      exerciseName={ex.exerciseName}
                      muscleGroup={ex.muscleGroup}
                      size="sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (fullEx) setDetailExercise(fullEx);
                      }}
                      className="flex-1 text-left text-[15px] font-semibold text-[#DC5A24] leading-snug truncate"
                    >
                      {ex.exerciseName}
                    </button>
                    <button
                      type="button"
                      onClick={() => setExerciseMenuLocalId(ex.localId)}
                      aria-label="Exercise options"
                      className="p-1.5 rounded-lg"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <MoreHorizontal className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Notes Input */}
                  <input
                    type="text"
                    value={ex.notes}
                    onChange={(e) =>
                      onUpdateWorkout((curr) => ({
                        ...curr,
                        exercises: curr.exercises.map((item) =>
                          item.localId === ex.localId ? { ...item, notes: e.target.value } : item
                        ),
                      }))
                    }
                    placeholder="Add notes here..."
                    className="w-full bg-transparent text-xs outline-none placeholder:opacity-60"
                    style={{ color: 'var(--text-secondary)' }}
                  />

                  {/* Rest Timer Chip + Superset Pill */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setRestPickerForLocalId(ex.localId)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DC5A24] py-1"
                    >
                      <Timer className="w-3.5 h-3.5" />
                      <span>Rest Timer: {formatRestTimer(ex.restTimerSeconds)}</span>
                    </button>
                    {supersetColor && (
                      <span
                        className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: `${supersetColor}25`, color: supersetColor }}
                      >
                        Superset
                      </span>
                    )}
                  </div>

                  {/* Sets Table Header */}
                  <div
                    className="grid items-center gap-1.5 text-[10px] font-semibold tracking-wider uppercase pt-1"
                    style={{
                      color: 'var(--text-secondary)',
                      gridTemplateColumns: settings.rpeTracking
                        ? cols.col1
                          ? '34px 1fr 64px 56px 46px 36px'
                          : '34px 1fr 72px 46px 36px'
                        : cols.col1
                          ? '36px 1fr 72px 64px 38px'
                          : '36px 1fr 84px 38px',
                    }}
                  >
                    <div className="text-center">SET</div>
                    <div className="text-center">PREVIOUS</div>
                    {cols.col1 && <div className="text-center">{cols.col1Label}</div>}
                    <div className="text-center">{cols.col2Label}</div>
                    {settings.rpeTracking && <div className="text-center">RPE</div>}
                    <div className="text-center">✓</div>
                  </div>

                  {/* Set Rows */}
                  <div
                    className="space-y-1.5 -mx-3.5"
                    data-tour={exIdx === 0 ? 'sets-table' : undefined}
                  >
                    {ex.sets.map((s, sIdx) => {
                      const label = getSetLabel(ex.sets, sIdx);
                      const prevSet = ex.previousSets?.[sIdx];
                      const prevText = formatPreviousCell(prevSet, ex.exerciseType);
                      const prHit = isSetLivePr(ex, s);

                      return (
                        <div
                          key={s.localId}
                          className="grid items-center gap-1.5 px-3.5 py-1.5 transition-colors"
                          style={{
                            backgroundColor: s.completed ? 'var(--accent-green-tint)' : 'transparent',
                            gridTemplateColumns: settings.rpeTracking
                              ? cols.col1
                                ? '34px 1fr 64px 56px 46px 36px'
                                : '34px 1fr 72px 46px 36px'
                              : cols.col1
                                ? '36px 1fr 72px 64px 38px'
                                : '36px 1fr 84px 38px',
                          }}
                        >
                          {/* SET badge */}
                          <button
                            type="button"
                            onClick={() =>
                              setSetTypePicker({
                                exerciseLocalId: ex.localId,
                                setLocalId: s.localId,
                                currentType: s.setType,
                              })
                            }
                            className="h-8 rounded-lg text-xs font-bold flex items-center justify-center relative"
                            style={{
                              backgroundColor: s.completed ? 'transparent' : 'var(--bg-input)',
                              color: label.color,
                            }}
                          >
                            {label.text}
                            {prHit && (
                              <Trophy className="w-3 h-3 text-[#FF9F0A] absolute -top-1 -right-1" />
                            )}
                          </button>

                          {/* PREVIOUS cell */}
                          <button
                            type="button"
                            disabled={!prevSet}
                            onClick={() => prevSet && handleCopyPrevious(ex, s, prevSet)}
                            className="text-xs text-center truncate tabular-nums px-1 py-1.5 rounded-lg disabled:opacity-60 active:scale-95 transition-transform"
                            style={{ color: 'var(--text-secondary)' }}
                            title={prevSet ? 'Tap to copy previous set' : undefined}
                          >
                            {prevText}
                          </button>

                          {/* Col 1: Weight or Distance */}
                          {cols.col1 === 'weight' && (
                            <input
                              type="text"
                              inputMode="decimal"
                              value={s.weight}
                              onChange={(e) =>
                                handleUpdateSet(ex.localId, s.localId, { weight: e.target.value })
                              }
                              placeholder={
                                prevSet?.weightKg != null
                                  ? String(kgToDisplay(prevSet.weightKg, settings.weightUnit))
                                  : '0'
                              }
                              className="w-full h-8 rounded-lg text-center text-sm font-semibold tabular-nums outline-none"
                              style={{
                                backgroundColor: s.completed ? 'transparent' : 'var(--bg-input)',
                                color: 'var(--text-primary)',
                              }}
                            />
                          )}
                          {cols.col1 === 'distance' && (
                            <input
                              type="text"
                              inputMode="decimal"
                              value={s.distance}
                              onChange={(e) =>
                                handleUpdateSet(ex.localId, s.localId, { distance: e.target.value })
                              }
                              placeholder="0"
                              className="w-full h-8 rounded-lg text-center text-sm font-semibold tabular-nums outline-none"
                              style={{
                                backgroundColor: s.completed ? 'transparent' : 'var(--bg-input)',
                                color: 'var(--text-primary)',
                              }}
                            />
                          )}

                          {/* Col 2: Reps or Duration */}
                          {cols.col2 === 'reps' ? (
                            <input
                              type="text"
                              inputMode="numeric"
                              value={s.reps}
                              onChange={(e) =>
                                handleUpdateSet(ex.localId, s.localId, { reps: e.target.value })
                              }
                              placeholder={prevSet?.reps != null ? String(prevSet.reps) : '0'}
                              className="w-full h-8 rounded-lg text-center text-sm font-semibold tabular-nums outline-none"
                              style={{
                                backgroundColor: s.completed ? 'transparent' : 'var(--bg-input)',
                                color: 'var(--text-primary)',
                              }}
                            />
                          ) : (
                            <input
                              type="text"
                              inputMode="numeric"
                              value={s.duration}
                              onChange={(e) =>
                                handleUpdateSet(ex.localId, s.localId, { duration: e.target.value })
                              }
                              placeholder={
                                prevSet?.durationSeconds != null
                                  ? String(prevSet.durationSeconds)
                                  : '0'
                              }
                              className="w-full h-8 rounded-lg text-center text-sm font-semibold tabular-nums outline-none"
                              style={{
                                backgroundColor: s.completed ? 'transparent' : 'var(--bg-input)',
                                color: 'var(--text-primary)',
                              }}
                            />
                          )}

                          {/* Optional RPE */}
                          {settings.rpeTracking && (
                            <input
                              type="text"
                              inputMode="decimal"
                              value={s.rpe}
                              onChange={(e) =>
                                handleUpdateSet(ex.localId, s.localId, { rpe: e.target.value })
                              }
                              placeholder="—"
                              className="w-full h-8 rounded-lg text-center text-xs font-semibold tabular-nums outline-none"
                              style={{
                                backgroundColor: s.completed ? 'transparent' : 'var(--bg-input)',
                                color: 'var(--text-primary)',
                              }}
                            />
                          )}

                          {/* Check button */}
                          <button
                            type="button"
                            data-tour={exIdx === 0 && sIdx === 0 ? 'first-set-check' : undefined}
                            onClick={() => handleToggleComplete(ex, s)}
                            aria-label="Toggle set complete"
                            className="h-8 w-full rounded-lg flex items-center justify-center transition-colors"
                            style={{
                              backgroundColor: s.completed ? '#30D158' : 'var(--bg-input)',
                              color: s.completed ? '#ffffff' : 'var(--text-secondary)',
                            }}
                          >
                            <Check className="w-4 h-4 stroke-[2.5]" />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* + Add Set Button */}
                  <button
                    type="button"
                    onClick={() => handleAddSet(ex.localId)}
                    className="w-full py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Set</span>
                  </button>
                </div>
              </div>
            );
          })
        )}

        {/* Action Buttons */}
        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            data-tour="add-exercise-btn"
            onClick={() => setShowAddExercise(true)}
            className="w-full py-3 rounded-xl bg-[#C2410C] hover:bg-[#A9380A] text-white font-semibold text-sm flex items-center justify-center gap-1.5 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add Exercise</span>
          </button>

          <button
            type="button"
            onClick={() => setShowDiscardConfirm(true)}
            className="w-full py-3 rounded-xl font-semibold text-sm text-[#FF453A] transition-colors"
            style={{ backgroundColor: 'rgba(255, 69, 58, 0.14)' }}
          >
            Discard Workout
          </button>
        </div>
      </div>

      {/* Floating Rest Timer Bar */}
      {restTimer && (
        <div
          data-tour="rest-timer-bar"
          className="fixed bottom-0 left-0 right-0 max-w-md mx-auto z-50 border-t px-4 pt-2.5 pb-safe"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="w-full h-1 rounded-full overflow-hidden mb-2.5" style={{ backgroundColor: 'var(--bg-input)' }}>
            <div
              className="h-full bg-[#C2410C] transition-all duration-500"
              style={{
                width: `${Math.min(
                  100,
                  Math.max(0, (restTimer.remainingSeconds / Math.max(1, restTimer.totalSeconds)) * 100)
                )}%`,
              }}
            />
          </div>
          <div className="flex items-center justify-between gap-2 pb-1">
            <button
              type="button"
              onClick={() => onAdjustRestTimer(-15)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold tabular-nums"
              style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
            >
              -15s
            </button>
            <div className="text-center min-w-0 flex-1">
              <div className="text-lg font-bold tabular-nums leading-none">
                {formatDurationClock(restTimer.remainingSeconds)}
              </div>
              <div className="text-[10px] truncate mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Rest · {restTimer.exerciseName}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onAdjustRestTimer(15)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold tabular-nums"
              style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
            >
              +15s
            </button>
            <button
              type="button"
              onClick={onSkipRestTimer}
              className="px-3.5 py-1.5 rounded-lg bg-[#C2410C] text-white text-xs font-semibold"
            >
              Skip
            </button>
          </div>
        </div>
      )}

      {/* Exercise Options Bottom Sheet */}
      {activeMenuExercise && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex items-end justify-center"
          onClick={() => setExerciseMenuLocalId(null)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl p-4 pb-safe space-y-1 border-t"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-xs font-semibold px-3 py-2 truncate" style={{ color: 'var(--text-secondary)' }}>
              {activeMenuExercise.exerciseName}
            </div>
            <button
              type="button"
              onClick={() => handleMoveExercise(activeMenuExercise.localId, -1)}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium hover:opacity-80"
            >
              <ArrowUp className="w-4 h-4 text-[#DC5A24]" />
              <span>Move Up</span>
            </button>
            <button
              type="button"
              onClick={() => handleMoveExercise(activeMenuExercise.localId, 1)}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium hover:opacity-80"
            >
              <ArrowDown className="w-4 h-4 text-[#DC5A24]" />
              <span>Move Down</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setReplaceTargetLocalId(activeMenuExercise.localId);
                setExerciseMenuLocalId(null);
              }}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium hover:opacity-80"
            >
              <RefreshCw className="w-4 h-4 text-[#DC5A24]" />
              <span>Replace Exercise</span>
            </button>
            {activeMenuExercise.supersetId ? (
              <button
                type="button"
                onClick={() => handleRemoveSuperset(activeMenuExercise.localId)}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium hover:opacity-80"
              >
                <Unlink2 className="w-4 h-4 text-[#FF9F0A]" />
                <span>Remove from Superset</span>
              </button>
            ) : (
              workout.exercises.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setSupersetPickerForLocalId(activeMenuExercise.localId);
                    setExerciseMenuLocalId(null);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium hover:opacity-80"
                >
                  <Link2 className="w-4 h-4 text-[#BF5AF2]" />
                  <span>Add to Superset</span>
                </button>
              )
            )}
            <button
              type="button"
              onClick={() => handleRemoveExercise(activeMenuExercise.localId)}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium text-[#FF453A]"
            >
              <Trash2 className="w-4 h-4" />
              <span>Remove Exercise</span>
            </button>
          </div>
        </div>
      )}

      {/* Superset Partner Picker */}
      {supersetPickerForLocalId && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex items-end justify-center"
          onClick={() => setSupersetPickerForLocalId(null)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl p-4 pb-safe space-y-2 border-t"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-1 pb-1">
              <span className="text-sm font-semibold">Select Superset Partner</span>
              <button type="button" onClick={() => setSupersetPickerForLocalId(null)}>
                <X className="w-5 h-5" style={{ color: 'var(--text-secondary)' }} />
              </button>
            </div>
            {workout.exercises
              .filter((e) => e.localId !== supersetPickerForLocalId)
              .map((e) => (
                <button
                  key={e.localId}
                  type="button"
                  onClick={() => handleLinkSuperset(supersetPickerForLocalId, e.localId)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-sm font-medium"
                  style={{ backgroundColor: 'var(--bg-input)' }}
                >
                  <ExerciseThumbnail
                    exerciseName={e.exerciseName}
                    muscleGroup={e.muscleGroup}
                    size="sm"
                  />
                  <span className="truncate">{e.exerciseName}</span>
                </button>
              ))}
          </div>
        </div>
      )}

      {/* Rest Timer Picker Sheet */}
      {restPickerForLocalId && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex items-end justify-center"
          onClick={() => setRestPickerForLocalId(null)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl p-4 pb-safe space-y-3 border-t"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Rest Timer</span>
              <button type="button" onClick={() => setRestPickerForLocalId(null)}>
                <X className="w-5 h-5" style={{ color: 'var(--text-secondary)' }} />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {REST_TIMER_PRESETS.map((preset) => {
                const target = workout.exercises.find((e) => e.localId === restPickerForLocalId);
                const selected = target?.restTimerSeconds === preset.seconds;
                return (
                  <button
                    key={preset.seconds}
                    type="button"
                    onClick={() => {
                      onUpdateWorkout((curr) => ({
                        ...curr,
                        exercises: curr.exercises.map((e) =>
                          e.localId === restPickerForLocalId
                            ? { ...e, restTimerSeconds: preset.seconds }
                            : e
                        ),
                      }));
                      setRestPickerForLocalId(null);
                    }}
                    className="py-2.5 rounded-xl text-sm font-semibold tabular-nums"
                    style={{
                      backgroundColor: selected ? '#C84B16' : 'var(--bg-input)',
                      color: selected ? '#ffffff' : 'var(--text-primary)',
                    }}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Set Type Picker Bottom Sheet */}
      {setTypePicker && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex items-end justify-center"
          onClick={() => setSetTypePicker(null)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl p-4 pb-safe space-y-1.5 border-t"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-xs font-semibold px-3 py-1.5" style={{ color: 'var(--text-secondary)' }}>
              Select Set Type
            </div>
            {(
              [
                { type: 'warmup', badge: 'W', label: 'Warm Up Set', color: '#FF9F0A' },
                { type: 'normal', badge: '1', label: 'Normal Set', color: '#C84B16' },
                { type: 'failure', badge: 'F', label: 'Failure Set', color: '#FF453A' },
                { type: 'dropset', badge: 'D', label: 'Drop Set', color: '#F59E0B' },
              ] as { type: SetType; badge: string; label: string; color: string }[]
            ).map((opt) => (
              <button
                key={opt.type}
                type="button"
                onClick={() => {
                  handleUpdateSet(setTypePicker.exerciseLocalId, setTypePicker.setLocalId, {
                    setType: opt.type,
                  });
                  setSetTypePicker(null);
                }}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium"
                style={{
                  backgroundColor:
                    setTypePicker.currentType === opt.type ? 'var(--bg-input)' : 'transparent',
                }}
              >
                <span className="w-6 text-center font-bold" style={{ color: opt.color }}>
                  {opt.badge}
                </span>
                <span>{opt.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                handleDeleteSet(setTypePicker.exerciseLocalId, setTypePicker.setLocalId)
              }
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium text-[#FF453A]"
            >
              <Trash2 className="w-4 h-4 ml-1" />
              <span>Remove Set</span>
            </button>
          </div>
        </div>
      )}

      {/* Discard Confirmation */}
      {showDiscardConfirm && (
        <div className="fixed inset-0 z-60 bg-black/70 flex items-center justify-center p-6">
          <div
            className="w-full max-w-xs rounded-2xl p-5 space-y-4 border"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="space-y-1 text-center">
              <h3 className="text-base font-semibold">Discard Workout?</h3>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Are you sure you want to discard this workout? All logged sets will be lost.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowDiscardConfirm(false);
                  onDiscard();
                }}
                className="w-full py-2.5 rounded-xl bg-[#FF453A] text-white text-sm font-semibold"
              >
                Discard Workout
              </button>
              <button
                type="button"
                onClick={() => setShowDiscardConfirm(false)}
                className="w-full py-2.5 rounded-xl text-sm font-semibold"
                style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Finish Workout Screen */}
      {showFinishScreen && (
        <div
          className="fixed inset-0 z-50 flex flex-col max-w-md mx-auto"
          style={{ backgroundColor: 'var(--bg-primary)' }}
        >
          <header
            className="flex items-center justify-between px-4 py-3 border-b pt-safe shrink-0"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => setShowFinishScreen(false)}
              className="text-sm font-medium text-[#DC5A24]"
            >
              Back
            </button>
            <h2 className="text-base font-semibold">Save Workout</h2>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveWorkout}
              className="px-4 py-1.5 rounded-lg bg-[#C2410C] text-white text-sm font-semibold disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </header>

          <div className="flex-1 min-h-0 overscroll-y-contain overflow-y-auto p-4 space-y-4">
            {saveError && (
              <div className="p-3 rounded-xl text-xs text-[#FF453A] bg-[#FF453A]/15">
                {saveError}
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Workout Title
              </label>
              <input
                type="text"
                value={finishTitle}
                onChange={(e) => setFinishTitle(e.target.value)}
                placeholder="Evening Workout"
                className="w-full px-3.5 py-3 rounded-xl text-base font-semibold outline-none"
                style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)' }}
              />
            </div>

            {/* Summary Metrics */}
            <div
              className="grid grid-cols-4 gap-2 rounded-2xl p-3.5 border text-center"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            >
              <div>
                <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                  Duration
                </div>
                <div className="text-xs font-bold tabular-nums mt-0.5 text-[#DC5A24]">
                  {formatDurationClock(elapsedSeconds)}
                </div>
              </div>
              <div>
                <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                  Volume
                </div>
                <div className="text-xs font-bold tabular-nums mt-0.5">
                  {formatVolume(totalVolumeKg, settings.weightUnit)}
                </div>
              </div>
              <div>
                <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                  Sets
                </div>
                <div className="text-xs font-bold tabular-nums mt-0.5">{completedSetsCount}</div>
              </div>
              <div>
                <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                  PRs
                </div>
                <div className="text-xs font-bold tabular-nums mt-0.5 text-[#FF9F0A]">
                  {livePrCount}
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Description / Notes
              </label>
              <textarea
                rows={4}
                value={finishDescription}
                onChange={(e) => setFinishDescription(e.target.value)}
                placeholder="How did your workout go? Leave some notes here..."
                className="w-full px-3.5 py-3 rounded-xl text-sm outline-none resize-none"
                style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)' }}
              />
            </div>

            {workout.routineId && (
              <label
                className="flex items-center justify-between p-3.5 rounded-2xl border cursor-pointer"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
              >
                <div>
                  <div className="text-sm font-medium">Update Routine</div>
                  <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Save changes to exercises, sets & rest timers back to the routine
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={updateRoutine}
                  onChange={(e) => setUpdateRoutine(e.target.checked)}
                  className="w-5 h-5 accent-[#C2410C]"
                />
              </label>
            )}

            <button
              type="button"
              disabled={saving}
              onClick={handleSaveWorkout}
              className="w-full py-3.5 rounded-xl bg-[#C2410C] hover:bg-[#A9380A] text-white font-semibold text-sm disabled:opacity-50"
            >
              {saving ? 'Saving Workout...' : 'Save Workout'}
            </button>
          </div>
        </div>
      )}

      {/* Add Exercise Modal */}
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

      {/* Replace Exercise Modal */}
      {renderedReplaceId && (
        <ExercisePickerModal
          exercises={exercises}
          settings={settings}
          mode="single"
          title="Replace Exercise"
          isClosing={isReplacePickerClosing}
          onClose={() => setReplaceTargetLocalId(null)}
          onConfirm={handleReplaceExercise}
          onCreateCustom={onCreateCustomExercise}
        />
      )}

      {/* Exercise Detail Modal */}
      {renderedDetailEx && (
        <ExerciseDetailModal
          exercise={renderedDetailEx}
          settings={settings}
          isClosing={isDetailExClosing}
          onClose={() => setDetailExercise(null)}
        />
      )}
    </FullScreenSheet>
  );
};
