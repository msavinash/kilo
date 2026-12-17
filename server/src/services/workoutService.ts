import crypto from 'node:crypto';
import { getDb } from '../db/index.js';
import type {
  CreateRoutineInput,
  CreateWorkoutInput,
  Exercise,
  ExerciseHistoryEntry,
  ExerciseStats,
  ExerciseType,
  CsvImportResult,
  PersonalRecord,
  PreviousSet,
  Routine,
  RoutineExercise,
  RoutineExerciseInput,
  RoutineFolder,
  RoutineSet,
  SetType,
  Settings,
  UpdateRoutineInput,
  UpdateWorkoutInput,
  Workout,
  WorkoutExercise,
  WorkoutExerciseInput,
  WorkoutSet,
  WorkoutStatsSummary,
  WorkoutSummaryItem,
} from '../types.js';

const LBS_TO_KG = 0.45359237;
const MILES_TO_KM = 1.609344;

export function calculateEpley1rm(weightKg: number | null, reps: number | null): number | null {
  if (weightKg == null || reps == null || weightKg <= 0 || reps <= 0) {
    return null;
  }
  if (reps === 1) {
    return round2(weightKg);
  }
  return round2(weightKg * (1 + reps / 30));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function normalizeSetType(val?: string | null): SetType {
  const s = (val ?? 'normal').toLowerCase().trim();
  if (s === 'warmup' || s === 'warm_up' || s === 'w') return 'warmup';
  if (s === 'failure' || s === 'f') return 'failure';
  if (s === 'dropset' || s === 'drop_set' || s === 'drop' || s === 'd') return 'dropset';
  return 'normal';
}

function mapExerciseRow(row: Record<string, unknown>): Exercise {
  let otherMuscles: string[] = [];
  try {
    const parsed = JSON.parse(String(row.other_muscles || '[]'));
    if (Array.isArray(parsed)) otherMuscles = parsed.map(String);
  } catch {
    otherMuscles = [];
  }
  return {
    id: String(row.id),
    name: String(row.name),
    muscleGroup: String(row.muscle_group),
    otherMuscles,
    equipment: String(row.equipment),
    exerciseType: String(row.exercise_type) as ExerciseType,
    isCustom: Boolean(row.is_custom),
    notes: String(row.notes ?? ''),
    createdAt: String(row.created_at),
  };
}

function mapFolderRow(row: Record<string, unknown>): RoutineFolder {
  return {
    id: String(row.id),
    name: String(row.name),
    orderIndex: Number(row.order_index ?? 0),
    createdAt: String(row.created_at),
  };
}

// ============================================================
// SETTINGS
// ============================================================

export function getSettings(): Settings {
  const db = getDb();
  const row = db.prepare('SELECT * FROM settings WHERE id = 1').get() as Record<string, unknown> | undefined;
  if (!row) {
    return {
      weightUnit: 'kg',
      distanceUnit: 'km',
      defaultRestTimerSeconds: 90,
      rpeTracking: false,
      theme: 'dark',
    };
  }
  return {
    weightUnit: row.weight_unit === 'lbs' ? 'lbs' : 'kg',
    distanceUnit: row.distance_unit === 'miles' ? 'miles' : 'km',
    defaultRestTimerSeconds: Number(row.default_rest_timer_seconds ?? 90),
    rpeTracking: Boolean(row.rpe_tracking),
    theme: row.theme === 'light' ? 'light' : 'dark',
  };
}

export function updateSettings(input: Partial<Settings>): Settings {
  const db = getDb();
  const current = getSettings();
  const next: Settings = {
    weightUnit: input.weightUnit === 'lbs' ? 'lbs' : input.weightUnit === 'kg' ? 'kg' : current.weightUnit,
    distanceUnit:
      input.distanceUnit === 'miles' ? 'miles' : input.distanceUnit === 'km' ? 'km' : current.distanceUnit,
    defaultRestTimerSeconds:
      typeof input.defaultRestTimerSeconds === 'number' && input.defaultRestTimerSeconds >= 0
        ? Math.round(input.defaultRestTimerSeconds)
        : current.defaultRestTimerSeconds,
    rpeTracking: typeof input.rpeTracking === 'boolean' ? input.rpeTracking : current.rpeTracking,
    theme: input.theme === 'light' ? 'light' : input.theme === 'dark' ? 'dark' : current.theme,
  };

  db.prepare(
    `UPDATE settings
     SET weight_unit = ?, distance_unit = ?, default_rest_timer_seconds = ?, rpe_tracking = ?, theme = ?
     WHERE id = 1`
  ).run(next.weightUnit, next.distanceUnit, next.defaultRestTimerSeconds, next.rpeTracking ? 1 : 0, next.theme);

  return next;
}

// ============================================================
// EXERCISES
// ============================================================

export function listExercises(filters?: {
  query?: string;
  muscleGroup?: string;
  equipment?: string;
  customOnly?: boolean;
}): Exercise[] {
  const db = getDb();
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filters?.query && filters.query.trim()) {
    conditions.push('LOWER(name) LIKE ?');
    params.push(`%${filters.query.trim().toLowerCase()}%`);
  }
  if (filters?.muscleGroup && filters.muscleGroup.trim() && filters.muscleGroup !== 'All') {
    conditions.push('LOWER(muscle_group) = ?');
    params.push(filters.muscleGroup.trim().toLowerCase());
  }
  if (filters?.equipment && filters.equipment.trim() && filters.equipment !== 'All') {
    conditions.push('LOWER(equipment) = ?');
    params.push(filters.equipment.trim().toLowerCase());
  }
  if (filters?.customOnly) {
    conditions.push('is_custom = 1');
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db.prepare(`SELECT * FROM exercises ${where} ORDER BY is_custom DESC, name ASC`).all(...params) as Array<
    Record<string, unknown>
  >;
  return rows.map(mapExerciseRow);
}

export function getExercise(idOrName: string): Exercise | null {
  const db = getDb();
  const byId = db.prepare('SELECT * FROM exercises WHERE id = ?').get(idOrName) as Record<string, unknown> | undefined;
  if (byId) return mapExerciseRow(byId);

  const byName = db.prepare('SELECT * FROM exercises WHERE LOWER(name) = LOWER(?)').get(idOrName) as
    | Record<string, unknown>
    | undefined;
  if (byName) return mapExerciseRow(byName);

  return null;
}

export function createCustomExercise(input: {
  name: string;
  muscleGroup: string;
  otherMuscles?: string[];
  equipment?: string;
  exerciseType?: ExerciseType;
  notes?: string;
}): Exercise {
  const db = getDb();
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    throw new Error('Exercise name is required');
  }
  const existing = db.prepare('SELECT * FROM exercises WHERE LOWER(name) = LOWER(?)').get(trimmedName) as
    | Record<string, unknown>
    | undefined;
  if (existing) {
    throw new Error(`Exercise "${trimmedName}" already exists`);
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const muscleGroup = input.muscleGroup?.trim() || 'Other';
  const equipment = input.equipment?.trim() || 'Other';
  const exerciseType: ExerciseType = input.exerciseType || 'weight_reps';
  const otherMuscles = Array.isArray(input.otherMuscles) ? input.otherMuscles : [];
  const notes = input.notes ?? '';

  db.prepare(
    `INSERT INTO exercises (id, name, muscle_group, other_muscles, equipment, exercise_type, is_custom, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`
  ).run(id, trimmedName, muscleGroup, JSON.stringify(otherMuscles), equipment, exerciseType, notes, now);

  return getExercise(id)!;
}

export function deleteCustomExercise(id: string): boolean {
  const db = getDb();
  const existing = db.prepare('SELECT id, is_custom FROM exercises WHERE id = ?').get(id) as
    | { id: string; is_custom: number }
    | undefined;
  if (!existing) return false;
  if (!existing.is_custom) {
    throw new Error('Cannot delete a built-in exercise');
  }
  const res = db.prepare('DELETE FROM exercises WHERE id = ?').run(id);
  return res.changes > 0;
}

function resolveOrCreateExerciseId(
  exerciseId?: string,
  exerciseName?: string,
  createdTracker?: string[]
): string {
  const db = getDb();
  if (exerciseId) {
    const found = db.prepare('SELECT id FROM exercises WHERE id = ?').get(exerciseId) as { id: string } | undefined;
    if (found) return found.id;
  }
  if (exerciseName && exerciseName.trim()) {
    const trimmed = exerciseName.trim();
    const byName = db.prepare('SELECT id FROM exercises WHERE LOWER(name) = LOWER(?)').get(trimmed) as
      | { id: string }
      | undefined;
    if (byName) return byName.id;

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO exercises (id, name, muscle_group, other_muscles, equipment, exercise_type, is_custom, notes, created_at)
       VALUES (?, ?, 'Other', '[]', 'Other', 'weight_reps', 1, '', ?)`
    ).run(id, trimmed, now);
    if (createdTracker) createdTracker.push(trimmed);
    return id;
  }
  throw new Error('Either exerciseId or exerciseName is required');
}

export function getPreviousSetsForExercise(exerciseId: string): PreviousSet[] {
  const db = getDb();
  const ex = getExercise(exerciseId);
  if (!ex) return [];

  const latestWe = db
    .prepare(
      `SELECT we.id
       FROM workout_exercises we
       JOIN workouts w ON w.id = we.workout_id
       WHERE we.exercise_id = ?
       ORDER BY w.start_time DESC, w.created_at DESC
       LIMIT 1`
    )
    .get(ex.id) as { id: string } | undefined;

  if (!latestWe) return [];

  const sets = db
    .prepare(
      `SELECT set_index, set_type, weight_kg, reps, distance_km, duration_seconds, rpe
       FROM workout_sets
       WHERE workout_exercise_id = ? AND completed = 1
       ORDER BY set_index ASC`
    )
    .all(latestWe.id) as Array<Record<string, unknown>>;

  return sets.map((s) => ({
    setIndex: Number(s.set_index),
    setType: normalizeSetType(String(s.set_type)),
    weightKg: s.weight_kg != null ? Number(s.weight_kg) : null,
    reps: s.reps != null ? Number(s.reps) : null,
    distanceKm: s.distance_km != null ? Number(s.distance_km) : null,
    durationSeconds: s.duration_seconds != null ? Number(s.duration_seconds) : null,
    rpe: s.rpe != null ? Number(s.rpe) : null,
  }));
}

export function getExerciseHistory(exerciseIdOrName: string, limit = 50): ExerciseHistoryEntry[] {
  const db = getDb();
  const ex = getExercise(exerciseIdOrName);
  if (!ex) return [];

  const weRows = db
    .prepare(
      `SELECT we.id as we_id, we.notes as we_notes, w.id as workout_id, w.title as workout_title, w.start_time
       FROM workout_exercises we
       JOIN workouts w ON w.id = we.workout_id
       WHERE we.exercise_id = ?
       ORDER BY w.start_time DESC, w.created_at DESC
       LIMIT ?`
    )
    .all(ex.id, Math.max(1, Math.min(limit, 500))) as Array<Record<string, unknown>>;

  const getSetsStmt = db.prepare(
    `SELECT * FROM workout_sets WHERE workout_exercise_id = ? ORDER BY set_index ASC`
  );

  return weRows.map((row) => {
    const rawSets = getSetsStmt.all(String(row.we_id)) as Array<Record<string, unknown>>;
    const sets: WorkoutSet[] = rawSets.map(mapWorkoutSetRow);

    let bestWeightKg: number | null = null;
    let best1rmKg: number | null = null;
    let bestSetVolumeKg: number | null = null;
    let totalVolumeKg = 0;

    for (const s of sets) {
      if (!s.completed) continue;
      if (s.weightKg != null && s.reps != null && s.weightKg > 0 && s.reps > 0) {
        const vol = round2(s.weightKg * s.reps);
        totalVolumeKg = round2(totalVolumeKg + vol);
        if (s.setType !== 'warmup') {
          if (bestWeightKg == null || s.weightKg > bestWeightKg) bestWeightKg = s.weightKg;
          const est = calculateEpley1rm(s.weightKg, s.reps);
          if (est != null && (best1rmKg == null || est > best1rmKg)) best1rmKg = est;
          if (bestSetVolumeKg == null || vol > bestSetVolumeKg) bestSetVolumeKg = vol;
        }
      }
    }

    return {
      workoutId: String(row.workout_id),
      workoutTitle: String(row.workout_title),
      startTime: String(row.start_time),
      notes: String(row.we_notes ?? ''),
      sets,
      bestWeightKg,
      best1rmKg,
      bestSetVolumeKg,
      totalVolumeKg,
    };
  });
}

export function getExerciseStats(exerciseIdOrName: string): ExerciseStats | null {
  const ex = getExercise(exerciseIdOrName);
  if (!ex) return null;

  const historyDesc = getExerciseHistory(ex.id, 500);
  const historyAsc = [...historyDesc].reverse();

  let totalSets = 0;
  let totalVolumeKg = 0;
  let bestWeightKg: number | null = null;
  let bestWeightReps: number | null = null;
  let bestWeightDate: string | null = null;
  let best1rmKg: number | null = null;
  let best1rmDate: string | null = null;
  let bestSetVolumeKg: number | null = null;
  let bestSetVolumeDate: string | null = null;
  let bestSessionVolumeKg: number | null = null;
  let bestSessionVolumeDate: string | null = null;

  const historyPoints: ExerciseStats['historyPoints'] = [];

  for (const entry of historyAsc) {
    let sessionSets = 0;
    for (const s of entry.sets) {
      if (!s.completed) continue;
      sessionSets += 1;
      if (s.setType === 'warmup') continue;
      if (s.weightKg != null && s.reps != null && s.weightKg > 0 && s.reps > 0) {
        if (
          bestWeightKg == null ||
          s.weightKg > bestWeightKg ||
          (s.weightKg === bestWeightKg && (bestWeightReps == null || s.reps > bestWeightReps))
        ) {
          bestWeightKg = s.weightKg;
          bestWeightReps = s.reps;
          bestWeightDate = entry.startTime;
        }
        const est = calculateEpley1rm(s.weightKg, s.reps);
        if (est != null && (best1rmKg == null || est > best1rmKg)) {
          best1rmKg = est;
          best1rmDate = entry.startTime;
        }
        const setVol = round2(s.weightKg * s.reps);
        if (bestSetVolumeKg == null || setVol > bestSetVolumeKg) {
          bestSetVolumeKg = setVol;
          bestSetVolumeDate = entry.startTime;
        }
      }
    }

    totalSets += sessionSets;
    totalVolumeKg = round2(totalVolumeKg + entry.totalVolumeKg);

    if (entry.totalVolumeKg > 0 && (bestSessionVolumeKg == null || entry.totalVolumeKg > bestSessionVolumeKg)) {
      bestSessionVolumeKg = entry.totalVolumeKg;
      bestSessionVolumeDate = entry.startTime;
    }

    historyPoints.push({
      date: entry.startTime,
      workoutId: entry.workoutId,
      heaviestWeightKg: entry.bestWeightKg,
      estimated1rmKg: entry.best1rmKg,
      bestSetVolumeKg: entry.bestSetVolumeKg,
      sessionVolumeKg: entry.totalVolumeKg,
    });
  }

  return {
    exerciseId: ex.id,
    exerciseName: ex.name,
    totalSessions: historyAsc.length,
    totalSets,
    totalVolumeKg,
    bestWeightKg,
    bestWeightReps,
    bestWeightDate,
    best1rmKg,
    best1rmDate,
    bestSetVolumeKg,
    bestSetVolumeDate,
    bestSessionVolumeKg,
    bestSessionVolumeDate,
    historyPoints,
  };
}

// ============================================================
// ROUTINE FOLDERS
// ============================================================

export function listFolders(): RoutineFolder[] {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM routine_folders ORDER BY order_index ASC, created_at ASC').all() as Array<
    Record<string, unknown>
  >;
  return rows.map(mapFolderRow);
}

export function createFolder(input: { name: string; orderIndex?: number }): RoutineFolder {
  const db = getDb();
  const name = input.name.trim();
  if (!name) throw new Error('Folder name is required');
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const maxOrder = (
    db.prepare('SELECT COALESCE(MAX(order_index), -1) as m FROM routine_folders').get() as { m: number }
  ).m;
  const orderIndex = typeof input.orderIndex === 'number' ? input.orderIndex : maxOrder + 1;

  db.prepare('INSERT INTO routine_folders (id, name, order_index, created_at) VALUES (?, ?, ?, ?)').run(
    id,
    name,
    orderIndex,
    now
  );

  return { id, name, orderIndex, createdAt: now };
}

export function updateFolder(id: string, input: { name?: string; orderIndex?: number }): RoutineFolder | null {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM routine_folders WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!existing) return null;

  const name = input.name !== undefined ? input.name.trim() : String(existing.name);
  if (!name) throw new Error('Folder name cannot be empty');
  const orderIndex = input.orderIndex !== undefined ? input.orderIndex : Number(existing.order_index);

  db.prepare('UPDATE routine_folders SET name = ?, order_index = ? WHERE id = ?').run(name, orderIndex, id);
  return { id, name, orderIndex, createdAt: String(existing.created_at) };
}

export function deleteFolder(id: string): boolean {
  const db = getDb();
  const res = db.prepare('DELETE FROM routine_folders WHERE id = ?').run(id);
  return res.changes > 0;
}

// ============================================================
// ROUTINES
// ============================================================

function loadRoutineExercises(routineId: string): RoutineExercise[] {
  const db = getDb();
  const reRows = db
    .prepare(
      `SELECT re.*, e.name as exercise_name, e.muscle_group, e.equipment, e.exercise_type
       FROM routine_exercises re
       JOIN exercises e ON e.id = re.exercise_id
       WHERE re.routine_id = ?
       ORDER BY re.order_index ASC`
    )
    .all(routineId) as Array<Record<string, unknown>>;

  const getSets = db.prepare('SELECT * FROM routine_sets WHERE routine_exercise_id = ? ORDER BY set_index ASC');

  return reRows.map((re) => {
    const rawSets = getSets.all(String(re.id)) as Array<Record<string, unknown>>;
    const sets: RoutineSet[] = rawSets.map((s) => ({
      id: String(s.id),
      setIndex: Number(s.set_index),
      setType: normalizeSetType(String(s.set_type)),
      weightKg: s.weight_kg != null ? Number(s.weight_kg) : null,
      reps: s.reps != null ? Number(s.reps) : null,
      repRangeStart: s.rep_range_start != null ? Number(s.rep_range_start) : null,
      repRangeEnd: s.rep_range_end != null ? Number(s.rep_range_end) : null,
      distanceKm: s.distance_km != null ? Number(s.distance_km) : null,
      durationSeconds: s.duration_seconds != null ? Number(s.duration_seconds) : null,
      rpe: s.rpe != null ? Number(s.rpe) : null,
    }));

    return {
      id: String(re.id),
      exerciseId: String(re.exercise_id),
      exerciseName: String(re.exercise_name),
      muscleGroup: String(re.muscle_group),
      equipment: String(re.equipment),
      exerciseType: String(re.exercise_type) as ExerciseType,
      orderIndex: Number(re.order_index),
      supersetId: re.superset_id != null ? String(re.superset_id) : null,
      restTimerSeconds: Number(re.rest_timer_seconds ?? 90),
      notes: String(re.notes ?? ''),
      sets,
    };
  });
}

export function listRoutines(): Routine[] {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM routines ORDER BY order_index ASC, created_at ASC').all() as Array<
    Record<string, unknown>
  >;

  return rows.map((r) => ({
    id: String(r.id),
    title: String(r.title),
    folderId: r.folder_id != null ? String(r.folder_id) : null,
    notes: String(r.notes ?? ''),
    orderIndex: Number(r.order_index ?? 0),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    exercises: loadRoutineExercises(String(r.id)),
  }));
}

export function getRoutine(id: string): Routine | null {
  const db = getDb();
  const r = db.prepare('SELECT * FROM routines WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!r) return null;

  return {
    id: String(r.id),
    title: String(r.title),
    folderId: r.folder_id != null ? String(r.folder_id) : null,
    notes: String(r.notes ?? ''),
    orderIndex: Number(r.order_index ?? 0),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    exercises: loadRoutineExercises(String(r.id)),
  };
}

function insertRoutineExercises(routineId: string, exercises: RoutineExerciseInput[]): void {
  const db = getDb();
  const insertRe = db.prepare(
    `INSERT INTO routine_exercises (id, routine_id, exercise_id, order_index, superset_id, rest_timer_seconds, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const insertSet = db.prepare(
    `INSERT INTO routine_sets (id, routine_exercise_id, set_index, set_type, weight_kg, reps, rep_range_start, rep_range_end, distance_km, duration_seconds, rpe)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  exercises.forEach((ex, eIdx) => {
    const resolvedExId = resolveOrCreateExerciseId(ex.exerciseId, ex.exerciseName);
    const reId = crypto.randomUUID();
    insertRe.run(
      reId,
      routineId,
      resolvedExId,
      eIdx,
      ex.supersetId ?? null,
      ex.restTimerSeconds ?? 90,
      ex.notes ?? ''
    );

    (ex.sets ?? []).forEach((s, sIdx) => {
      insertSet.run(
        crypto.randomUUID(),
        reId,
        sIdx,
        normalizeSetType(s.setType),
        s.weightKg ?? null,
        s.reps ?? null,
        s.repRangeStart ?? null,
        s.repRangeEnd ?? null,
        s.distanceKm ?? null,
        s.durationSeconds ?? null,
        s.rpe ?? null
      );
    });
  });
}

export function createRoutine(input: CreateRoutineInput): Routine {
  const db = getDb();
  const title = input.title?.trim();
  if (!title) throw new Error('Routine title is required');

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const maxOrder = (db.prepare('SELECT COALESCE(MAX(order_index), -1) as m FROM routines').get() as { m: number }).m;
  const orderIndex = typeof input.orderIndex === 'number' ? input.orderIndex : maxOrder + 1;

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO routines (id, title, folder_id, notes, order_index, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(id, title, input.folderId ?? null, input.notes ?? '', orderIndex, now, now);

    insertRoutineExercises(id, input.exercises ?? []);
  });
  tx();

  return getRoutine(id)!;
}

export function updateRoutine(id: string, input: UpdateRoutineInput): Routine | null {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM routines WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return null;

  const now = new Date().toISOString();
  const title = input.title !== undefined ? input.title.trim() : String(existing.title);
  if (!title) throw new Error('Routine title cannot be empty');
  const folderId = input.folderId !== undefined ? input.folderId : (existing.folder_id as string | null);
  const notes = input.notes !== undefined ? input.notes : String(existing.notes ?? '');
  const orderIndex = input.orderIndex !== undefined ? input.orderIndex : Number(existing.order_index ?? 0);

  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE routines SET title = ?, folder_id = ?, notes = ?, order_index = ?, updated_at = ? WHERE id = ?`
    ).run(title, folderId, notes, orderIndex, now, id);

    if (input.exercises !== undefined) {
      db.prepare('DELETE FROM routine_exercises WHERE routine_id = ?').run(id);
      insertRoutineExercises(id, input.exercises);
    }
  });
  tx();

  return getRoutine(id);
}

export function deleteRoutine(id: string): boolean {
  const db = getDb();
  const res = db.prepare('DELETE FROM routines WHERE id = ?').run(id);
  return res.changes > 0;
}

// ============================================================
// WORKOUTS & PR CALCULATION
// ============================================================

function mapWorkoutSetRow(s: Record<string, unknown>): WorkoutSet {
  return {
    id: String(s.id),
    setIndex: Number(s.set_index),
    setType: normalizeSetType(String(s.set_type)),
    weightKg: s.weight_kg != null ? Number(s.weight_kg) : null,
    reps: s.reps != null ? Number(s.reps) : null,
    distanceKm: s.distance_km != null ? Number(s.distance_km) : null,
    durationSeconds: s.duration_seconds != null ? Number(s.duration_seconds) : null,
    rpe: s.rpe != null ? Number(s.rpe) : null,
    completed: Boolean(s.completed),
    isPrWeight: Boolean(s.is_pr_weight),
    isPr1rm: Boolean(s.is_pr_1rm),
    isPrVolume: Boolean(s.is_pr_volume),
  };
}

interface HistoricalPrBaselines {
  maxWeight: number;
  max1rm: number;
  maxVolume: number;
}

function getHistoricalPrBaselines(
  exerciseId: string,
  beforeStartTime?: string,
  excludeWorkoutId?: string
): HistoricalPrBaselines {
  const db = getDb();
  const conditions = [
    'we.exercise_id = ?',
    'ws.completed = 1',
    "ws.set_type != 'warmup'",
    'ws.weight_kg IS NOT NULL AND ws.weight_kg > 0',
    'ws.reps IS NOT NULL AND ws.reps > 0',
  ];
  const params: unknown[] = [exerciseId];

  if (beforeStartTime) {
    conditions.push('w.start_time <= ?');
    params.push(beforeStartTime);
  }
  if (excludeWorkoutId) {
    conditions.push('w.id != ?');
    params.push(excludeWorkoutId);
  }

  const rows = db
    .prepare(
      `SELECT ws.weight_kg, ws.reps
       FROM workout_sets ws
       JOIN workout_exercises we ON we.id = ws.workout_exercise_id
       JOIN workouts w ON w.id = we.workout_id
       WHERE ${conditions.join(' AND ')}`
    )
    .all(...params) as Array<{ weight_kg: number; reps: number }>;

  let maxWeight = 0;
  let max1rm = 0;
  let maxVolume = 0;

  for (const r of rows) {
    if (r.weight_kg > maxWeight) maxWeight = r.weight_kg;
    const est = calculateEpley1rm(r.weight_kg, r.reps) ?? 0;
    if (est > max1rm) max1rm = est;
    const vol = round2(r.weight_kg * r.reps);
    if (vol > maxVolume) maxVolume = vol;
  }

  return { maxWeight, max1rm, maxVolume };
}

function insertWorkoutExercisesWithPrs(
  workoutId: string,
  startTime: string,
  exercises: WorkoutExerciseInput[],
  createdTracker?: string[]
): void {
  const db = getDb();
  const insertWe = db.prepare(
    `INSERT INTO workout_exercises (id, workout_id, exercise_id, order_index, superset_id, rest_timer_seconds, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const insertSet = db.prepare(
    `INSERT INTO workout_sets (id, workout_exercise_id, set_index, set_type, weight_kg, reps, distance_km, duration_seconds, rpe, completed, is_pr_weight, is_pr_1rm, is_pr_volume)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const baselineCache = new Map<string, HistoricalPrBaselines>();

  exercises.forEach((ex, eIdx) => {
    const resolvedExId = resolveOrCreateExerciseId(ex.exerciseId, ex.exerciseName, createdTracker);
    const weId = crypto.randomUUID();
    insertWe.run(
      weId,
      workoutId,
      resolvedExId,
      eIdx,
      ex.supersetId ?? null,
      ex.restTimerSeconds ?? 90,
      ex.notes ?? ''
    );

    let baseline = baselineCache.get(resolvedExId);
    if (!baseline) {
      baseline = getHistoricalPrBaselines(resolvedExId, startTime, workoutId);
      baselineCache.set(resolvedExId, baseline);
    }

    (ex.sets ?? []).forEach((s, sIdx) => {
      const setType = normalizeSetType(s.setType);
      const completed = s.completed !== false;
      const weightKg = s.weightKg != null && !Number.isNaN(Number(s.weightKg)) ? round2(Number(s.weightKg)) : null;
      const reps = s.reps != null && !Number.isNaN(Number(s.reps)) ? Math.round(Number(s.reps)) : null;
      const distanceKm =
        s.distanceKm != null && !Number.isNaN(Number(s.distanceKm)) ? round2(Number(s.distanceKm)) : null;
      const durationSeconds =
        s.durationSeconds != null && !Number.isNaN(Number(s.durationSeconds))
          ? Math.round(Number(s.durationSeconds))
          : null;
      const rpe = s.rpe != null && !Number.isNaN(Number(s.rpe)) ? round2(Number(s.rpe)) : null;

      let isPrWeight = false;
      let isPr1rm = false;
      let isPrVolume = false;

      if (completed && setType !== 'warmup' && weightKg != null && weightKg > 0 && reps != null && reps > 0) {
        if (weightKg > baseline.maxWeight) {
          isPrWeight = true;
          baseline.maxWeight = weightKg;
        }
        const est1rm = calculateEpley1rm(weightKg, reps) ?? 0;
        if (est1rm > baseline.max1rm) {
          isPr1rm = true;
          baseline.max1rm = est1rm;
        }
        const setVol = round2(weightKg * reps);
        if (setVol > baseline.maxVolume) {
          isPrVolume = true;
          baseline.maxVolume = setVol;
        }
      }

      insertSet.run(
        crypto.randomUUID(),
        weId,
        sIdx,
        setType,
        weightKg,
        reps,
        distanceKm,
        durationSeconds,
        rpe,
        completed ? 1 : 0,
        isPrWeight ? 1 : 0,
        isPr1rm ? 1 : 0,
        isPrVolume ? 1 : 0
      );
    });
  });
}

function hydrateWorkout(row: Record<string, unknown>): Workout {
  const db = getDb();
  const workoutId = String(row.id);

  const weRows = db
    .prepare(
      `SELECT we.*, e.name as exercise_name, e.muscle_group, e.equipment, e.exercise_type
       FROM workout_exercises we
       JOIN exercises e ON e.id = we.exercise_id
       WHERE we.workout_id = ?
       ORDER BY we.order_index ASC`
    )
    .all(workoutId) as Array<Record<string, unknown>>;

  const getSets = db.prepare('SELECT * FROM workout_sets WHERE workout_exercise_id = ? ORDER BY set_index ASC');

  let totalVolumeKg = 0;
  let totalSets = 0;
  let prCount = 0;

  const exercises: WorkoutExercise[] = weRows.map((we) => {
    const rawSets = getSets.all(String(we.id)) as Array<Record<string, unknown>>;
    const sets = rawSets.map(mapWorkoutSetRow);

    for (const s of sets) {
      if (s.completed) {
        totalSets += 1;
        if (s.weightKg != null && s.reps != null && s.weightKg > 0 && s.reps > 0) {
          totalVolumeKg = round2(totalVolumeKg + s.weightKg * s.reps);
        }
        if (s.isPrWeight || s.isPr1rm || s.isPrVolume) {
          prCount += 1;
        }
      }
    }

    return {
      id: String(we.id),
      exerciseId: String(we.exercise_id),
      exerciseName: String(we.exercise_name),
      muscleGroup: String(we.muscle_group),
      equipment: String(we.equipment),
      exerciseType: String(we.exercise_type) as ExerciseType,
      orderIndex: Number(we.order_index),
      supersetId: we.superset_id != null ? String(we.superset_id) : null,
      restTimerSeconds: Number(we.rest_timer_seconds ?? 90),
      notes: String(we.notes ?? ''),
      sets,
    };
  });

  return {
    id: workoutId,
    title: String(row.title),
    description: String(row.description ?? ''),
    routineId: row.routine_id != null ? String(row.routine_id) : null,
    startTime: String(row.start_time),
    endTime: String(row.end_time),
    durationSeconds: Number(row.duration_seconds ?? 0),
    totalVolumeKg,
    totalSets,
    prCount,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    exercises,
  };
}

export function listWorkouts(options?: { limit?: number; offset?: number }): WorkoutSummaryItem[] {
  const db = getDb();
  const limit = Math.max(1, Math.min(options?.limit ?? 50, 200));
  const offset = Math.max(0, options?.offset ?? 0);

  const rows = db
    .prepare('SELECT * FROM workouts ORDER BY start_time DESC, created_at DESC LIMIT ? OFFSET ?')
    .all(limit, offset) as Array<Record<string, unknown>>;

  return rows.map((row) => {
    const full = hydrateWorkout(row);
    return {
      id: full.id,
      title: full.title,
      description: full.description,
      routineId: full.routineId,
      startTime: full.startTime,
      endTime: full.endTime,
      durationSeconds: full.durationSeconds,
      totalVolumeKg: full.totalVolumeKg,
      totalSets: full.totalSets,
      prCount: full.prCount,
      exerciseSummary: full.exercises.map((ex) => {
        const completedSets = ex.sets.filter((s) => s.completed);
        let bestSet: WorkoutSummaryItem['exerciseSummary'][number]['bestSet'] = null;
        let bestScore = -1;
        for (const s of completedSets) {
          const score =
            s.weightKg != null && s.reps != null
              ? s.weightKg * (1 + s.reps / 30)
              : s.reps != null
                ? s.reps
                : s.durationSeconds != null
                  ? s.durationSeconds
                  : 0;
          if (score > bestScore) {
            bestScore = score;
            bestSet = {
              weightKg: s.weightKg,
              reps: s.reps,
              durationSeconds: s.durationSeconds,
              distanceKm: s.distanceKm,
            };
          }
        }
        return {
          exerciseId: ex.exerciseId,
          exerciseName: ex.exerciseName,
          muscleGroup: ex.muscleGroup,
          setCount: completedSets.length,
          bestSet,
        };
      }),
    };
  });
}

export function getWorkout(id: string): Workout | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM workouts WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!row) return null;
  return hydrateWorkout(row);
}

