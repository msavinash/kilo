import { DistanceUnit, ExerciseType, WeightUnit } from './types';

export const KG_TO_LBS = 2.2046226218;
export const KM_TO_MILES = 0.6213711922;

export function kgToDisplay(kg: number | null | undefined, unit: WeightUnit): number | null {
  if (kg === null || kg === undefined || Number.isNaN(kg)) return null;
  if (unit === 'lbs') {
    return Math.round(kg * KG_TO_LBS * 10) / 10;
  }
  return Math.round(kg * 100) / 100;
}

export function displayToKg(val: string | number | null | undefined, unit: WeightUnit): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = typeof val === 'number' ? val : parseFloat(val);
  if (Number.isNaN(num)) return null;
  if (unit === 'lbs') {
    return Math.round((num / KG_TO_LBS) * 1000) / 1000;
  }
  return num;
}

export function kmToDisplay(km: number | null | undefined, unit: DistanceUnit): number | null {
  if (km === null || km === undefined || Number.isNaN(km)) return null;
  if (unit === 'miles') {
    return Math.round(km * KM_TO_MILES * 100) / 100;
  }
  return Math.round(km * 100) / 100;
}

export function displayToKm(val: string | number | null | undefined, unit: DistanceUnit): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = typeof val === 'number' ? val : parseFloat(val);
  if (Number.isNaN(num)) return null;
  if (unit === 'miles') {
    return Math.round((num / KM_TO_MILES) * 1000) / 1000;
  }
  return num;
}

export function formatWeight(kg: number | null | undefined, unit: WeightUnit): string {
  const val = kgToDisplay(kg, unit);
  if (val === null) return '-';
  return `${val} ${unit}`;
}

export function formatVolume(kg: number, unit: WeightUnit): string {
  const val = unit === 'lbs' ? kg * KG_TO_LBS : kg;
  if (val >= 10000) {
    return `${Math.round(val).toLocaleString()} ${unit}`;
  }
  return `${Math.round(val * 10) / 10} ${unit}`;
}

export function formatDurationClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDurationShort(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  if (hrs > 0) {
    return `${hrs}h ${mins}m`;
  }
  if (mins > 0) {
    return `${mins}min`;
  }
  return `${s}s`;
}

export function formatRestTimer(seconds: number): string {
  if (!seconds || seconds <= 0) return 'OFF';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function calc1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return weightKg;
  return weightKg * (1 + reps / 30);
}

export function formatDateHeader(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export const SUPERSET_COLORS = [
  '#C84B16',
  '#BF5AF2',
  '#FF9F0A',
  '#30D158',
  '#FF375F',
  '#64D2FF',
  '#FFD60A',
  '#AC8E68',
];

export function getSupersetColor(supersetId: string | null | undefined, allSupersetIds: string[]): string | null {
  if (!supersetId) return null;
  const idx = allSupersetIds.indexOf(supersetId);
  return SUPERSET_COLORS[(idx >= 0 ? idx : 0) % SUPERSET_COLORS.length];
}

export function getColumnsForExerciseType(
  type: ExerciseType | undefined,
  weightUnit: WeightUnit,
  distanceUnit: DistanceUnit
): { col1: 'weight' | 'distance' | null; col1Label: string; col2: 'reps' | 'duration'; col2Label: string } {
  switch (type) {
    case 'bodyweight_reps':
      return { col1: null, col1Label: '', col2: 'reps', col2Label: 'REPS' };
    case 'weighted_bodyweight':
      return { col1: 'weight', col1Label: `+${weightUnit.toUpperCase()}`, col2: 'reps', col2Label: 'REPS' };
    case 'assisted_bodyweight':
      return { col1: 'weight', col1Label: `-${weightUnit.toUpperCase()}`, col2: 'reps', col2Label: 'REPS' };
    case 'duration':
      return { col1: null, col1Label: '', col2: 'duration', col2Label: 'SEC' };
    case 'distance_duration':
      return { col1: 'distance', col1Label: distanceUnit.toUpperCase(), col2: 'duration', col2Label: 'SEC' };
    case 'weight_reps':
    default:
      return { col1: 'weight', col1Label: weightUnit.toUpperCase(), col2: 'reps', col2Label: 'REPS' };
  }
}

export function playTimerChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    [880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.0001, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.18, now + i * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.28);
    });
  } catch {
    // Ignore audio context errors when autoplay is blocked
  }
}

export const REST_TIMER_PRESETS = [
  { label: 'OFF', seconds: 0 },
  { label: '0:30', seconds: 30 },
  { label: '0:45', seconds: 45 },
  { label: '1:00', seconds: 60 },
  { label: '1:30', seconds: 90 },
  { label: '2:00', seconds: 120 },
  { label: '2:30', seconds: 150 },
  { label: '3:00', seconds: 180 },
  { label: '4:00', seconds: 240 },
  { label: '5:00', seconds: 300 },
];

export const MUSCLE_GROUPS = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Quadriceps',
  'Hamstrings',
  'Glutes',
  'Calves',
  'Abs',
  'Forearms',
  'Traps',
  'Full Body',
  'Cardio',
];

export const EQUIPMENT_LIST = [
  'Barbell',
  'Dumbbell',
  'Machine',
  'Cable',
  'Bodyweight',
  'Kettlebell',
  'Band',
  'Plate',
  'Other',
];
