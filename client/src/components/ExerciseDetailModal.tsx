import React, { useEffect, useState } from 'react';
import { ChevronLeft, Trophy, TrendingUp, Calendar } from 'lucide-react';
import { api } from '../api';
import { Exercise, ExerciseHistoryEntry, ExerciseStats, Settings } from '../types';
import { formatDateHeader, formatWeight, kgToDisplay } from '../utils';
import { ExerciseThumbnail } from './ExerciseThumbnail';
import { ExerciseAnimation } from './ExerciseAnimation';
import { useBackHandler } from '../hooks/useBackHandler';

interface ExerciseDetailModalProps {
  exercise: Exercise;
  settings: Settings;
  onClose: () => void;
}

type DetailTab = 'howto' | 'summary' | 'history' | 'prs';

interface LineChartProps {
  title: string;
  unit: string;
  points: { date: string; value: number }[];
  color?: string;
}

const MiniLineChart: React.FC<LineChartProps> = ({ title, unit, points, color = '#FF5A1F' }) => {
  if (points.length === 0) {
    return (
      <div
        className="rounded-2xl p-4 border"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="text-xs font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>
          {title}
        </div>
        <div className="h-28 flex items-center justify-center text-xs" style={{ color: 'var(--text-tertiary)' }}>
          Log sets to see your progress chart
        </div>
      </div>
    );
  }

  const width = 320;
  const height = 110;
  const padX = 12;
  const padY = 14;

  const values = points.map((p) => p.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const range = maxVal - minVal || 1;

  const coords = points.map((p, i) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (i / (points.length - 1)) * (width - padX * 2);
    const y = height - padY - ((p.value - minVal) / range) * (height - padY * 2);
    return { x, y, ...p };
  });

  const pathD = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaD = `${pathD} L ${coords[coords.length - 1].x.toFixed(1)} ${height} L ${coords[0].x.toFixed(1)} ${height} Z`;

  const latest = points[points.length - 1];

  return (
    <div
      className="rounded-2xl p-4 border space-y-2"
      style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
    >
      <div className="flex items-baseline justify-between">
        <div className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
          {title}
        </div>
        <div className="text-sm font-bold tabular-nums" style={{ color }}>
          {Math.round(latest.value * 10) / 10} {unit}
        </div>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-28 overflow-visible">
        <defs>
          <linearGradient id={`grad-${title.replace(/\s+/g, '')}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0.0" />
          </linearGradient>
        </defs>
        {points.length > 1 && (
          <path d={areaD} fill={`url(#grad-${title.replace(/\s+/g, '')})`} />
        )}
        <path d={pathD} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {coords.map((c, i) => (
          <circle key={i} cx={c.x} cy={c.y} r="3.5" fill={color} />
        ))}
      </svg>
      <div className="flex justify-between text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
        <span>{new Date(points[0].date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
        <span>
          {new Date(points[points.length - 1].date).toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
          })}
        </span>
      </div>
    </div>
  );
};