export function createWorkout(input: CreateWorkoutInput, createdTracker?: string[]): Workout {
  const db = getDb();
  const title = input.title?.trim() || 'Workout';
  const now = new Date().toISOString();
  const endTime = input.endTime ? new Date(input.endTime).toISOString() : now;
  const startTime = input.startTime ? new Date(input.startTime).toISOString() : endTime;
  const durationSeconds = Math.max(
    0,
    Math.round((new Date(endTime).getTime() - new Date(startTime).getTime()) / 1000)
  );

  const id = crypto.randomUUID();
  const routineId = input.routineId ?? null;

  const tx = db.transaction(() => {
    // Verify routineId exists if provided
    let validRoutineId: string | null = routineId;
    if (validRoutineId) {
      const r = db.prepare('SELECT id FROM routines WHERE id = ?').get(validRoutineId);
      if (!r) validRoutineId = null;
    }

    db.prepare(
      `INSERT INTO workouts (id, title, description, routine_id, start_time, end_time, duration_seconds, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, title, input.description ?? '', validRoutineId, startTime, endTime, durationSeconds, now, now);

    insertWorkoutExercisesWithPrs(id, startTime, input.exercises ?? [], createdTracker);
  });
  tx();

  return getWorkout(id)!;
}

export function updateWorkout(id: string, input: UpdateWorkoutInput): Workout | null {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM workouts WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return null;

  const now = new Date().toISOString();
  const title = input.title !== undefined ? input.title.trim() || 'Workout' : String(existing.title);
  const description = input.description !== undefined ? input.description : String(existing.description ?? '');
  const routineId = input.routineId !== undefined ? input.routineId : (existing.routine_id as string | null);
  const startTime = input.startTime ? new Date(input.startTime).toISOString() : String(existing.start_time);
  const endTime = input.endTime ? new Date(input.endTime).toISOString() : String(existing.end_time);
  const durationSeconds = Math.max(
    0,
    Math.round((new Date(endTime).getTime() - new Date(startTime).getTime()) / 1000)
  );

  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE workouts
       SET title = ?, description = ?, routine_id = ?, start_time = ?, end_time = ?, duration_seconds = ?, updated_at = ?
       WHERE id = ?`
    ).run(title, description, routineId, startTime, endTime, durationSeconds, now, id);

    if (input.exercises !== undefined) {
      db.prepare('DELETE FROM workout_exercises WHERE workout_id = ?').run(id);
      insertWorkoutExercisesWithPrs(id, startTime, input.exercises);
    }
  });
  tx();

  return getWorkout(id);
}

