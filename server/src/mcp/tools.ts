import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  createCustomExercise,
  createRoutine,
  createWorkout,
  deleteRoutine,
  deleteWorkout,
  getExerciseHistory,
  getPersonalRecords,
  getRoutine,
  getWorkout,
  getWorkoutStatsSummary,
  listExercises,
  listRoutines,
  listWorkouts,
  updateRoutine,
  updateWorkout,
} from '../services/workoutService.js';
import type {
  ExerciseType,
  RoutineExerciseInput,
  SetType,
  WorkoutExerciseInput,
} from '../types.js';

const setTypeEnum = z.enum(['normal', 'warmup', 'failure', 'dropset']);

const exerciseTypeEnum = z.enum([
  'weight_reps',
  'bodyweight_reps',
  'weighted_bodyweight',
  'assisted_bodyweight',
  'duration',
  'distance_duration',
]);

const workoutSetSchema = z.object({
  setType: setTypeEnum.optional().describe('Set type: normal, warmup, failure, or dropset'),
  weightKg: z.number().nullable().optional().describe('Weight in kilograms (kg)'),
  weight: z.number().nullable().optional().describe('Alias for weightKg (in kg)'),
  reps: z.number().int().nullable().optional().describe('Number of repetitions'),
  distanceKm: z.number().nullable().optional().describe('Distance in kilometers'),
  durationSeconds: z.number().int().nullable().optional().describe('Duration in seconds'),
  rpe: z.number().min(1).max(10).nullable().optional().describe('Rate of Perceived Exertion (1-10)'),
  completed: z.boolean().optional().describe('Whether the set was completed (default true)'),
});

const workoutExerciseSchema = z.object({
  exerciseId: z.string().optional().describe('Exercise ID from search_exercises'),
  exerciseName: z
    .string()
    .optional()
    .describe('Exercise name (exact match or auto-created custom exercise if not found)'),
  supersetId: z.string().nullable().optional().describe('Optional superset group label (e.g. "A")'),
  restTimerSeconds: z.number().int().min(0).optional().describe('Rest timer duration in seconds'),
  notes: z.string().optional().describe('Exercise notes'),
  sets: z.array(workoutSetSchema).min(1).describe('Ordered list of sets performed'),
});

const routineSetSchema = z.object({
  setType: setTypeEnum.optional().describe('Set type: normal, warmup, failure, or dropset'),
  weightKg: z.number().nullable().optional().describe('Target weight in kilograms (kg)'),
  weight: z.number().nullable().optional().describe('Alias for weightKg (in kg)'),
  reps: z.number().int().nullable().optional().describe('Target reps'),
  repRangeStart: z.number().int().nullable().optional().describe('Rep range lower bound'),
  repRangeEnd: z.number().int().nullable().optional().describe('Rep range upper bound'),
  distanceKm: z.number().nullable().optional().describe('Target distance in km'),
  durationSeconds: z.number().int().nullable().optional().describe('Target duration in seconds'),
  rpe: z.number().min(1).max(10).nullable().optional().describe('Target RPE (1-10)'),
});

const routineExerciseSchema = z.object({
  exerciseId: z.string().optional().describe('Exercise ID from search_exercises'),
  exerciseName: z.string().optional().describe('Exercise name'),
  supersetId: z.string().nullable().optional().describe('Optional superset group label'),
  restTimerSeconds: z.number().int().min(0).optional().describe('Rest timer duration in seconds'),
  notes: z.string().optional().describe('Exercise notes'),
  sets: z.array(routineSetSchema).min(1).describe('Ordered list of planned sets'),
});

function toWorkoutExercises(exercises: z.infer<typeof workoutExerciseSchema>[]): WorkoutExerciseInput[] {
  return exercises.map((ex) => ({
    exerciseId: ex.exerciseId,
    exerciseName: ex.exerciseName,
    supersetId: ex.supersetId ?? null,
    restTimerSeconds: ex.restTimerSeconds,
    notes: ex.notes,
    sets: ex.sets.map((s) => ({
      setType: s.setType as SetType | undefined,
      weightKg: s.weightKg !== undefined ? s.weightKg : (s.weight ?? null),
      reps: s.reps ?? null,
      distanceKm: s.distanceKm ?? null,
      durationSeconds: s.durationSeconds ?? null,
      rpe: s.rpe ?? null,
      completed: s.completed ?? true,
    })),
  }));
}

function toRoutineExercises(exercises: z.infer<typeof routineExerciseSchema>[]): RoutineExerciseInput[] {
  return exercises.map((ex) => ({
    exerciseId: ex.exerciseId,
    exerciseName: ex.exerciseName,
    supersetId: ex.supersetId ?? null,
    restTimerSeconds: ex.restTimerSeconds,
    notes: ex.notes,
    sets: ex.sets.map((s) => ({
      setType: s.setType as SetType | undefined,
      weightKg: s.weightKg !== undefined ? s.weightKg : (s.weight ?? null),
      reps: s.reps ?? null,
      repRangeStart: s.repRangeStart ?? null,
      repRangeEnd: s.repRangeEnd ?? null,
      distanceKm: s.distanceKm ?? null,
      durationSeconds: s.durationSeconds ?? null,
      rpe: s.rpe ?? null,
    })),
  }));
}

