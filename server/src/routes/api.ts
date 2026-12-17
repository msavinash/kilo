import { Router, type Request, type Response } from 'express';
import {
  createCustomExercise,
  createFolder,
  createRoutine,
  createWorkout,
  deleteCustomExercise,
  deleteFolder,
  deleteRoutine,
  deleteWorkout,
  exportAllJson,
  exportWorkoutCsv,
  getExercise,
  getExerciseHistory,
  getExerciseStats,
  getPersonalRecords,
  getPreviousSetsForExercise,
  getRoutine,
  getSettings,
  getWorkout,
  getWorkoutStatsSummary,
  importWorkoutCsv,
  listExercises,
  listFolders,
  listRoutines,
  listWorkouts,
  updateFolder,
  updateRoutine,
  updateSettings,
  updateWorkout,
} from '../services/workoutService.js';

export function createApiRouter(): Router {
  const router = Router();

  // Health check
  router.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'kilo',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    });
  });

  // Settings
  router.get('/settings', (_req: Request, res: Response) => {
    res.json(getSettings());
  });

  const handleUpdateSettings = (req: Request, res: Response) => {
    const updated = updateSettings(req.body ?? {});
    res.json(updated);
  };
  router.put('/settings', handleUpdateSettings);
  router.patch('/settings', handleUpdateSettings);

  // Exercises
  router.get('/exercises', (req: Request, res: Response) => {
    const query = typeof req.query.query === 'string'
      ? req.query.query
      : typeof req.query.q === 'string'
        ? req.query.q
        : undefined;
    const muscleGroup = typeof req.query.muscleGroup === 'string' ? req.query.muscleGroup : undefined;
    const equipment = typeof req.query.equipment === 'string' ? req.query.equipment : undefined;
    const customOnly = req.query.customOnly === 'true' || req.query.customOnly === '1';

    res.json(listExercises({ query, muscleGroup, equipment, customOnly }));
  });

  router.post('/exercises', (req: Request, res: Response) => {
    try {
      const created = createCustomExercise(req.body ?? {});
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create exercise' });
    }
  });

  router.get('/exercises/:id/previous', (req: Request, res: Response) => {
    const id = String(req.params.id);
    const ex = getExercise(id);
    if (!ex) {
      res.status(404).json({ error: 'Exercise not found' });
      return;
    }
    res.json(getPreviousSetsForExercise(ex.id));
  });

  router.get('/exercises/:id/history', (req: Request, res: Response) => {
    const id = String(req.params.id);
    const ex = getExercise(id);
    if (!ex) {
      res.status(404).json({ error: 'Exercise not found' });
      return;
    }
    const limit = req.query.limit ? Number(req.query.limit) : 50;
    res.json(getExerciseHistory(ex.id, Number.isFinite(limit) ? limit : 50));
  });

  router.get('/exercises/:id/stats', (req: Request, res: Response) => {
    const id = String(req.params.id);
    const stats = getExerciseStats(id);
    if (!stats) {
      res.status(404).json({ error: 'Exercise not found' });
      return;
    }
    res.json(stats);
  });

  router.get('/exercises/:id', (req: Request, res: Response) => {
    const ex = getExercise(String(req.params.id));
    if (!ex) {
      res.status(404).json({ error: 'Exercise not found' });
      return;
    }
    res.json(ex);
  });

  router.delete('/exercises/:id', (req: Request, res: Response) => {
    try {
      const deleted = deleteCustomExercise(String(req.params.id));
      if (!deleted) {
        res.status(404).json({ error: 'Exercise not found' });
        return;
      }
      res.status(204).send();
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to delete exercise' });
    }
  });

  // Routine Folders
  router.get('/folders', (_req: Request, res: Response) => {
    res.json(listFolders());
  });

  router.post('/folders', (req: Request, res: Response) => {
    try {
      const folder = createFolder(req.body ?? {});
      res.status(201).json(folder);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create folder' });
    }
  });

  const handleUpdateFolder = (req: Request, res: Response) => {
    try {
      const updated = updateFolder(String(req.params.id), req.body ?? {});
      if (!updated) {
        res.status(404).json({ error: 'Folder not found' });
        return;
      }
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update folder' });
    }
  };
  router.put('/folders/:id', handleUpdateFolder);
  router.patch('/folders/:id', handleUpdateFolder);

  router.delete('/folders/:id', (req: Request, res: Response) => {
    const deleted = deleteFolder(String(req.params.id));
    if (!deleted) {
      res.status(404).json({ error: 'Folder not found' });
      return;
    }
    res.status(204).send();
  });

  // Routines
  router.get('/routines', (_req: Request, res: Response) => {
    res.json(listRoutines());
  });

  router.get('/routines/:id', (req: Request, res: Response) => {
    const routine = getRoutine(String(req.params.id));
    if (!routine) {
      res.status(404).json({ error: 'Routine not found' });
      return;
    }
    res.json(routine);
  });

  router.post('/routines', (req: Request, res: Response) => {
    try {
      const routine = createRoutine(req.body ?? {});
      res.status(201).json(routine);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create routine' });
    }
  });

  const handleUpdateRoutine = (req: Request, res: Response) => {
    try {
      const updated = updateRoutine(String(req.params.id), req.body ?? {});
      if (!updated) {
        res.status(404).json({ error: 'Routine not found' });
        return;
      }
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update routine' });
    }
  };
  router.put('/routines/:id', handleUpdateRoutine);
  router.patch('/routines/:id', handleUpdateRoutine);

  router.delete('/routines/:id', (req: Request, res: Response) => {
    const deleted = deleteRoutine(String(req.params.id));
    if (!deleted) {
      res.status(404).json({ error: 'Routine not found' });
      return;
    }
    res.status(204).send();
  });

  // Workouts
  router.get('/workouts', (req: Request, res: Response) => {
    const limit = req.query.limit ? Number(req.query.limit) : 50;
    const offset = req.query.offset ? Number(req.query.offset) : 0;
    res.json(
      listWorkouts({
        limit: Number.isFinite(limit) ? limit : 50,
        offset: Number.isFinite(offset) ? offset : 0,
      })
    );
  });

  router.get('/workouts/:id', (req: Request, res: Response) => {
    const workout = getWorkout(String(req.params.id));
    if (!workout) {
      res.status(404).json({ error: 'Workout not found' });
      return;
    }
    res.json(workout);
  });

  router.post('/workouts', (req: Request, res: Response) => {
    try {
      const workout = createWorkout(req.body ?? {});
      res.status(201).json(workout);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create workout' });
    }
  });

  const handleUpdateWorkout = (req: Request, res: Response) => {
    try {
      const updated = updateWorkout(String(req.params.id), req.body ?? {});
      if (!updated) {
        res.status(404).json({ error: 'Workout not found' });
        return;
      }
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update workout' });
    }
  };
  router.put('/workouts/:id', handleUpdateWorkout);
  router.patch('/workouts/:id', handleUpdateWorkout);

  router.delete('/workouts/:id', (req: Request, res: Response) => {
    const deleted = deleteWorkout(String(req.params.id));
    if (!deleted) {
      res.status(404).json({ error: 'Workout not found' });
      return;
    }
    res.status(204).send();
  });

  // Personal Records & Stats Summary
  router.get('/personal-records', (req: Request, res: Response) => {
    const exerciseId = typeof req.query.exerciseId === 'string' ? req.query.exerciseId : undefined;
    res.json(getPersonalRecords(exerciseId));
  });

  router.get('/stats/summary', (req: Request, res: Response) => {
    const days = req.query.days ? Number(req.query.days) : 30;
    res.json(getWorkoutStatsSummary(Number.isFinite(days) ? days : 30));
  });

  // Import / Export
  router.post('/import/csv', (req: Request, res: Response) => {
    try {
      let csvText = '';
      if (typeof req.body === 'string') {
        csvText = req.body;
      } else if (req.body && typeof req.body.csv === 'string') {
        csvText = req.body.csv;
      } else {
        res.status(400).json({ error: 'Expected CSV string in request body or { csv: "..." } JSON' });
        return;
      }
      const result = importWorkoutCsv(csvText);
      res.status(200).json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to import workout CSV' });
    }
  });

  router.get('/export/csv', (_req: Request, res: Response) => {
    const csv = exportWorkoutCsv();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="kilo-workouts.csv"');
    res.send(csv);
  });

  router.get('/export/json', (_req: Request, res: Response) => {
    const data = exportAllJson();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="kilo-export.json"');
    res.json(data);
  });

  return router;
}
