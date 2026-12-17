import { Exercise } from '../types';
import { EXERCISE_MEDIA_MAP, FREE_EXERCISE_DB_CDN } from './exerciseMediaMap';

export interface ExerciseMediaBundle {
  frames: string[];
  thumbnail: string | null;
  instructions: string[];
}

export interface WgerMediaResult {
  matchedName: string;
  images: string[];
  fetchedAt: number;
}

const WGER_CACHE_KEY = 'kilo_wger_cache_v1';

// Lowercase lookup map built once for instant O(1) resolution
const LOWER_MEDIA_MAP = new Map(
  Object.entries(EXERCISE_MEDIA_MAP).map(([name, entry]) => [name.toLowerCase(), entry])
);

export function getVerifiedExerciseThumbnail(exerciseName: string): string | null {
  const entry =
    EXERCISE_MEDIA_MAP[exerciseName] || LOWER_MEDIA_MAP.get(exerciseName.trim().toLowerCase());
  if (!entry || !entry.images || entry.images.length === 0) return null;
  return `${FREE_EXERCISE_DB_CDN}${entry.images[0]}`;
}

export function getVerifiedExerciseMedia(exercise: Exercise): ExerciseMediaBundle {
  const entry =
    EXERCISE_MEDIA_MAP[exercise.name] || LOWER_MEDIA_MAP.get(exercise.name.trim().toLowerCase());

  if (entry && entry.images.length > 0) {
    const frames = entry.images.map((img) => `${FREE_EXERCISE_DB_CDN}${img}`);
    return {
      frames,
      thumbnail: frames[0] || null,
      instructions:
        entry.instructions && entry.instructions.length > 0
          ? entry.instructions
          : buildFallbackInstructions(exercise),
    };
  }

  return {
    frames: [],
    thumbnail: null,
    instructions: buildFallbackInstructions(exercise),
  };
}

function buildFallbackInstructions(exercise: Exercise): string[] {
  const eq = (exercise.equipment || 'equipment').toLowerCase();
  const mg = (exercise.muscleGroup || 'target muscles').toLowerCase();
  return [
    `Set up with a stable posture and controlled grip on the ${eq}, engaging your core before starting.`,
    `Move smoothly through a full, controlled range of motion focusing tension on your ${mg}.`,
    'Pause briefly at peak contraction, then lower under control while breathing steadily.',
  ];
}

export function getMuscleWikiUrl(exercise: Exercise): string {
  const muscleSlugMap: Record<string, string> = {
    Chest: 'chest',
    Back: 'lats',
    Shoulders: 'shoulders',
    Biceps: 'biceps',
    Triceps: 'triceps',
    Quadriceps: 'quads',
    Hamstrings: 'hamstrings',
    Glutes: 'glutes',
    Calves: 'calves',
    Abs: 'abdominals',
    Forearms: 'forearms',
    Traps: 'traps',
  };
  const slug = muscleSlugMap[exercise.muscleGroup];
  if (slug) {
    return `https://musclewiki.com/exercises/male/${slug}`;
  }
  return `https://musclewiki.com/search?q=${encodeURIComponent(exercise.name)}`;
}

export function getYouTubeFormUrl(exercise: Exercise): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${exercise.name} proper form`)}`;
}

function readWgerCache(): Record<string, WgerMediaResult | null> {
  try {
    const raw = localStorage.getItem(WGER_CACHE_KEY);
    if (raw) return JSON.parse(raw) as Record<string, WgerMediaResult | null>;
  } catch {
    // ignore
  }
  return {};
}

function writeWgerCache(cache: Record<string, WgerMediaResult | null>): void {
  try {
    localStorage.setItem(WGER_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore
  }
}

/**
 * Lazily queries Wger's free open-source public API (wger.de/api/v2) for community photos.
 * Silently returns null if offline, blocked, or no match — never throws.
 */
export async function fetchWgerExerciseMedia(exerciseName: string): Promise<WgerMediaResult | null> {
  const cleanTerm = exerciseName.replace(/\([^)]*\)/g, '').trim();
  const cacheKey = cleanTerm.toLowerCase();
  const cache = readWgerCache();

  if (cacheKey in cache) {
    const cached = cache[cacheKey];
    if (cached === null) return null;
    if (Date.now() - cached.fetchedAt < 7 * 86400 * 1000) {
      return cached;
    }
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return null;
  }

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://wger.de/api/v2/exercise/search/?language=english&term=${encodeURIComponent(cleanTerm)}`,
      { signal: controller.signal }
    );
    window.clearTimeout(timer);

    if (!res.ok) return null;
    const data = (await res.json()) as {
      suggestions?: Array<{
        value?: string;
        data?: { image?: string | null; image_thumbnail?: string | null };
      }>;
    };

    const images: string[] = [];
    let matchedName = cleanTerm;

    for (const s of data.suggestions || []) {
      const img = s.data?.image || s.data?.image_thumbnail;
      if (img) {
        const fullUrl = img.startsWith('http') ? img : `https://wger.de${img}`;
        if (!images.includes(fullUrl)) {
          images.push(fullUrl);
          if (images.length === 1 && s.value) matchedName = s.value;
        }
      }
      if (images.length >= 4) break;
    }

    const result: WgerMediaResult | null =
      images.length > 0 ? { matchedName, images, fetchedAt: Date.now() } : null;

    cache[cacheKey] = result;
    writeWgerCache(cache);
    return result;
  } catch {
    return null;
  }
}
