import React, { useEffect, useMemo, useRef, useState } from 'react';
import Model, { IExerciseData, Muscle } from 'react-body-highlighter';
import {
  Play,
  Pause,
  ExternalLink,
  Video,
  User,
  Gauge,
  AlertTriangle,
  Bone,
  BookOpen,
} from 'lucide-react';
import { Exercise } from '../types';
import { getBiomechanicsForExercise } from '../services/biomechanicsData';
import {
  getMuscleWikiUrl,
  getVerifiedExerciseMedia,
  getYouTubeFormUrl,
} from '../services/exerciseMedia';

const MUSCLE_TO_SLUGS: Record<string, Muscle[]> = {
  chest: ['chest'],
  back: ['upper-back', 'lower-back'],
  shoulders: ['front-deltoids', 'back-deltoids'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  quadriceps: ['quadriceps'],
  hamstrings: ['hamstring'],
  glutes: ['gluteal'],
  calves: ['calves'],
  abs: ['abs', 'obliques'],
  forearms: ['forearm'],
  traps: ['trapezius'],
  'full body': ['chest', 'upper-back', 'quadriceps', 'gluteal', 'abs'],
  cardio: ['quadriceps', 'hamstring', 'calves'],
};

function mapMuscleGroupToSlugs(group: string): Muscle[] {
  return MUSCLE_TO_SLUGS[group.trim().toLowerCase()] || [];
}

interface AnatomicalMuscleMapProps {
  primaryMuscle: string;
  secondaryMuscles?: string[];
  theme?: 'dark' | 'light';
}

/**
 * Real anatomical Front (anterior) + Back (posterior) human muscle highlighter
 * powered by react-body-highlighter (MIT).
 * Primary muscles glow Calibrated Orange (#0A84FF, freq 2); secondary muscles glow Cyan (#64D2FF, freq 1).
 */
export const AnatomicalMuscleMap: React.FC<AnatomicalMuscleMapProps> = ({
  primaryMuscle,
  secondaryMuscles = [],
  theme = 'dark',
}) => {
  const modelData = useMemo<IExerciseData[]>(() => {
    const primarySlugs = mapMuscleGroupToSlugs(primaryMuscle);
    const secondarySlugs = Array.from(
      new Set(
        secondaryMuscles
          .flatMap((m) => mapMuscleGroupToSlugs(m))
          .filter((slug) => !primarySlugs.includes(slug))
      )
    );

    const items: IExerciseData[] = [];
    if (secondarySlugs.length > 0) {
      items.push({ name: 'Secondary', muscles: secondarySlugs, frequency: 1 });
    }
    if (primarySlugs.length > 0) {
      items.push({ name: primaryMuscle, muscles: primarySlugs, frequency: 2 });
    }
    return items;
  }, [primaryMuscle, secondaryMuscles]);

  const bodyColor = theme === 'light' ? '#D1D5DB' : '#2C2C2E';
  const highlightedColors = ['#64D2FF', '#0A84FF'];

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-2 items-center justify-items-center py-1">
        <div className="flex flex-col items-center gap-1 w-full">
          <Model
            type="anterior"
            data={modelData}
            bodyColor={bodyColor}
            highlightedColors={highlightedColors}
            style={{ width: '100%', maxWidth: '140px' }}
            svgStyle={{ width: '100%', height: 'auto' }}
          />
          <span
            className="text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--text-secondary)' }}
          >
            Front
          </span>
        </div>

        <div className="flex flex-col items-center gap-1 w-full">
          <Model
            type="posterior"
            data={modelData}
            bodyColor={bodyColor}
            highlightedColors={highlightedColors}
            style={{ width: '100%', maxWidth: '140px' }}
            svgStyle={{ width: '100%', height: 'auto' }}
          />
          <span
            className="text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--text-secondary)' }}
          >
            Back
          </span>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center flex-wrap gap-3 text-[11px]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0A84FF]" />
          <span style={{ color: 'var(--text-primary)' }}>Primary: {primaryMuscle}</span>
        </span>
        {secondaryMuscles.length > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#64D2FF]" />
            <span style={{ color: 'var(--text-secondary)' }}>
              Secondary: {secondaryMuscles.slice(0, 3).join(', ')}
            </span>
          </span>
        )}
      </div>
    </div>
  );
};

