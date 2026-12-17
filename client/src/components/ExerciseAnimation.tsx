import React, { useEffect, useMemo, useRef, useState } from 'react';
import Model, { IExerciseData, Muscle } from 'react-body-highlighter';
import {
  Play,
  Pause,
  ExternalLink,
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
 * Primary muscles glow Anodized Burnt Terracotta (#C84B16); secondary muscles glow Warm Amber (#D97706).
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

  const bodyColor = theme === 'light' ? '#D1D5DB' : '#2A2E39';
  const highlightedColors = ['#D97706', '#C84B16'];

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-2 items-center justify-items-center py-1">
        <div className="flex flex-col items-center gap-1 w-full">
          <Model
            type="anterior"
            data={modelData}
            bodyColor={bodyColor}
            highlightedColors={highlightedColors}
            style={{ width: '100%', maxWidth: '132px' }}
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
            style={{ width: '100%', maxWidth: '132px' }}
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

      <div className="flex items-center justify-center flex-wrap gap-3 text-[11px]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#C84B16]" />
          <span style={{ color: 'var(--text-primary)' }}>Primary: {primaryMuscle}</span>
        </span>
        {secondaryMuscles.length > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" />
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

interface ExerciseHeroVideoProps {
  exercise: Exercise;
  showPhaseControls?: boolean;
  heightClass?: string;
}

/**
 * Full-bleed edge-to-edge white-studio ExerciseDB vector motion player.
 * Used at the top of ExerciseDetailModal (Summary & How-To) for zero-clutter visual clarity.
 */
export const ExerciseHeroVideo: React.FC<ExerciseHeroVideoProps> = ({
  exercise,
  showPhaseControls = false,
  heightClass = 'h-56',
}) => {
  const biomech = useMemo(() => getBiomechanicsForExercise(exercise), [exercise]);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(true);
  const [slowMo, setSlowMo] = useState(false);
  const [duration, setDuration] = useState(3.0);
  const [currentTime, setCurrentTime] = useState(0);
  const [videoError, setVideoError] = useState(false);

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
      v.play().catch(() => {});
    }
  }, [exercise.id, biomech.videoUrl]);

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

  const seekToFraction = (fraction: number) => {
    const v = videoRef.current;
    if (!v) return;
    const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : duration;
    const nextTime = Math.max(0, Math.min(dur, dur * fraction));
    v.currentTime = nextTime;
    setCurrentTime(nextTime);
    v.pause();
    setPlaying(false);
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

  return (
    <div>
      {/* Crisp Full-Bleed White Studio Stage */}
      <div className={`relative w-full ${heightClass} bg-white flex items-center justify-center overflow-hidden select-none`}>
        {videoError ? (
          <img
            src={biomech.posterUrl}
            alt={exercise.name}
            className="w-full h-full object-contain bg-white py-2 px-4"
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
            onClick={togglePlay}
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
            className="w-full h-full object-contain bg-white py-2 px-4 cursor-pointer"
          />
        )}

        {/* Minimal Floating Studio Controls (Top-Right) */}
        {!videoError && (
          <div className="absolute top-3 right-3 flex items-center gap-1.5">
            {showPhaseControls && (
              <button
                type="button"
                onClick={() => setSlowMo((s) => !s)}
                aria-label="Toggle slow motion"
                className="h-7 px-2 rounded-full bg-slate-900/10 hover:bg-slate-900/18 backdrop-blur-sm text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 transition-colors"
              >
                <Gauge className="w-3 h-3" />
                <span>{slowMo ? '0.5×' : '1×'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? 'Pause video' : 'Play video'}
              className="w-7 h-7 rounded-full bg-slate-900/12 hover:bg-slate-900/20 backdrop-blur-sm text-slate-700 flex items-center justify-center transition-colors"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
            </button>
          </div>
        )}
      </div>

      {/* Optional Biomechanics Phase Scrubber Strip (on How-To tab) */}
      {showPhaseControls && (
        <div
          className="px-4 py-3 border-b space-y-2.5"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          data-no-edge-swipe="true"
        >
          <input
            type="range"
            min={0}
            max={duration || 3.0}
            step={0.02}
            value={Math.min(currentTime, duration || 3.0)}
            onChange={handleScrub}
            aria-label="Scrub movement timeline"
            className="w-full h-1.5 rounded-lg accent-[#C2410C] cursor-pointer"
          />

          <div className="flex items-center gap-1.5 flex-wrap">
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
                  onClick={() => seekToFraction(p.frac)}
                  className="px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors"
                  style={{
                    backgroundColor: isActive ? 'var(--accent-fill)' : 'var(--bg-input)',
                    color: isActive ? '#ffffff' : 'var(--text-secondary)',
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div
            className="rounded-xl px-3 py-2 text-xs leading-relaxed"
            style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
          >
            <span className="font-semibold" style={{ color: 'var(--accent-primary)' }}>
              {activePhase === 'eccentric'
                ? 'Eccentric: '
                : activePhase === 'stretchPeak'
                  ? 'Stretch / Peak: '
                  : 'Concentric: '}
            </span>
            {activePhaseCue}
          </div>
        </div>
      )}
    </div>
  );
};

interface ExerciseAnimationProps {
  exercise: Exercise;
  theme?: 'dark' | 'light';
  compact?: boolean;
}

/**
 * Full Form Guide, Anatomical Muscle Map & Researched Biomechanics section
 * rendered on the "How to" tab of ExerciseDetailModal.
 */
export const ExerciseAnimation: React.FC<ExerciseAnimationProps> = ({
  exercise,
  theme = 'dark',
  compact = false,
}) => {
  const biomech = useMemo(() => getBiomechanicsForExercise(exercise), [exercise]);
  const media = useMemo(() => getVerifiedExerciseMedia(exercise), [exercise]);

  if (compact) {
    return <ExerciseHeroVideo exercise={exercise} heightClass="h-52" />;
  }

  return (
    <div className="space-y-4">
      <ExerciseHeroVideo exercise={exercise} showPhaseControls heightClass="h-56" />

      <div className="px-4 space-y-4">
        {/* Step-by-Step Form Instructions (Clean numbered list right below video) */}
        <div className="space-y-3">
          <h3 className="text-base font-bold">{exercise.name}</h3>
          <ol className="space-y-3 text-[13px] leading-relaxed">
            {media.instructions.map((stepText, idx) => (
              <li key={idx} className="flex gap-3">
                <span
                  className="font-bold tabular-nums shrink-0 w-4"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {idx + 1}.
                </span>
                <span style={{ color: 'var(--text-secondary)' }}>{stepText}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Anatomical Muscle Map Card */}
        <div
          className="rounded-2xl border p-4 space-y-2"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          <div
            className="text-xs font-bold uppercase tracking-wider"
            style={{ color: 'var(--accent-primary)' }}
          >
            Target Muscle Anatomy
          </div>
          <AnatomicalMuscleMap
            primaryMuscle={exercise.muscleGroup}
            secondaryMuscles={exercise.secondaryMuscles}
            theme={theme}
          />
        </div>

        {/* Joint & Muscle Biomechanics Card */}
        <div
          className="rounded-2xl border p-4 space-y-4"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <div
              className="text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5"
              style={{ color: 'var(--accent-primary)' }}
            >
              <Bone className="w-3.5 h-3.5" />
              <span>Joint &amp; Muscle Biomechanics</span>
            </div>
            <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {biomech.title} · {biomech.planeOfMotion} · {biomech.chainType}
            </div>
          </div>

          {/* Joint Articulations */}
          <div className="space-y-2">
            <div
              className="text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--text-secondary)' }}
            >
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
                    <span className="font-normal text-[#D97706]">· {j.movement}</span>
                  </div>
                  <div className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                    {j.rangeCue}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Muscle Roles */}
          <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <div
              className="text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--text-secondary)' }}
            >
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
                    className="px-2 py-0.5 rounded-md font-semibold text-white"
                    style={{ backgroundColor: 'var(--accent-fill)' }}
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
                      className="px-2 py-0.5 rounded-md font-semibold bg-[#D97706]/15 text-[#D97706]"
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

          {/* Common Faults */}
          <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#D97706] inline-flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Avoid (Common Faults)</span>
            </div>
            <ul className="space-y-1.5 text-xs leading-relaxed">
              {biomech.commonFaults.map((fault, i) => (
                <li key={i} className="flex items-start gap-2" style={{ color: 'var(--text-secondary)' }}>
                  <span className="text-[#D97706] font-bold">•</span>
                  <span>{fault}</span>
                </li>
              ))}
            </ul>
          </div>

          <div
            className="pt-2 border-t flex items-center justify-between gap-2 text-[10px]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-tertiary)' }}
          >
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="w-3 h-3 shrink-0" />
              <span>Sources: {biomech.sources.join(' · ')}</span>
            </span>
          </div>

          {/* External Form Video References */}
          <div
            className="grid grid-cols-2 gap-2 pt-2 border-t"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <a
              href={getMuscleWikiUrl(exercise)}
              target="_blank"
              rel="noreferrer"
              className="py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
              style={{ backgroundColor: 'var(--accent-tint)', color: 'var(--accent-primary)' }}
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
    </div>
  );
};
