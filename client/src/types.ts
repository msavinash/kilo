export type WeightUnit = 'kg' | 'lbs';
export type DistanceUnit = 'km' | 'miles';
export type ThemeMode = 'dark' | 'light';

export type ExerciseType =
  | 'weight_reps'
  | 'bodyweight_reps'
  | 'weighted_bodyweight'
  | 'assisted_bodyweight'
  | 'duration'
  | 'distance_duration';

export type SetType = 'normal' | 'warmup' | 'failure' | 'dropset';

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
  secondaryMuscles?: string[];
  equipment: string;
  exerciseType: ExerciseType;
  isCustom: boolean;
  notes?: string;
}

export interface RoutineFolder {
  id: string;
  name: string;
  sortOrder: number;
}

export interface RoutineSet {
  id?: string;
  setIndex: number;
  setType: SetType;
  weightKg: number | null;
  reps: number | null;
  distanceKm: number | null;
  durationSeconds: number | null;
  rpe: number | null;
}

export interface RoutineExercise {
  id?: string;
  exerciseId: string;
  exerciseName?: string;
  muscleGroup?: string;
  equipment?: string;
  exerciseType?: ExerciseType;
  sortOrder: number;
  supersetId: string | null;
  restTimerSeconds: number;
  notes: string;
  sets: RoutineSet[];
}

export interface Routine {
  id: string;
  folderId: string | null;
  title: string;
  notes: string;
  createdAt?: string;
  updatedAt?: string;
  exercises: RoutineExercise[];
}

export interface WorkoutSet {
  id?: string;
  setIndex: number;
  setType: SetType;
  weightKg: number | null;
  reps: number | null;
  distanceKm: number | null;
  durationSeconds: number | null;
  rpe: number | null;
  completed?: boolean;
  isPrWeight?: boolean;
  isPr1rm?: boolean;
  isPrVolume?: boolean;
}

export interface WorkoutExercise {
  id?: string;
  exerciseId: string;
  exerciseName?: string;
  muscleGroup?: string;
  equipment?: string;
  exerciseType?: ExerciseType;
  sortOrder: number;
  supersetId: string | null;
  restTimerSeconds: number;
  notes: string;
  sets: WorkoutSet[];
}

export interface Workout {
  id: string;
  routineId: string | null;
  title: string;
  description: string;
  startTime: string;
  endTime: string;
  durationSeconds: number;
  totalVolumeKg?: number;
  totalSets?: number;
  prCount?: number;
  exercises: WorkoutExercise[];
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

export interface ActiveSet {
  localId: string;
  setType: SetType;
  weight: string; // display unit string
  reps: string;
  distance: string; // display unit string
  duration: string; // seconds string
  rpe: string;
  completed: boolean;
}

export interface ActiveExercise {
  localId: string;
  exerciseId: string;
  exerciseName: string;
  muscleGroup: string;
  equipment: string;
  exerciseType: ExerciseType;
  supersetId: string | null;
  restTimerSeconds: number;
  notes: string;
  sets: ActiveSet[];
  previousSets?: PreviousSet[];
}

export interface ActiveWorkoutState {
  title: string;
  description: string;
  routineId: string | null;
  startTime: string;
  exercises: ActiveExercise[];
  isMinimized: boolean;
}

export interface ExerciseHistoryEntry {
  workoutId: string;
  workoutTitle: string;
  startTime: string;
  notes: string;
  sets: WorkoutSet[];
}

export interface WorkoutSummaryItem {
  id: string;
  routineId: string | null;
  title: string;
  description: string;
  startTime: string;
  endTime: string;
  durationSeconds: number;
  totalVolumeKg: number;
  totalSets: number;
  prCount: number;
  exerciseSummary?: Array<{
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
  exercises?: WorkoutExercise[];
}

export interface ExerciseStatsPoint {
  date: string;
  workoutId: string;
  heaviestWeightKg: number | null;
  estimated1rmKg: number | null;
  bestSetVolumeKg: number | null;
  sessionVolumeKg: number;
}

export interface ExerciseStats {
  exerciseId: string;
  exerciseName?: string;
  totalSessions: number;
  totalSets: number;
  totalVolumeKg: number;
  bestWeightKg: number | null;
  bestWeightReps?: number | null;
  best1rmKg: number | null;
  bestSetVolumeKg: number | null;
  historyPoints: ExerciseStatsPoint[];
}

export interface StatsSummary {
  days: number;
  totalWorkouts: number;
  totalVolumeKg: number;
  totalSets: number;
  totalDurationSeconds: number;
  totalPrs: number;
  currentStreakDays: number;
  workoutsPerWeek?: Array<{ weekStart: string; count: number; volumeKg: number }>;
}

export interface OAuthClient {
  clientId: string;
  clientName: string;
  redirectUris: string[];
  createdAt: string;
}

export interface McpApiKey {
  id: string;
  name: string;
  keyPrefix: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface CreatedMcpApiKeyResponse {
  key: McpApiKey;
  token: string;
}

export interface ImportResult {
  importedWorkouts: number;
  importedExercises: number;
  importedSets: number;
  createdCustomExercises: string[];
  skippedRows: number;
  skippedDuplicates?: number;
  createdRoutines?: string[];
  totalPrsCalculated?: number;
}

export interface CsvImportPreview {
  workoutsCount: number;
  duplicateWorkoutsCount: number;
  newWorkoutsCount: number;
  setsCount: number;
  dateStart: string | null;
  dateEnd: string | null;
  matchedExercisesCount: number;
  newCustomExercises: string[];
  routineTitlesToCreate: string[];
  skippedRows: number;
}