type PhaseKey = 'eccentric' | 'stretchPeak' | 'concentric';

interface ExerciseAnimationProps {
  exercise: Exercise;
  theme?: 'dark' | 'light';
  compact?: boolean;
}

export const ExerciseAnimation: React.FC<ExerciseAnimationProps> = ({
  exercise,
  theme = 'dark',
  compact = false,
}) => {
  const biomech = useMemo(() => getBiomechanicsForExercise(exercise), [exercise]);
  const media = useMemo(() => getVerifiedExerciseMedia(exercise), [exercise]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(true);
  const [slowMo, setSlowMo] = useState(false);
  const [duration, setDuration] = useState(3.0);
  const [currentTime, setCurrentTime] = useState(0);
  const [videoError, setVideoError] = useState(false);
  const [viewMode, setViewMode] = useState<'video' | 'muscles'>('video');

  // Reset player state on exercise change
  useEffect(() => {
    setPlaying(true);
    setSlowMo(false);
    setCurrentTime(0);
    setVideoError(false);
    const v = videoRef.current;
    if (v) {
      v.load();
      v.playbackRate = 1;
      v.currentTime = 0;
      v.play().catch(() => {
        // Autoplay might be blocked in rare environments
      });
    }
  }, [exercise.id, biomech.videoUrl]);

  // Sync playbackRate when slowMo toggles
  useEffect(() => {
    const v = videoRef.current;
    if (v) {
      v.playbackRate = slowMo ? 0.5 : 1;
    }
  }, [slowMo]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  };

  const seekToFraction = (fraction: number, pauseAfter = true) => {
    const v = videoRef.current;
    if (!v) return;
    const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : duration;
    const nextTime = Math.max(0, Math.min(dur, dur * fraction));
    v.currentTime = nextTime;
    setCurrentTime(nextTime);
    if (pauseAfter) {
      v.pause();
      setPlaying(false);
    }
  };

  const handleScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    const v = videoRef.current;
    if (v && Number.isFinite(val)) {
      v.currentTime = val;
      setCurrentTime(val);
    }
  };

  const activePhase: PhaseKey = useMemo(() => {
    const frac = duration > 0 ? currentTime / duration : 0;
    if (frac < 0.38) return 'eccentric';
    if (frac < 0.62) return 'stretchPeak';
    return 'concentric';
  }, [currentTime, duration]);

  const activePhaseCue =
    activePhase === 'eccentric'
      ? biomech.phases.eccentric
      : activePhase === 'stretchPeak'
        ? biomech.phases.isometric
        : biomech.phases.concentric;

  const renderVideoStage = (heightClass: string) => (
    <div
      className={`relative w-full ${heightClass} rounded-xl overflow-hidden bg-white border border-slate-200/90 shadow-xs flex items-center justify-center`}
    >
      {videoError ? (
        <img
          src={biomech.posterUrl}
          alt={exercise.name}
          className="w-full h-full object-contain bg-white p-2"
        />
      ) : (
        <video
          ref={videoRef}
          src={biomech.videoUrl}
          poster={biomech.posterUrl}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            if (Number.isFinite(v.duration) && v.duration > 0) {
              setDuration(v.duration);
            }
            v.playbackRate = slowMo ? 0.5 : 1;
          }}
          onTimeUpdate={(e) => {
            setCurrentTime(e.currentTarget.currentTime);
          }}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={() => setVideoError(true)}
          className="w-full h-full object-contain bg-white p-2"
        />
      )}

      {/* Top-left Phase Indicator */}
      <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-white/92 backdrop-blur-md border border-slate-200/90 shadow-xs text-[11px] font-semibold text-slate-800 inline-flex items-center gap-1.5 pointer-events-none">
        <span className="w-1.5 h-1.5 rounded-full bg-[#0A84FF]" />
        <span>
          {activePhase === 'eccentric'
            ? 'Eccentric'
            : activePhase === 'stretchPeak'
              ? 'Stretch / Peak'
              : 'Concentric'}
        </span>
      </div>

      {/* Top-right Play / Pause */}
      {!videoError && (
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? 'Pause video' : 'Play video'}
          className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-white/92 hover:bg-slate-100/95 backdrop-blur-md border border-slate-200/90 shadow-xs text-slate-800 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
        >
          {playing ? (
            <Pause className="w-3 h-3 text-[#0A84FF]" />
          ) : (
            <Play className="w-3 h-3 text-[#0A84FF]" />
          )}
          <span>{playing ? 'Pause' : 'Play'}</span>
        </button>
      )}
    </div>
  );

  if (compact) {
    return (
      <div
        className="rounded-2xl border p-3 space-y-2"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        {renderVideoStage('h-48')}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Mode Switcher Pills */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setViewMode('video')}
          className="flex-1 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
          style={{
            backgroundColor: viewMode === 'video' ? '#0A84FF' : 'var(--bg-card)',
            color: viewMode === 'video' ? '#ffffff' : 'var(--text-secondary)',
          }}
        >
          <Video className="w-3.5 h-3.5" />
          <span>Motion Video</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('muscles')}
          className="flex-1 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
          style={{
            backgroundColor: viewMode === 'muscles' ? '#0A84FF' : 'var(--bg-card)',
            color: viewMode === 'muscles' ? '#ffffff' : 'var(--text-secondary)',
          }}
        >
          <User className="w-3.5 h-3.5" />
          <span>Muscle Map</span>
        </button>
      </div>

      {/* Main Stage Card */}
      <div
        className="rounded-2xl border p-3.5 space-y-3"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        {viewMode === 'video' ? (
          <>
            {renderVideoStage('h-64')}

            {/* Interactive Scrub Bar */}
            <div className="space-y-2">
              <input
                type="range"
                min={0}
                max={duration || 3.0}
                step={0.02}
                value={Math.min(currentTime, duration || 3.0)}
                onChange={handleScrub}
                aria-label="Scrub movement timeline"
                className="w-full h-1.5 rounded-lg accent-[#0A84FF] cursor-pointer"
              />

              {/* Phase Inspection Pills + Slow-Mo Toggle */}
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1 flex-wrap">
                  {(
                    [
                      { key: 'eccentric', label: 'Eccentric', frac: biomech.phaseTimestamps.eccentric },
                      { key: 'stretchPeak', label: 'Stretch / Peak', frac: biomech.phaseTimestamps.stretchPeak },
                      { key: 'concentric', label: 'Concentric', frac: biomech.phaseTimestamps.concentric },
                    ] as const
                  ).map((p) => {
                    const isActive = activePhase === p.key;
                    return (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() => seekToFraction(p.frac, true)}
                        className="px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors"
                        style={{
                          backgroundColor: isActive ? '#0A84FF' : 'var(--bg-input)',
                          color: isActive ? '#ffffff' : 'var(--text-secondary)',
                        }}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setSlowMo((s) => !s)}
                  aria-label="Toggle slow motion speed"
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                  style={{
                    backgroundColor: slowMo ? 'rgba(10, 132, 255, 0.2)' : 'var(--bg-input)',
                    color: slowMo ? '#0A84FF' : 'var(--text-primary)',
                  }}
                >
                  <Gauge className="w-3.5 h-3.5 text-[#0A84FF]" />
                  <span>{slowMo ? '0.5x' : '1x'}</span>
                </button>
              </div>

              {/* Active Phase Biomechanical Cue */}
              <div
                className="rounded-xl px-3 py-2 text-xs leading-relaxed"
                style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
              >
                <span className="font-semibold text-[#0A84FF]">
                  {activePhase === 'eccentric'
                    ? 'Eccentric: '
                    : activePhase === 'stretchPeak'
                      ? 'Stretch / Peak: '
                      : 'Concentric: '}
                </span>
                {activePhaseCue}
              </div>
            </div>
          </>
        ) : (
          <AnatomicalMuscleMap
            primaryMuscle={exercise.muscleGroup}
            secondaryMuscles={exercise.secondaryMuscles}
            theme={theme}
          />
        )}
      </div>

      {/* Joint & Muscle Biomechanics Card */}
      <div
        className="rounded-2xl border p-4 space-y-4"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        {/* Pattern Metadata Header */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#0A84FF] inline-flex items-center gap-1.5">
              <Bone className="w-3.5 h-3.5" />
              <span>Joint &amp; Muscle Biomechanics</span>
            </div>
            <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {biomech.title} · {biomech.planeOfMotion} · {biomech.chainType}
            </div>
          </div>
        </div>

        {/* Joint Articulations */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            Joint Articulations
          </div>
          <div className="space-y-2">
            {biomech.joints.map((j, idx) => (
              <div
                key={idx}
                className="rounded-xl px-3 py-2.5 space-y-0.5"
                style={{ backgroundColor: 'var(--bg-elevated)' }}
              >
                <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {j.joint}{' '}
                  <span className="font-normal text-[#64D2FF]">· {j.movement}</span>
                </div>
                <div className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                  {j.rangeCue}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Muscle Roles */}
        <div className="space-y-2 pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            Muscle Roles
          </div>
          <div className="space-y-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold w-16 shrink-0" style={{ color: 'var(--text-secondary)' }}>
                Agonist
              </span>
              {biomech.muscles.agonist.map((m) => (
                <span
                  key={m}
                  className="px-2 py-0.5 rounded-md font-semibold text-white bg-[#0A84FF]"
                >
                  {m}
                </span>
              ))}
            </div>
            {biomech.muscles.synergist.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold w-16 shrink-0" style={{ color: 'var(--text-secondary)' }}>
                  Synergist
                </span>
                {biomech.muscles.synergist.map((m) => (
                  <span
                    key={m}
                    className="px-2 py-0.5 rounded-md font-semibold bg-[#64D2FF]/15 text-[#64D2FF]"
                  >
                    {m}
                  </span>
                ))}
              </div>
            )}
            {biomech.muscles.stabilizer.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold w-16 shrink-0" style={{ color: 'var(--text-secondary)' }}>
                  Stabilizer
                </span>
                {biomech.muscles.stabilizer.map((m) => (
                  <span
                    key={m}
                    className="px-2 py-0.5 rounded-md font-medium"
                    style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-secondary)' }}
                  >
                    {m}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Avoid (Common Faults) */}
        <div className="space-y-2 pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#FF9F0A] inline-flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Avoid (Common Faults)</span>
          </div>
          <ul className="space-y-1.5 text-xs leading-relaxed">
            {biomech.commonFaults.map((fault, i) => (
              <li key={i} className="flex items-start gap-2" style={{ color: 'var(--text-secondary)' }}>
                <span className="text-[#FF9F0A] font-bold">•</span>
                <span>{fault}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Source Attribution Pill */}
        <div className="pt-2 border-t flex items-center gap-1.5 text-[10px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-tertiary)' }}>
          <BookOpen className="w-3 h-3 shrink-0" />
          <span>Sources: {biomech.sources.join(' · ')}</span>
        </div>
      </div>

      {/* Anatomical Muscle Map Card (visible right below in Video mode too) */}
      {viewMode === 'video' && (
        <div
          className="rounded-2xl border p-4 space-y-2"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="text-xs font-bold uppercase tracking-wider text-[#0A84FF]">
            Anatomical Muscle Map
          </div>
          <AnatomicalMuscleMap
            primaryMuscle={exercise.muscleGroup}
            secondaryMuscles={exercise.secondaryMuscles}
            theme={theme}
          />
        </div>
      )}

      {/* Exercise-Specific Step-by-Step Instructions + External Links */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="text-xs font-bold uppercase tracking-wider text-[#0A84FF]">
          Step-by-Step Instructions
        </div>
        <ol className="space-y-2.5 text-xs leading-relaxed">
          {media.instructions.map((stepText, idx) => (
            <li key={idx} className="flex gap-2.5">
              <span className="w-5 h-5 rounded-full bg-[#0A84FF]/15 text-[#0A84FF] font-bold flex items-center justify-center shrink-0 text-[11px]">
                {idx + 1}
              </span>
              <span style={{ color: 'var(--text-secondary)' }}>{stepText}</span>
            </li>
          ))}
        </ol>

        <div
          className="grid grid-cols-2 gap-2 pt-2 border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <a
            href={getMuscleWikiUrl(exercise)}
            target="_blank"
            rel="noreferrer"
            className="py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 text-[#0A84FF]"
            style={{ backgroundColor: 'rgba(10, 132, 255, 0.14)' }}
          >
            <span>MuscleWiki</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href={getYouTubeFormUrl(exercise)}
            target="_blank"
            rel="noreferrer"
            className="py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
            style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
          >
            <span>YouTube Form</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
};
