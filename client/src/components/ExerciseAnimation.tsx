import React, { useEffect, useMemo, useState } from 'react';
import Model, { IExerciseData, Muscle } from 'react-body-highlighter';
import { Play, Pause, ExternalLink, Activity, Image as ImageIcon, User, Gauge } from 'lucide-react';
import { Exercise } from '../types';
import {
  WgerMediaResult,
  fetchWgerExerciseMedia,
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
  const media = useMemo(() => getVerifiedExerciseMedia(exercise), [exercise]);
  const [playing, setPlaying] = useState(true);
  const [slowMo, setSlowMo] = useState(false);
  const [frameIdx, setFrameIdx] = useState(0);
  const [loadedFrames, setLoadedFrames] = useState<Record<number, boolean>>({});
  const [imgError, setImgError] = useState(false);
  const [viewMode, setViewMode] = useState<'demo' | 'muscles' | 'wger'>('demo');
  const [wgerMedia, setWgerMedia] = useState<WgerMediaResult | null>(null);

  // Reset frame state when exercise changes
  useEffect(() => {
    setFrameIdx(0);
    setLoadedFrames({});
    setImgError(false);
    setPlaying(true);
  }, [exercise.id]);

  // Animate between Start (0.jpg) and Peak Contraction (1.jpg)
  useEffect(() => {
    if (!playing || media.frames.length < 2) return;
    const intervalMs = slowMo ? 1700 : 950;
    const id = window.setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % media.frames.length);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [playing, slowMo, media.frames.length]);

  // Lazily fetch Wger community photos when online
  useEffect(() => {
    if (compact) return;
    let active = true;
    fetchWgerExerciseMedia(exercise.name).then((res) => {
      if (active && res) setWgerMedia(res);
    });
    return () => {
      active = false;
    };
  }, [exercise.name, compact]);

  const hasPhotos = media.frames.length > 0 && !imgError;

  const renderDemoViewport = (heightClass: string) => {
    if (!hasPhotos) {
      return (
        <div
          className="rounded-xl p-4 border"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <AnatomicalMuscleMap
            primaryMuscle={exercise.muscleGroup}
            secondaryMuscles={exercise.secondaryMuscles}
            theme={theme}
          />
        </div>
      );
    }

    return (
      <div
        className={`relative w-full ${heightClass} rounded-xl overflow-hidden bg-[#111114] border`}
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        {/* Loading shimmer skeleton */}
        {!loadedFrames[frameIdx] && (
          <div className="absolute inset-0 animate-pulse bg-[#1C1C1E]" />
        )}

        {/* Stacked frames for instant zero-flicker crossfade */}
        {media.frames.map((src, idx) => (
          <img
            key={src}
            src={src}
            alt={`${exercise.name} — ${idx === 0 ? 'Start Position' : 'Peak Contraction'}`}
            onLoad={() => setLoadedFrames((prev) => ({ ...prev, [idx]: true }))}
            onError={() => {
              if (idx === 0) setImgError(true);
            }}
            className="absolute inset-0 w-full h-full object-contain transition-opacity duration-300"
            style={{ opacity: frameIdx === idx ? 1 : 0 }}
          />
        ))}

        {/* Top-left phase badge */}
        <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-sm text-[11px] font-semibold text-white">
          {frameIdx === 0 ? 'Start Position' : 'Peak Contraction'}
        </div>

        {/* Top-right Play/Pause button */}
        {media.frames.length > 1 && (
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? 'Pause animation' : 'Play animation'}
            className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-sm text-white text-[11px] font-semibold inline-flex items-center gap-1"
          >
            {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{playing ? 'Pause' : 'Play'}</span>
          </button>
        )}
      </div>
    );
  };

  if (compact) {
    return (
      <div
        className="rounded-2xl border p-3 space-y-2"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        {renderDemoViewport('h-44')}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Mode Switcher Pills */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setViewMode('demo')}
          className="flex-1 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
          style={{
            backgroundColor: viewMode === 'demo' ? '#0A84FF' : 'var(--bg-card)',
            color: viewMode === 'demo' ? '#ffffff' : 'var(--text-secondary)',
          }}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Demo</span>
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
        {wgerMedia && wgerMedia.images.length > 0 && (
          <button
            type="button"
            onClick={() => setViewMode('wger')}
            className="flex-1 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            style={{
              backgroundColor: viewMode === 'wger' ? '#0A84FF' : 'var(--bg-card)',
              color: viewMode === 'wger' ? '#ffffff' : 'var(--text-secondary)',
            }}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Wger Photos</span>
          </button>
        )}
      </div>

      {/* Main Stage Card */}
      <div
        className="rounded-2xl border p-3.5 space-y-3"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        {viewMode === 'demo' && (
          <>
            {renderDemoViewport('h-56')}

            {/* Frame & Speed Controls */}
            {hasPhotos && media.frames.length > 1 && (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPlaying(false);
                      setFrameIdx(0);
                    }}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors"
                    style={{
                      backgroundColor: frameIdx === 0 ? '#0A84FF' : 'var(--bg-input)',
                      color: frameIdx === 0 ? '#ffffff' : 'var(--text-secondary)',
                    }}
                  >
                    Start
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPlaying(false);
                      setFrameIdx(1);
                    }}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors"
                    style={{
                      backgroundColor: frameIdx === 1 ? '#0A84FF' : 'var(--bg-input)',
                      color: frameIdx === 1 ? '#ffffff' : 'var(--text-secondary)',
                    }}
                  >
                    End
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setSlowMo((s) => !s)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1"
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                >
                  <Gauge className="w-3.5 h-3.5 text-[#0A84FF]" />
                  <span>{slowMo ? '0.5x' : '1x'}</span>
                </button>
              </div>
            )}

            {/* Real Anatomical Muscle Map directly below Demo */}
            <div className="pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <div
                className="text-xs font-semibold mb-2"
                style={{ color: 'var(--text-secondary)' }}
              >
                Target Muscles
              </div>
              <AnatomicalMuscleMap
                primaryMuscle={exercise.muscleGroup}
                secondaryMuscles={exercise.secondaryMuscles}
                theme={theme}
              />
            </div>
          </>
        )}

        {viewMode === 'muscles' && (
          <AnatomicalMuscleMap
            primaryMuscle={exercise.muscleGroup}
            secondaryMuscles={exercise.secondaryMuscles}
            theme={theme}
          />
        )}

        {viewMode === 'wger' && wgerMedia && (
          <div className="space-y-2.5">
            <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Community photos via open-source Wger ({wgerMedia.matchedName})
            </div>
            <div className="grid grid-cols-2 gap-2">
              {wgerMedia.images.map((src, i) => (
                <img
                  key={i}
                  src={src}
                  alt={`${exercise.name} photo ${i + 1}`}
                  className="w-full h-36 object-contain rounded-xl bg-white p-1.5"
                  loading="lazy"
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Exercise-Specific Step-by-Step Instructions */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="text-xs font-bold uppercase tracking-wider text-[#0A84FF]">
          Instructions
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

        {/* External Reference Links */}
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