export function deleteWorkout(id: string): boolean {
  const db = getDb();
  const res = db.prepare('DELETE FROM workouts WHERE id = ?').run(id);
  return res.changes > 0;
}

// ============================================================
// PERSONAL RECORDS & STATS SUMMARY
// ============================================================

export function getPersonalRecords(exerciseId?: string): PersonalRecord[] {
  const db = getDb();

  let exerciseIds: Array<{ id: string; name: string; muscle_group: string; equipment: string }>;
  if (exerciseId) {
    const ex = getExercise(exerciseId);
    if (!ex) return [];
    exerciseIds = [{ id: ex.id, name: ex.name, muscle_group: ex.muscleGroup, equipment: ex.equipment }];
  } else {
    exerciseIds = db
      .prepare(
        `SELECT DISTINCT e.id, e.name, e.muscle_group, e.equipment
         FROM exercises e
         JOIN workout_exercises we ON we.exercise_id = e.id
         ORDER BY e.name ASC`
      )
      .all() as Array<{ id: string; name: string; muscle_group: string; equipment: string }>;
  }

  const results: PersonalRecord[] = [];
  for (const ex of exerciseIds) {
    const stats = getExerciseStats(ex.id);
    if (!stats || (stats.bestWeightKg == null && stats.best1rmKg == null && stats.bestSetVolumeKg == null)) {
      continue;
    }
    results.push({
      exerciseId: ex.id,
      exerciseName: ex.name,
      muscleGroup: ex.muscle_group,
      equipment: ex.equipment,
      bestWeightKg: stats.bestWeightKg,
      bestWeightReps: stats.bestWeightReps,
      bestWeightDate: stats.bestWeightDate,
      best1rmKg: stats.best1rmKg,
      best1rmDate: stats.best1rmDate,
      bestSetVolumeKg: stats.bestSetVolumeKg,
      bestSetVolumeDate: stats.bestSetVolumeDate,
    });
  }

  return results;
}

