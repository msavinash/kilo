import React, { useMemo, useState } from 'react';
import { Trophy, Calendar, HelpCircle } from 'lucide-react';
import { Exercise, Settings, StatsSummary, WorkoutSummaryItem } from '../types';
import {
  formatDateHeader,
  formatDurationShort,
  formatTimeShort,
  formatVolume,
  kgToDisplay,
} from '../utils';
import { ExerciseThumbnail } from '../components/ExerciseThumbnail';

interface HistoryTabProps {
  workouts: WorkoutSummaryItem[];
  exercises?: Exercise[];
  statsSummary: StatsSummary | null;
  settings: Settings;
  hasActiveWorkout: boolean;
  onSelectWorkout: (workoutId: string) => void;
  onSelectExercise?: (exercise: Exercise) => void;
  onStartTutorial: () => void;
}

type WeeklyMetric = 'duration' | 'volume' | 'sets';

function startOfWeekMonday(d: Date): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = copy.getDay(); // 0 = Sun, 1 = Mon
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export const HistoryTab: React.FC<HistoryTabProps> = ({
  workouts,
  exercises = [],
  statsSummary,
  settings,
  hasActiveWorkout,
  onSelectWorkout,
  onSelectExercise,
  onStartTutorial,
}) => {
  const unit = settings.weightUnit;
  const [weeklyMetric, setWeeklyMetric] = useState<WeeklyMetric>('duration');
  const [selectedWeekIdx, setSelectedWeekIdx] = useState<number>(11);

  const exerciseById = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);

  // Build 12-week activity buckets ending at current week
  const weekBuckets = useMemo(() => {
    const thisMonday = startOfWeekMonday(new Date());
    const buckets = Array.from({ length: 12 }, (_, idx) => {
      const start = new Date(thisMonday);
      start.setDate(start.getDate() - (11 - idx) * 7);
      const end = new Date(start);
      end.setDate(end.getDate() + 7);
      return {
        start,
        end,
        label: start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        durationSec: 0,
        volumeKg: 0,
        sets: 0,
      };
    });

    for (const w of workouts) {
      const t = new Date(w.startTime).getTime();
      if (Number.isNaN(t)) continue;
      for (const b of buckets) {
        if (t >= b.start.getTime() && t < b.end.getTime()) {
          b.durationSec += w.durationSeconds || 0;
          b.volumeKg += w.totalVolumeKg || 0;
          b.sets += w.totalSets || 0;
          break;
        }
      }
    }
    return buckets;
  }, [workouts]);

  const weekValues = useMemo(() => {
    return weekBuckets.map((b) => {
      if (weeklyMetric === 'duration') return Math.round(b.durationSec / 60); // minutes
      if (weeklyMetric === 'volume') return kgToDisplay(b.volumeKg, unit) || 0;
      return b.sets;
    });
  }, [weekBuckets, weeklyMetric, unit]);

  const maxWeekVal = Math.max(1, ...weekValues);
  const activeBucket = weekBuckets[selectedWeekIdx] || weekBuckets[11];

  const activeWeekReadout = useMemo(() => {
    if (!activeBucket) return '';
    if (weeklyMetric === 'duration') {
      return activeBucket.durationSec > 0
        ? formatDurationShort(activeBucket.durationSec)
        : '0m';
    }
    if (weeklyMetric === 'volume') {
      return formatVolume(activeBucket.volumeKg, unit);
    }
    return `${activeBucket.sets} sets`;
  }, [activeBucket, weeklyMetric, unit]);

  const activeWeekSublabel =
    selectedWeekIdx === 11
      ? 'this week'
      : selectedWeekIdx === 10
        ? 'last week'
        : `week of ${activeBucket?.label || ''}`;

  return (
    <div className={`px-4 pt-4 space-y-5 ${hasActiveWorkout ? 'pb-36' : 'pb-24'}`}>
      <header className="flex items-center justify-between pt-safe">
        <h1 className="text-2xl font-bold tracking-tight">History</h1>
        <button
          type="button"
          onClick={onStartTutorial}
          aria-label="Start Interactive Tutorial"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border pressable"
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

      {/* Interactive 12-Week Activity Bar Chart (Duration | Volume | Sets) */}
      <div
        className="rounded-2xl p-4 border space-y-3"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-baseline justify-between">
          <div className="flex items-baseline gap-1.5">
            <span className="text-lg font-bold tabular-nums">{activeWeekReadout}</span>
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {activeWeekSublabel}
            </span>
          </div>
          <span className="text-[11px] font-medium" style={{ color: 'var(--accent-primary)' }}>
            Last 3 months
          </span>
        </div>

        {/* 12 Interactive Vertical Bars */}
        <div className="space-y-1.5 pt-1">
          <div className="h-28 flex items-end gap-1.5">
            {weekBuckets.map((b, idx) => {
              const val = weekValues[idx];
              const pct = val > 0 ? Math.max(10, Math.round((val / maxWeekVal) * 100)) : 4;
              const isSelected = idx === selectedWeekIdx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedWeekIdx(idx)}
                  aria-label={`${b.label}: ${val}`}
                  className="flex-1 h-full flex items-end justify-center group"
                >
                  <div
                    className="w-full rounded-t-md transition-all duration-200"
                    style={{
                      height: `${pct}%`,
                      backgroundColor:
                        val === 0
                          ? 'var(--bg-input)'
                          : isSelected
                            ? 'var(--accent-primary)'
                            : 'var(--accent-fill)',
                      opacity: val === 0 ? 0.55 : isSelected ? 1 : 0.72,
                    }}
                  />
                </button>
              );
            })}
          </div>

          <div
            className="flex items-center justify-between text-[10px] tabular-nums"
            style={{ color: 'var(--text-tertiary)' }}
          >
            <span>{weekBuckets[0]?.label}</span>
            <span>{weekBuckets[4]?.label}</span>
            <span>{weekBuckets[8]?.label}</span>
            <span>{weekBuckets[11]?.label}</span>
          </div>
        </div>

        {/* Metric Switcher Pills + Totals Footer */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'duration', label: 'Duration' },
                { id: 'volume', label: 'Volume' },
                { id: 'sets', label: 'Sets' },
              ] as { id: WeeklyMetric; label: string }[]
            ).map((pill) => {
              const active = weeklyMetric === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setWeeklyMetric(pill.id)}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold pressable"
                  style={{
                    backgroundColor: active ? 'var(--accent-fill)' : 'var(--bg-input)',
                    color: active ? '#ffffff' : 'var(--text-secondary)',
                  }}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>

          {statsSummary && (
            <div className="text-[11px] tabular-nums" style={{ color: 'var(--text-tertiary)' }}>
              {statsSummary.totalWorkouts} total ·{' '}
              <span className="text-[#D97706] font-semibold">{statsSummary.totalPrs} PRs</span>
            </div>
          )}
        </div>
      </div>

      {/* Chronological Workout Feed */}
      {workouts.length === 0 ? (
        <div
          className="rounded-2xl p-8 text-center space-y-2.5 border"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          <Calendar className="w-8 h-8 mx-auto opacity-40" />
          <div className="text-sm font-semibold">No workouts logged yet</div>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Complete a workout or import a workout CSV in Settings to see your personal training history.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {workouts.map((w) => {
            const totalVol = w.totalVolumeKg ?? 0;
            const prCount = w.prCount ?? 0;
            const summaryItems = w.exerciseSummary || [];

            return (
              <div
                key={w.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectWorkout(w.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectWorkout(w.id);
                  }
                }}
                className="w-full text-left rounded-2xl p-4 border space-y-3 cursor-pointer active:opacity-90 transition-opacity"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold truncate">{w.title}</h3>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      {formatDateHeader(w.startTime)} · {formatTimeShort(w.startTime)}
                    </div>
                  </div>
                  {prCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D97706] bg-[#D97706]/15 px-2 py-0.5 rounded-full shrink-0">
                      <Trophy className="w-3 h-3" /> {prCount}
                    </span>
                  )}
                </div>

                {/* Clean Two-Column Metrics Strip */}
                <div className="flex items-center gap-6 text-xs tabular-nums">
                  <div>
                    <div className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
                      Time
                    </div>
                    <div className="font-semibold mt-0.5">
                      {formatDurationShort(w.durationSeconds)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
                      Volume
                    </div>
                    <div className="font-semibold mt-0.5">{formatVolume(totalVol, unit)}</div>
                  </div>
                  {prCount > 0 && (
                    <div>
                      <div className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
                        Records
                      </div>
                      <div className="font-semibold mt-0.5 text-[#D97706] inline-flex items-center gap-1">
                        <Trophy className="w-3 h-3" /> {prCount}
                      </div>
                    </div>
                  )}
                </div>

                {/* Top Exercises Preview with Circular White-Studio Thumbnails */}
                {summaryItems.length > 0 && (
                  <div
                    className="space-y-2 pt-2.5 border-t"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    {summaryItems.slice(0, 3).map((ex, idx) => {
                      const exObj = exerciseById.get(ex.exerciseId);
                      return (
                        <div
                          key={ex.exerciseId + idx}
                          onClick={(e) => {
                            if (onSelectExercise && exObj) {
                              e.stopPropagation();
                              onSelectExercise(exObj);
                            }
                          }}
                          className="flex items-center gap-3 text-xs rounded-lg py-0.5"
                        >
                          <ExerciseThumbnail
                            exerciseName={ex.exerciseName}
                            muscleGroup={ex.muscleGroup}
                            size="sm"
                          />
                          <span className="truncate font-medium">
                            {ex.setCount} {ex.setCount === 1 ? 'set' : 'sets'} {ex.exerciseName}
                          </span>
                        </div>
                      );
                    })}
                    {summaryItems.length > 3 && (
                      <div
                        className="text-xs text-center pt-0.5"
                        style={{ color: 'var(--text-tertiary)' }}
                      >
                        See {summaryItems.length - 3} more{' '}
                        {summaryItems.length - 3 === 1 ? 'exercise' : 'exercises'}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
