import {
  Exercise,
  ExerciseHistoryEntry,
  ExerciseStats,
  ExerciseStatsPoint,
  CsvImportPreview,
  ImportResult,
  PreviousSet,
  Routine,
  RoutineFolder,
  SetType,
  Settings,
  StatsSummary,
  Workout,
  WorkoutSummaryItem,
} from '../types';
import { KG_TO_LBS, calc1RM, formatDateHeader, formatDurationShort, formatWeight, uid } from '../utils';
import { SEED_EXERCISES, STARTER_ROUTINES } from './seedData';

const STORAGE_KEY = 'kilo_local_db_v1';

export interface LocalDbSchema {
  version: 1;
  settings: Settings;
  exercises: Exercise[];
  folders: RoutineFolder[];
  routines: Routine[];
  workouts: Workout[];
}

const DEFAULT_SETTINGS: Settings = {
  weightUnit: 'kg',
  distanceUnit: 'km',
  defaultRestTimerSeconds: 90,
  rpeTracking: false,
  theme: 'dark',
};

function createInitialDb(): LocalDbSchema {
  const now = new Date().toISOString();
  const exercises: Exercise[] = SEED_EXERCISES.map((ex, i) => ({
    id: `ex-${i + 1}-${ex.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}`,
    name: ex.name,
    muscleGroup: ex.muscleGroup,
    secondaryMuscles: ex.otherMuscles || [],
    equipment: ex.equipment,
    exerciseType: ex.exerciseType,
    isCustom: false,
    notes: '',
  })).sort((a, b) => a.name.localeCompare(b.name));

  const byName = new Map(exercises.map((e) => [e.name, e]));
  const folderId = 'folder-ppl';
  const folders: RoutineFolder[] = [
    {
      id: folderId,
      name: 'Push / Pull / Legs',
      sortOrder: 0,
    },
  ];

  const routines: Routine[] = STARTER_ROUTINES.map((sr, rIdx) => ({
    id: `routine-starter-${rIdx + 1}`,
    folderId,
    title: sr.title,
    notes: sr.notes,
    createdAt: now,
    updatedAt: now,
    exercises: sr.exercises
      .map((exDef, eIdx) => {
        const ex = byName.get(exDef.name);
        if (!ex) return null;
        return {
          id: uid(),
          exerciseId: ex.id,
          exerciseName: ex.name,
          muscleGroup: ex.muscleGroup,
          equipment: ex.equipment,
          exerciseType: ex.exerciseType,
          sortOrder: eIdx,
          supersetId: null,
          restTimerSeconds: exDef.restTimerSeconds,
          notes: '',
          sets: exDef.sets.map((s, sIdx) => ({
            id: uid(),
            setIndex: sIdx,
            setType: s.setType,
            weightKg: s.weightKg,
            reps: s.reps,
            distanceKm: null,
            durationSeconds: null,
            rpe: null,
          })),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null),
  }));

  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS },
    exercises,
    folders,
    routines,
    workouts: [],
  };
}

function readDb(): LocalDbSchema {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalDbSchema;
      if (parsed && Array.isArray(parsed.exercises) && parsed.exercises.length > 0) {
        return {
          version: 1,
          settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
          exercises: parsed.exercises,
          folders: Array.isArray(parsed.folders) ? parsed.folders : [],
          routines: Array.isArray(parsed.routines) ? parsed.routines : [],
          workouts: Array.isArray(parsed.workouts) ? parsed.workouts : [],
        };
      }
    }
  } catch {
    // fall through to seed
  }
  const seeded = createInitialDb();
  writeDb(seeded);
  return seeded;
}

function writeDb(db: LocalDbSchema): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // ignore quota errors
  }
}

