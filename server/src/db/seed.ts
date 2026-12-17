import crypto from 'node:crypto';
import type Database from 'better-sqlite3';
import type { ExerciseType } from '../types.js';

interface SeedExercise {
  name: string;
  muscleGroup: string;
  otherMuscles?: string[];
  equipment: string;
  exerciseType: ExerciseType;
}

export const SEED_EXERCISES: SeedExercise[] = [
  // ================= CHEST (18) =================
  { name: 'Bench Press (Barbell)', muscleGroup: 'Chest', otherMuscles: ['Triceps', 'Shoulders'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Bench Press (Dumbbell)', muscleGroup: 'Chest', otherMuscles: ['Triceps', 'Shoulders'], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Bench Press (Smith Machine)', muscleGroup: 'Chest', otherMuscles: ['Triceps', 'Shoulders'], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Incline Bench Press (Barbell)', muscleGroup: 'Chest', otherMuscles: ['Shoulders', 'Triceps'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Incline Bench Press (Dumbbell)', muscleGroup: 'Chest', otherMuscles: ['Shoulders', 'Triceps'], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Incline Bench Press (Smith Machine)', muscleGroup: 'Chest', otherMuscles: ['Shoulders', 'Triceps'], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Decline Bench Press (Barbell)', muscleGroup: 'Chest', otherMuscles: ['Triceps'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Decline Bench Press (Dumbbell)', muscleGroup: 'Chest', otherMuscles: ['Triceps'], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Chest Press (Machine)', muscleGroup: 'Chest', otherMuscles: ['Triceps', 'Shoulders'], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Incline Chest Press (Machine)', muscleGroup: 'Chest', otherMuscles: ['Shoulders', 'Triceps'], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Chest Fly (Dumbbell)', muscleGroup: 'Chest', otherMuscles: ['Shoulders'], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Incline Chest Fly (Dumbbell)', muscleGroup: 'Chest', otherMuscles: ['Shoulders'], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Butterfly (Pec Deck)', muscleGroup: 'Chest', otherMuscles: ['Shoulders'], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Cable Fly Crossovers', muscleGroup: 'Chest', otherMuscles: ['Shoulders'], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Low Cable Fly Crossovers', muscleGroup: 'Chest', otherMuscles: ['Shoulders'], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Push Up', muscleGroup: 'Chest', otherMuscles: ['Triceps', 'Shoulders'], equipment: 'Bodyweight', exerciseType: 'bodyweight_reps' },
  { name: 'Chest Dip', muscleGroup: 'Chest', otherMuscles: ['Triceps', 'Shoulders'], equipment: 'Bodyweight', exerciseType: 'weighted_bodyweight' },
  { name: 'Chest Dip (Assisted)', muscleGroup: 'Chest', otherMuscles: ['Triceps', 'Shoulders'], equipment: 'Machine', exerciseType: 'assisted_bodyweight' },

  // ================= BACK (22) =================
  { name: 'Deadlift (Barbell)', muscleGroup: 'Back', otherMuscles: ['Hamstrings', 'Glutes', 'Traps'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Deadlift (Trap Bar)', muscleGroup: 'Back', otherMuscles: ['Quadriceps', 'Glutes', 'Hamstrings'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Pull Up', muscleGroup: 'Back', otherMuscles: ['Biceps', 'Forearms'], equipment: 'Bodyweight', exerciseType: 'weighted_bodyweight' },
  { name: 'Pull Up (Assisted)', muscleGroup: 'Back', otherMuscles: ['Biceps'], equipment: 'Machine', exerciseType: 'assisted_bodyweight' },
  { name: 'Pull Up (Band)', muscleGroup: 'Back', otherMuscles: ['Biceps'], equipment: 'Band', exerciseType: 'bodyweight_reps' },
  { name: 'Chin Up', muscleGroup: 'Back', otherMuscles: ['Biceps'], equipment: 'Bodyweight', exerciseType: 'weighted_bodyweight' },
  { name: 'Chin Up (Assisted)', muscleGroup: 'Back', otherMuscles: ['Biceps'], equipment: 'Machine', exerciseType: 'assisted_bodyweight' },
  { name: 'Lat Pulldown (Cable)', muscleGroup: 'Back', otherMuscles: ['Biceps'], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Lat Pulldown - Close Grip (Cable)', muscleGroup: 'Back', otherMuscles: ['Biceps'], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Lat Pulldown (Machine)', muscleGroup: 'Back', otherMuscles: ['Biceps'], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Bent Over Row (Barbell)', muscleGroup: 'Back', otherMuscles: ['Biceps', 'Traps'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Pendlay Row (Barbell)', muscleGroup: 'Back', otherMuscles: ['Biceps', 'Traps'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Bent Over Row (Dumbbell)', muscleGroup: 'Back', otherMuscles: ['Biceps'], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Single Arm Dumbbell Row', muscleGroup: 'Back', otherMuscles: ['Biceps'], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Seated Cable Row - V Grip (Cable)', muscleGroup: 'Back', otherMuscles: ['Biceps'], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Seated Cable Row - Wide Grip', muscleGroup: 'Back', otherMuscles: ['Biceps', 'Traps'], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Seated Row (Machine)', muscleGroup: 'Back', otherMuscles: ['Biceps'], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'T Bar Row', muscleGroup: 'Back', otherMuscles: ['Biceps', 'Traps'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Chest Supported Incline Row (Dumbbell)', muscleGroup: 'Back', otherMuscles: ['Biceps', 'Traps'], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Straight Arm Lat Pulldown (Cable)', muscleGroup: 'Back', otherMuscles: ['Triceps'], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Back Extension (Hyperextension)', muscleGroup: 'Back', otherMuscles: ['Glutes', 'Hamstrings'], equipment: 'Bodyweight', exerciseType: 'weighted_bodyweight' },
  { name: 'Inverted Row', muscleGroup: 'Back', otherMuscles: ['Biceps'], equipment: 'Bodyweight', exerciseType: 'bodyweight_reps' },

  // ================= SHOULDERS (18) =================
  { name: 'Overhead Press (Barbell)', muscleGroup: 'Shoulders', otherMuscles: ['Triceps'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Overhead Press (Dumbbell)', muscleGroup: 'Shoulders', otherMuscles: ['Triceps'], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Seated Overhead Press (Barbell)', muscleGroup: 'Shoulders', otherMuscles: ['Triceps'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Seated Shoulder Press (Machine)', muscleGroup: 'Shoulders', otherMuscles: ['Triceps'], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Arnold Press (Dumbbell)', muscleGroup: 'Shoulders', otherMuscles: ['Triceps'], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Push Press', muscleGroup: 'Shoulders', otherMuscles: ['Triceps', 'Quadriceps'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Lateral Raise (Dumbbell)', muscleGroup: 'Shoulders', otherMuscles: [], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Lateral Raise (Cable)', muscleGroup: 'Shoulders', otherMuscles: [], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Lateral Raise (Machine)', muscleGroup: 'Shoulders', otherMuscles: [], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Front Raise (Dumbbell)', muscleGroup: 'Shoulders', otherMuscles: [], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Front Raise (Plate)', muscleGroup: 'Shoulders', otherMuscles: [], equipment: 'Plate', exerciseType: 'weight_reps' },
  { name: 'Front Raise (Cable)', muscleGroup: 'Shoulders', otherMuscles: [], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Face Pull', muscleGroup: 'Shoulders', otherMuscles: ['Traps', 'Back'], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Rear Delt Reverse Fly (Cable)', muscleGroup: 'Shoulders', otherMuscles: ['Back'], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Rear Delt Reverse Fly (Dumbbell)', muscleGroup: 'Shoulders', otherMuscles: ['Back'], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Reverse Fly Single Arm (Cable)', muscleGroup: 'Shoulders', otherMuscles: ['Back'], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Reverse Pec Deck (Machine)', muscleGroup: 'Shoulders', otherMuscles: ['Back'], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Upright Row (Barbell)', muscleGroup: 'Shoulders', otherMuscles: ['Traps', 'Biceps'], equipment: 'Barbell', exerciseType: 'weight_reps' },

  // ================= BICEPS (14) =================
  { name: 'Bicep Curl (Barbell)', muscleGroup: 'Biceps', otherMuscles: ['Forearms'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'EZ Bar Biceps Curl', muscleGroup: 'Biceps', otherMuscles: ['Forearms'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Bicep Curl (Dumbbell)', muscleGroup: 'Biceps', otherMuscles: ['Forearms'], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Hammer Curl (Dumbbell)', muscleGroup: 'Biceps', otherMuscles: ['Forearms'], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Hammer Curl (Cable)', muscleGroup: 'Biceps', otherMuscles: ['Forearms'], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Incline Dumbbell Curl', muscleGroup: 'Biceps', otherMuscles: [], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Preacher Curl (Barbell)', muscleGroup: 'Biceps', otherMuscles: [], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Preacher Curl (Dumbbell)', muscleGroup: 'Biceps', otherMuscles: [], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Preacher Curl (Machine)', muscleGroup: 'Biceps', otherMuscles: [], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Concentration Curl', muscleGroup: 'Biceps', otherMuscles: [], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Bicep Curl (Cable)', muscleGroup: 'Biceps', otherMuscles: [], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Behind the Back Bicep Wrist Curl (Cable)', muscleGroup: 'Biceps', otherMuscles: [], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Spider Curl (Dumbbell)', muscleGroup: 'Biceps', otherMuscles: [], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Reverse Curl (Barbell)', muscleGroup: 'Biceps', otherMuscles: ['Forearms'], equipment: 'Barbell', exerciseType: 'weight_reps' },

  // ================= TRICEPS (14) =================
  { name: 'Triceps Rope Pushdown', muscleGroup: 'Triceps', otherMuscles: [], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Triceps Pushdown (Cable)', muscleGroup: 'Triceps', otherMuscles: [], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Skullcrusher (Barbell)', muscleGroup: 'Triceps', otherMuscles: [], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Skullcrusher (Dumbbell)', muscleGroup: 'Triceps', otherMuscles: [], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Overhead Triceps Extension (Cable)', muscleGroup: 'Triceps', otherMuscles: [], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Seated Triceps Press (Dumbbell)', muscleGroup: 'Triceps', otherMuscles: [], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Close Grip Bench Press (Barbell)', muscleGroup: 'Triceps', otherMuscles: ['Chest', 'Shoulders'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Triceps Dip', muscleGroup: 'Triceps', otherMuscles: ['Chest', 'Shoulders'], equipment: 'Bodyweight', exerciseType: 'weighted_bodyweight' },
  { name: 'Triceps Dip (Assisted)', muscleGroup: 'Triceps', otherMuscles: ['Chest'], equipment: 'Machine', exerciseType: 'assisted_bodyweight' },
  { name: 'Bench Dip', muscleGroup: 'Triceps', otherMuscles: [], equipment: 'Bodyweight', exerciseType: 'bodyweight_reps' },
  { name: 'Triceps Extension (Machine)', muscleGroup: 'Triceps', otherMuscles: [], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Triceps Kickback (Dumbbell)', muscleGroup: 'Triceps', otherMuscles: [], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Single Arm Triceps Pushdown (Cable)', muscleGroup: 'Triceps', otherMuscles: [], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Diamond Push Up', muscleGroup: 'Triceps', otherMuscles: ['Chest'], equipment: 'Bodyweight', exerciseType: 'bodyweight_reps' },

  // ================= QUADRICEPS (17) =================
  { name: 'Squat (Barbell)', muscleGroup: 'Quadriceps', otherMuscles: ['Glutes', 'Hamstrings'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Front Squat', muscleGroup: 'Quadriceps', otherMuscles: ['Glutes', 'Abs'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Squat (Smith Machine)', muscleGroup: 'Quadriceps', otherMuscles: ['Glutes'], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Goblet Squat', muscleGroup: 'Quadriceps', otherMuscles: ['Glutes'], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Hack Squat (Machine)', muscleGroup: 'Quadriceps', otherMuscles: ['Glutes'], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Pendulum Squat (Machine)', muscleGroup: 'Quadriceps', otherMuscles: ['Glutes'], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Leg Press (Machine)', muscleGroup: 'Quadriceps', otherMuscles: ['Glutes', 'Hamstrings'], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Leg Press Horizontal (Machine)', muscleGroup: 'Quadriceps', otherMuscles: ['Glutes'], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Leg Extension (Machine)', muscleGroup: 'Quadriceps', otherMuscles: [], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Bulgarian Split Squat', muscleGroup: 'Quadriceps', otherMuscles: ['Glutes', 'Hamstrings'], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Lunge (Dumbbell)', muscleGroup: 'Quadriceps', otherMuscles: ['Glutes', 'Hamstrings'], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Lunge (Barbell)', muscleGroup: 'Quadriceps', otherMuscles: ['Glutes', 'Hamstrings'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Walking Lunge (Dumbbell)', muscleGroup: 'Quadriceps', otherMuscles: ['Glutes', 'Hamstrings'], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Reverse Lunge (Dumbbell)', muscleGroup: 'Quadriceps', otherMuscles: ['Glutes'], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Step Up', muscleGroup: 'Quadriceps', otherMuscles: ['Glutes'], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Sissy Squat (Weighted)', muscleGroup: 'Quadriceps', otherMuscles: [], equipment: 'Plate', exerciseType: 'weight_reps' },
  { name: 'Squat (Bodyweight)', muscleGroup: 'Quadriceps', otherMuscles: ['Glutes'], equipment: 'Bodyweight', exerciseType: 'bodyweight_reps' },

  // ================= HAMSTRINGS (10) =================
  { name: 'Romanian Deadlift (Barbell)', muscleGroup: 'Hamstrings', otherMuscles: ['Glutes', 'Back'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Romanian Deadlift (Dumbbell)', muscleGroup: 'Hamstrings', otherMuscles: ['Glutes', 'Back'], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Stiff Leg Deadlift (Barbell)', muscleGroup: 'Hamstrings', otherMuscles: ['Glutes', 'Back'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Lying Leg Curl (Machine)', muscleGroup: 'Hamstrings', otherMuscles: [], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Seated Leg Curl (Machine)', muscleGroup: 'Hamstrings', otherMuscles: [], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Standing Leg Curl (Machine)', muscleGroup: 'Hamstrings', otherMuscles: [], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Good Morning (Barbell)', muscleGroup: 'Hamstrings', otherMuscles: ['Back', 'Glutes'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Nordic Hamstrings Curls', muscleGroup: 'Hamstrings', otherMuscles: ['Glutes'], equipment: 'Bodyweight', exerciseType: 'bodyweight_reps' },
  { name: 'Glute Ham Raise', muscleGroup: 'Hamstrings', otherMuscles: ['Glutes'], equipment: 'Bodyweight', exerciseType: 'bodyweight_reps' },
  { name: 'Single Leg Romanian Deadlift (Dumbbell)', muscleGroup: 'Hamstrings', otherMuscles: ['Glutes'], equipment: 'Dumbbell', exerciseType: 'weight_reps' },

  // ================= GLUTES (10) =================
  { name: 'Hip Thrust (Barbell)', muscleGroup: 'Glutes', otherMuscles: ['Hamstrings'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Hip Thrust (Machine)', muscleGroup: 'Glutes', otherMuscles: ['Hamstrings'], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Hip Thrust (Smith Machine)', muscleGroup: 'Glutes', otherMuscles: ['Hamstrings'], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Glute Bridge', muscleGroup: 'Glutes', otherMuscles: ['Hamstrings'], equipment: 'Bodyweight', exerciseType: 'bodyweight_reps' },
  { name: 'Hip Abduction (Machine)', muscleGroup: 'Glutes', otherMuscles: [], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Hip Adduction (Machine)', muscleGroup: 'Glutes', otherMuscles: ['Quadriceps'], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Glute Kickback (Machine)', muscleGroup: 'Glutes', otherMuscles: [], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Glute Kickback on Floor', muscleGroup: 'Glutes', otherMuscles: [], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Cable Pull Through', muscleGroup: 'Glutes', otherMuscles: ['Hamstrings'], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Sumo Deadlift', muscleGroup: 'Glutes', otherMuscles: ['Hamstrings', 'Quadriceps', 'Back'], equipment: 'Barbell', exerciseType: 'weight_reps' },

  // ================= CALVES (6) =================
  { name: 'Standing Calf Raise (Machine)', muscleGroup: 'Calves', otherMuscles: [], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Seated Calf Raise', muscleGroup: 'Calves', otherMuscles: [], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Calf Press on Leg Press', muscleGroup: 'Calves', otherMuscles: [], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Standing Calf Raise (Smith Machine)', muscleGroup: 'Calves', otherMuscles: [], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Standing Calf Raise (Dumbbell)', muscleGroup: 'Calves', otherMuscles: [], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Single Leg Standing Calf Raise (Bodyweight)', muscleGroup: 'Calves', otherMuscles: [], equipment: 'Bodyweight', exerciseType: 'bodyweight_reps' },

  // ================= ABS (14) =================
  { name: 'Crunch (Machine)', muscleGroup: 'Abs', otherMuscles: [], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Cable Crunch', muscleGroup: 'Abs', otherMuscles: [], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Crunch', muscleGroup: 'Abs', otherMuscles: [], equipment: 'Bodyweight', exerciseType: 'bodyweight_reps' },
  { name: 'Decline Crunch', muscleGroup: 'Abs', otherMuscles: [], equipment: 'Bodyweight', exerciseType: 'bodyweight_reps' },
  { name: 'Hanging Leg Raise', muscleGroup: 'Abs', otherMuscles: [], equipment: 'Bodyweight', exerciseType: 'bodyweight_reps' },
  { name: 'Hanging Knee Raise', muscleGroup: 'Abs', otherMuscles: [], equipment: 'Bodyweight', exerciseType: 'bodyweight_reps' },
  { name: 'Leg Raise Parallel Bars', muscleGroup: 'Abs', otherMuscles: [], equipment: 'Bodyweight', exerciseType: 'bodyweight_reps' },
  { name: 'Lying Leg Raise', muscleGroup: 'Abs', otherMuscles: [], equipment: 'Bodyweight', exerciseType: 'bodyweight_reps' },
  { name: 'Ab Wheel', muscleGroup: 'Abs', otherMuscles: [], equipment: 'Other', exerciseType: 'bodyweight_reps' },
  { name: 'Plank', muscleGroup: 'Abs', otherMuscles: [], equipment: 'Bodyweight', exerciseType: 'duration' },
  { name: 'Side Plank', muscleGroup: 'Abs', otherMuscles: [], equipment: 'Bodyweight', exerciseType: 'duration' },
  { name: 'Russian Twist (Weighted)', muscleGroup: 'Abs', otherMuscles: [], equipment: 'Plate', exerciseType: 'weight_reps' },
  { name: 'Cable Twist (Up to down)', muscleGroup: 'Abs', otherMuscles: [], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Pallof Press (Cable)', muscleGroup: 'Abs', otherMuscles: [], equipment: 'Cable', exerciseType: 'weight_reps' },

  // ================= FOREARMS (5) =================
  { name: 'Wrist Roller', muscleGroup: 'Forearms', otherMuscles: [], equipment: 'Other', exerciseType: 'weight_reps' },
  { name: 'Seated Palms Up Wrist Curl (Dumbbell)', muscleGroup: 'Forearms', otherMuscles: [], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Seated Palms Down Wrist Curl (Dumbbell)', muscleGroup: 'Forearms', otherMuscles: [], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Barbell Wrist Curl', muscleGroup: 'Forearms', otherMuscles: [], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Dead Hang', muscleGroup: 'Forearms', otherMuscles: ['Back'], equipment: 'Bodyweight', exerciseType: 'duration' },

  // ================= TRAPS (5) =================
  { name: 'Shrug (Barbell)', muscleGroup: 'Traps', otherMuscles: ['Forearms'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Shrug (Dumbbell)', muscleGroup: 'Traps', otherMuscles: ['Forearms'], equipment: 'Dumbbell', exerciseType: 'weight_reps' },
  { name: 'Shrug (Smith Machine)', muscleGroup: 'Traps', otherMuscles: [], equipment: 'Machine', exerciseType: 'weight_reps' },
  { name: 'Shrug (Cable)', muscleGroup: 'Traps', otherMuscles: [], equipment: 'Cable', exerciseType: 'weight_reps' },
  { name: 'Farmers Walk', muscleGroup: 'Traps', otherMuscles: ['Forearms', 'Abs'], equipment: 'Dumbbell', exerciseType: 'distance_duration' },

  // ================= FULL BODY (8) =================
  { name: 'Kettlebell Swing', muscleGroup: 'Full Body', otherMuscles: ['Glutes', 'Hamstrings', 'Back'], equipment: 'Kettlebell', exerciseType: 'weight_reps' },
  { name: 'Kettlebell Goblet Squat', muscleGroup: 'Full Body', otherMuscles: ['Quadriceps', 'Glutes'], equipment: 'Kettlebell', exerciseType: 'weight_reps' },
  { name: 'Kettlebell Turkish Get Up', muscleGroup: 'Full Body', otherMuscles: ['Shoulders', 'Abs'], equipment: 'Kettlebell', exerciseType: 'weight_reps' },
  { name: 'Power Clean', muscleGroup: 'Full Body', otherMuscles: ['Back', 'Quadriceps', 'Shoulders'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Clean and Jerk', muscleGroup: 'Full Body', otherMuscles: ['Shoulders', 'Quadriceps'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Thruster (Barbell)', muscleGroup: 'Full Body', otherMuscles: ['Quadriceps', 'Shoulders'], equipment: 'Barbell', exerciseType: 'weight_reps' },
  { name: 'Burpee', muscleGroup: 'Full Body', otherMuscles: ['Chest', 'Quadriceps'], equipment: 'Bodyweight', exerciseType: 'bodyweight_reps' },
  { name: 'Sled Push', muscleGroup: 'Full Body', otherMuscles: ['Quadriceps', 'Glutes'], equipment: 'Other', exerciseType: 'distance_duration' },

  // ================= CARDIO (10) =================
  { name: 'Running (Treadmill)', muscleGroup: 'Cardio', otherMuscles: ['Quadriceps', 'Calves'], equipment: 'Machine', exerciseType: 'distance_duration' },
  { name: 'Running (Outdoor)', muscleGroup: 'Cardio', otherMuscles: ['Quadriceps', 'Calves'], equipment: 'Bodyweight', exerciseType: 'distance_duration' },
  { name: 'Walking (Treadmill)', muscleGroup: 'Cardio', otherMuscles: ['Calves'], equipment: 'Machine', exerciseType: 'distance_duration' },
  { name: 'Cycling (Indoor)', muscleGroup: 'Cardio', otherMuscles: ['Quadriceps'], equipment: 'Machine', exerciseType: 'distance_duration' },
  { name: 'Spinning', muscleGroup: 'Cardio', otherMuscles: ['Quadriceps'], equipment: 'Machine', exerciseType: 'duration' },
  { name: 'Rowing Machine', muscleGroup: 'Cardio', otherMuscles: ['Back', 'Quadriceps'], equipment: 'Machine', exerciseType: 'distance_duration' },
  { name: 'Stair Machine (Floors)', muscleGroup: 'Cardio', otherMuscles: ['Quadriceps', 'Glutes'], equipment: 'Machine', exerciseType: 'duration' },
  { name: 'Elliptical Trainer', muscleGroup: 'Cardio', otherMuscles: [], equipment: 'Machine', exerciseType: 'distance_duration' },
  { name: 'Jump Rope', muscleGroup: 'Cardio', otherMuscles: ['Calves'], equipment: 'Other', exerciseType: 'duration' },
  { name: 'Swimming', muscleGroup: 'Cardio', otherMuscles: ['Back', 'Shoulders'], equipment: 'Bodyweight', exerciseType: 'distance_duration' },
];

export function seedDatabase(db: Database.Database): void {
  const exerciseCount = (db.prepare('SELECT COUNT(*) as count FROM exercises').get() as { count: number }).count;
  const now = new Date().toISOString();

  if (exerciseCount === 0) {
    const insertExercise = db.prepare(`
      INSERT OR IGNORE INTO exercises (id, name, muscle_group, other_muscles, equipment, exercise_type, is_custom, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 0, '', ?)
    `);

    const seedExercisesTx = db.transaction(() => {
      for (const ex of SEED_EXERCISES) {
        const id = crypto.randomUUID();
        insertExercise.run(
          id,
          ex.name,
          ex.muscleGroup,
          JSON.stringify(ex.otherMuscles ?? []),
          ex.equipment,
          ex.exerciseType,
          now
        );
      }
    });
    seedExercisesTx();
  }

  const routineCount = (db.prepare('SELECT COUNT(*) as count FROM routines').get() as { count: number }).count;
  if (routineCount === 0) {
    const findExerciseId = (name: string): string | null => {
      const row = db.prepare('SELECT id FROM exercises WHERE name = ?').get(name) as { id: string } | undefined;
      return row?.id ?? null;
    };

    const starterRoutines: Array<{
      title: string;
      notes: string;
      exercises: Array<{
        name: string;
        restTimerSeconds: number;
        sets: Array<{ setType: string; reps: number; weightKg: number | null }>;
      }>;
    }> = [
      {
        title: 'Push Day',
        notes: 'Chest, shoulders, and triceps hypertrophy focus.',
        exercises: [
          {
            name: 'Bench Press (Barbell)',
            restTimerSeconds: 180,
            sets: [
              { setType: 'warmup', reps: 10, weightKg: 40 },
              { setType: 'normal', reps: 8, weightKg: 60 },
              { setType: 'normal', reps: 8, weightKg: 60 },
              { setType: 'normal', reps: 8, weightKg: 60 },
            ],
          },
          {
            name: 'Incline Bench Press (Dumbbell)',
            restTimerSeconds: 120,
            sets: [
              { setType: 'normal', reps: 10, weightKg: 22.5 },
              { setType: 'normal', reps: 10, weightKg: 22.5 },
              { setType: 'normal', reps: 10, weightKg: 22.5 },
            ],
          },
          {
            name: 'Overhead Press (Dumbbell)',
            restTimerSeconds: 120,
            sets: [
              { setType: 'normal', reps: 10, weightKg: 17.5 },
              { setType: 'normal', reps: 10, weightKg: 17.5 },
              { setType: 'normal', reps: 10, weightKg: 17.5 },
            ],
          },
          {
            name: 'Lateral Raise (Dumbbell)',
            restTimerSeconds: 60,
            sets: [
              { setType: 'normal', reps: 15, weightKg: 10 },
              { setType: 'normal', reps: 15, weightKg: 10 },
              { setType: 'normal', reps: 15, weightKg: 10 },
            ],
          },
          {
            name: 'Triceps Rope Pushdown',
            restTimerSeconds: 90,
            sets: [
              { setType: 'normal', reps: 12, weightKg: 25 },
              { setType: 'normal', reps: 12, weightKg: 25 },
              { setType: 'normal', reps: 12, weightKg: 25 },
            ],
          },
        ],
      },
      {
        title: 'Pull Day',
        notes: 'Back, rear delts, and biceps.',
        exercises: [
          {
            name: 'Pull Up',
            restTimerSeconds: 150,
            sets: [
              { setType: 'normal', reps: 8, weightKg: null },
              { setType: 'normal', reps: 8, weightKg: null },
              { setType: 'normal', reps: 8, weightKg: null },
            ],
          },
          {
            name: 'Bent Over Row (Barbell)',
            restTimerSeconds: 150,
            sets: [
              { setType: 'normal', reps: 8, weightKg: 60 },
              { setType: 'normal', reps: 8, weightKg: 60 },
              { setType: 'normal', reps: 8, weightKg: 60 },
            ],
          },
          {
            name: 'Seated Cable Row - V Grip (Cable)',
            restTimerSeconds: 90,
            sets: [
              { setType: 'normal', reps: 12, weightKg: 50 },
              { setType: 'normal', reps: 12, weightKg: 50 },
              { setType: 'normal', reps: 12, weightKg: 50 },
            ],
          },
          {
            name: 'Face Pull',
            restTimerSeconds: 60,
            sets: [
              { setType: 'normal', reps: 15, weightKg: 20 },
              { setType: 'normal', reps: 15, weightKg: 20 },
              { setType: 'normal', reps: 15, weightKg: 20 },
            ],
          },
          {
            name: 'Bicep Curl (Dumbbell)',
            restTimerSeconds: 60,
            sets: [
              { setType: 'normal', reps: 12, weightKg: 12.5 },
              { setType: 'normal', reps: 12, weightKg: 12.5 },
              { setType: 'normal', reps: 12, weightKg: 12.5 },
            ],
          },
        ],
      },
      {
        title: 'Leg Day',
        notes: 'Quads, hamstrings, glutes, and calves.',
        exercises: [
          {
            name: 'Squat (Barbell)',
            restTimerSeconds: 180,
            sets: [
              { setType: 'warmup', reps: 8, weightKg: 50 },
              { setType: 'normal', reps: 6, weightKg: 80 },
              { setType: 'normal', reps: 6, weightKg: 80 },
              { setType: 'normal', reps: 6, weightKg: 80 },
            ],
          },
          {
            name: 'Romanian Deadlift (Barbell)',
            restTimerSeconds: 150,
            sets: [
              { setType: 'normal', reps: 10, weightKg: 70 },
              { setType: 'normal', reps: 10, weightKg: 70 },
              { setType: 'normal', reps: 10, weightKg: 70 },
            ],
          },
          {
            name: 'Leg Press (Machine)',
            restTimerSeconds: 120,
            sets: [
              { setType: 'normal', reps: 12, weightKg: 120 },
              { setType: 'normal', reps: 12, weightKg: 120 },
              { setType: 'normal', reps: 12, weightKg: 120 },
            ],
          },
          {
            name: 'Lying Leg Curl (Machine)',
            restTimerSeconds: 90,
            sets: [
              { setType: 'normal', reps: 12, weightKg: 40 },
              { setType: 'normal', reps: 12, weightKg: 40 },
              { setType: 'normal', reps: 12, weightKg: 40 },
            ],
          },
          {
            name: 'Standing Calf Raise (Machine)',
            restTimerSeconds: 60,
            sets: [
              { setType: 'normal', reps: 15, weightKg: 60 },
              { setType: 'normal', reps: 15, weightKg: 60 },
              { setType: 'normal', reps: 15, weightKg: 60 },
            ],
          },
        ],
      },
    ];

    const seedRoutinesTx = db.transaction(() => {
      const folderId = crypto.randomUUID();
      db.prepare(
        `INSERT INTO routine_folders (id, name, order_index, created_at) VALUES (?, ?, 0, ?)`
      ).run(folderId, 'Push / Pull / Legs', now);

      const insertRoutine = db.prepare(
        `INSERT INTO routines (id, title, folder_id, notes, order_index, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      const insertRoutineExercise = db.prepare(
        `INSERT INTO routine_exercises (id, routine_id, exercise_id, order_index, superset_id, rest_timer_seconds, notes)
         VALUES (?, ?, ?, ?, NULL, ?, '')`
      );
      const insertRoutineSet = db.prepare(
        `INSERT INTO routine_sets (id, routine_exercise_id, set_index, set_type, weight_kg, reps, rep_range_start, rep_range_end, distance_km, duration_seconds, rpe)
         VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, NULL, NULL, NULL)`
      );

      starterRoutines.forEach((routine, rIdx) => {
        const routineId = crypto.randomUUID();
        insertRoutine.run(routineId, routine.title, folderId, routine.notes, rIdx, now, now);

        routine.exercises.forEach((ex, eIdx) => {
          const exId = findExerciseId(ex.name);
          if (!exId) return;
          const reId = crypto.randomUUID();
          insertRoutineExercise.run(reId, routineId, exId, eIdx, ex.restTimerSeconds);

          ex.sets.forEach((s, sIdx) => {
            insertRoutineSet.run(crypto.randomUUID(), reId, sIdx, s.setType, s.weightKg, s.reps);
          });
        });
      });
    });
    seedRoutinesTx();
  }
}
