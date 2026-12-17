import { Exercise } from '../types';

export type MovementPattern =
  | 'bench_press'
  | 'chest_fly'
  | 'overhead_press'
  | 'squat'
  | 'deadlift'
  | 'vertical_pull'
  | 'horizontal_row'
  | 'bicep_curl'
  | 'tricep_extension'
  | 'lateral_raise'
  | 'lunge'
  | 'leg_isolation'
  | 'core'
  | 'cardio';

export interface FormGuide {
  pattern: MovementPattern;
  patternLabel: string;
  phaseA: string;
  phaseB: string;
  setup: string;
  execution: string;
  breathingCue: string;
}

export interface WgerMediaResult {
  matchedName: string;
  images: string[];
  fetchedAt: number;
}

const WGER_CACHE_KEY = 'kilo_wger_cache_v1';

export function classifyMovementPattern(exercise: Exercise): MovementPattern {
  const n = exercise.name.toLowerCase();
  const mg = (exercise.muscleGroup || '').toLowerCase();

  if (mg === 'cardio' || /run|walk|cycl|spin|rowing machine|stair|elliptical|jump rope|swim|burpee|sled|farmers/.test(n)) {
    return 'cardio';
  }
  if (/fly|pec deck|crossover/.test(n) && mg === 'chest') {
    return 'chest_fly';
  }
  if (/bench press|chest press|push up|chest dip/.test(n)) {
    return 'bench_press';
  }
  if (/overhead press|shoulder press|arnold press|push press|thruster/.test(n)) {
    return 'overhead_press';
  }
  if (/lateral raise|front raise/.test(n)) {
    return 'lateral_raise';
  }
  if (/lunge|split squat|step up/.test(n)) {
    return 'lunge';
  }
  if (/squat|leg press/.test(n)) {
    return 'squat';
  }
  if (/deadlift|good morning|back extension|hip thrust|glute bridge|kettlebell swing|clean|pull through|turkish/.test(n)) {
    return 'deadlift';
  }
  if (/pull up|chin up|lat pulldown|dead hang/.test(n)) {
    return 'vertical_pull';
  }
  if (/row|face pull|reverse fly|reverse pec|shrug/.test(n)) {
    return 'horizontal_row';
  }
  if (/tricep|skullcrusher|pushdown|kickback|bench dip|diamond push|close grip bench/.test(n)) {
    return 'tricep_extension';
  }
  if (/curl|wrist/.test(n) && (mg === 'biceps' || mg === 'forearms')) {
    return 'bicep_curl';
  }
  if (/leg curl|leg extension|calf|abduction|adduction|glute kickback|nordic|glute ham/.test(n)) {
    return 'leg_isolation';
  }
  if (mg === 'abs' || /crunch|plank|leg raise|knee raise|ab wheel|twist|pallof/.test(n)) {
    return 'core';
  }

  // Fallback by muscle group
  if (mg === 'chest') return 'bench_press';
  if (mg === 'shoulders') return 'overhead_press';
  if (mg === 'back' || mg === 'traps') return 'horizontal_row';
  if (mg === 'biceps' || mg === 'forearms') return 'bicep_curl';
  if (mg === 'triceps') return 'tricep_extension';
  if (mg === 'quadriceps') return 'squat';
  if (mg === 'hamstrings' || mg === 'glutes') return 'deadlift';
  if (mg === 'calves') return 'leg_isolation';
  return 'squat';
}