function recomputeWorkoutTotalsAndPrs(db: LocalDbSchema): void {
  // Sort chronologically oldest -> newest to compute progressive PRs accurately
  const sorted = [...db.workouts].sort(
    (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
  );

  const bestWeightByEx = new Map<string, number>();
  const best1rmByEx = new Map<string, number>();
  const bestVolByEx = new Map<string, number>();

  for (const w of sorted) {
    let totalVolumeKg = 0;
    let totalSets = 0;
    let prCount = 0;

    for (const ex of w.exercises) {
      for (const s of ex.sets) {
        totalSets += 1;
        const wKg = s.weightKg ?? 0;
        const reps = s.reps ?? 0;
        const setVol = wKg > 0 && reps > 0 ? wKg * reps : 0;
        totalVolumeKg += setVol;

        s.isPrWeight = false;
        s.isPr1rm = false;
        s.isPrVolume = false;

        if (s.setType !== 'warmup' && wKg > 0 && reps > 0) {
          const prevW = bestWeightByEx.get(ex.exerciseId) ?? 0;
          const prev1rm = best1rmByEx.get(ex.exerciseId) ?? 0;
          const prevVol = bestVolByEx.get(ex.exerciseId) ?? 0;
          const est1rm = calc1RM(wKg, reps);

          if (wKg > prevW) {
            s.isPrWeight = true;
            bestWeightByEx.set(ex.exerciseId, wKg);
          }
          if (est1rm > prev1rm) {
            s.isPr1rm = true;
            best1rmByEx.set(ex.exerciseId, est1rm);
          }
          if (setVol > prevVol) {
            s.isPrVolume = true;
            bestVolByEx.set(ex.exerciseId, setVol);
          }
          if (s.isPrWeight || s.isPr1rm || s.isPrVolume) {
            prCount += 1;
          }
        }
      }
    }

    w.totalVolumeKg = Math.round(totalVolumeKg * 100) / 100;
    w.totalSets = totalSets;
    w.prCount = prCount;
  }

  // Store newest first
  db.workouts = sorted.reverse();
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result.map((s) => s.trim());
}

function csvEscape(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const localDb = {
  // Settings
  getSettings(): Settings {
    return readDb().settings;
  },

  updateSettings(patch: Partial<Settings>): Settings {
    const db = readDb();
    db.settings = { ...db.settings, ...patch };
    writeDb(db);
    return db.settings;
  },

  // Exercises
  listExercises(params?: { q?: string; muscleGroup?: string; equipment?: string }): Exercise[] {
    const db = readDb();
    const q = params?.q?.trim().toLowerCase() || '';
    return db.exercises
      .filter((ex) => {
        if (params?.muscleGroup && ex.muscleGroup !== params.muscleGroup) return false;
        if (params?.equipment && ex.equipment !== params.equipment) return false;
        if (q) {
          const hay = `${ex.name} ${ex.muscleGroup} ${ex.equipment}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  },

  createExercise(payload: {
    name: string;
    muscleGroup: string;
    equipment: string;
    exerciseType: Exercise['exerciseType'];
    notes?: string;
  }): Exercise {
    const db = readDb();
    const name = payload.name.trim();
    if (!name) throw new Error('Exercise name is required');
    const created: Exercise = {
      id: `custom-${uid()}`,
      name,
      muscleGroup: payload.muscleGroup || 'Other',
      secondaryMuscles: [],
      equipment: payload.equipment || 'Other',
      exerciseType: payload.exerciseType || 'weight_reps',
      isCustom: true,
      notes: payload.notes || '',
    };
    db.exercises.push(created);
    db.exercises.sort((a, b) => a.name.localeCompare(b.name));
    writeDb(db);
    return created;
  },

  deleteExercise(id: string): void {
    const db = readDb();
    db.exercises = db.exercises.filter((e) => e.id !== id || !e.isCustom);
    writeDb(db);
  },

  getPreviousSets(exerciseId: string): PreviousSet[] {
    const db = readDb();
    // Workouts are stored newest first
    for (const w of db.workouts) {
      const match = w.exercises.find((e) => e.exerciseId === exerciseId);
      if (match && match.sets.length > 0) {
        return match.sets.map((s, idx) => ({
          setIndex: s.setIndex ?? idx,
          setType: s.setType,
          weightKg: s.weightKg,
          reps: s.reps,
          distanceKm: s.distanceKm,
          durationSeconds: s.durationSeconds,
          rpe: s.rpe,
        }));
      }
    }
    return [];
  },

  getExerciseHistory(exerciseId: string, limit = 30): ExerciseHistoryEntry[] {
    const db = readDb();
    const entries: ExerciseHistoryEntry[] = [];
    for (const w of db.workouts) {
      const match = w.exercises.find((e) => e.exerciseId === exerciseId);
      if (match) {
        entries.push({
          workoutId: w.id,
          workoutTitle: w.title,
          startTime: w.startTime,
          notes: match.notes || '',
          sets: match.sets,
        });
        if (entries.length >= limit) break;
      }
    }
    return entries;
  },

  getExerciseStats(exerciseId: string): ExerciseStats {
    const db = readDb();
    const ex = db.exercises.find((e) => e.id === exerciseId);
    let bestWeightKg: number | null = null;
    let bestWeightReps: number | null = null;
    let best1rmKg: number | null = null;
    let bestSetVolumeKg: number | null = null;
    let totalSets = 0;
    let totalVolumeKg = 0;
    let totalSessions = 0;

    const chronological = [...db.workouts].reverse();
    const historyPoints: ExerciseStatsPoint[] = [];

    for (const w of chronological) {
      const match = w.exercises.find((e) => e.exerciseId === exerciseId);
      if (!match || match.sets.length === 0) continue;
      totalSessions += 1;

      let sessionMaxWeight = 0;
      let sessionBest1rm = 0;
      let sessionBestSetVol = 0;
      let sessionVol = 0;

      for (const s of match.sets) {
        totalSets += 1;
        const wKg = s.weightKg ?? 0;
        const reps = s.reps ?? 0;
        const setVol = wKg > 0 && reps > 0 ? wKg * reps : 0;
        sessionVol += setVol;
        totalVolumeKg += setVol;

        if (s.setType !== 'warmup' && wKg > 0) {
          if (wKg > sessionMaxWeight) sessionMaxWeight = wKg;
          if (bestWeightKg === null || wKg > bestWeightKg) {
            bestWeightKg = wKg;
            bestWeightReps = reps || null;
          }
          if (reps > 0) {
            const est1rm = Math.round(calc1RM(wKg, reps) * 100) / 100;
            if (est1rm > sessionBest1rm) sessionBest1rm = est1rm;
            if (best1rmKg === null || est1rm > best1rmKg) best1rmKg = est1rm;

            if (setVol > sessionBestSetVol) sessionBestSetVol = setVol;
            if (bestSetVolumeKg === null || setVol > bestSetVolumeKg) bestSetVolumeKg = setVol;
          }
        }
      }

      historyPoints.push({
        date: w.startTime,
        workoutId: w.id,
        heaviestWeightKg: sessionMaxWeight > 0 ? sessionMaxWeight : null,
        estimated1rmKg: sessionBest1rm > 0 ? sessionBest1rm : null,
        bestSetVolumeKg: sessionBestSetVol > 0 ? sessionBestSetVol : null,
        sessionVolumeKg: Math.round(sessionVol * 100) / 100,
      });
    }

    return {
      exerciseId,
      exerciseName: ex?.name,
      totalSessions,
      totalSets,
      totalVolumeKg: Math.round(totalVolumeKg * 100) / 100,
      bestWeightKg,
      bestWeightReps,
      best1rmKg,
      bestSetVolumeKg,
      historyPoints,
    };
  },

  // Folders
  listFolders(): RoutineFolder[] {
    return readDb().folders;
  },

  createFolder(name: string): RoutineFolder {
    const db = readDb();
    const folder: RoutineFolder = {
      id: `folder-${uid()}`,
      name: name.trim() || 'Folder',
      sortOrder: db.folders.length,
    };
    db.folders.push(folder);
    writeDb(db);
    return folder;
  },

  updateFolder(id: string, name: string): RoutineFolder {
    const db = readDb();
    const target = db.folders.find((f) => f.id === id);
    if (!target) throw new Error('Folder not found');
    target.name = name.trim() || target.name;
    writeDb(db);
    return target;
  },

  deleteFolder(id: string): void {
    const db = readDb();
    db.folders = db.folders.filter((f) => f.id !== id);
    db.routines.forEach((r) => {
      if (r.folderId === id) r.folderId = null;
    });
    writeDb(db);
  },

  // Routines
  listRoutines(): Routine[] {
    const db = readDb();
    const exMap = new Map(db.exercises.map((e) => [e.id, e]));
    return db.routines.map((r) => ({
      ...r,
      exercises: r.exercises.map((re) => {
        const ex = exMap.get(re.exerciseId);
        return {
          ...re,
          exerciseName: re.exerciseName || ex?.name || 'Exercise',
          muscleGroup: re.muscleGroup || ex?.muscleGroup || 'Other',
          equipment: re.equipment || ex?.equipment || 'Other',
          exerciseType: re.exerciseType || ex?.exerciseType || 'weight_reps',
        };
      }),
    }));
  },

  getRoutine(id: string): Routine {
    const found = this.listRoutines().find((r) => r.id === id);
    if (!found) throw new Error('Routine not found');
    return found;
  },

  createRoutine(payload: Omit<Routine, 'id' | 'createdAt' | 'updatedAt'>): Routine {
    const db = readDb();
    const now = new Date().toISOString();
    const exMap = new Map(db.exercises.map((e) => [e.id, e]));
    const routine: Routine = {
      id: `routine-${uid()}`,
      folderId: payload.folderId ?? null,
      title: payload.title.trim() || 'Untitled Routine',
      notes: payload.notes || '',
      createdAt: now,
      updatedAt: now,
      exercises: (payload.exercises || []).map((re, idx) => {
        const ex = exMap.get(re.exerciseId);
        return {
          id: uid(),
          exerciseId: re.exerciseId,
          exerciseName: re.exerciseName || ex?.name || 'Exercise',
          muscleGroup: re.muscleGroup || ex?.muscleGroup || 'Other',
          equipment: re.equipment || ex?.equipment || 'Other',
          exerciseType: re.exerciseType || ex?.exerciseType || 'weight_reps',
          sortOrder: idx,
          supersetId: re.supersetId ?? null,
          restTimerSeconds: re.restTimerSeconds ?? db.settings.defaultRestTimerSeconds,
          notes: re.notes || '',
          sets: (re.sets || []).map((s, sIdx) => ({
            id: uid(),
            setIndex: sIdx,
            setType: s.setType || 'normal',
            weightKg: s.weightKg ?? null,
            reps: s.reps ?? null,
            distanceKm: s.distanceKm ?? null,
            durationSeconds: s.durationSeconds ?? null,
            rpe: s.rpe ?? null,
          })),
        };
      }),
    };
    db.routines.push(routine);
    writeDb(db);
    return routine;
  },

  updateRoutine(id: string, payload: Partial<Omit<Routine, 'id'>>): Routine {
    const db = readDb();
    const idx = db.routines.findIndex((r) => r.id === id);
    if (idx < 0) throw new Error('Routine not found');
    const existing = db.routines[idx];
    const exMap = new Map(db.exercises.map((e) => [e.id, e]));

    const updated: Routine = {
      ...existing,
      title: payload.title !== undefined ? payload.title.trim() || existing.title : existing.title,
      folderId: payload.folderId !== undefined ? payload.folderId : existing.folderId,
      notes: payload.notes !== undefined ? payload.notes : existing.notes,
      updatedAt: new Date().toISOString(),
      exercises:
        payload.exercises !== undefined
          ? payload.exercises.map((re, eIdx) => {
              const ex = exMap.get(re.exerciseId);
              return {
                id: re.id || uid(),
                exerciseId: re.exerciseId,
                exerciseName: re.exerciseName || ex?.name || 'Exercise',
                muscleGroup: re.muscleGroup || ex?.muscleGroup || 'Other',
                equipment: re.equipment || ex?.equipment || 'Other',
                exerciseType: re.exerciseType || ex?.exerciseType || 'weight_reps',
                sortOrder: eIdx,
                supersetId: re.supersetId ?? null,
                restTimerSeconds: re.restTimerSeconds ?? db.settings.defaultRestTimerSeconds,
                notes: re.notes || '',
                sets: (re.sets || []).map((s, sIdx) => ({
                  id: s.id || uid(),
                  setIndex: sIdx,
                  setType: s.setType || 'normal',
                  weightKg: s.weightKg ?? null,
                  reps: s.reps ?? null,
                  distanceKm: s.distanceKm ?? null,
                  durationSeconds: s.durationSeconds ?? null,
                  rpe: s.rpe ?? null,
                })),
              };
            })
          : existing.exercises,
    };

    db.routines[idx] = updated;
    writeDb(db);
    return updated;
  },

  deleteRoutine(id: string): void {
    const db = readDb();
    db.routines = db.routines.filter((r) => r.id !== id);
    writeDb(db);
  },

  // Workouts
  listWorkouts(limit = 50, offset = 0): WorkoutSummaryItem[] {
    const db = readDb();
    const slice = db.workouts.slice(offset, offset + limit);
    return slice.map((w) => ({
      id: w.id,
      routineId: w.routineId,
      title: w.title,
      description: w.description,
      startTime: w.startTime,
      endTime: w.endTime,
      durationSeconds: w.durationSeconds,
      totalVolumeKg: w.totalVolumeKg ?? 0,
      totalSets: w.totalSets ?? 0,
      prCount: w.prCount ?? 0,
      exerciseSummary: w.exercises.map((ex) => ({
        exerciseId: ex.exerciseId,
        exerciseName: ex.exerciseName || ex.exerciseId,
        muscleGroup: ex.muscleGroup || 'Other',
        setCount: ex.sets.length,
        bestSet:
          ex.sets.length > 0
            ? {
                weightKg: ex.sets[0].weightKg,
                reps: ex.sets[0].reps,
                durationSeconds: ex.sets[0].durationSeconds,
                distanceKm: ex.sets[0].distanceKm,
              }
            : null,
      })),
    }));
  },

  listAllWorkoutsFull(): Workout[] {
    return readDb().workouts;
  },

  getWorkout(id: string): Workout {
    const db = readDb();
    const found = db.workouts.find((w) => w.id === id);
    if (!found) throw new Error('Workout not found');
    return found;
  },

  createWorkout(payload: Omit<Workout, 'id' | 'totalVolumeKg' | 'totalSets' | 'prCount'>): Workout {
    const db = readDb();
    const exMap = new Map(db.exercises.map((e) => [e.id, e]));
    const workout: Workout = {
      id: `workout-${uid()}`,
      routineId: payload.routineId ?? null,
      title: payload.title.trim() || 'Workout',
      description: payload.description || '',
      startTime: payload.startTime || new Date().toISOString(),
      endTime: payload.endTime || new Date().toISOString(),
      durationSeconds: Math.max(1, payload.durationSeconds || 1),
      exercises: (payload.exercises || []).map((ex, idx) => {
        const meta = exMap.get(ex.exerciseId);
        return {
          id: uid(),
          exerciseId: ex.exerciseId,
          exerciseName: ex.exerciseName || meta?.name || 'Exercise',
          muscleGroup: ex.muscleGroup || meta?.muscleGroup || 'Other',
          equipment: ex.equipment || meta?.equipment || 'Other',
          exerciseType: ex.exerciseType || meta?.exerciseType || 'weight_reps',
          sortOrder: idx,
          supersetId: ex.supersetId ?? null,
          restTimerSeconds: ex.restTimerSeconds ?? db.settings.defaultRestTimerSeconds,
          notes: ex.notes || '',
          sets: (ex.sets || []).map((s, sIdx) => ({
            id: uid(),
            setIndex: sIdx,
            setType: s.setType || 'normal',
            weightKg: s.weightKg ?? null,
            reps: s.reps ?? null,
            distanceKm: s.distanceKm ?? null,
            durationSeconds: s.durationSeconds ?? null,
            rpe: s.rpe ?? null,
            completed: s.completed ?? true,
          })),
        };
      }),
    };

    db.workouts.unshift(workout);
    recomputeWorkoutTotalsAndPrs(db);
    writeDb(db);
    return db.workouts.find((w) => w.id === workout.id) || workout;
  },

  updateWorkout(id: string, payload: Partial<Omit<Workout, 'id'>>): Workout {
    const db = readDb();
    const target = db.workouts.find((w) => w.id === id);
    if (!target) throw new Error('Workout not found');
    if (payload.title !== undefined) target.title = payload.title.trim() || target.title;
    if (payload.description !== undefined) target.description = payload.description;
    if (payload.startTime !== undefined) target.startTime = payload.startTime;
    if (payload.endTime !== undefined) target.endTime = payload.endTime;
    if (payload.exercises !== undefined) target.exercises = payload.exercises;
    recomputeWorkoutTotalsAndPrs(db);
    writeDb(db);
    return db.workouts.find((w) => w.id === id) || target;
  },

  deleteWorkout(id: string): void {
    const db = readDb();
    db.workouts = db.workouts.filter((w) => w.id !== id);
    recomputeWorkoutTotalsAndPrs(db);
    writeDb(db);
  },

  getStatsSummary(days = 30): StatsSummary {
    const db = readDb();
    const cutoff = Date.now() - days * 86400 * 1000;
    const recent = db.workouts.filter((w) => new Date(w.startTime).getTime() >= cutoff);
    const totalVolumeKg = recent.reduce((acc, w) => acc + (w.totalVolumeKg || 0), 0);
    const totalSets = recent.reduce((acc, w) => acc + (w.totalSets || 0), 0);
    const totalDurationSeconds = recent.reduce((acc, w) => acc + (w.durationSeconds || 0), 0);
    const totalPrs = recent.reduce((acc, w) => acc + (w.prCount || 0), 0);

    return {
      days,
      totalWorkouts: db.workouts.length,
      totalVolumeKg: Math.round(totalVolumeKg * 100) / 100,
      totalSets,
      totalDurationSeconds,
      totalPrs,
      currentStreakDays: recent.length > 0 ? 1 : 0,
    };
  },

  // workout CSV Preview (100% local, non-mutating)
  previewWorkoutCsv(csvText: string): CsvImportPreview {
    const db = readDb();
    const lines = csvText
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .split('\n')
      .filter((l) => l.trim().length > 0);

    if (lines.length < 2) {
      throw new Error('CSV must include a header row and at least one set row');
    }

    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().trim());
    const col = (name: string) => headers.indexOf(name);
    const idxTitle = col('title');
    const idxStart = col('start_time');
    const idxExTitle = col('exercise_title');

    if (idxExTitle < 0) {
      throw new Error('Invalid workout CSV: missing exercise_title column');
    }

    const exByLowerName = new Map(db.exercises.map((e) => [e.name.toLowerCase(), e]));
    const existingWorkoutKeys = new Set(
      db.workouts.map((w) => `${w.title.toLowerCase()}__${new Date(w.startTime).toISOString()}`)
    );
    const existingRoutineTitles = new Set(db.routines.map((r) => r.title.toLowerCase()));

    const workoutKeys = new Map<string, { title: string; startIso: string }>();
    const matchedExSet = new Set<string>();
    const newCustomExSet = new Set<string>();
    const routineTitleSet = new Set<string>();
    let setsCount = 0;
    let skippedRows = 0;

    for (let i = 1; i < lines.length; i++) {
      const row = parseCsvLine(lines[i]);
      const exName = row[idxExTitle]?.trim();
      if (!exName) {
        skippedRows += 1;
        continue;
      }

      const wTitle = (idxTitle >= 0 ? row[idxTitle] : '') || 'Imported Workout';
      const rawStart = (idxStart >= 0 ? row[idxStart] : '') || new Date().toISOString();
      const startIso = Number.isNaN(Date.parse(rawStart))
        ? new Date().toISOString()
        : new Date(rawStart).toISOString();
      const wKey = `${wTitle.toLowerCase()}__${startIso}`;

      if (!workoutKeys.has(wKey)) {
        workoutKeys.set(wKey, { title: wTitle, startIso });
      }

      if (!existingRoutineTitles.has(wTitle.toLowerCase())) {
        routineTitleSet.add(wTitle);
      }

      if (exByLowerName.has(exName.toLowerCase())) {
        matchedExSet.add(exName.toLowerCase());
      } else {
        newCustomExSet.add(exName);
      }
      setsCount += 1;
    }

    const dates = Array.from(workoutKeys.values())
      .map((w) => w.startIso)
      .sort((a, b) => Date.parse(a) - Date.parse(b));

    let duplicateWorkoutsCount = 0;
    for (const key of workoutKeys.keys()) {
      if (existingWorkoutKeys.has(key)) duplicateWorkoutsCount += 1;
    }

    return {
      workoutsCount: workoutKeys.size,
      duplicateWorkoutsCount,
      newWorkoutsCount: Math.max(0, workoutKeys.size - duplicateWorkoutsCount),
      setsCount,
      dateStart: dates[0] || null,
      dateEnd: dates[dates.length - 1] || null,
      matchedExercisesCount: matchedExSet.size,
      newCustomExercises: Array.from(newCustomExSet),
      routineTitlesToCreate: Array.from(routineTitleSet),
      skippedRows,
    };
  },

  // workout CSV Import (with duplicate-skip & optional smart routine builder)
  importWorkoutCsv(
    csvText: string,
    options?: { autoCreateRoutines?: boolean; skipDuplicates?: boolean }
  ): ImportResult {
    const db = readDb();
    const skipDuplicates = options?.skipDuplicates ?? true;
    const autoCreateRoutines = options?.autoCreateRoutines ?? false;

    const lines = csvText
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .split('\n')
      .filter((l) => l.trim().length > 0);

    if (lines.length < 2) {
      throw new Error('CSV must include a header row and at least one set row');
    }

    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().trim());
    const col = (name: string) => headers.indexOf(name);

    const idxTitle = col('title');
    const idxStart = col('start_time');
    const idxEnd = col('end_time');
    const idxDesc = col('description');
    const idxExTitle = col('exercise_title');
    const idxSuperset = col('superset_id');
    const idxExNotes = col('exercise_notes');
    const idxSetType = col('set_type');
    const idxWeightKg = col('weight_kg');
    const idxWeightLbs = col('weight_lbs');
    const idxReps = col('reps');
    const idxDistKm = col('distance_km');
    const idxDurSec = col('duration_seconds');
    const idxRpe = col('rpe');

    if (idxExTitle < 0) {
      throw new Error('Invalid workout CSV: missing exercise_title column');
    }

    const exByLowerName = new Map(db.exercises.map((e) => [e.name.toLowerCase(), e]));
    const existingWorkoutKeys = new Set(
      db.workouts.map((w) => `${w.title.toLowerCase()}__${new Date(w.startTime).toISOString()}`)
    );
    const createdCustomExercises: string[] = [];
    let importedSets = 0;
    let skippedRows = 0;

    type GroupedWorkout = {
      title: string;
      startTime: string;
      endTime: string;
      description: string;
      exercises: Map<
        string,
        {
          exercise: Exercise;
          supersetId: string | null;
          notes: string;
          sets: Workout['exercises'][number]['sets'];
        }
      >;
    };

    const grouped = new Map<string, GroupedWorkout>();

    for (let i = 1; i < lines.length; i++) {
      const row = parseCsvLine(lines[i]);
      const exName = row[idxExTitle]?.trim();
      if (!exName) {
        skippedRows += 1;
        continue;
      }

      const wTitle = (idxTitle >= 0 ? row[idxTitle] : '') || 'Imported Workout';
      const rawStart = (idxStart >= 0 ? row[idxStart] : '') || new Date().toISOString();
      const rawEnd = (idxEnd >= 0 ? row[idxEnd] : '') || rawStart;
      const startIso = Number.isNaN(Date.parse(rawStart))
        ? new Date().toISOString()
        : new Date(rawStart).toISOString();
      const endIso = Number.isNaN(Date.parse(rawEnd)) ? startIso : new Date(rawEnd).toISOString();
      const desc = idxDesc >= 0 ? row[idxDesc] || '' : '';

      const wKey = `${wTitle.toLowerCase()}__${startIso}`;
      if (!grouped.has(wKey)) {
        grouped.set(wKey, {
          title: wTitle,
          startTime: startIso,
          endTime: endIso,
          description: desc,
          exercises: new Map(),
        });
      }
      const wGroup = grouped.get(wKey)!;

      let ex = exByLowerName.get(exName.toLowerCase());
      if (!ex) {
        ex = {
          id: `custom-${uid()}`,
          name: exName,
          muscleGroup: 'Other',
          secondaryMuscles: [],
          equipment: 'Other',
          exerciseType: 'weight_reps',
          isCustom: true,
          notes: '',
        };
        db.exercises.push(ex);
        exByLowerName.set(exName.toLowerCase(), ex);
        createdCustomExercises.push(exName);
      }

      const exKey = ex.id;
      if (!wGroup.exercises.has(exKey)) {
        wGroup.exercises.set(exKey, {
          exercise: ex,
          supersetId: idxSuperset >= 0 && row[idxSuperset] ? row[idxSuperset] : null,
          notes: idxExNotes >= 0 ? row[idxExNotes] || '' : '',
          sets: [],
        });
      }

      const rawType = (idxSetType >= 0 ? row[idxSetType]?.toLowerCase() : 'normal') || 'normal';
      const setType: SetType =
        rawType === 'warmup' || rawType === 'failure' || rawType === 'dropset'
          ? rawType
          : 'normal';

      let weightKg: number | null = null;
      if (idxWeightKg >= 0 && row[idxWeightKg]) {
        const parsed = parseFloat(row[idxWeightKg]);
        if (!Number.isNaN(parsed)) weightKg = parsed;
      } else if (idxWeightLbs >= 0 && row[idxWeightLbs]) {
        const parsed = parseFloat(row[idxWeightLbs]);
        if (!Number.isNaN(parsed)) weightKg = Math.round((parsed / KG_TO_LBS) * 1000) / 1000;
      }

      const reps = idxReps >= 0 && row[idxReps] ? parseInt(row[idxReps], 10) : null;
      const distanceKm = idxDistKm >= 0 && row[idxDistKm] ? parseFloat(row[idxDistKm]) : null;
      const durationSeconds = idxDurSec >= 0 && row[idxDurSec] ? parseInt(row[idxDurSec], 10) : null;
      const rpe = idxRpe >= 0 && row[idxRpe] ? parseFloat(row[idxRpe]) : null;

      const exEntry = wGroup.exercises.get(exKey)!;
      exEntry.sets.push({
        id: uid(),
        setIndex: exEntry.sets.length,
        setType,
        weightKg,
        reps: reps !== null && !Number.isNaN(reps) ? reps : null,
        distanceKm: distanceKm !== null && !Number.isNaN(distanceKm) ? distanceKm : null,
        durationSeconds:
          durationSeconds !== null && !Number.isNaN(durationSeconds) ? durationSeconds : null,
        rpe: rpe !== null && !Number.isNaN(rpe) ? rpe : null,
        completed: true,
      });
    }

    let importedWorkouts = 0;
    let skippedDuplicates = 0;
    let importedExercises = 0;
    const newlyAddedWorkouts: Workout[] = [];

    for (const [wKey, wGroup] of grouped.entries()) {
      if (skipDuplicates && existingWorkoutKeys.has(wKey)) {
        skippedDuplicates += 1;
        continue;
      }
      const durationSeconds = Math.max(
        60,
        Math.floor(
          (new Date(wGroup.endTime).getTime() - new Date(wGroup.startTime).getTime()) / 1000
        )
      );
      const exList = Array.from(wGroup.exercises.values()).map((entry, idx) => {
        importedExercises += 1;
        importedSets += entry.sets.length;
        return {
          id: uid(),
          exerciseId: entry.exercise.id,
          exerciseName: entry.exercise.name,
          muscleGroup: entry.exercise.muscleGroup,
          equipment: entry.exercise.equipment,
          exerciseType: entry.exercise.exerciseType,
          sortOrder: idx,
          supersetId: entry.supersetId,
          restTimerSeconds: db.settings.defaultRestTimerSeconds,
          notes: entry.notes,
          sets: entry.sets,
        };
      });

      const createdW: Workout = {
        id: `workout-${uid()}`,
        routineId: null,
        title: wGroup.title,
        description: wGroup.description,
        startTime: wGroup.startTime,
        endTime: wGroup.endTime,
        durationSeconds,
        exercises: exList,
      };
      db.workouts.push(createdW);
      newlyAddedWorkouts.push(createdW);
      importedWorkouts += 1;
    }

    // Optional Smart Routine Builder: build a Routine from the most recent session of each unique title
    const createdRoutines: string[] = [];
    if (autoCreateRoutines && newlyAddedWorkouts.length > 0) {
      const existingRoutineTitles = new Set(db.routines.map((r) => r.title.toLowerCase()));
      const latestByTitle = new Map<string, Workout>();
      for (const w of newlyAddedWorkouts) {
        const key = w.title.toLowerCase();
        const prev = latestByTitle.get(key);
        if (!prev || Date.parse(w.startTime) > Date.parse(prev.startTime)) {
          latestByTitle.set(key, w);
        }
      }

      const now = new Date().toISOString();
      for (const [key, w] of latestByTitle.entries()) {
        if (existingRoutineTitles.has(key)) continue;
        db.routines.push({
          id: `routine-${uid()}`,
          folderId: null,
          title: w.title,
          notes: `Imported from KILO (${w.exercises.length} exercises)`,
          createdAt: now,
          updatedAt: now,
          exercises: w.exercises.map((ex, idx) => ({
            id: uid(),
            exerciseId: ex.exerciseId,
            exerciseName: ex.exerciseName,
            muscleGroup: ex.muscleGroup,
            equipment: ex.equipment,
            exerciseType: ex.exerciseType,
            sortOrder: idx,
            supersetId: ex.supersetId,
            restTimerSeconds: ex.restTimerSeconds,
            notes: ex.notes,
            sets: ex.sets.map((s, sIdx) => ({
              id: uid(),
              setIndex: sIdx,
              setType: s.setType,
              weightKg: s.weightKg,
              reps: s.reps,
              distanceKm: s.distanceKm,
              durationSeconds: s.durationSeconds,
              rpe: s.rpe,
            })),
          })),
        });
        createdRoutines.push(w.title);
      }
    }

    db.exercises.sort((a, b) => a.name.localeCompare(b.name));
    recomputeWorkoutTotalsAndPrs(db);
    writeDb(db);

    const newIds = new Set(newlyAddedWorkouts.map((w) => w.id));
    const totalPrsCalculated = db.workouts
      .filter((w) => newIds.has(w.id))
      .reduce((acc, w) => acc + (w.prCount || 0), 0);

    return {
      importedWorkouts,
      skippedDuplicates,
      importedExercises,
      importedSets,
      createdCustomExercises,
      createdRoutines,
      totalPrsCalculated,
      skippedRows,
    };
  },

  exportWorkoutCsv(): string {
    const db = readDb();
    const header = [
      'title',
      'start_time',
      'end_time',
      'description',
      'exercise_title',
      'superset_id',
      'exercise_notes',
      'set_index',
      'set_type',
      'weight_kg',
      'reps',
      'distance_km',
      'duration_seconds',
      'rpe',
    ].join(',');

    const rows: string[] = [header];
    for (const w of db.workouts) {
      for (const ex of w.exercises) {
        for (let i = 0; i < ex.sets.length; i++) {
          const s = ex.sets[i];
          rows.push(
            [
              csvEscape(w.title),
              csvEscape(w.startTime),
              csvEscape(w.endTime),
              csvEscape(w.description),
              csvEscape(ex.exerciseName || ex.exerciseId),
              csvEscape(ex.supersetId || ''),
              csvEscape(ex.notes || ''),
              i,
              csvEscape(s.setType),
              csvEscape(s.weightKg),
              csvEscape(s.reps),
              csvEscape(s.distanceKm),
              csvEscape(s.durationSeconds),
              csvEscape(s.rpe),
            ].join(',')
          );
        }
      }
    }
    return rows.join('\n');
  },

  exportAllJson(): string {
    return JSON.stringify(readDb(), null, 2);
  },

  buildAiMarkdownSummary(): string {
    const db = readDb();
    const unit = db.settings.weightUnit;
    const lines: string[] = [
      '# KILO Personal Workout Summary',
      `Exported: ${new Date().toLocaleString()} | Unit: ${unit}`,
      '',
      '## Recent Workouts (Last 10)',
    ];

    if (db.workouts.length === 0) {
      lines.push('- No workouts logged yet.');
    } else {
      for (const w of db.workouts.slice(0, 10)) {
        lines.push(
          `### ${w.title} (${formatDateHeader(w.startTime)} · ${formatDurationShort(w.durationSeconds)} · ${formatWeight(w.totalVolumeKg || 0, unit)} volume${w.prCount ? ` · ${w.prCount} PR` : ''})`
        );
        if (w.description) lines.push(`Notes: ${w.description}`);
        for (const ex of w.exercises) {
          const setStrs = ex.sets.map((s) => {
            const prefix = s.setType === 'warmup' ? 'W:' : s.setType === 'failure' ? 'F:' : s.setType === 'dropset' ? 'D:' : '';
            const wStr = s.weightKg != null ? formatWeight(s.weightKg, unit) : 'BW';
            const rStr = s.reps != null ? `${s.reps}` : s.durationSeconds != null ? `${s.durationSeconds}s` : '-';
            return `${prefix}${wStr}×${rStr}`;
          });
          lines.push(`- **${ex.exerciseName || ex.exerciseId}**: ${setStrs.join(', ')}`);
        }
        lines.push('');
      }
    }

    lines.push('## Active Routines');
    if (db.routines.length === 0) {
      lines.push('- No routines saved.');
    } else {
      for (const r of db.routines) {
        const exNames = r.exercises.map((e) => `${e.exerciseName || e.exerciseId} (${e.sets.length} sets)`).join(', ');
        lines.push(`- **${r.title}**: ${exNames}`);
      }
    }

    lines.push('', '## Top Personal Records');
    const prLines: string[] = [];
    for (const ex of db.exercises) {
      const st = this.getExerciseStats(ex.id);
      if (st.bestWeightKg || st.best1rmKg) {
        prLines.push(
          `- **${ex.name}**: Heaviest ${formatWeight(st.bestWeightKg, unit)} | Est. 1RM ${formatWeight(st.best1rmKg, unit)}`
        );
      }
    }
    if (prLines.length === 0) {
      lines.push('- Complete a workout to establish personal records.');
    } else {
      lines.push(...prLines.slice(0, 15));
    }

    return lines.join('\n');
  },
};