export function getWorkoutStatsSummary(days = 30): WorkoutStatsSummary {
  const db = getDb();
  const clampedDays = Math.max(1, Math.min(days, 3650));
  const cutoff = new Date(Date.now() - clampedDays * 86400_000).toISOString();

  const rows = db
    .prepare('SELECT * FROM workouts WHERE start_time >= ? ORDER BY start_time ASC')
    .all(cutoff) as Array<Record<string, unknown>>;

  let totalVolumeKg = 0;
  let totalSets = 0;
  let totalDurationSeconds = 0;
  let totalPrs = 0;

  const weekMap = new Map<string, { count: number; volumeKg: number }>();
  const muscleMap = new Map<string, { sets: number; volumeKg: number }>();

  for (const row of rows) {
    const w = hydrateWorkout(row);
    totalVolumeKg = round2(totalVolumeKg + w.totalVolumeKg);
    totalSets += w.totalSets;
    totalDurationSeconds += w.durationSeconds;
    totalPrs += w.prCount;

    const d = new Date(w.startTime);
    const dayOfWeek = (d.getUTCDay() + 6) % 7; // Monday = 0
    const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dayOfWeek));
    const weekKey = monday.toISOString().slice(0, 10);
    const prevWeek = weekMap.get(weekKey) ?? { count: 0, volumeKg: 0 };
    weekMap.set(weekKey, {
      count: prevWeek.count + 1,
      volumeKg: round2(prevWeek.volumeKg + w.totalVolumeKg),
    });

    for (const ex of w.exercises) {
      let exSets = 0;
      let exVol = 0;
      for (const s of ex.sets) {
        if (!s.completed) continue;
        exSets += 1;
        if (s.weightKg != null && s.reps != null && s.weightKg > 0 && s.reps > 0) {
          exVol = round2(exVol + s.weightKg * s.reps);
        }
      }
      if (exSets > 0) {
        const prevM = muscleMap.get(ex.muscleGroup) ?? { sets: 0, volumeKg: 0 };
        muscleMap.set(ex.muscleGroup, {
          sets: prevM.sets + exSets,
          volumeKg: round2(prevM.volumeKg + exVol),
        });
      }
    }
  }

  // Compute current streak in days (consecutive days ending today or yesterday)
  const allDates = (
    db.prepare('SELECT DISTINCT substr(start_time, 1, 10) as d FROM workouts ORDER BY d DESC').all() as Array<{
      d: string;
    }>
  ).map((r) => r.d);

  let currentStreakDays = 0;
  if (allDates.length > 0) {
    const todayStr = new Date().toISOString().slice(0, 10);
    const yesterdayStr = new Date(Date.now() - 86400_000).toISOString().slice(0, 10);
    if (allDates[0] === todayStr || allDates[0] === yesterdayStr) {
      let expected = new Date(`${allDates[0]}T00:00:00Z`).getTime();
      for (const ds of allDates) {
        const t = new Date(`${ds}T00:00:00Z`).getTime();
        if (t === expected) {
          currentStreakDays += 1;
          expected -= 86400_000;
        } else {
          break;
        }
      }
    }
  }

  return {
    days: clampedDays,
    totalWorkouts: rows.length,
    totalVolumeKg,
    totalSets,
    totalDurationSeconds,
    totalPrs,
    currentStreakDays,
    workoutsPerWeek: Array.from(weekMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([weekStart, v]) => ({ weekStart, count: v.count, volumeKg: v.volumeKg })),
    muscleGroupBreakdown: Array.from(muscleMap.entries())
      .sort((a, b) => b[1].sets - a[1].sets)
      .map(([muscleGroup, v]) => ({ muscleGroup, sets: v.sets, volumeKg: v.volumeKg })),
  };
}

