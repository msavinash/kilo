import React, { useEffect, useState } from 'react';
import { Play, Pause, ExternalLink, Activity, Image as ImageIcon, User } from 'lucide-react';
import { Exercise } from '../types';
import {
  MovementPattern,
  WgerMediaResult,
  fetchWgerExerciseMedia,
  getFormGuide,
  getMuscleWikiUrl,
  getYouTubeFormUrl,
} from '../services/exerciseMedia';

interface AnatomicalMuscleMapProps {
  primaryMuscle: string;
  secondaryMuscles?: string[];
}

/**
 * Crisp dual Front + Back anatomical muscle silhouette SVG highlighting
 * primary muscle in Calibrated Orange (#0A84FF) and secondary muscles in Cyan (#64D2FF).
 */
export const AnatomicalMuscleMap: React.FC<AnatomicalMuscleMapProps> = ({
  primaryMuscle,
  secondaryMuscles = [],
}) => {
  const prim = primaryMuscle.toLowerCase();
  const secs = secondaryMuscles.map((m) => m.toLowerCase());

  const fillFor = (muscle: string): string => {
    const m = muscle.toLowerCase();
    if (prim === m || (prim === 'full body' && ['chest', 'quadriceps', 'back', 'shoulders'].includes(m))) {
      return '#0A84FF';
    }
    if (secs.includes(m) || (prim === 'cardio' && ['quadriceps', 'calves'].includes(m))) {
      return '#64D2FF';
    }
    return '#2C2C2E';
  };

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-3 items-center justify-items-center py-1">
        {/* FRONT VIEW */}
        <div className="flex flex-col items-center gap-1">
          <svg viewBox="0 0 120 220" className="w-28 h-48" aria-label="Front muscle map">
            {/* Head & Neck */}
            <circle cx="60" cy="20" r="12" fill="#3A3A3C" />
            <rect x="54" y="31" width="12" height="9" rx="3" fill="#3A3A3C" />
            {/* Traps */}
            <path d="M44 41 L54 36 L66 36 L76 41 L70 46 L50 46 Z" fill={fillFor('Traps')} />
            {/* Shoulders */}
            <ellipse cx="37" cy="50" rx="9" ry="11" fill={fillFor('Shoulders')} />
            <ellipse cx="83" cy="50" rx="9" ry="11" fill={fillFor('Shoulders')} />
            {/* Chest */}
            <path d="M44 46 L59 46 L59 68 Q48 70 44 62 Z" fill={fillFor('Chest')} />
            <path d="M76 46 L61 46 L61 68 Q72 70 76 62 Z" fill={fillFor('Chest')} />
            {/* Biceps */}
            <rect x="28" y="60" width="11" height="26" rx="5" fill={fillFor('Biceps')} />
            <rect x="81" y="60" width="11" height="26" rx="5" fill={fillFor('Biceps')} />
            {/* Forearms */}
            <rect x="25" y="88" width="9" height="27" rx="4" fill={fillFor('Forearms')} />
            <rect x="86" y="88" width="9" height="27" rx="4" fill={fillFor('Forearms')} />
            {/* Abs */}
            <rect x="49" y="71" width="10" height="10" rx="2.5" fill={fillFor('Abs')} />
            <rect x="61" y="71" width="10" height="10" rx="2.5" fill={fillFor('Abs')} />
            <rect x="49" y="83" width="10" height="10" rx="2.5" fill={fillFor('Abs')} />
            <rect x="61" y="83" width="10" height="10" rx="2.5" fill={fillFor('Abs')} />
            <rect x="50" y="95" width="20" height="11" rx="3" fill={fillFor('Abs')} />
            {/* Pelvis */}
            <path d="M43 108 L77 108 L72 122 L48 122 Z" fill="#3A3A3C" />
            {/* Quadriceps */}
            <path d="M43 122 L58 122 L56 164 L45 164 Z" rx="6" fill={fillFor('Quadriceps')} />
            <path d="M62 122 L77 122 L75 164 L64 164 Z" rx="6" fill={fillFor('Quadriceps')} />
            {/* Calves (front/shins) */}
            <rect x="45" y="168" width="10" height="36" rx="5" fill={fillFor('Calves')} />
            <rect x="65" y="168" width="10" height="36" rx="5" fill={fillFor('Calves')} />
          </svg>
          <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            Front
          </span>
        </div>

        {/* BACK VIEW */}
        <div className="flex flex-col items-center gap-1">
          <svg viewBox="0 0 120 220" className="w-28 h-48" aria-label="Back muscle map">
            {/* Head & Neck */}
            <circle cx="60" cy="20" r="12" fill="#3A3A3C" />
            <rect x="54" y="31" width="12" height="9" rx="3" fill="#3A3A3C" />
            {/* Traps */}
            <path d="M44 41 L60 35 L76 41 L66 56 L54 56 Z" fill={fillFor('Traps')} />
            {/* Rear Delts / Shoulders */}
            <ellipse cx="37" cy="50" rx="9" ry="11" fill={fillFor('Shoulders')} />
            <ellipse cx="83" cy="50" rx="9" ry="11" fill={fillFor('Shoulders')} />
            {/* Back / Lats */}
            <path d="M43 52 L59 56 L59 96 L47 92 Z" fill={fillFor('Back')} />
            <path d="M77 52 L61 56 L61 96 L73 92 Z" fill={fillFor('Back')} />
            {/* Triceps */}
            <rect x="28" y="60" width="11" height="26" rx="5" fill={fillFor('Triceps')} />
            <rect x="81" y="60" width="11" height="26" rx="5" fill={fillFor('Triceps')} />
            {/* Forearms */}
            <rect x="25" y="88" width="9" height="27" rx="4" fill={fillFor('Forearms')} />
            <rect x="86" y="88" width="9" height="27" rx="4" fill={fillFor('Forearms')} />
            {/* Glutes */}
            <ellipse cx="52" cy="112" rx="11" ry="12" fill={fillFor('Glutes')} />
            <ellipse cx="68" cy="112" rx="11" ry="12" fill={fillFor('Glutes')} />
            {/* Hamstrings */}
            <rect x="44" y="126" width="13" height="38" rx="6" fill={fillFor('Hamstrings')} />
            <rect x="63" y="126" width="13" height="38" rx="6" fill={fillFor('Hamstrings')} />
            {/* Calves */}
            <ellipse cx="50" cy="184" rx="7" ry="18" fill={fillFor('Calves')} />
            <ellipse cx="70" cy="184" rx="7" ry="18" fill={fillFor('Calves')} />
          </svg>
          <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            Back
          </span>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-4 text-[11px]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0A84FF]" />
          <span style={{ color: 'var(--text-primary)' }}>Primary: {primaryMuscle}</span>
        </span>
        {secondaryMuscles.length > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#64D2FF]" />
            <span style={{ color: 'var(--text-secondary)' }}>
              {secondaryMuscles.slice(0, 2).join(', ')}
            </span>
          </span>
        )}
      </div>
    </div>
  );
};