export const ExerciseDetailModal: React.FC<ExerciseDetailModalProps> = ({
  exercise,
  settings,
  onClose,
}) => {
  useBackHandler(true, onClose);
  const [tab, setTab] = useState<DetailTab>('howto');
  const [stats, setStats] = useState<ExerciseStats | null>(null);
  const [history, setHistory] = useState<ExerciseHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      api.getExerciseStats(exercise.id).catch(() => null),
      api.getExerciseHistory(exercise.id, 30).catch(() => []),
    ]).then(([st, hist]) => {
      if (!active) return;
      setStats(st);
      setHistory(hist);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [exercise.id]);

  const unit = settings.weightUnit;
  const chartPoints = stats?.historyPoints || [];

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col max-w-md mx-auto"
      style={{ backgroundColor: 'var(--bg-primary)' }}
    >
      {/* Header */}
      <div
        className="flex items-center gap-3 px-4 py-3 border-b pt-safe shrink-0"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <button type="button" onClick={onClose} className="p-1 -ml-1 text-[#FF5A1F]">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <ExerciseThumbnail
          exerciseName={exercise.name}
          muscleGroup={exercise.muscleGroup}
          size="sm"
        />
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold truncate">{exercise.name}</h2>
          <div className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
            {exercise.muscleGroup} · {exercise.equipment}
          </div>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div
        className="grid grid-cols-4 border-b shrink-0"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        {(
          [
            { id: 'howto', label: 'How To' },
            { id: 'summary', label: 'Summary' },
            { id: 'history', label: 'History' },
            { id: 'prs', label: 'PRs' },
          ] as { id: DetailTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className="py-2.5 text-xs font-semibold border-b-2 transition-colors"
            style={{
              borderColor: tab === t.id ? 'var(--accent-primary)' : 'transparent',
              color: tab === t.id ? 'var(--accent-primary)' : 'var(--text-secondary)',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 pb-10">
        {tab === 'howto' ? (
          <ExerciseAnimation exercise={exercise} theme={settings.theme} />
        ) : loading ? (
          <div className="py-12 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
            Loading stats...
          </div>
        ) : tab === 'summary' ? (
          <>
            <ExerciseAnimation exercise={exercise} theme={settings.theme} compact />
            <MiniLineChart
              title="Heaviest Weight"
              unit={unit}
              color="#FF5A1F"
              points={chartPoints
                .filter((p) => (p.heaviestWeightKg || 0) > 0)
                .map((p) => ({ date: p.date, value: kgToDisplay(p.heaviestWeightKg, unit) || 0 }))}
            />
            <MiniLineChart
              title="Estimated 1RM (Epley)"
              unit={unit}
              color="#30D158"
              points={chartPoints
                .filter((p) => (p.estimated1rmKg || 0) > 0)
                .map((p) => ({ date: p.date, value: kgToDisplay(p.estimated1rmKg, unit) || 0 }))}
            />
            <MiniLineChart
              title="Best Set Volume"
              unit={unit}
              color="#FF9F0A"
              points={chartPoints
                .filter((p) => (p.bestSetVolumeKg || 0) > 0)
                .map((p) => ({ date: p.date, value: kgToDisplay(p.bestSetVolumeKg, unit) || 0 }))}
            />
          </>
        ) : tab === 'history' ? (
          history.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Calendar className="w-8 h-8 mx-auto opacity-40" />
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                No history recorded for this exercise yet.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {history.map((entry) => (
                <div
                  key={entry.workoutId}
                  className="rounded-2xl p-4 border space-y-2.5"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                >
                  <div>
                    <div className="text-sm font-semibold">{entry.workoutTitle}</div>
                    <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {formatDateHeader(entry.startTime)}
                    </div>
                  </div>
                  {entry.notes && (
                    <div className="text-xs italic" style={{ color: 'var(--text-secondary)' }}>
                      {entry.notes}
                    </div>
                  )}
                  <div className="space-y-1.5">
                    {entry.sets.map((s, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs tabular-nums">
                        <span className="font-semibold w-8" style={{ color: 'var(--text-secondary)' }}>
                          {s.setType === 'warmup'
                            ? 'W'
                            : s.setType === 'failure'
                              ? 'F'
                              : s.setType === 'dropset'
                                ? 'D'
                                : idx + 1}
                        </span>
                        <span className="flex-1 font-medium">
                          {s.weightKg !== null ? `${formatWeight(s.weightKg, unit)} × ` : ''}
                          {s.reps !== null ? `${s.reps} reps` : s.durationSeconds ? `${s.durationSeconds}s` : '-'}
                          {s.rpe ? ` @ RPE ${s.rpe}` : ''}
                        </span>
                        {(s.isPrWeight || s.isPr1rm || s.isPrVolume) && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#FF9F0A] bg-[#FF9F0A]/15 px-1.5 py-0.5 rounded">
                            <Trophy className="w-3 h-3" /> PR
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="space-y-3">
            <div
              className="rounded-2xl p-4 border space-y-3"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Trophy className="w-4 h-4 text-[#FF9F0A]" />
                <span>Personal Records</span>
              </div>
              <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="py-2.5 flex items-center justify-between text-sm">
                  <span style={{ color: 'var(--text-secondary)' }}>Heaviest Weight</span>
                  <span className="font-bold tabular-nums text-[#FF5A1F]">
                    {stats?.bestWeightKg ? formatWeight(stats.bestWeightKg, unit) : '—'}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between text-sm">
                  <span style={{ color: 'var(--text-secondary)' }}>Best Estimated 1RM</span>
                  <span className="font-bold tabular-nums text-[#30D158]">
                    {stats?.best1rmKg ? formatWeight(stats.best1rmKg, unit) : '—'}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between text-sm">
                  <span style={{ color: 'var(--text-secondary)' }}>Best Set Volume</span>
                  <span className="font-bold tabular-nums text-[#FF9F0A]">
                    {stats?.bestSetVolumeKg ? formatWeight(stats.bestSetVolumeKg, unit) : '—'}
                  </span>
                </div>
              </div>
            </div>

            <div
              className="rounded-2xl p-4 border flex items-center justify-between"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                <TrendingUp className="w-4 h-4 text-[#FF5A1F]" />
                <span>All-Time Logged</span>
              </div>
              <div className="text-xs font-semibold tabular-nums">
                {stats?.totalSessions || 0} sessions · {stats?.totalSets || 0} sets
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
