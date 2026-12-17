import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Trophy, Calendar } from 'lucide-react';
import { api } from '../api';
import { localDb } from '../localDb/store';
import { Exercise, ExerciseHistoryEntry, ExerciseStats, Settings } from '../types';
import { formatDateHeader, formatWeight, kgToDisplay } from '../utils';
import { ExerciseThumbnail } from './ExerciseThumbnail';
import { ExerciseAnimation, ExerciseHeroVideo } from './ExerciseAnimation';
import { useBackHandler } from '../hooks/useBackHandler';
import { SlidePage } from './MotionSheet';

interface ExerciseDetailModalProps {
  exercise: Exercise;
  settings: Settings;
  isClosing?: boolean;
  onClose: () => void;
}

type DetailTab = 'summary' | 'history' | 'howto';
type ChartMetric = 'heaviest' | '1rm' | 'volume';

const DETAIL_TABS: { id: DetailTab; label: string }[] = [
  { id: 'summary', label: 'Summary' },
  { id: 'history', label: 'History' },
  { id: 'howto', label: 'How to' },
];

interface UnifiedChartProps {
  points: { date: string; value: number }[];
  unit: string;
}

const UnifiedMetricChart: React.FC<UnifiedChartProps> = ({ points, unit }) => {
  if (points.length === 0) {
    return (
      <div
        className="h-36 rounded-xl border flex items-center justify-center text-xs"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-tertiary)',
        }}
      >
        Complete sets to unlock your progression curve
      </div>
    );
  }

  const w = 340;
  const h = 118;
  const padLeft = 40;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 24;
  const innerW = w - padLeft - padRight;
  const innerH = h - padTop - padBottom;

  const vals = points.map((p) => p.value);
  const minV = Math.min(...vals);
  const maxV = Math.max(...vals);
  const span = maxV - minV || Math.max(1, maxV * 0.1);

  const coords = points.map((p, i) => {
    const x = padLeft + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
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

  const midV = (minV + maxV) / 2;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-36 overflow-visible select-none">
      <defs>
        <linearGradient id="kiloMetricGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#DC5A24" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#DC5A24" stopOpacity="0.0" />
        </linearGradient>
      </defs>

      {/* Horizontal reference grid lines + Y axis labels */}
      {[
        { y: padTop, val: maxV },
        { y: padTop + innerH / 2, val: midV },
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
            strokeDasharray={idx === 1 ? '3 3' : undefined}
          />
          <text
            x={padLeft - 6}
            y={row.y + 3}
            textAnchor="end"
            fontSize="9.5"
            fill="var(--text-tertiary)"
          >
            {Math.round(row.val)} {unit}
          </text>
        </g>
      ))}

      {areaD && <path d={areaD} fill="url(#kiloMetricGrad)" />}
      <path
        d={pathD}
        fill="none"
        stroke="#DC5A24"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {coords.map((c, i) => (
        <circle
          key={i}
          cx={c.x}
          cy={c.y}
          r={i === coords.length - 1 ? 4 : 3}
          fill="#DC5A24"
          stroke="var(--bg-primary)"
          strokeWidth="1.5"
        />
      ))}

      {/* X axis start & end dates */}
      {coords.length >= 1 && (
        <>
          <text
            x={padLeft}
            y={h - 4}
            textAnchor="start"
            fontSize="9.5"
            fill="var(--text-tertiary)"
          >
            {new Date(coords[0].date).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
            })}
          </text>
          {coords.length > 1 && (
            <text
              x={w - padRight}
              y={h - 4}
              textAnchor="end"
              fontSize="9.5"
              fill="var(--text-tertiary)"
            >
              {new Date(coords[coords.length - 1].date).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
              })}
            </text>
          )}
        </>
      )}
    </svg>
  );
};