interface BiomechanicalSvgProps {
  pattern: MovementPattern;
  paused: boolean;
}

const BiomechanicalSvg: React.FC<BiomechanicalSvgProps> = ({ pattern, paused }) => {
  const cls = paused ? 'ex-anim-paused' : '';

  return (
    <svg
      viewBox="0 0 280 170"
      className={`w-full h-44 select-none ${cls}`}
      role="img"
      aria-label={`${pattern} exercise demonstration`}
    >
      {/* Subtle Studio Grid Floor */}
      <line x1="20" y1="146" x2="260" y2="146" stroke="#2C2C2E" strokeWidth="2" strokeLinecap="round" />

      {pattern === 'bench_press' && (
        <g>
          {/* Bench */}
          <rect x="70" y="114" width="136" height="10" rx="4" fill="#3A3A3C" />
          <line x1="86" y1="124" x2="86" y2="146" stroke="#3A3A3C" strokeWidth="6" strokeLinecap="round" />
          <line x1="190" y1="124" x2="190" y2="146" stroke="#3A3A3C" strokeWidth="6" strokeLinecap="round" />
          {/* Lifter lying on bench */}
          <circle cx="90" cy="103" r="10" fill="#E5E5EA" />
          <line x1="102" y1="106" x2="164" y2="106" stroke="#E5E5EA" strokeWidth="11" strokeLinecap="round" />
          <line x1="164" y1="106" x2="195" y2="122" stroke="#8E8E93" strokeWidth="8" strokeLinecap="round" />
          <line x1="195" y1="122" x2="200" y2="144" stroke="#8E8E93" strokeWidth="8" strokeLinecap="round" />
          {/* Animated Arms + Barbell */}
          <g className="ex-anim-press">
            <line x1="126" y1="104" x2="126" y2="72" stroke="#0A84FF" strokeWidth="8" strokeLinecap="round" />
            <line x1="94" y1="70" x2="158" y2="70" stroke="#64D2FF" strokeWidth="4" strokeLinecap="round" />
            <rect x="117" y="54" width="18" height="32" rx="4" fill="#0A84FF" opacity="0.9" />
          </g>
        </g>
      )}

      {pattern === 'chest_fly' && (
        <g>
          {/* Bench top-down / front angle */}
          <rect x="122" y="56" width="36" height="84" rx="8" fill="#2C2C2E" />
          <circle cx="140" cy="48" r="12" fill="#E5E5EA" />
          <rect x="125" y="64" width="30" height="44" rx="10" fill="#E5E5EA" />
          {/* Left Arm Fly */}
          <g className="ex-anim-fly-l" style={{ transformOrigin: '126px 76px' }}>
            <line x1="126" y1="76" x2="72" y2="76" stroke="#0A84FF" strokeWidth="8" strokeLinecap="round" />
            <rect x="64" y="66" width="10" height="20" rx="3" fill="#64D2FF" />
          </g>
          {/* Right Arm Fly */}
          <g className="ex-anim-fly-r" style={{ transformOrigin: '154px 76px' }}>
            <line x1="154" y1="76" x2="208" y2="76" stroke="#0A84FF" strokeWidth="8" strokeLinecap="round" />
            <rect x="206" y="66" width="10" height="20" rx="3" fill="#64D2FF" />
          </g>
        </g>
      )}

      {pattern === 'overhead_press' && (
        <g>
          {/* Legs & Torso */}
          <line x1="132" y1="102" x2="126" y2="144" stroke="#8E8E93" strokeWidth="9" strokeLinecap="round" />
          <line x1="148" y1="102" x2="154" y2="144" stroke="#8E8E93" strokeWidth="9" strokeLinecap="round" />
          <line x1="140" y1="56" x2="140" y2="102" stroke="#E5E5EA" strokeWidth="12" strokeLinecap="round" />
          <circle cx="140" cy="40" r="11" fill="#E5E5EA" />
          {/* Animated Press */}
          <g className="ex-anim-press">
            <line x1="114" y1="62" x2="114" y2="48" stroke="#0A84FF" strokeWidth="7" strokeLinecap="round" />
            <line x1="166" y1="62" x2="166" y2="48" stroke="#0A84FF" strokeWidth="7" strokeLinecap="round" />
            <line x1="90" y1="48" x2="190" y2="48" stroke="#64D2FF" strokeWidth="4" strokeLinecap="round" />
            <rect x="86" y="38" width="10" height="20" rx="3" fill="#0A84FF" />
            <rect x="184" y="38" width="10" height="20" rx="3" fill="#0A84FF" />
          </g>
        </g>
      )}

      {pattern === 'squat' && (
        <g>
          {/* Feet anchored */}
          <line x1="126" y1="144" x2="142" y2="144" stroke="#8E8E93" strokeWidth="6" strokeLinecap="round" />
          {/* Animated Squatting Body */}
          <g className="ex-anim-squat">
            <circle cx="144" cy="36" r="11" fill="#E5E5EA" />
            <line x1="140" y1="50" x2="134" y2="92" stroke="#E5E5EA" strokeWidth="12" strokeLinecap="round" />
            <line x1="134" y1="92" x2="150" y2="118" stroke="#0A84FF" strokeWidth="10" strokeLinecap="round" />
            <line x1="150" y1="118" x2="134" y2="142" stroke="#0A84FF" strokeWidth="9" strokeLinecap="round" />
            {/* Barbell on shoulders */}
            <circle cx="136" cy="52" r="14" fill="none" stroke="#0A84FF" strokeWidth="5" />
            <circle cx="136" cy="52" r="4" fill="#64D2FF" />
          </g>
        </g>
      )}

      {pattern === 'deadlift' && (
        <g>
          {/* Legs */}
          <line x1="130" y1="144" x2="134" y2="96" stroke="#8E8E93" strokeWidth="10" strokeLinecap="round" />
          {/* Hinged Torso + Barbell */}
          <g className="ex-anim-hinge" style={{ transformOrigin: '134px 96px' }}>
            <line x1="134" y1="96" x2="134" y2="48" stroke="#E5E5EA" strokeWidth="12" strokeLinecap="round" />
            <circle cx="134" cy="34" r="11" fill="#E5E5EA" />
            <line x1="138" y1="56" x2="152" y2="104" stroke="#0A84FF" strokeWidth="7" strokeLinecap="round" />
            <circle cx="152" cy="110" r="16" fill="none" stroke="#0A84FF" strokeWidth="5" />
            <circle cx="152" cy="110" r="4" fill="#64D2FF" />
          </g>
        </g>
      )}

      {pattern === 'vertical_pull' && (
        <g>
          {/* Pull-up bar */}
          <line x1="76" y1="26" x2="204" y2="26" stroke="#636366" strokeWidth="5" strokeLinecap="round" />
          <line x1="84" y1="26" x2="84" y2="146" stroke="#2C2C2E" strokeWidth="4" />
          <line x1="196" y1="26" x2="196" y2="146" stroke="#2C2C2E" strokeWidth="4" />
          {/* Lifter pulling up */}
          <g className="ex-anim-pull">
            <line x1="112" y1="28" x2="124" y2="56" stroke="#0A84FF" strokeWidth="7" strokeLinecap="round" />
            <line x1="168" y1="28" x2="156" y2="56" stroke="#0A84FF" strokeWidth="7" strokeLinecap="round" />
            <circle cx="140" cy="44" r="11" fill="#E5E5EA" />
            <line x1="140" y1="56" x2="140" y2="96" stroke="#E5E5EA" strokeWidth="12" strokeLinecap="round" />
            <line x1="134" y1="96" x2="132" y2="128" stroke="#8E8E93" strokeWidth="8" strokeLinecap="round" />
            <line x1="146" y1="96" x2="148" y2="128" stroke="#8E8E93" strokeWidth="8" strokeLinecap="round" />
          </g>
        </g>
      )}

      {pattern === 'horizontal_row' && (
        <g>
          {/* Cable pulley column */}
          <rect x="220" y="34" width="12" height="112" rx="4" fill="#3A3A3C" />
          {/* Seated lifter */}
          <rect x="74" y="120" width="90" height="8" rx="4" fill="#3A3A3C" />
          <line x1="100" y1="114" x2="156" y2="114" stroke="#8E8E93" strokeWidth="9" strokeLinecap="round" />
          <line x1="100" y1="64" x2="100" y2="112" stroke="#E5E5EA" strokeWidth="12" strokeLinecap="round" />
          <circle cx="100" cy="48" r="11" fill="#E5E5EA" />
          {/* Cable & Rowing Arm */}
          <line x1="160" y1="84" x2="220" y2="84" stroke="#64D2FF" strokeWidth="2.5" strokeDasharray="4 3" />
          <g className="ex-anim-row">
            <line x1="104" y1="74" x2="158" y2="84" stroke="#0A84FF" strokeWidth="8" strokeLinecap="round" />
            <rect x="156" y="76" width="8" height="16" rx="3" fill="#64D2FF" />
          </g>
        </g>
      )}

      {pattern === 'bicep_curl' && (
        <g>
          {/* Standing figure */}
          <line x1="130" y1="104" x2="126" y2="144" stroke="#8E8E93" strokeWidth="9" strokeLinecap="round" />
          <line x1="144" y1="104" x2="148" y2="144" stroke="#8E8E93" strokeWidth="9" strokeLinecap="round" />
          <line x1="136" y1="54" x2="136" y2="102" stroke="#E5E5EA" strokeWidth="12" strokeLinecap="round" />
          <circle cx="136" cy="38" r="11" fill="#E5E5EA" />
          {/* Upper arm pinned */}
          <line x1="138" y1="60" x2="142" y2="90" stroke="#E5E5EA" strokeWidth="8" strokeLinecap="round" />
          {/* Forearm curling */}
          <g className="ex-anim-curl" style={{ transformOrigin: '142px 90px' }}>
            <line x1="142" y1="90" x2="174" y2="90" stroke="#0A84FF" strokeWidth="8" strokeLinecap="round" />
            <circle cx="176" cy="90" r="8" fill="#64D2FF" />
          </g>
        </g>
      )}

      {pattern === 'tricep_extension' && (
        <g>
          {/* Cable stack */}
          <rect x="200" y="24" width="14" height="122" rx="4" fill="#3A3A3C" />
          <line x1="144" y1="76" x2="200" y2="34" stroke="#64D2FF" strokeWidth="2" strokeDasharray="4 3" />
          {/* Lifter */}
          <line x1="118" y1="104" x2="114" y2="144" stroke="#8E8E93" strokeWidth="9" strokeLinecap="round" />
          <line x1="130" y1="104" x2="134" y2="144" stroke="#8E8E93" strokeWidth="9" strokeLinecap="round" />
          <line x1="124" y1="54" x2="124" y2="102" stroke="#E5E5EA" strokeWidth="12" strokeLinecap="round" />
          <circle cx="124" cy="38" r="11" fill="#E5E5EA" />
          {/* Upper arm pinned */}
          <line x1="128" y1="60" x2="134" y2="86" stroke="#E5E5EA" strokeWidth="8" strokeLinecap="round" />
          {/* Forearm pushing down */}
          <g className="ex-anim-tricep" style={{ transformOrigin: '134px 86px' }}>
            <line x1="134" y1="86" x2="164" y2="108" stroke="#0A84FF" strokeWidth="8" strokeLinecap="round" />
            <circle cx="166" cy="110" r="6" fill="#64D2FF" />
          </g>
        </g>
      )}

      {pattern === 'lateral_raise' && (
        <g>
          {/* Standing front view */}
          <line x1="132" y1="102" x2="128" y2="144" stroke="#8E8E93" strokeWidth="9" strokeLinecap="round" />
          <line x1="148" y1="102" x2="152" y2="144" stroke="#8E8E93" strokeWidth="9" strokeLinecap="round" />
          <line x1="140" y1="54" x2="140" y2="102" stroke="#E5E5EA" strokeWidth="14" strokeLinecap="round" />
          <circle cx="140" cy="38" r="11" fill="#E5E5EA" />
          {/* Left arm */}
          <g className="ex-anim-raise-l" style={{ transformOrigin: '128px 60px' }}>
            <line x1="128" y1="60" x2="124" y2="102" stroke="#0A84FF" strokeWidth="7" strokeLinecap="round" />
            <rect x="118" y="98" width="12" height="7" rx="3" fill="#64D2FF" />
          </g>
          {/* Right arm */}
          <g className="ex-anim-raise-r" style={{ transformOrigin: '152px 60px' }}>
            <line x1="152" y1="60" x2="156" y2="102" stroke="#0A84FF" strokeWidth="7" strokeLinecap="round" />
            <rect x="150" y="98" width="12" height="7" rx="3" fill="#64D2FF" />
          </g>
        </g>
      )}

      {pattern === 'lunge' && (
        <g>
          <g className="ex-anim-lunge">
            <circle cx="136" cy="38" r="11" fill="#E5E5EA" />
            <line x1="136" y1="52" x2="136" y2="94" stroke="#E5E5EA" strokeWidth="12" strokeLinecap="round" />
            {/* Front leg */}
            <line x1="136" y1="94" x2="168" y2="112" stroke="#0A84FF" strokeWidth="9" strokeLinecap="round" />
            <line x1="168" y1="112" x2="168" y2="142" stroke="#0A84FF" strokeWidth="9" strokeLinecap="round" />
            {/* Back leg */}
            <line x1="136" y1="94" x2="108" y2="122" stroke="#8E8E93" strokeWidth="9" strokeLinecap="round" />
            <line x1="108" y1="122" x2="88" y2="138" stroke="#8E8E93" strokeWidth="8" strokeLinecap="round" />
            {/* Dumbbells */}
            <rect x="128" y="92" width="16" height="8" rx="3" fill="#64D2FF" />
          </g>
        </g>
      )}

      {pattern === 'leg_isolation' && (
        <g>
          {/* Machine seat */}
          <rect x="92" y="102" width="52" height="10" rx="4" fill="#3A3A3C" />
          <line x1="100" y1="62" x2="96" y2="104" stroke="#3A3A3C" strokeWidth="8" strokeLinecap="round" />
          {/* Seated figure */}
          <circle cx="110" cy="48" r="10" fill="#E5E5EA" />
          <line x1="110" y1="60" x2="112" y2="96" stroke="#E5E5EA" strokeWidth="11" strokeLinecap="round" />
          <line x1="112" y1="96" x2="146" y2="96" stroke="#E5E5EA" strokeWidth="10" strokeLinecap="round" />
          {/* Extending lower leg */}
          <g className="ex-anim-kick" style={{ transformOrigin: '146px 96px' }}>
            <line x1="146" y1="96" x2="146" y2="136" stroke="#0A84FF" strokeWidth="9" strokeLinecap="round" />
            <circle cx="152" cy="130" r="6" fill="#64D2FF" />
          </g>
        </g>
      )}

      {pattern === 'core' && (
        <g>
          {/* Mat */}
          <rect x="64" y="138" width="152" height="6" rx="3" fill="#3A3A3C" />
          {/* Bent legs */}
          <line x1="148" y1="130" x2="176" y2="104" stroke="#8E8E93" strokeWidth="9" strokeLinecap="round" />
          <line x1="176" y1="104" x2="196" y2="134" stroke="#8E8E93" strokeWidth="9" strokeLinecap="round" />
          {/* Crunching torso */}
          <g className="ex-anim-crunch" style={{ transformOrigin: '146px 130px' }}>
            <line x1="146" y1="130" x2="96" y2="126" stroke="#0A84FF" strokeWidth="12" strokeLinecap="round" />
            <circle cx="84" cy="122" r="10" fill="#E5E5EA" />
          </g>
        </g>
      )}

      {pattern === 'cardio' && (
        <g>
          {/* Torso leaning forward */}
          <circle cx="146" cy="40" r="11" fill="#E5E5EA" />
          <line x1="142" y1="54" x2="134" y2="98" stroke="#E5E5EA" strokeWidth="12" strokeLinecap="round" />
          {/* Striding legs */}
          <g className="ex-anim-run-l" style={{ transformOrigin: '134px 98px' }}>
            <line x1="134" y1="98" x2="134" y2="142" stroke="#0A84FF" strokeWidth="9" strokeLinecap="round" />
          </g>
          <g className="ex-anim-run-r" style={{ transformOrigin: '134px 98px' }}>
            <line x1="134" y1="98" x2="134" y2="142" stroke="#64D2FF" strokeWidth="9" strokeLinecap="round" />
          </g>
          {/* Speed lines */}
          <line x1="56" y1="74" x2="92" y2="74" stroke="#0A84FF" strokeWidth="2.5" strokeLinecap="round" opacity="0.5" />
          <line x1="44" y1="92" x2="86" y2="92" stroke="#64D2FF" strokeWidth="2.5" strokeLinecap="round" opacity="0.4" />
        </g>
      )}
    </svg>
  );
};

