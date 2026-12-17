import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Copy,
  MoreHorizontal,
  Pencil,
  Play,
  Trash2,
} from 'lucide-react';
import { Exercise, Routine, Settings, WorkoutSummaryItem } from '../types';
import {
  formatDurationShort,
  formatVolume,
  getSupersetColor,
  kgToDisplay,
  kmToDisplay,
} from '../utils';
import { ExerciseThumbnail } from './ExerciseThumbnail';
import { useBackHandler } from '../hooks/useBackHandler';
import { BottomDrawer, SlidePage } from './MotionSheet';

interface RoutineDetailModalProps {
  routine: Routine;
  exercises: Exercise[];
  workouts: WorkoutSummaryItem[];
  settings: Settings;
  isClosing?: boolean;
  onClose: () => void;
  onStartRoutine: (routine: Routine) => void;
  onEditRoutine: (routine: Routine) => void;
  onDuplicateRoutine: (routine: Routine) => Promise<void>;
  onDeleteRoutine: (id: string) => Promise<void>;
  onSelectExercise: (exercise: Exercise) => void;
}

type RoutineMetric = 'volume' | 'sets' | 'duration';

export const RoutineDetailModal: React.FC<RoutineDetailModalProps> = ({
  routine,
  exercises,
  workouts,
  settings,
  isClosing = false,
  onClose,
  onStartRoutine,
  onEditRoutine,
  onDuplicateRoutine,
  onDeleteRoutine,
  onSelectExercise,
}) => {
  useBackHandler(!isClosing, onClose);

  const [metric, setMetric] = useState<RoutineMetric>('volume');
  const [showOptions, setShowOptions] = useState(false);
  useBackHandler(showOptions, () => setShowOptions(false));

  const exerciseById = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const unit = settings.weightUnit;
  const distUnit = settings.distanceUnit;

  // Match past sessions of this routine chronologically
  const routineSessions = useMemo(() => {
    const titleLower = routine.title.trim().toLowerCase();
    return workouts
      .filter(
        (w) =>
          w.routineId === routine.id || w.title.trim().toLowerCase() === titleLower
      )
      .slice()
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
      .slice(-12);
  }, [workouts, routine.id, routine.title]);

  const chartPoints = useMemo(() => {
    return routineSessions.map((w) => {
      let val = 0;
      if (metric === 'volume') {
        val = kgToDisplay(w.totalVolumeKg || 0, unit) || 0;
      } else if (metric === 'sets') {
        val = w.totalSets || 0;
      } else {
        val = Math.max(1, Math.round((w.durationSeconds || 0) / 60));
      }
      return { date: w.startTime, value: val, raw: w };
    });
  }, [routineSessions, metric, unit]);

  const latestSession =
    routineSessions.length > 0 ? routineSessions[routineSessions.length - 1] : null;

  const supersetIds = useMemo(
    () =>
      Array.from(
        new Set((routine.exercises || []).map((e) => e.supersetId).filter(Boolean) as string[])
      ),
    [routine.exercises]
  );

  const renderTrendSvg = () => {
    if (chartPoints.length === 0) return null;
    const w = 340;
    const h = 104;
    const padLeft = 42;
    const padRight = 14;
    const padTop = 12;
    const padBottom = 22;
    const innerW = w - padLeft - padRight;
    const innerH = h - padTop - padBottom;

    const vals = chartPoints.map((p) => p.value);
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const span = maxV - minV || Math.max(1, maxV * 0.12);

    const coords = chartPoints.map((p, i) => {
      const x =
        padLeft +
        (chartPoints.length === 1 ? innerW / 2 : (i / (chartPoints.length - 1)) * innerW);
      const y = padTop + innerH - ((p.value - minV) / span) * innerH;
      return { x, y, ...p };
    });

    const pathD = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const areaD =
      coords.length > 1
        ? `${pathD} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
        : '';

    const suffix = metric === 'volume' ? ` ${unit}` : metric === 'sets' ? ' sets' : 'm';

    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-28 overflow-visible select-none">
        <defs>
          <linearGradient id="kiloRoutineGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#DC5A24" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#DC5A24" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {[
          { y: padTop, val: maxV },
          { y: padTop + innerH, val: minV },
        ].map((row, idx) => (
          <g key={idx}>
            <line
              x1={padLeft}
              y1={row.y}
              x2={w - padRight}
              y2={row.y}
              stroke="var(--border-subtle)"
              strokeWidth="1"
            />
            <text
              x={padLeft - 6}
              y={row.y + 3}
              textAnchor="end"
              fontSize="9.5"
              fill="var(--text-tertiary)"
            >
              {Math.round(row.val)}
              {suffix}
            </text>
          </g>
        ))}

        {areaD && <path d={areaD} fill="url(#kiloRoutineGrad)" />}
        <path
          d={pathD}
          fill="none"
          stroke="#DC5A24"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.map((c, i) => (
          <circle
            key={i}
            cx={c.x}
            cy={c.y}
            r={i === coords.length - 1 ? 3.8 : 2.8}
            fill="#DC5A24"
            stroke="var(--bg-primary)"
            strokeWidth="1.5"
          />
        ))}
      </svg>
    );
  };

  return (
    <SlidePage isClosing={isClosing} onClose={onClose} zClass="z-50">
      {/* Top Bar */}
      <header
        className="flex items-center justify-between px-4 py-3 border-b pt-safe shrink-0"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Back"
          className="p-1.5 -ml-1.5 rounded-xl pressable"
          style={{ color: 'var(--text-primary)' }}
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <span className="text-sm font-semibold">Routine</span>
        <button
          type="button"
          onClick={() => setShowOptions(true)}
          aria-label="Routine options"
          className="p-1.5 -mr-1.5 rounded-xl pressable"
          style={{ color: 'var(--text-secondary)' }}
        >
          <MoreHorizontal className="w-5 h-5" />
        </button>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overscroll-y-contain overflow-y-auto pb-14">
        {/* Hero Block */}
        <div className="p-4 space-y-3.5">
          <div>
            <h1 className="text-xl font-bold tracking-tight">{routine.title}</h1>
            {routine.notes ? (
              <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {routine.notes}
              </p>
            ) : (
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-tertiary)' }}>
                {(routine.exercises || []).length} exercises ·{' '}
                {(routine.exercises || []).reduce((acc, e) => acc + (e.sets?.length || 0), 0)} target sets
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onStartRoutine(routine);
            }}
            className="w-full py-3 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 pressable shadow-sm"
            style={{ backgroundColor: 'var(--accent-fill)' }}
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Start Routine</span>
          </button>

          {/* Routine Trend Chart (shown whenever past sessions exist) */}
          {latestSession && (
            <div className="pt-2 space-y-2">
              <div className="flex items-baseline justify-between">
                <div className="flex items-baseline gap-2">
                  <span className="text-base font-bold tabular-nums">
                    {metric === 'volume'
                      ? formatVolume(latestSession.totalVolumeKg || 0, unit)
                      : metric === 'sets'
                        ? `${latestSession.totalSets || 0} sets`
                        : formatDurationShort(latestSession.durationSeconds)}
                  </span>
                  <span className="text-xs font-medium" style={{ color: 'var(--accent-primary)' }}>
                    {new Date(latestSession.startTime).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                </div>
                <span className="text-[11px]" style={{ color: 'var(--text-tertiary)' }}>
                  Last {routineSessions.length} session{routineSessions.length === 1 ? '' : 's'}
                </span>
              </div>

              {renderTrendSvg()}

              <div className="flex items-center gap-2">
                {(
                  [
                    { id: 'volume', label: 'Volume' },
                    { id: 'sets', label: 'Sets' },
                    { id: 'duration', label: 'Duration' },
                  ] as { id: RoutineMetric; label: string }[]
                ).map((p) => {
                  const active = metric === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setMetric(p.id)}
                      className="px-3.5 py-1.5 rounded-full text-xs font-semibold pressable"
                      style={{
                        backgroundColor: active ? 'var(--accent-fill)' : 'var(--bg-input)',
                        color: active ? '#ffffff' : 'var(--text-secondary)',
                      }}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Exercises Breakdown */}
        <div className="px-4 pt-2 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Exercises</h2>
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditRoutine(routine);
              }}
              className="text-xs font-semibold pressable"
              style={{ color: 'var(--accent-primary)' }}
            >
              Edit Routine
            </button>
          </div>

          <div className="space-y-3">
            {(routine.exercises || []).map((re, idx) => {
              const exObj = exerciseById.get(re.exerciseId);
              const exName = re.exerciseName || exObj?.name || 'Exercise';
              const exMuscle = re.muscleGroup || exObj?.muscleGroup || 'Other';
              const exEquip = re.equipment || exObj?.equipment || 'Other';
              const exType = re.exerciseType || exObj?.exerciseType || 'weight_reps';
              const ssColor = getSupersetColor(re.supersetId, supersetIds);

              const targetExercise: Exercise = exObj || {
                id: re.exerciseId,
                name: exName,
                muscleGroup: exMuscle,
                secondaryMuscles: [],
                equipment: exEquip,
                exerciseType: exType,
                isCustom: false,
                notes: '',
              };

              const isDurationOnly = exType === 'duration';
              const isDistDur = exType === 'distance_duration';
              const isBwOnly = exType === 'bodyweight_reps';

              return (
                <div
                  key={re.id || `${re.exerciseId}-${idx}`}
                  className="rounded-2xl border overflow-hidden"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                >
                  {/* Tappable Exercise Header -> Slides open ExerciseDetailModal! */}
                  <button
                    type="button"
                    onClick={() => onSelectExercise(targetExercise)}
                    className="w-full flex items-center gap-3 p-3.5 text-left pressable"
                  >
                    {ssColor && (
                      <span
                        className="w-1 h-8 rounded-full shrink-0 -ml-1"
                        style={{ backgroundColor: ssColor }}
                      />
                    )}
                    <ExerciseThumbnail
                      exerciseName={exName}
                      muscleGroup={exMuscle}
                      size="md"
                    />
                    <div className="flex-1 min-w-0">
                      <div
                        className="text-[15px] font-semibold truncate"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        {exName}
                      </div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                        {exMuscle} · {exEquip}
                        {re.notes ? ` · ${re.notes}` : ''}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--text-tertiary)' }} />
                  </button>

                  {/* Planned Sets Table */}
                  {re.sets && re.sets.length > 0 && (
                    <div className="pb-2">
                      <div
                        className="grid grid-cols-12 px-4 py-1.5 text-[10px] font-semibold uppercase tracking-wider"
                        style={{ color: 'var(--text-tertiary)' }}
                      >
                        <span className="col-span-3">SET</span>
                        {!isBwOnly && !isDurationOnly && (
                          <span className="col-span-5">
                            {isDistDur ? distUnit.toUpperCase() : unit.toUpperCase()}
                          </span>
                        )}
                        <span className={isBwOnly || isDurationOnly ? 'col-span-9' : 'col-span-4'}>
                          {isDurationOnly || isDistDur ? 'SEC' : 'REPS'}
                        </span>
                      </div>

                      {re.sets.map((s, sIdx) => {
                        const rowBg =
                          sIdx % 2 === 1 ? 'var(--bg-elevated)' : 'transparent';
                        return (
                          <div
                            key={s.id || sIdx}
                            className="grid grid-cols-12 px-4 py-2 text-xs font-semibold tabular-nums items-center"
                            style={{ backgroundColor: rowBg }}
                          >
                            <span
                              className="col-span-3 font-bold"
                              style={{
                                color:
                                  s.setType === 'warmup'
                                    ? '#D97706'
                                    : s.setType === 'failure'
                                      ? '#EF4444'
                                      : s.setType === 'dropset'
                                        ? '#A855F7'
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
                            </span>

                            {!isBwOnly && !isDurationOnly && (
                              <span className="col-span-5">
                                {isDistDur
                                  ? s.distanceKm != null
                                    ? kmToDisplay(s.distanceKm, distUnit)
                                    : '—'
                                  : s.weightKg != null
                                    ? kgToDisplay(s.weightKg, unit)
                                    : '—'}
                              </span>
                            )}

                            <span className={isBwOnly || isDurationOnly ? 'col-span-9' : 'col-span-4'}>
                              {isDurationOnly || isDistDur
                                ? s.durationSeconds != null
                                  ? `${s.durationSeconds}s`
                                  : '—'
                                : s.reps != null
                                  ? s.reps
                                  : '—'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Options Bottom Sheet */}
      <BottomDrawer open={showOptions} onClose={() => setShowOptions(false)} zClass="z-[65]">
        <div className="space-y-1">
          <div className="px-2 pb-2 text-sm font-bold truncate">{routine.title}</div>
          <button
            type="button"
            onClick={() => {
              setShowOptions(false);
              onClose();
              onEditRoutine(routine);
            }}
            className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium pressable"
          >
            <Pencil className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <span>Edit Routine</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              setShowOptions(false);
              await onDuplicateRoutine(routine);
            }}
            className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium pressable"
          >
            <Copy className="w-4 h-4 text-[#22C55E]" />
            <span>Duplicate Routine</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              setShowOptions(false);
              onClose();
              await onDeleteRoutine(routine.id);
            }}
            className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium text-[#EF4444] pressable"
          >
            <Trash2 className="w-4 h-4" />
            <span>Delete Routine</span>
          </button>
        </div>
      </BottomDrawer>
    </SlidePage>
  );
};
