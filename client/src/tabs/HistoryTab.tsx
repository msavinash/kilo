import React from 'react';
import { Clock, Trophy, Dumbbell, Calendar, HelpCircle } from 'lucide-react';
import { Settings, StatsSummary, WorkoutSummaryItem } from '../types';
import {
  formatDateHeader,
  formatDurationShort,
  formatTimeShort,
  formatVolume,
} from '../utils';

interface HistoryTabProps {
  workouts: WorkoutSummaryItem[];
  statsSummary: StatsSummary | null;
  settings: Settings;
  hasActiveWorkout: boolean;
  onSelectWorkout: (workoutId: string) => void;
  onStartTutorial: () => void;
}

export const HistoryTab: React.FC<HistoryTabProps> = ({
  workouts,
  statsSummary,
  settings,
  hasActiveWorkout,
  onSelectWorkout,
  onStartTutorial,
}) => {
  const unit = settings.weightUnit;

  return (
    <div className={`px-4 pt-4 space-y-5 ${hasActiveWorkout ? 'pb-36' : 'pb-24'}`}>
      <header className="flex items-center justify-between pt-safe">
        <h1 className="text-2xl font-bold tracking-tight">History</h1>
        <button
          type="button"
          onClick={onStartTutorial}
          aria-label="Start Interactive Tutorial"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--accent-blue)',
          }}
        >
          <HelpCircle className="w-4 h-4" />
          <span>Tutorial</span>
        </button>
      </header>

      {/* Personal Stats Strip */}
      {statsSummary && (
        <div
          className="grid grid-cols-3 gap-2 rounded-2xl p-3.5 border text-center"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Workouts
            </div>
            <div className="text-base font-bold tabular-nums mt-0.5">
              {statsSummary.totalWorkouts}
            </div>
          </div>
          <div>
            <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Total PRs
            </div>
            <div className="text-base font-bold tabular-nums mt-0.5 text-[#FF9F0A]">
              {statsSummary.totalPrs}
            </div>
          </div>
          <div>
            <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Total Volume
            </div>
            <div className="text-base font-bold tabular-nums mt-0.5">
              {formatVolume(statsSummary.totalVolumeKg, unit)}
            </div>
          </div>
        </div>
      )}

      {/* Chronological Feed */}
      {workouts.length === 0 ? (
        <div
          className="rounded-2xl p-8 text-center space-y-2.5 border"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          <Calendar className="w-8 h-8 mx-auto opacity-40" />
          <div className="text-sm font-semibold">No workouts logged yet</div>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Complete a workout or import your workout CSV in Settings to see your personal training history.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {workouts.map((w) => {
            const totalVol = w.totalVolumeKg ?? 0;
            const prCount = w.prCount ?? 0;
            const summaryItems =
              w.exerciseSummary ||
              (w.exercises || []).map((ex) => ({
                exerciseId: ex.exerciseId,
                exerciseName: ex.exerciseName || ex.exerciseId,
                setCount: ex.sets.length,
              }));

            return (
              <button
                key={w.id}
                type="button"
                onClick={() => onSelectWorkout(w.id)}
                className="w-full text-left rounded-2xl p-4 border space-y-3 transition-colors"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-bold truncate">{w.title}</h3>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      {formatDateHeader(w.startTime)} · {formatTimeShort(w.startTime)}
                    </div>
                  </div>
                  {prCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#FF9F0A] bg-[#FF9F0A]/15 px-2 py-0.5 rounded-full shrink-0">
                      <Trophy className="w-3 h-3" /> {prCount} PR
                    </span>
                  )}
                </div>

                {/* Metrics Row */}
                <div className="flex items-center gap-4 text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {formatDurationShort(w.durationSeconds)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Dumbbell className="w-3.5 h-3.5" />
                    {formatVolume(totalVol, unit)}
                  </span>
                </div>

                {/* Top Exercises Preview */}
                {summaryItems.length > 0 && (
                  <div className="space-y-1 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    {summaryItems.slice(0, 4).map((ex, idx) => (
                      <div key={ex.exerciseId + idx} className="flex items-center justify-between text-xs">
                        <span className="truncate pr-2 font-medium">
                          {ex.setCount} × {ex.exerciseName}
                        </span>
                      </div>
                    ))}
                    {summaryItems.length > 4 && (
                      <div className="text-[11px]" style={{ color: 'var(--text-tertiary)' }}>
                        +{summaryItems.length - 4} more exercises
                      </div>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