function okJson(data: unknown) {
  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

function errText(message: string) {
  return {
    isError: true,
    content: [
      {
        type: 'text' as const,
        text: message,
      },
    ],
  };
}

export function createKILOMcpServer(): McpServer {
  const server = new McpServer({
    name: 'kilo',
    version: '1.0.0',
  });

  // 1. get_recent_workouts
  server.tool(
    'get_recent_workouts',
    'List recent logged workouts with summary metrics (volume, sets, PR count, and best sets per exercise).',
    {
      limit: z.number().int().min(1).max(100).optional().describe('Max number of workouts to return (default 10)'),
      offset: z.number().int().min(0).optional().describe('Pagination offset (default 0)'),
    },
    async ({ limit, offset }) => {
      const workouts = listWorkouts({ limit: limit ?? 10, offset: offset ?? 0 });
      return okJson({ workouts, count: workouts.length });
    }
  );

  // 2. get_workout
  server.tool(
    'get_workout',
    'Get full details of a single workout by ID, including all exercises, sets, weights, reps, RPE, and PR flags.',
    {
      workoutId: z.string().min(1).describe('The workout ID'),
    },
    async ({ workoutId }) => {
      const workout = getWorkout(workoutId);
      if (!workout) {
        return errText(`Workout not found: ${workoutId}`);
      }
      return okJson(workout);
    }
  );

  // 3. log_workout
  server.tool(
    'log_workout',
    'Log a new completed workout with exercises and sets. Automatically computes Personal Records (heaviest weight, estimated 1RM, and best set volume).',
    {
      title: z.string().min(1).describe('Workout title (e.g. "Push Day")'),
      startTime: z.string().optional().describe('ISO-8601 start timestamp (defaults to now)'),
      endTime: z.string().optional().describe('ISO-8601 end timestamp (defaults to now)'),
      description: z.string().optional().describe('Optional workout notes/description'),
      routineId: z.string().nullable().optional().describe('Optional routine ID this workout was based on'),
      exercises: z.array(workoutExerciseSchema).min(1).describe('Exercises and sets performed'),
    },
    async ({ title, startTime, endTime, description, routineId, exercises }) => {
      const workout = createWorkout({
        title,
        startTime,
        endTime,
        description,
        routineId: routineId ?? null,
        exercises: toWorkoutExercises(exercises),
      });
      return okJson(workout);
    }
  );

  // 4. update_workout
  server.tool(
    'update_workout',
    'Update an existing workout in place (title, description, timestamps, or exercises/sets).',
    {
      workoutId: z.string().min(1).describe('The workout ID to update'),
      title: z.string().min(1).optional().describe('Updated workout title'),
      description: z.string().optional().describe('Updated workout description'),
      startTime: z.string().optional().describe('Updated ISO-8601 start timestamp'),
      endTime: z.string().optional().describe('Updated ISO-8601 end timestamp'),
      routineId: z.string().nullable().optional().describe('Updated routine ID'),
      exercises: z.array(workoutExerciseSchema).optional().describe('Full replacement list of exercises and sets'),
    },
    async ({ workoutId, title, description, startTime, endTime, routineId, exercises }) => {
      const updated = updateWorkout(workoutId, {
        title,
        description,
        startTime,
        endTime,
        routineId,
        exercises: exercises ? toWorkoutExercises(exercises) : undefined,
      });
      if (!updated) {
        return errText(`Workout not found: ${workoutId}`);
      }
      return okJson(updated);
    }
  );

  // 5. delete_workout
  server.tool(
    'delete_workout',
    'Delete a workout by ID.',
    {
      workoutId: z.string().min(1).describe('The workout ID to delete'),
    },
    async ({ workoutId }) => {
      const deleted = deleteWorkout(workoutId);
      if (!deleted) {
        return errText(`Workout not found: ${workoutId}`);
      }
      return okJson({ deleted: true, workoutId });
    }
  );

  // 6. get_routines
  server.tool(
    'get_routines',
    'List all saved workout routines with their exercises, target sets, reps, weights, and rest timers.',
    {},
    async () => {
      const routines = listRoutines();
      return okJson({ routines, count: routines.length });
    }
  );

  // 7. create_routine
  server.tool(
    'create_routine',
    'Create a new reusable workout routine.',
    {
      title: z.string().min(1).describe('Routine title (e.g. "Upper Body A")'),
      folderId: z.string().nullable().optional().describe('Optional routine folder ID'),
      notes: z.string().optional().describe('Optional routine notes'),
      exercises: z.array(routineExerciseSchema).min(1).describe('Exercises and planned sets'),
    },
    async ({ title, folderId, notes, exercises }) => {
      const routine = createRoutine({
        title,
        folderId: folderId ?? null,
        notes,
        exercises: toRoutineExercises(exercises),
      });
      return okJson(routine);
    }
  );

  // 8. update_routine
  server.tool(
    'update_routine',
    'Update an existing workout routine IN PLACE (never creates a duplicate routine). Use this whenever modifying a user routine.',
    {
      routineId: z.string().min(1).describe('The routine ID to update in place'),
      title: z.string().min(1).optional().describe('Updated routine title'),
      folderId: z.string().nullable().optional().describe('Updated folder ID'),
      notes: z.string().optional().describe('Updated routine notes'),
      exercises: z.array(routineExerciseSchema).optional().describe('Updated exercises and sets'),
    },
    async ({ routineId, title, folderId, notes, exercises }) => {
      const existing = getRoutine(routineId);
      if (!existing) {
        return errText(`Routine not found: ${routineId}`);
      }
      const updated = updateRoutine(routineId, {
        title,
        folderId,
        notes,
        exercises: exercises ? toRoutineExercises(exercises) : undefined,
      });
      return okJson(updated);
    }
  );

  // 9. delete_routine
  server.tool(
    'delete_routine',
    'Delete a workout routine by ID.',
    {
      routineId: z.string().min(1).describe('The routine ID to delete'),
    },
    async ({ routineId }) => {
      const deleted = deleteRoutine(routineId);
      if (!deleted) {
        return errText(`Routine not found: ${routineId}`);
      }
      return okJson({ deleted: true, routineId });
    }
  );

  // 10. search_exercises
  server.tool(
    'search_exercises',
    'Search the exercise library by keyword, primary muscle group, or equipment type.',
    {
      query: z.string().optional().describe('Keyword search on exercise name'),
      muscleGroup: z.string().optional().describe('Filter by muscle group (e.g. Chest, Back, Shoulders, Quadriceps)'),
      equipment: z.string().optional().describe('Filter by equipment (e.g. Barbell, Dumbbell, Machine, Cable, Bodyweight)'),
    },
    async ({ query, muscleGroup, equipment }) => {
      const exercises = listExercises({ query, muscleGroup, equipment });
      return okJson({ exercises, count: exercises.length });
    }
  );

  // 11. create_custom_exercise
  server.tool(
    'create_custom_exercise',
    'Create a new custom exercise in the user exercise library.',
    {
      name: z.string().min(1).describe('Unique exercise name'),
      muscleGroup: z.string().min(1).describe('Primary muscle group (e.g. Chest, Back, Legs, Shoulders)'),
      equipment: z.string().optional().describe('Equipment type (default: Other)'),
      exerciseType: exerciseTypeEnum.optional().describe('Exercise tracking type (default: weight_reps)'),
      otherMuscles: z.array(z.string()).optional().describe('Secondary muscles worked'),
      notes: z.string().optional().describe('Optional exercise notes'),
    },
    async ({ name, muscleGroup, equipment, exerciseType, otherMuscles, notes }) => {
      try {
        const exercise = createCustomExercise({
          name,
          muscleGroup,
          equipment,
          exerciseType: exerciseType as ExerciseType | undefined,
          otherMuscles,
          notes,
        });
        return okJson(exercise);
      } catch (err) {
        return errText(err instanceof Error ? err.message : 'Failed to create custom exercise');
      }
    }
  );

  // 12. get_exercise_history
  server.tool(
    'get_exercise_history',
    'Get chronological performance history for an exercise (sets, weights, reps, estimated 1RM, and volume per session).',
    {
      exerciseId: z.string().optional().describe('Exercise ID'),
      exerciseName: z.string().optional().describe('Exercise name (used if exerciseId is not provided)'),
      limit: z.number().int().min(1).max(100).optional().describe('Max number of historical sessions (default 20)'),
    },
    async ({ exerciseId, exerciseName, limit }) => {
      const key = exerciseId || exerciseName;
      if (!key) {
        return errText('Provide either exerciseId or exerciseName');
      }
      const history = getExerciseHistory(key, limit ?? 20);
      return okJson({ exercise: key, history, count: history.length });
    }
  );

  // 13. get_personal_records
  server.tool(
    'get_personal_records',
    'Get all-time Personal Records (heaviest weight, estimated 1RM, and best set volume) across all exercises or for a specific exercise.',
    {
      exerciseId: z.string().optional().describe('Optional exercise ID to filter PRs'),
    },
    async ({ exerciseId }) => {
      const records = getPersonalRecords(exerciseId);
      return okJson({ personalRecords: records, count: records.length });
    }
  );

  // 14. get_workout_stats
  server.tool(
    'get_workout_stats',
    'Get aggregated training statistics over the last N days (total workouts, volume, sets, duration, PRs, streak, weekly trend, and muscle group breakdown).',
    {
      days: z.number().int().min(1).max(3650).optional().describe('Lookback window in days (default 30)'),
    },
    async ({ days }) => {
      const stats = getWorkoutStatsSummary(days ?? 30);
      return okJson(stats);
    }
  );

  return server;
}