export function getFormGuide(exercise: Exercise): FormGuide {
  const pattern = classifyMovementPattern(exercise);
  const eq = exercise.equipment || 'equipment';

  switch (pattern) {
    case 'bench_press':
      return {
        pattern,
        patternLabel: 'Horizontal Press',
        phaseA: 'Lowering',
        phaseB: 'Pressing',
        setup: `Plant feet flat on the floor, retract your shoulder blades into the bench, and grip the ${eq.toLowerCase()} slightly wider than shoulder width.`,
        execution: 'Lower with control to mid-chest with elbows tucked ~45°, then drive smoothly back up to full lockout without bouncing.',
        breathingCue: 'Inhale deeply as you lower; exhale forcefully through the sticking point as you press up.',
      };
    case 'chest_fly':
      return {
        pattern,
        patternLabel: 'Chest Fly / Adduction',
        phaseA: 'Stretching',
        phaseB: 'Squeezing',
        setup: `Set a slight soft bend in your elbows, lift your chest tall, and stabilize your shoulders back before starting with the ${eq.toLowerCase()}.`,
        execution: 'Open your arms in a wide arc until you feel a deep stretch across the pecs, then sweep together and squeeze at the center.',
        breathingCue: 'Inhale during the wide stretch; exhale as you bring your hands together.',
      };
    case 'overhead_press':
      return {
        pattern,
        patternLabel: 'Vertical Press',
        phaseA: 'Lowering',
        phaseB: 'Pressing',
        setup: `Brace your core and glutes tightly, stack wrists directly over elbows, and start the ${eq.toLowerCase()} at collarbone level.`,
        execution: 'Press straight overhead until arms lock out inline with your ears without arching your lower back, then lower under control.',
        breathingCue: 'Take a bracing breath before pressing; exhale as you lock out overhead.',
      };
    case 'squat':
      return {
        pattern,
        patternLabel: 'Knee-Dominant Squat',
        phaseA: 'Descending',
        phaseB: 'Driving Up',
        setup: `Set feet shoulder-width apart with toes turned slightly out, brace your trunk, and keep your chest proud with the ${eq.toLowerCase()}.`,
        execution: 'Sit down between your hips tracking knees over toes until thighs reach parallel or below, then drive through mid-foot to stand.',
        breathingCue: 'Big brace into your belly at the top; exhale near the top of the ascent.',
      };
    case 'deadlift':
      return {
        pattern,
        patternLabel: 'Hip Hinge',
        phaseA: 'Hinging',
        phaseB: 'Locking Out',
        setup: `Keep a neutral spine, pull your lats down toward your pockets, and keep the ${eq.toLowerCase()} close to your center of mass.`,
        execution: 'Push hips straight back while loading the hamstrings and glutes, then drive hips forward forcefully to stand tall.',
        breathingCue: 'Brace hard before initiating the pull; exhale at the top lockout.',
      };
    case 'vertical_pull':
      return {
        pattern,
        patternLabel: 'Vertical Pull',
        phaseA: 'Extending',
        phaseB: 'Pulling',
        setup: `Start from a full overhead stretch with shoulders depressed away from your ears using the ${eq.toLowerCase()}.`,
        execution: 'Drive your elbows down toward your ribs until your chest rises toward the bar/handle, pause briefly, and lower smoothly.',
        breathingCue: 'Exhale as you pull down/up; inhale on the controlled stretch.',
      };
    case 'horizontal_row':
      return {
        pattern,
        patternLabel: 'Horizontal Pull',
        phaseA: 'Extending',
        phaseB: 'Rowing',
        setup: `Lock in a stable torso angle with a flat back and reach forward for a full lat stretch on the ${eq.toLowerCase()}.`,
        execution: 'Pull elbows back toward your hips while squeezing your shoulder blades together, then control the return.',
        breathingCue: 'Exhale during the squeeze; inhale as you extend forward.',
      };
    case 'bicep_curl':
      return {
        pattern,
        patternLabel: 'Elbow Flexion',
        phaseA: 'Lowering',
        phaseB: 'Curling',
        setup: `Pin your elbows gently to your sides, keep your chest tall, and avoid swinging your torso with the ${eq.toLowerCase()}.`,
        execution: 'Curl smoothly up toward your shoulders while squeezing the biceps at the top, then lower slowly for 2–3 seconds.',
        breathingCue: 'Exhale as you curl up; inhale as you extend back down.',
      };
    case 'tricep_extension':
      return {
        pattern,
        patternLabel: 'Elbow Extension',
        phaseA: 'Bending',
        phaseB: 'Extending',
        setup: `Anchor your upper arms in place so only your forearms move while gripping the ${eq.toLowerCase()}.`,
        execution: 'Extend your elbows completely until you feel a strong tricep contraction, then return slowly under control.',
        breathingCue: 'Exhale on full extension; inhale on the return.',
      };
    case 'lateral_raise':
      return {
        pattern,
        patternLabel: 'Shoulder Abduction',
        phaseA: 'Lowering',
        phaseB: 'Raising',
        setup: `Stand tall with a slight lean forward and soft elbows holding the ${eq.toLowerCase()} at your sides.`,
        execution: 'Sweep arms out to shoulder height leading with your elbows rather than shrugging your traps, then lower slowly.',
        breathingCue: 'Exhale as you raise to shoulder height; inhale as you lower.',
      };
    case 'lunge':
      return {
        pattern,
        patternLabel: 'Single-Leg Split',
        phaseA: 'Lowering',
        phaseB: 'Driving Up',
        setup: `Take a balanced split stance keeping your front foot flat and torso upright with the ${eq.toLowerCase()}.`,
        execution: 'Drop your back knee smoothly toward the floor while loading the front quad and glute, then drive straight back up.',
        breathingCue: 'Inhale as you lower into the split; exhale as you press up.',
      };
    case 'leg_isolation':
      return {
        pattern,
        patternLabel: 'Lower-Body Isolation',
        phaseA: 'Controlling',
        phaseB: 'Contracting',
        setup: `Align the joint axis cleanly with the ${eq.toLowerCase()} pad and keep your hips anchored throughout the set.`,
        execution: 'Move smoothly through your full pain-free range of motion with a brief pause at peak contraction.',
        breathingCue: 'Exhale on effort; inhale during the controlled eccentric.',
      };
    case 'core':
      return {
        pattern,
        patternLabel: 'Core & Trunk Control',
        phaseA: 'Extending',
        phaseB: 'Bracing / Flexing',
        setup: 'Tuck your pelvis slightly (ribs down toward hips) to keep your lower back braced and protected.',
        execution: 'Perform slow, controlled reps focusing on deep abdominal tension rather than momentum.',
        breathingCue: 'Exhale sharply as you crunch or maintain steady braced breaths during holds.',
      };
    case 'cardio':
    default:
      return {
        pattern,
        patternLabel: 'Conditioning & Cardio',
        phaseA: 'Stride',
        phaseB: 'Drive',
        setup: 'Maintain tall posture, relaxed shoulders, and an athletic cadence.',
        execution: 'Keep a consistent rhythmic pace matched to your target heart-rate zone or interval goal.',
        breathingCue: 'Breathe rhythmically through nose and mouth to stay relaxed.',
      };
  }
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
    // 7-day cache TTL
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