// ============================================================
// WORKOUT CSV IMPORT & EXPORT
// ============================================================

function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const text = csvText.replace(/^\uFEFF/, ''); // strip UTF-8 BOM

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r') {
        if (text[i + 1] === '\n') i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else if (ch === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

function parseWorkoutTimestamp(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return new Date().toISOString();
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString();
  }
  // Human-readable timestamp example: "12 May 2024, 10:30"
  const normalized = trimmed.replace(',', '');
  const parsed2 = new Date(normalized);
  if (!Number.isNaN(parsed2.getTime())) {
    return parsed2.toISOString();
  }
  return new Date().toISOString();
}

function parseOptionalNumber(raw?: string): number | null {
  if (raw === undefined || raw === null) return null;
  const t = raw.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export function importWorkoutCsv(csvText: string): CsvImportResult {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    return {
      importedWorkouts: 0,
      importedExercises: 0,
      importedSets: 0,
      createdCustomExercises: [],
      skippedRows: 0,
    };
  }

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const colIndex = (name: string): number => headers.indexOf(name);

  const idxTitle = colIndex('title');
  const idxStart = colIndex('start_time');
  const idxEnd = colIndex('end_time');
  const idxDesc = colIndex('description');
  const idxExTitle = colIndex('exercise_title');
  const idxSuperset = colIndex('superset_id');
  const idxExNotes = colIndex('exercise_notes');
  const idxSetType = colIndex('set_type');
  const idxWeightKg = colIndex('weight_kg');
  const idxWeightLbs = colIndex('weight_lbs');
  const idxReps = colIndex('reps');
  const idxDistKm = colIndex('distance_km');
  const idxDistMiles = colIndex('distance_miles');
  const idxDuration = colIndex('duration_seconds');
  const idxRpe = colIndex('rpe');

  if (idxTitle === -1 || idxExTitle === -1) {
    throw new Error('Invalid workout CSV: missing required columns "title" and "exercise_title"');
  }

  interface GroupedWorkout {
    title: string;
    startTime: string;
    endTime: string;
    description: string;
    exercises: Array<{
      key: string;
      exerciseName: string;
      supersetId: string | null;
      notes: string;
      sets: WorkoutExerciseInput['sets'];
    }>;
  }

  const workoutMap = new Map<string, GroupedWorkout>();
  let skippedRows = 0;

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const title = (r[idxTitle] ?? '').trim();
    const exerciseName = (r[idxExTitle] ?? '').trim();
    if (!title || !exerciseName) {
      skippedRows++;
      continue;
    }

    const startRaw = idxStart !== -1 ? (r[idxStart] ?? '').trim() : '';
    const endRaw = idxEnd !== -1 ? (r[idxEnd] ?? '').trim() : startRaw;
    const startTime = parseWorkoutTimestamp(startRaw);
    const endTime = endRaw ? parseWorkoutTimestamp(endRaw) : startTime;
    const description = idxDesc !== -1 ? (r[idxDesc] ?? '').trim() : '';
    const supersetRaw = idxSuperset !== -1 ? (r[idxSuperset] ?? '').trim() : '';
    const supersetId = supersetRaw || null;
    const notes = idxExNotes !== -1 ? (r[idxExNotes] ?? '').trim() : '';
    const setType = normalizeSetType(idxSetType !== -1 ? r[idxSetType] : 'normal');

    let weightKg = idxWeightKg !== -1 ? parseOptionalNumber(r[idxWeightKg]) : null;
    if (weightKg === null && idxWeightLbs !== -1) {
      const lbs = parseOptionalNumber(r[idxWeightLbs]);
      if (lbs !== null) weightKg = round2(lbs * LBS_TO_KG);
    }

    const reps = idxReps !== -1 ? parseOptionalNumber(r[idxReps]) : null;

    let distanceKm = idxDistKm !== -1 ? parseOptionalNumber(r[idxDistKm]) : null;
    if (distanceKm === null && idxDistMiles !== -1) {
      const miles = parseOptionalNumber(r[idxDistMiles]);
      if (miles !== null) distanceKm = round2(miles * MILES_TO_KM);
    }

    const durationSeconds = idxDuration !== -1 ? parseOptionalNumber(r[idxDuration]) : null;
    const rpe = idxRpe !== -1 ? parseOptionalNumber(r[idxRpe]) : null;

    const workoutKey = `${title}||${startTime}||${endTime}`;
    let wGroup = workoutMap.get(workoutKey);
    if (!wGroup) {
      wGroup = { title, startTime, endTime, description, exercises: [] };
      workoutMap.set(workoutKey, wGroup);
    }

    // Group consecutive sets of the same exercise (grouping consecutive sets per exercise)
    const lastEx = wGroup.exercises[wGroup.exercises.length - 1];
    const exKey = `${exerciseName}||${supersetId ?? ''}||${notes}`;
    let targetEx = lastEx && lastEx.key === exKey ? lastEx : undefined;
    if (!targetEx) {
      targetEx = { key: exKey, exerciseName, supersetId, notes, sets: [] };
      wGroup.exercises.push(targetEx);
    }

    targetEx.sets.push({
      setType,
      weightKg,
      reps: reps != null ? Math.round(reps) : null,
      distanceKm,
      durationSeconds: durationSeconds != null ? Math.round(durationSeconds) : null,
      rpe,
      completed: true,
    });
  }

  // Sort workouts chronologically so PRs compute accurately
  const sortedWorkouts = Array.from(workoutMap.values()).sort((a, b) => a.startTime.localeCompare(b.startTime));

  const createdCustomExercises: string[] = [];
  let importedWorkouts = 0;
  let importedExercises = 0;
  let importedSets = 0;

  for (const w of sortedWorkouts) {
    const created = createWorkout(
      {
        title: w.title,
        description: w.description,
        startTime: w.startTime,
        endTime: w.endTime,
        exercises: w.exercises.map((ex) => ({
          exerciseName: ex.exerciseName,
          supersetId: ex.supersetId,
          notes: ex.notes,
          sets: ex.sets,
        })),
      },
      createdCustomExercises
    );
    importedWorkouts++;
    importedExercises += created.exercises.length;
    importedSets += created.totalSets;
  }

  return {
    importedWorkouts,
    importedExercises,
    importedSets,
    createdCustomExercises,
    skippedRows,
  };
}

