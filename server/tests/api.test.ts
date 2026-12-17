import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { closeDb, initDb } from '../src/db/index.js';
import { createApp } from '../src/app.js';

describe('KILO Backend REST API', () => {
  let app: Express;

  beforeEach(() => {
    closeDb();
    initDb(':memory:', { seed: true });
    app = createApp();
  });

  afterEach(() => {
    closeDb();
  });

  it('GET /api/health returns ok status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('kilo');
  });

  it('seeds 150+ authentic exercises and starter Push/Pull/Legs routines', async () => {
    const exRes = await request(app).get('/api/exercises');
    expect(exRes.status).toBe(200);
    expect(exRes.body.length).toBeGreaterThanOrEqual(150);

    const muscleGroups = new Set(exRes.body.map((e: { muscleGroup: string }) => e.muscleGroup));
    for (const expected of ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Quadriceps', 'Hamstrings', 'Glutes', 'Calves', 'Abs', 'Forearms', 'Traps', 'Full Body', 'Cardio']) {
      expect(muscleGroups.has(expected)).toBe(true);
    }

    const routineRes = await request(app).get('/api/routines');
    expect(routineRes.status).toBe(200);
    expect(routineRes.body.length).toBe(3);
    const titles = routineRes.body.map((r: { title: string }) => r.title);
    expect(titles).toEqual(['Push Day', 'Pull Day', 'Leg Day']);
  });

  it('reads and updates settings', async () => {
    const initial = await request(app).get('/api/settings');
    expect(initial.status).toBe(200);
    expect(initial.body).toEqual({
      weightUnit: 'kg',
      distanceUnit: 'km',
      defaultRestTimerSeconds: 90,
      rpeTracking: false,
      theme: 'dark',
    });

    const updated = await request(app)
      .put('/api/settings')
      .send({ weightUnit: 'lbs', rpeTracking: true, defaultRestTimerSeconds: 120, theme: 'light' });
    expect(updated.status).toBe(200);
    expect(updated.body).toEqual({
      weightUnit: 'lbs',
      distanceUnit: 'km',
      defaultRestTimerSeconds: 120,
      rpeTracking: true,
      theme: 'light',
    });
  });

  it('searches exercises and supports custom exercise CRUD', async () => {
    const search = await request(app).get('/api/exercises').query({ query: 'bench press', equipment: 'Barbell' });
    expect(search.status).toBe(200);
    expect(search.body.length).toBeGreaterThanOrEqual(3);
    expect(search.body.every((e: { equipment: string }) => e.equipment === 'Barbell')).toBe(true);

    // Built-in exercise cannot be deleted
    const builtInId = search.body[0].id;
    const delBuiltIn = await request(app).delete(`/api/exercises/${builtInId}`);
    expect(delBuiltIn.status).toBe(400);

    // Create custom exercise
    const created = await request(app).post('/api/exercises').send({
      name: 'Zercher Squat (Barbell)',
      muscleGroup: 'Quadriceps',
      equipment: 'Barbell',
      exerciseType: 'weight_reps',
    });
    expect(created.status).toBe(201);
    expect(created.body.isCustom).toBe(true);

    // Delete custom exercise
    const delCustom = await request(app).delete(`/api/exercises/${created.body.id}`);
    expect(delCustom.status).toBe(204);
  });

  it('supports folder CRUD and in-place routine updates', async () => {
    const folderRes = await request(app).post('/api/folders').send({ name: 'Upper / Lower' });
    expect(folderRes.status).toBe(201);
    const folderId = folderRes.body.id;

    const createRes = await request(app)
      .post('/api/routines')
      .send({
        title: 'Upper A',
        folderId,
        notes: 'Heavy upper',
        exercises: [
          {
            exerciseName: 'Bench Press (Barbell)',
            restTimerSeconds: 180,
            sets: [
              { setType: 'normal', weightKg: 80, reps: 5 },
              { setType: 'normal', weightKg: 80, reps: 5 },
            ],
          },
        ],
      });
    expect(createRes.status).toBe(201);
    const routineId = createRes.body.id;
    expect(createRes.body.exercises).toHaveLength(1);
    expect(createRes.body.exercises[0].sets).toHaveLength(2);

    // In-place update preserves ID and replaces exercises/sets
    const updateRes = await request(app)
      .put(`/api/routines/${routineId}`)
      .send({
        title: 'Upper A (Updated)',
        exercises: [
          {
            exerciseName: 'Bench Press (Barbell)',
            restTimerSeconds: 180,
            sets: [{ setType: 'normal', weightKg: 85, reps: 5 }],
          },
          {
            exerciseName: 'Pull Up',
            restTimerSeconds: 120,
            sets: [{ setType: 'normal', weightKg: null, reps: 10 }],
          },
        ],
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.id).toBe(routineId);
    expect(updateRes.body.title).toBe('Upper A (Updated)');
    expect(updateRes.body.exercises).toHaveLength(2);
    expect(updateRes.body.exercises[0].sets[0].weightKg).toBe(85);

    const delRes = await request(app).delete(`/api/routines/${routineId}`);
    expect(delRes.status).toBe(204);
  });

  it('computes PRs (weight, Epley 1RM, volume) and returns previous sets accurately', async () => {
    const exList = await request(app).get('/api/exercises').query({ query: 'Bench Press (Barbell)' });
    const bench = exList.body.find((e: { name: string }) => e.name === 'Bench Press (Barbell)');
    expect(bench).toBeTruthy();

    // First workout
    const w1 = await request(app)
      .post('/api/workouts')
      .send({
        title: 'Push Session 1',
        startTime: '2026-01-01T10:00:00.000Z',
        endTime: '2026-01-01T11:00:00.000Z',
        exercises: [
          {
            exerciseId: bench.id,
            sets: [
              { setType: 'warmup', weightKg: 100, reps: 5, completed: true }, // warmups never count as PR
              { setType: 'normal', weightKg: 80, reps: 8, completed: true }, // 1RM = 80*(1+8/30)=101.33, vol=640
              { setType: 'normal', weightKg: 80, reps: 8, completed: true }, // ties previous, not strictly >
            ],
          },
        ],
      });
    expect(w1.status).toBe(201);
    expect(w1.body.durationSeconds).toBe(3600);
    const w1Sets = w1.body.exercises[0].sets;
    expect(w1Sets[0].isPrWeight).toBe(false);
    expect(w1Sets[0].isPr1rm).toBe(false);
    expect(w1Sets[1].isPrWeight).toBe(true);
    expect(w1Sets[1].isPr1rm).toBe(true);
    expect(w1Sets[1].isPrVolume).toBe(true);
    expect(w1Sets[2].isPrWeight).toBe(false);

    // Previous sets lookup should return w1's sets
    const prevRes = await request(app).get(`/api/exercises/${bench.id}/previous`);
    expect(prevRes.status).toBe(200);
    expect(prevRes.body).toHaveLength(3);
    expect(prevRes.body[1].weightKg).toBe(80);
    expect(prevRes.body[1].reps).toBe(8);

    // Second workout beats weight (90kg x 5 -> 1RM = 105, vol = 450)
    const w2 = await request(app)
      .post('/api/workouts')
      .send({
        title: 'Push Session 2',
        startTime: '2026-01-05T10:00:00.000Z',
        endTime: '2026-01-05T10:45:00.000Z',
        exercises: [
          {
            exerciseId: bench.id,
            sets: [
              { setType: 'normal', weightKg: 90, reps: 5, completed: true }, // beats weight (90>80) & 1RM (105>101.33), NOT volume (450<640)
            ],
          },
        ],
      });
    expect(w2.status).toBe(201);
    const w2Set = w2.body.exercises[0].sets[0];
    expect(w2Set.isPrWeight).toBe(true);
    expect(w2Set.isPr1rm).toBe(true);
    expect(w2Set.isPrVolume).toBe(false);

    // Exercise stats
    const statsRes = await request(app).get(`/api/exercises/${bench.id}/stats`);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.totalSessions).toBe(2);
    expect(statsRes.body.bestWeightKg).toBe(90);
    expect(statsRes.body.best1rmKg).toBe(105);
    expect(statsRes.body.bestSetVolumeKg).toBe(640);
    expect(statsRes.body.historyPoints).toHaveLength(2);
  });

  it('imports official workout CSV (kg & lbs) and exports valid workout CSV & JSON', async () => {
    const csv = [
      'title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe',
      '"Morning Push","12 May 2025, 08:00","12 May 2025, 09:00","Felt strong, great pump","Bench Press (Barbell)","","Paused reps",0,warmup,40,10,,,',
      '"Morning Push","12 May 2025, 08:00","12 May 2025, 09:00","Felt strong, great pump","Bench Press (Barbell)","","Paused reps",1,normal,80,8,,,8.5',
      '"Morning Push","12 May 2025, 08:00","12 May 2025, 09:00","Felt strong, great pump","Custom Cable Fly","1","Slow eccentric",0,normal,15,12,,,9',
    ].join('\n');

    const importRes = await request(app).post('/api/import/csv').send({ csv });
    expect(importRes.status).toBe(200);
    expect(importRes.body.importedWorkouts).toBe(1);
    expect(importRes.body.importedExercises).toBe(2);
    expect(importRes.body.importedSets).toBe(3);
    expect(importRes.body.createdCustomExercises).toEqual(['Custom Cable Fly']);

    // Also test weight_lbs CSV support
    const lbsCsv = [
      'title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_lbs,reps,distance_miles,duration_seconds,rpe',
      '"Lbs Push","14 May 2025, 08:00","14 May 2025, 08:45","","Bench Press (Barbell)","","",0,normal,225,5,,,9',
    ].join('\n');

    const lbsRes = await request(app)
      .post('/api/import/csv')
      .set('Content-Type', 'text/csv')
      .send(lbsCsv);
    expect(lbsRes.status).toBe(200);
    expect(lbsRes.body.importedWorkouts).toBe(1);

    // Export CSV
    const exportCsvRes = await request(app).get('/api/export/csv');
    expect(exportCsvRes.status).toBe(200);
    expect(exportCsvRes.headers['content-type']).toContain('text/csv');
    expect(exportCsvRes.text).toContain('title,start_time,end_time,description,exercise_title');
    expect(exportCsvRes.text).toContain('Morning Push');
    expect(exportCsvRes.text).toContain('102.06'); // 225 lbs -> 102.06 kg

    // Export JSON
    const exportJsonRes = await request(app).get('/api/export/json');
    expect(exportJsonRes.status).toBe(200);
    expect(exportJsonRes.body.workouts).toHaveLength(2);
  });
});
