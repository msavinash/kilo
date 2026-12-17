export type ExerciseType =
  | 'weight_reps'
  | 'bodyweight_reps'
  | 'weighted_bodyweight'
  | 'assisted_bodyweight'
  | 'duration'
  | 'distance_duration';

export type SetType = 'normal' | 'warmup' | 'failure' | 'dropset';

export type WeightUnit = 'kg' | 'lbs';
export type DistanceUnit = 'km' | 'miles';
export type ThemeMode = 'dark' | 'light';

export interface Settings {
  weightUnit: WeightUnit;
  distanceUnit: DistanceUnit;
  defaultRestTimerSeconds: number;
  rpeTracking: boolean;
  theme: ThemeMode;
}

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: string;
  otherMuscles: string[];
  equipment: string;
  exerciseType: ExerciseType;
  isCustom: boolean;
  notes: string;
  createdAt: string;
}

export interface RoutineFolder {
  id: string;
  name: string;
  orderIndex: number;
  createdAt: string;
}

export interface RoutineSet {
  id: string;
  setIndex: number;
  setType: SetType;
  weightKg: number | null;
  reps: number | null;
  repRangeStart: number | null;
  repRangeEnd: number | null;
  distanceKm: number | null;
  durationSeconds: number | null;
  rpe: number | null;
}

export interface RoutineExercise {
  id: string;
  exerciseId: string;
  exerciseName: string;
  muscleGroup: string;
  equipment: string;
  exerciseType: ExerciseType;
  orderIndex: number;
  supersetId: string | null;
  restTimerSeconds: number;
  notes: string;
  sets: RoutineSet[];
}

export interface Routine {
  id: string;
  title: string;
  folderId: string | null;
  notes: string;
  orderIndex: number;
  createdAt: string;
  updatedAt: string;
  exercises: RoutineExercise[];
}

export interface WorkoutSet {
  id: string;
  setIndex: number;
  setType: SetType;
  weightKg: number | null;
  reps: number | null;
  distanceKm: number | null;
  durationSeconds: number | null;
  rpe: number | null;
  completed: boolean;
  isPrWeight: boolean;
  isPr1rm: boolean;
  isPrVolume: boolean;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  exerciseName: string;
  muscleGroup: string;
  equipment: string;
  exerciseType: ExerciseType;
  orderIndex: number;
  supersetId: string | null;
  restTimerSeconds: number;
  notes: string;
  sets: WorkoutSet[];
}

export interface Workout {
  id: string;
  title: string;
  description: string;
  routineId: string | null;
  startTime: string;
  endTime: string;
  durationSeconds: number;
  totalVolumeKg: number;
  totalSets: number;
  prCount: number;
  createdAt: string;
  updatedAt: string;
  exercises: WorkoutExercise[];
}

export interface WorkoutSummaryItem {
  id: string;
  title: string;
  description: string;
  routineId: string | null;
  startTime: string;
  endTime: string;
  durationSeconds: number;
  totalVolumeKg: number;
  totalSets: number;
  prCount: number;
  exerciseSummary: Array<{
    exerciseId: string;
    exerciseName: string;
    muscleGroup: string;
    setCount: number;
    bestSet: {
      weightKg: number | null;
      reps: number | null;
      durationSeconds: number | null;
      distanceKm: number | null;
    } | null;
  }>;
}

export interface PreviousSet {
  setIndex: number;
  setType: SetType;
  weightKg: number | null;
  reps: number | null;
  distanceKm: number | null;
  durationSeconds: number | null;
  rpe: number | null;
}

export interface ExerciseHistoryEntry {
  workoutId: string;
  workoutTitle: string;
  startTime: string;
  notes: string;
  sets: WorkoutSet[];
  bestWeightKg: number | null;
  best1rmKg: number | null;
  bestSetVolumeKg: number | null;
  totalVolumeKg: number;
}

export interface ExerciseStats {
  exerciseId: string;
  exerciseName: string;
  totalSessions: number;
  totalSets: number;
  totalVolumeKg: number;
  bestWeightKg: number | null;
  bestWeightReps: number | null;
  bestWeightDate: string | null;
  best1rmKg: number | null;
  best1rmDate: string | null;
  bestSetVolumeKg: number | null;
  bestSetVolumeDate: string | null;
  bestSessionVolumeKg: number | null;
  bestSessionVolumeDate: string | null;
  historyPoints: Array<{
    date: string;
    workoutId: string;
    heaviestWeightKg: number | null;
    estimated1rmKg: number | null;
    bestSetVolumeKg: number | null;
    sessionVolumeKg: number;
  }>;
}

export interface PersonalRecord {
  exerciseId: string;
  exerciseName: string;
  muscleGroup: string;
  equipment: string;
  bestWeightKg: number | null;
  bestWeightReps: number | null;
  bestWeightDate: string | null;
  best1rmKg: number | null;
  best1rmDate: string | null;
  bestSetVolumeKg: number | null;
  bestSetVolumeDate: string | null;
}

export interface WorkoutStatsSummary {
  days: number;
  totalWorkouts: number;
  totalVolumeKg: number;
  totalSets: number;
  totalDurationSeconds: number;
  totalPrs: number;
  currentStreakDays: number;
  workoutsPerWeek: Array<{ weekStart: string; count: number; volumeKg: number }>;
  muscleGroupBreakdown: Array<{ muscleGroup: string; sets: number; volumeKg: number }>;
}

export interface RoutineSetInput {
  setType?: SetType;
  weightKg?: number | null;
  reps?: number | null;
  repRangeStart?: number | null;
  repRangeEnd?: number | null;
  distanceKm?: number | null;
  durationSeconds?: number | null;
  rpe?: number | null;
}

export interface RoutineExerciseInput {
  exerciseId?: string;
  exerciseName?: string;
  supersetId?: string | null;
  restTimerSeconds?: number;
  notes?: string;
  sets: RoutineSetInput[];
}

export interface CreateRoutineInput {
  title: string;
  folderId?: string | null;
  notes?: string;
  orderIndex?: number;
  exercises: RoutineExerciseInput[];
}

export interface UpdateRoutineInput {
  title?: string;
  folderId?: string | null;
  notes?: string;
  orderIndex?: number;
  exercises?: RoutineExerciseInput[];
}

export interface WorkoutSetInput {
  setType?: SetType;
  weightKg?: number | null;
  reps?: number | null;
  distanceKm?: number | null;
  durationSeconds?: number | null;
  rpe?: number | null;
  completed?: boolean;
}

export interface WorkoutExerciseInput {
  exerciseId?: string;
  exerciseName?: string;
  supersetId?: string | null;
  restTimerSeconds?: number;
  notes?: string;
  sets: WorkoutSetInput[];
}

export interface CreateWorkoutInput {
  title: string;
  description?: string;
  routineId?: string | null;
  startTime?: string;
  endTime?: string;
  exercises: WorkoutExerciseInput[];
}

export interface UpdateWorkoutInput {
  title?: string;
  description?: string;
  routineId?: string | null;
  startTime?: string;
  endTime?: string;
  exercises?: WorkoutExerciseInput[];
}

export interface CsvImportResult {
  importedWorkouts: number;
  importedExercises: number;
  importedSets: number;
  createdCustomExercises: string[];
  skippedRows: number;
}