function escapeCsvCell(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportWorkoutCsv(): string {
  const db = getDb();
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

  const workoutRows = db.prepare('SELECT * FROM workouts ORDER BY start_time DESC').all() as Array<
    Record<string, unknown>
  >;

  const lines: string[] = [header];

  for (const wRow of workoutRows) {
    const w = hydrateWorkout(wRow);
    for (const ex of w.exercises) {
      for (const s of ex.sets) {
        lines.push(
          [
            escapeCsvCell(w.title),
            escapeCsvCell(w.startTime),
            escapeCsvCell(w.endTime),
            escapeCsvCell(w.description),
            escapeCsvCell(ex.exerciseName),
            escapeCsvCell(ex.supersetId),
            escapeCsvCell(ex.notes),
            escapeCsvCell(s.setIndex),
            escapeCsvCell(s.setType),
            escapeCsvCell(s.weightKg),
            escapeCsvCell(s.reps),
            escapeCsvCell(s.distanceKm),
            escapeCsvCell(s.durationSeconds),
            escapeCsvCell(s.rpe),
          ].join(',')
        );
      }
    }
  }

  return lines.join('\n');
}

export function exportAllJson(): {
  exportedAt: string;
  settings: Settings;
  exercises: Exercise[];
  folders: RoutineFolder[];
  routines: Routine[];
  workouts: Workout[];
} {
  const db = getDb();
  const workoutRows = db.prepare('SELECT * FROM workouts ORDER BY start_time DESC').all() as Array<
    Record<string, unknown>
  >;
  return {
    exportedAt: new Date().toISOString(),
    settings: getSettings(),
    exercises: listExercises(),
    folders: listFolders(),
    routines: listRoutines(),
    workouts: workoutRows.map(hydrateWorkout),
  };
}