export const ExerciseDetailModal: React.FC<ExerciseDetailModalProps> = ({
  exercise,
  settings,
  isClosing = false,
  onClose,
}) => {
  useBackHandler(!isClosing, onClose);

  const [tab, setTab] = useState<DetailTab>('summary');
  const [metric, setMetric] = useState<ChartMetric>('heaviest');

  // 0ms synchronous local hydration — zero "Loading stats..." flicker!
  const [stats, setStats] = useState<ExerciseStats>(() => localDb.getExerciseStats(exercise.id));
  const [history, setHistory] = useState<ExerciseHistoryEntry[]>(() =>
    localDb.getExerciseHistory(exercise.id, 30)
  );

  useEffect(() => {
    setStats(localDb.getExerciseStats(exercise.id));
    setHistory(localDb.getExerciseHistory(exercise.id, 30));
    setTab('summary');

    let active = true;
    Promise.all([
      api.getExerciseStats(exercise.id).catch(() => null),
      api.getExerciseHistory(exercise.id, 30).catch(() => null),
    ]).then(([st, hist]) => {
      if (!active) return;
      if (st) setStats(st);
      if (hist) setHistory(hist);
    });
    return () => {
      active = false;
    };
  }, [exercise.id]);

  // Horizontal thumb-swipe between Summary <-> History <-> How to
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleContentTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('input[type="range"], [data-no-edge-swipe="true"]')) return;
    const x = e.touches[0].clientX;
    // Leave left 44px edge dedicated to SlidePage interactive back-pop
    if (x <= 44) return;
    swipeStartRef.current = { x, y: e.touches[0].clientY };
  };

  const handleContentTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.4) return;

    const idx = DETAIL_TABS.findIndex((t) => t.id === tab);
    if (dx < 0 && idx < DETAIL_TABS.length - 1) {
      setTab(DETAIL_TABS[idx + 1].id);
    } else if (dx > 0 && idx > 0) {
      setTab(DETAIL_TABS[idx - 1].id);
    }
  };

  const unit = settings.weightUnit;
  const rawPoints = stats?.historyPoints || [];

  const activeChartPoints = useMemo(() => {
    if (metric === 'heaviest') {
      return rawPoints
        .filter((p) => (p.heaviestWeightKg || 0) > 0)
        .map((p) => ({ date: p.date, value: kgToDisplay(p.heaviestWeightKg, unit) || 0 }));
    }
    if (metric === '1rm') {
      return rawPoints
        .filter((p) => (p.estimated1rmKg || 0) > 0)
        .map((p) => ({ date: p.date, value: kgToDisplay(p.estimated1rmKg, unit) || 0 }));
    }
    return rawPoints
      .filter((p) => (p.bestSetVolumeKg || 0) > 0)
      .map((p) => ({ date: p.date, value: kgToDisplay(p.bestSetVolumeKg, unit) || 0 }));
  }, [rawPoints, metric, unit]);

  const latestPoint =
    activeChartPoints.length > 0 ? activeChartPoints[activeChartPoints.length - 1] : null;
  const activeTabIdx = DETAIL_TABS.findIndex((t) => t.id === tab);

  return (
    <SlidePage isClosing={isClosing} onClose={onClose} zClass="z-[60]">
      {/* Crisp Minimal Header */}
      <div
        className="flex items-center gap-3 px-4 py-3 border-b pt-safe shrink-0"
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
        <h2 className="text-[15px] font-semibold truncate flex-1">{exercise.name}</h2>
      </div>

      {/* Animated Segmented Tabs (Summary | History | How to) */}
      <div
        className="relative grid grid-cols-3 border-b shrink-0"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        {DETAIL_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className="py-2.5 text-xs font-semibold transition-colors"
            style={{
              color: tab === t.id ? 'var(--accent-primary)' : 'var(--text-secondary)',
            }}
          >
            {t.label}
          </button>
        ))}
        {/* GPU-accelerated sliding indicator underline */}
        <div
          className="absolute bottom-0 left-0 h-[2.5px] w-1/3 transition-transform duration-200 ease-out"
          style={{
            backgroundColor: 'var(--accent-primary)',
            transform: `translate3d(${activeTabIdx * 100}%, 0, 0)`,
          }}
        />
      </div>

      {/* Scrollable Body (supports horizontal swipe between tabs) */}
      <div
        onTouchStart={handleContentTouchStart}
        onTouchEnd={handleContentTouchEnd}
        className="flex-1 min-h-0 overscroll-y-contain overflow-y-auto pb-12"
      >
        {tab === 'summary' ? (
          <div className="animate-tab-enter">
            {/* Full-Bleed Edge-to-Edge White Studio Hero Loop */}
            <ExerciseHeroVideo exercise={exercise} heightClass="h-56" />

            <div className="p-4 space-y-5">
              {/* Primary / Secondary Muscle Identity */}
              <div className="space-y-1">
                <h1 className="text-lg font-bold leading-snug">{exercise.name}</h1>
                <div className="text-xs space-y-0.5" style={{ color: 'var(--text-secondary)' }}>
                  <div>Primary: {exercise.muscleGroup}</div>
                  {exercise.secondaryMuscles && exercise.secondaryMuscles.length > 0 && (
                    <div>Secondary: {exercise.secondaryMuscles.join(', ')}</div>
                  )}
                  <div>Equipment: {exercise.equipment}</div>
                </div>
              </div>

              {/* Unified Interactive Progression Chart + 3 Metric Pills */}
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <div className="flex items-baseline gap-2">
                    <span className="text-base font-bold tabular-nums">
                      {latestPoint ? `${latestPoint.value} ${unit}` : `— ${unit}`}
                    </span>
                    {latestPoint && (
                      <span className="text-xs font-medium" style={{ color: 'var(--accent-primary)' }}>
                        {new Date(latestPoint.date).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px]" style={{ color: 'var(--text-tertiary)' }}>
                    {activeChartPoints.length > 0
                      ? `${activeChartPoints.length} session${activeChartPoints.length === 1 ? '' : 's'}`
                      : 'No data yet'}
                  </span>
                </div>

                <UnifiedMetricChart points={activeChartPoints} unit={unit} />

                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-0.5">
                  {(
                    [
                      { id: 'heaviest', label: 'Heaviest Weight' },
                      { id: '1rm', label: 'One Rep Max' },
                      { id: 'volume', label: 'Best Set Volume' },
                    ] as { id: ChartMetric; label: string }[]
                  ).map((pill) => {
                    const active = metric === pill.id;
                    return (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => setMetric(pill.id)}
                        className="px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 pressable"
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
              </div>

              {/* Personal Records right on Summary */}
              <div className="space-y-2.5 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center gap-1.5 text-sm font-bold">
                  <Trophy className="w-4 h-4 text-[#D97706]" />
                  <span>Personal Records</span>
                </div>
                <div
                  className="rounded-2xl border divide-y"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                >
                  {[
                    {
                      label: 'Heaviest Weight',
                      val: stats?.bestWeightKg
                        ? `${formatWeight(stats.bestWeightKg, unit)}${stats.bestWeightReps ? ` × ${stats.bestWeightReps}` : ''}`
                        : '—',
                    },
                    {
                      label: 'Best 1RM (Est.)',
                      val: stats?.best1rmKg ? formatWeight(stats.best1rmKg, unit) : '—',
                    },
                    {
                      label: 'Best Set Volume',
                      val: stats?.bestSetVolumeKg
                        ? formatWeight(stats.bestSetVolumeKg, unit)
                        : '—',
                    },
                    {
                      label: 'Lifetime Volume',
                      val:
                        stats && stats.totalVolumeKg > 0
                          ? formatWeight(stats.totalVolumeKg, unit)
                          : '—',
                    },
                  ].map((pr, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between px-4 py-3 text-xs"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <span style={{ color: 'var(--text-secondary)' }}>{pr.label}</span>
                      <span className="font-bold tabular-nums">{pr.val}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : tab === 'history' ? (
          <div className="p-4 animate-tab-enter">
            {history.length === 0 ? (
              <div className="py-14 text-center space-y-2">
                <Calendar className="w-8 h-8 mx-auto opacity-40" />
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                  No history logged for this exercise yet.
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
                      <div className="text-sm font-bold">{entry.workoutTitle}</div>
                      <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {formatDateHeader(entry.startTime)}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 py-0.5">
                      <ExerciseThumbnail
                        exerciseName={exercise.name}
                        muscleGroup={exercise.muscleGroup}
                        size="sm"
                      />
                      <span className="text-xs font-semibold">{exercise.name}</span>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <div
                        className="grid grid-cols-12 text-[10px] font-semibold uppercase tracking-wider pb-0.5"
                        style={{ color: 'var(--text-tertiary)' }}
                      >
                        <span className="col-span-2">SET</span>
                        <span className="col-span-7">WEIGHT &amp; REPS</span>
                        <span className="col-span-3 text-right">PR</span>
                      </div>
                      {entry.sets.map((s, i) => (
                        <div key={s.id || i} className="grid grid-cols-12 items-center tabular-nums">
                          <span
                            className="col-span-2 font-bold"
                            style={{
                              color:
                                s.setType === 'warmup'
                                  ? '#D97706'
                                  : s.setType === 'failure'
                                    ? '#EF4444'
                                    : s.setType === 'dropset'
                                      ? '#A855F7'
                                      : 'var(--text-secondary)',
                            }}
                          >
                            {s.setType === 'warmup'
                              ? 'W'
                              : s.setType === 'failure'
                                ? 'F'
                                : s.setType === 'dropset'
                                  ? 'D'
                                  : i + 1}
                          </span>
                          <span className="col-span-7 font-medium">
                            {s.weightKg != null
                              ? `${formatWeight(s.weightKg, unit)} × ${s.reps ?? 0}`
                              : s.reps != null
                                ? `${s.reps} reps`
                                : `${s.durationSeconds ?? 0}s`}
                            {s.rpe != null ? ` @${s.rpe}` : ''}
                          </span>
                          <span className="col-span-3 text-right">
                            {(s.isPrWeight || s.isPr1rm || s.isPrVolume) && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#D97706] bg-[#D97706]/15 px-1.5 py-0.5 rounded-full">
                                <Trophy className="w-2.5 h-2.5" /> PR
                              </span>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="animate-tab-enter">
            <ExerciseAnimation exercise={exercise} theme={settings.theme} />
          </div>
        )}
      </div>
    </SlidePage>
  );
};