interface ExerciseAnimationProps {
  exercise: Exercise;
  compact?: boolean;
}

export const ExerciseAnimation: React.FC<ExerciseAnimationProps> = ({
  exercise,
  compact = false,
}) => {
  const guide = getFormGuide(exercise);
  const [paused, setPaused] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [viewMode, setViewMode] = useState<'animation' | 'muscles' | 'wger'>('animation');
  const [wgerMedia, setWgerMedia] = useState<WgerMediaResult | null>(null);

  // Sync tempo phase label with 2.4s animation loop (1.2s per half-cycle)
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setPhaseIdx((p) => (p === 0 ? 1 : 0));
    }, 1200);
    return () => window.clearInterval(id);
  }, [paused]);

  // Lazily fetch free open-source Wger photos when online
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

  if (compact) {
    return (
      <div
        className="rounded-2xl border overflow-hidden relative"
        style={{ backgroundColor: '#0E0E10', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between px-3 pt-2.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#0A84FF]">
            {guide.patternLabel} · {phaseIdx === 0 ? guide.phaseA : guide.phaseB}
          </span>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Play animation' : 'Pause animation'}
            className="p-1.5 rounded-lg bg-white/10 text-white"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
        </div>
        <BiomechanicalSvg pattern={guide.pattern} paused={paused} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Mode Switcher Pills */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setViewMode('animation')}
          className="flex-1 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
          style={{
            backgroundColor: viewMode === 'animation' ? '#0A84FF' : 'var(--bg-card)',
            color: viewMode === 'animation' ? '#ffffff' : 'var(--text-secondary)',
          }}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Animation</span>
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

      {/* Stage Card */}
      <div
        className="rounded-2xl border p-3.5 space-y-3"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        {viewMode === 'animation' && (
          <>
            <div
              className="rounded-xl overflow-hidden border"
              style={{ backgroundColor: '#0E0E10', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between px-3 pt-2.5">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-[#0A84FF]">{guide.patternLabel}</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#0A84FF]/15 text-[#64D2FF]">
                    {paused ? 'Paused' : phaseIdx === 0 ? guide.phaseA : guide.phaseB}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  aria-label={paused ? 'Play animation' : 'Pause animation'}
                  className="px-2.5 py-1 rounded-lg bg-white/10 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                >
                  {paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                  <span>{paused ? 'Play' : 'Pause'}</span>
                </button>
              </div>
              <BiomechanicalSvg pattern={guide.pattern} paused={paused} />
            </div>

            {/* Compact Anatomical Muscle Map right below animation */}
            <div className="pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="text-xs font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>
                Target Muscles
              </div>
              <AnatomicalMuscleMap
                primaryMuscle={exercise.muscleGroup}
                secondaryMuscles={exercise.secondaryMuscles}
              />
            </div>
          </>
        )}

        {viewMode === 'muscles' && (
          <AnatomicalMuscleMap
            primaryMuscle={exercise.muscleGroup}
            secondaryMuscles={exercise.secondaryMuscles}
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

      {/* Step-by-Step Form Instructions */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="text-xs font-bold uppercase tracking-wider text-[#0A84FF]">
          Form Guide
        </div>
        <ol className="space-y-2.5 text-xs leading-relaxed">
          <li className="flex gap-2.5">
            <span className="w-5 h-5 rounded-full bg-[#0A84FF]/15 text-[#0A84FF] font-bold flex items-center justify-center shrink-0 text-[11px]">
              1
            </span>
            <div>
              <strong style={{ color: 'var(--text-primary)' }}>Setup: </strong>
              <span style={{ color: 'var(--text-secondary)' }}>{guide.setup}</span>
            </div>
          </li>
          <li className="flex gap-2.5">
            <span className="w-5 h-5 rounded-full bg-[#0A84FF]/15 text-[#0A84FF] font-bold flex items-center justify-center shrink-0 text-[11px]">
              2
            </span>
            <div>
              <strong style={{ color: 'var(--text-primary)' }}>Execution: </strong>
              <span style={{ color: 'var(--text-secondary)' }}>{guide.execution}</span>
            </div>
          </li>
          <li className="flex gap-2.5">
            <span className="w-5 h-5 rounded-full bg-[#0A84FF]/15 text-[#0A84FF] font-bold flex items-center justify-center shrink-0 text-[11px]">
              3
            </span>
            <div>
              <strong style={{ color: 'var(--text-primary)' }}>Breathing &amp; Cue: </strong>
              <span style={{ color: 'var(--text-secondary)' }}>{guide.breathingCue}</span>
            </div>
          </li>
        </ol>

        {/* External Reference Links */}
        <div className="grid grid-cols-2 gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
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
