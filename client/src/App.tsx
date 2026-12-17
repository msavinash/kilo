import React, { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { localDb } from './localDb/store';
import {
  ActiveExercise,
  ActiveWorkoutState,
  Exercise,
  ExerciseType,
  Routine,
  RoutineFolder,
  Settings,
  StatsSummary,
  Workout,
  WorkoutSummaryItem,
} from './types';
import { displayToKg, displayToKm, kgToDisplay, kmToDisplay, playTimerChime, uid } from './utils';
import { BottomNav, TabId } from './components/BottomNav';
import { ActiveWorkoutView } from './components/ActiveWorkoutView';
import { RoutineEditorModal } from './components/RoutineEditorModal';
import { RoutineDetailModal } from './components/RoutineDetailModal';
import { WorkoutDetailModal } from './components/WorkoutDetailModal';
import { ExerciseDetailModal } from './components/ExerciseDetailModal';
import { useAnimatedPresence } from './components/MotionSheet';
import { WorkoutTab } from './tabs/WorkoutTab';
import { HistoryTab } from './tabs/HistoryTab';
import { ExercisesTab } from './tabs/ExercisesTab';
import { SettingsTab } from './tabs/SettingsTab';
import { TutorialOverlay } from './components/TutorialOverlay';
import { CsvImportWizard } from './components/CsvImportWizard';
import { TOUR_STEPS } from './tour/steps';
import { autoSyncToGoogleDriveIfConnected } from './services/googleDriveSync';
import { useBackHandler } from './hooks/useBackHandler';

const ACTIVE_WORKOUT_STORAGE_KEY = 'kilo_active_workout_v1';
const TOUR_DISMISSED_KEY = 'kilo_tour_dismissed_v1';

const DEFAULT_SETTINGS: Settings = {
  weightUnit: 'kg',
  distanceUnit: 'km',
  defaultRestTimerSeconds: 90,
  rpeTracking: false,
  theme: 'dark',
};

function loadSavedActiveWorkout(): ActiveWorkoutState | null {
  try {
    const raw = localStorage.getItem(ACTIVE_WORKOUT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveWorkoutState;
    if (parsed && typeof parsed.startTime === 'string' && Array.isArray(parsed.exercises)) {
      return parsed;
    }
  } catch {
    // ignore corrupt localStorage
  }
  return null;
}

export const App: React.FC = () => {
  const [nav, setNav] = useState<{ activeTab: TabId; tabStack: TabId[] }>({
    activeTab: 'workout',
    tabStack: [],
  });
  const activeTab = nav.activeTab;

  const handleSelectTab = useCallback((nextTab: TabId) => {
    setNav((prev) => {
      if (nextTab === prev.activeTab) return prev;
      if (nextTab === 'workout') {
        return { activeTab: 'workout', tabStack: [] };
      }
      return {
        activeTab: nextTab,
        tabStack: [...prev.tabStack.filter((t) => t !== nextTab), prev.activeTab],
      };
    });
    if (typeof window !== 'undefined') {
      window.scrollTo(0, 0);
    }
  }, []);

  const handlePopTab = useCallback(() => {
    setNav((prev) => {
      if (prev.tabStack.length === 0) return prev;
      const previousTab = prev.tabStack[prev.tabStack.length - 1];
      return {
        activeTab: previousTab,
        tabStack: prev.tabStack.slice(0, -1),
      };
    });
    if (typeof window !== 'undefined') {
      window.scrollTo(0, 0);
    }
  }, []);

  useBackHandler(nav.tabStack.length, handlePopTab);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [folders, setFolders] = useState<RoutineFolder[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutSummaryItem[]>([]);
  const [statsSummary, setStatsSummary] = useState<StatsSummary | null>(null);

  const [activeWorkout, setActiveWorkout] = useState<ActiveWorkoutState | null>(() =>
    loadSavedActiveWorkout()
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [restTimer, setRestTimer] = useState<{
    endTimeMs: number;
    totalSeconds: number;
    remainingSeconds: number;
    exerciseName: string;
  } | null>(null);

  // Modals
  const [selectedRoutine, setSelectedRoutine] = useState<Routine | null>(null);
  const [editingRoutine, setEditingRoutine] = useState<{ mode: 'new' | 'edit'; routine: Routine | null } | null>(null);
  const [selectedWorkout, setSelectedWorkout] = useState<Workout | null>(null);
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null);
  const [showMigrationWizard, setShowMigrationWizard] = useState(false);

  // Smooth 120fps enter/exit presence trackers
  const expandedWorkout = activeWorkout && !activeWorkout.isMinimized ? activeWorkout : null;
  const { renderedItem: renderedActiveWorkout, isClosing: isActiveWorkoutClosing } =
    useAnimatedPresence(expandedWorkout, 195);
  const { renderedItem: renderedRoutineDetail, isClosing: isRoutineDetailClosing } =
    useAnimatedPresence(selectedRoutine, 190);
  const { renderedItem: renderedEditingRoutine, isClosing: isEditingRoutineClosing } =
    useAnimatedPresence(editingRoutine, 195);
  const { renderedItem: renderedWorkoutDetail, isClosing: isWorkoutDetailClosing } =
    useAnimatedPresence(selectedWorkout, 190);
  const { renderedItem: renderedExerciseDetail, isClosing: isExerciseDetailClosing } =
    useAnimatedPresence(selectedExercise, 190);
  const { renderedItem: renderedCsvWizard, isClosing: isCsvWizardClosing } =
    useAnimatedPresence(showMigrationWizard ? true : null, 195);

  // Interactive Spotlight Tutorial
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [welcomeDismissed, setWelcomeDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(TOUR_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });

  const refreshAll = useCallback(async () => {
    const [s, exs, flds, rts, wks, summary] = await Promise.all([
      api.getSettings().catch(() => DEFAULT_SETTINGS),
      api.listExercises().catch(() => []),
      api.listFolders().catch(() => []),
      api.listRoutines().catch(() => []),
      api.listWorkouts(50, 0).catch(() => []),
      api.getStatsSummary().catch(() => null),
    ]);
    setSettings(s);
    setExercises(exs);
    setFolders(flds);
    setRoutines(rts);
    setWorkouts(wks);
    setStatsSummary(summary);
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // Apply theme to <html>
  useEffect(() => {
    const html = document.documentElement;
    if (settings.theme === 'light') {
      html.classList.remove('dark');
      html.classList.add('light');
    } else {
      html.classList.remove('light');
      html.classList.add('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', settings.theme === 'light' ? '#f3f4f6' : '#0b0c0f');
    }
  }, [settings.theme]);

  // Auto-persist active workout in localStorage
  useEffect(() => {
    try {
      if (activeWorkout) {
        localStorage.setItem(ACTIVE_WORKOUT_STORAGE_KEY, JSON.stringify(activeWorkout));
      } else {
        localStorage.removeItem(ACTIVE_WORKOUT_STORAGE_KEY);
      }
    } catch {
      // ignore storage quota errors
    }
  }, [activeWorkout]);

  // Live workout duration timer
  useEffect(() => {
    if (!activeWorkout) {
      setElapsedSeconds(0);
      return;
    }
    const updateElapsed = () => {
      const startMs = new Date(activeWorkout.startTime).getTime();
      const diff = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
      setElapsedSeconds(diff);
    };
    updateElapsed();
    const id = window.setInterval(updateElapsed, 1000);
    return () => window.clearInterval(id);
  }, [activeWorkout?.startTime, Boolean(activeWorkout)]);

  // Live rest timer countdown
  useEffect(() => {
    if (!restTimer) return;
    const id = window.setInterval(() => {
      const rem = Math.max(0, Math.ceil((restTimer.endTimeMs - Date.now()) / 1000));
      if (rem <= 0) {
        playTimerChime();
        setRestTimer(null);
      } else {
        setRestTimer((prev) => (prev ? { ...prev, remainingSeconds: rem } : null));
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [restTimer?.endTimeMs, Boolean(restTimer)]);

  const handleStartRestTimer = useCallback((seconds: number, exerciseName: string) => {
    if (seconds <= 0) return;
    setRestTimer({
      endTimeMs: Date.now() + seconds * 1000,
      totalSeconds: seconds,
      remainingSeconds: seconds,
      exerciseName,
    });
  }, []);

  const handleAdjustRestTimer = useCallback((delta: number) => {
    setRestTimer((prev) => {
      if (!prev) return null;
      const nextEnd = prev.endTimeMs + delta * 1000;
      const nextRem = Math.max(0, Math.ceil((nextEnd - Date.now()) / 1000));
      if (nextRem <= 0) return null;
      return {
        ...prev,
        endTimeMs: nextEnd,
        totalSeconds: Math.max(prev.totalSeconds, nextRem),
        remainingSeconds: nextRem,
      };
    });
  }, []);

  const handleSkipRestTimer = useCallback(() => setRestTimer(null), []);

  const handleStartEmptyWorkout = () => {
    if (activeWorkout) {
      setActiveWorkout({ ...activeWorkout, isMinimized: false });
      return;
    }
    const hour = new Date().getHours();
    const defaultTitle =
      hour < 12 ? 'Morning Workout' : hour < 17 ? 'Afternoon Workout' : 'Evening Workout';
    setActiveWorkout({
      title: defaultTitle,
      description: '',
      routineId: null,
      startTime: new Date().toISOString(),
      exercises: [],
      isMinimized: false,
    });
  };

  const handleStartRoutine = (routine: Routine) => {
    const exMap = new Map(exercises.map((e) => [e.id, e]));
    const activeExs: ActiveExercise[] = (routine.exercises || []).map((re) => {
      const ex = exMap.get(re.exerciseId);
      return {
        localId: uid(),
        exerciseId: re.exerciseId,
        exerciseName: re.exerciseName || ex?.name || 'Exercise',
        muscleGroup: re.muscleGroup || ex?.muscleGroup || 'Other',
        equipment: re.equipment || ex?.equipment || 'Other',
        exerciseType: re.exerciseType || ex?.exerciseType || 'weight_reps',
        supersetId: re.supersetId || null,
        restTimerSeconds: re.restTimerSeconds ?? settings.defaultRestTimerSeconds,
        notes: re.notes || '',
        sets:
          re.sets && re.sets.length > 0
            ? re.sets.map((s) => ({
                localId: uid(),
                setType: s.setType || 'normal',
                weight:
                  s.weightKg != null ? String(kgToDisplay(s.weightKg, settings.weightUnit)) : '',
                reps: s.reps != null ? String(s.reps) : '',
                distance:
                  s.distanceKm != null
                    ? String(kmToDisplay(s.distanceKm, settings.distanceUnit))
                    : '',
                duration: s.durationSeconds != null ? String(s.durationSeconds) : '',
                rpe: s.rpe != null ? String(s.rpe) : '',
                completed: false,
              }))
            : [
                {
                  localId: uid(),
                  setType: 'normal',
                  weight: '',
                  reps: '',
                  distance: '',
                  duration: '',
                  rpe: '',
                  completed: false,
                },
              ],
        previousSets: undefined,
      };
    });

    setActiveWorkout({
      title: routine.title,
      description: routine.notes || '',
      routineId: routine.id,
      startTime: new Date().toISOString(),
      exercises: activeExs,
      isMinimized: false,
    });
  };

  const handleUpdateActiveWorkout = useCallback(
    (updater: (prev: ActiveWorkoutState) => ActiveWorkoutState) => {
      setActiveWorkout((prev) => (prev ? updater(prev) : prev));
    },
    []
  );

  const handleFinishSaveWorkout = async (options: {
    title: string;
    description: string;
    startTime: string;
    endTime: string;
    updateRoutine: boolean;
  }) => {
    if (!activeWorkout) return;
    const durationSeconds = Math.max(
      1,
      Math.floor(
        (new Date(options.endTime).getTime() - new Date(options.startTime).getTime()) / 1000
      )
    );

    const payloadExercises = activeWorkout.exercises
      .map((ex, exIdx) => {
        const completedSets = ex.sets.filter((s) => s.completed);
        const setsToSave = completedSets.length > 0 ? completedSets : ex.sets;
        return {
          exerciseId: ex.exerciseId,
          sortOrder: exIdx,
          supersetId: ex.supersetId,
          restTimerSeconds: ex.restTimerSeconds,
          notes: ex.notes,
          sets: setsToSave.map((s, sIdx) => ({
            setIndex: sIdx,
            setType: s.setType,
            weightKg: displayToKg(s.weight, settings.weightUnit),
            reps: s.reps ? parseInt(s.reps, 10) || null : null,
            distanceKm: displayToKm(s.distance, settings.distanceUnit),
            durationSeconds: s.duration ? parseInt(s.duration, 10) || null : null,
            rpe: s.rpe ? parseFloat(s.rpe) || null : null,
            completed: true,
          })),
        };
      })
      .filter((ex) => ex.sets.length > 0);

    await api.createWorkout({
      routineId: activeWorkout.routineId,
      title: options.title,
      description: options.description,
      startTime: options.startTime,
      endTime: options.endTime,
      durationSeconds,
      exercises: payloadExercises,
    });

    if (options.updateRoutine && activeWorkout.routineId) {
      const existing = routines.find((r) => r.id === activeWorkout.routineId);
      await api.updateRoutine(activeWorkout.routineId, {
        title: existing?.title || options.title,
        folderId: existing?.folderId ?? null,
        notes: existing?.notes || '',
        exercises: payloadExercises.map((ex) => ({
          exerciseId: ex.exerciseId,
          sortOrder: ex.sortOrder,
          supersetId: ex.supersetId,
          restTimerSeconds: ex.restTimerSeconds,
          notes: ex.notes,
          sets: ex.sets.map((s) => ({
            setIndex: s.setIndex,
            setType: s.setType,
            weightKg: s.weightKg,
            reps: s.reps,
            distanceKm: s.distanceKm,
            durationSeconds: s.durationSeconds,
            rpe: s.rpe,
          })),
        })),
      });
    }

    setActiveWorkout(null);
    setRestTimer(null);
    await refreshAll();
    handleSelectTab('history');
    void autoSyncToGoogleDriveIfConnected();
  };

  // Tutorial helpers
  const dismissWelcome = useCallback(() => {
    setWelcomeDismissed(true);
    try {
      localStorage.setItem(TOUR_DISMISSED_KEY, '1');
    } catch {
      // ignore
    }
  }, []);

  const handleStartTutorial = useCallback(() => {
    dismissWelcome();
    setEditingRoutine(null);
    setSelectedRoutine(null);
    setSelectedWorkout(null);
    setSelectedExercise(null);
    setNav({ activeTab: 'workout', tabStack: [] });
    setActiveWorkout((prev) => (prev ? { ...prev, isMinimized: true } : null));
    setTourStep(0);
  }, [dismissWelcome]);

  const handleExitTutorial = useCallback(() => {
    dismissWelcome();
    setTourStep(null);
  }, [dismissWelcome]);

  useBackHandler(tourStep !== null, handleExitTutorial);

  // Auto-advance interactive tutorial steps on real user actions
  useEffect(() => {
    if (tourStep === null) return;
    const stepId = TOUR_STEPS[tourStep]?.id;

    if (stepId === 'start-workout' && activeWorkout && !activeWorkout.isMinimized) {
      setTourStep(2);
    } else if (
      stepId === 'add-exercise' &&
      activeWorkout &&
      !activeWorkout.isMinimized &&
      activeWorkout.exercises.length > 0
    ) {
      setTourStep(3);
    } else if (
      stepId === 'complete-set' &&
      activeWorkout &&
      activeWorkout.exercises.some((ex) => ex.sets.some((s) => s.completed))
    ) {
      setTourStep(4);
    } else if (stepId === 'finish-workout' && !activeWorkout) {
      setTourStep(6);
    }
  }, [tourStep, activeWorkout]);

  const handleTourNext = useCallback(() => {
    if (tourStep === null) return;
    const stepId = TOUR_STEPS[tourStep]?.id;

    if (stepId === 'welcome') {
      setNav({ activeTab: 'workout', tabStack: [] });
      setActiveWorkout((prev) => (prev ? { ...prev, isMinimized: true } : null));
      setTourStep(1);
      return;
    }

    if (stepId === 'start-workout') {
      if (!activeWorkout) {
        const hour = new Date().getHours();
        const defaultTitle =
          hour < 12 ? 'Morning Workout' : hour < 17 ? 'Afternoon Workout' : 'Evening Workout';
        setActiveWorkout({
          title: defaultTitle,
          description: '',
          routineId: null,
          startTime: new Date().toISOString(),
          exercises: [],
          isMinimized: false,
        });
      } else {
        setActiveWorkout({ ...activeWorkout, isMinimized: false });
      }
      setTourStep(2);
      return;
    }

    if (stepId === 'add-exercise') {
      if (activeWorkout && activeWorkout.exercises.length === 0) {
        const bench =
          exercises.find((e) => e.name === 'Bench Press (Barbell)') || exercises[0];
        if (bench) {
          setActiveWorkout((prev) =>
            prev
              ? {
                  ...prev,
                  exercises: [
                    {
                      localId: uid(),
                      exerciseId: bench.id,
                      exerciseName: bench.name,
                      muscleGroup: bench.muscleGroup,
                      equipment: bench.equipment,
                      exerciseType: bench.exerciseType,
                      supersetId: null,
                      restTimerSeconds: settings.defaultRestTimerSeconds || 90,
                      notes: '',
                      sets: [
                        {
                          localId: uid(),
                          setType: 'normal',
                          weight: '60',
                          reps: '8',
                          distance: '',
                          duration: '',
                          rpe: '',
                          completed: false,
                        },
                      ],
                      previousSets: undefined,
                    },
                  ],
                }
              : prev
          );
        }
      }
      setTourStep(3);
      return;
    }

    if (stepId === 'complete-set') {
      if (activeWorkout && activeWorkout.exercises.length > 0) {
        const firstEx = activeWorkout.exercises[0];
        const hasCompleted = activeWorkout.exercises.some((ex) =>
          ex.sets.some((s) => s.completed)
        );
        if (!hasCompleted && firstEx.sets.length > 0) {
          setActiveWorkout((prev) =>
            prev
              ? {
                  ...prev,
                  exercises: prev.exercises.map((ex, idx) =>
                    idx === 0
                      ? {
                          ...ex,
                          sets: ex.sets.map((s, sIdx) =>
                            sIdx === 0 ? { ...s, completed: true } : s
                          ),
                        }
                      : ex
                  ),
                }
              : prev
          );
          handleStartRestTimer(firstEx.restTimerSeconds || 90, firstEx.exerciseName);
        }
      }
      setTourStep(4);
      return;
    }

    if (stepId === 'rest-timer') {
      setTourStep(5);
      return;
    }

    if (stepId === 'finish-workout') {
      if (activeWorkout && !activeWorkout.isMinimized) {
        setActiveWorkout({ ...activeWorkout, isMinimized: true });
      }
      setTourStep(6);
      return;
    }

    if (stepId === 'history-progress') {
      handleSelectTab('settings');
      setTourStep(7);
      return;
    }

    // Last step -> Done!
    handleExitTutorial();
  }, [tourStep, activeWorkout, exercises, settings.defaultRestTimerSeconds, handleStartRestTimer, handleExitTutorial, handleSelectTab]);

  const handleTourBack = useCallback(() => {
    if (tourStep === null || tourStep <= 0) return;
    const prevIdx = tourStep - 1;
    const prevId = TOUR_STEPS[prevIdx]?.id;
    if (prevId === 'start-workout' || prevId === 'welcome') {
      handleSelectTab('workout');
      setActiveWorkout((prev) => (prev ? { ...prev, isMinimized: true } : null));
    } else if (prevId === 'finish-workout' && activeWorkout) {
      setActiveWorkout({ ...activeWorkout, isMinimized: false });
    } else if (prevId === 'history-progress') {
      handleSelectTab('workout');
    }
    setTourStep(prevIdx);
  }, [tourStep, activeWorkout, handleSelectTab]);

  const handleCreateCustomExercise = async (payload: {
    name: string;
    muscleGroup: string;
    equipment: string;
    exerciseType: ExerciseType;
  }) => {
    const created = await api.createExercise(payload);
    setExercises((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
    return created;
  };

  const handleSaveRoutine = async (
    payload: Omit<Routine, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (existingId) {
      await api.updateRoutine(existingId, payload);
    } else {
      await api.createRoutine(payload);
    }
    const updated = await api.listRoutines();
    setRoutines(updated);
  };

  const handleDuplicateRoutine = async (r: Routine) => {
    await api.createRoutine({
      title: `${r.title} (Copy)`,
      folderId: r.folderId,
      notes: r.notes || '',
      exercises: (r.exercises || []).map((ex, idx) => ({
        exerciseId: ex.exerciseId,
        sortOrder: idx,
        supersetId: ex.supersetId,
        restTimerSeconds: ex.restTimerSeconds,
        notes: ex.notes || '',
        sets: (ex.sets || []).map((s, sIdx) => ({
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
    const updated = await api.listRoutines();
    setRoutines(updated);
  };

  const handleDeleteRoutine = async (id: string) => {
    await api.deleteRoutine(id);
    setRoutines((prev) => prev.filter((r) => r.id !== id));
  };

  const handleCreateFolder = async (name: string) => {
    const created = await api.createFolder(name);
    setFolders((prev) => [...prev, created]);
  };

  const handleDeleteFolder = async (id: string) => {
    await api.deleteFolder(id);
    setFolders((prev) => prev.filter((f) => f.id !== id));
    const updatedRoutines = await api.listRoutines();
    setRoutines(updatedRoutines);
  };

  const handleUpdateSettings = async (patch: Partial<Settings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    try {
      const updated = await api.updateSettings(patch);
      setSettings(updated);
    } catch {
      // keep optimistic update if offline
    }
  };

  const handleSaveWorkoutAsRoutine = async (w: Workout) => {
    await api.createRoutine({
      title: w.title,
      folderId: null,
      notes: w.description || '',
      exercises: w.exercises.map((ex, idx) => ({
        exerciseId: ex.exerciseId,
        sortOrder: idx,
        supersetId: ex.supersetId,
        restTimerSeconds: ex.restTimerSeconds ?? settings.defaultRestTimerSeconds,
        notes: ex.notes || '',
        sets: ex.sets.map((s, sIdx) => ({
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
    const updated = await api.listRoutines();
    setRoutines(updated);
  };

  const handleDeleteWorkout = async (id: string) => {
    await api.deleteWorkout(id);
    setWorkouts((prev) => prev.filter((w) => w.id !== id));
    const summary = await api.getStatsSummary().catch(() => null);
    setStatsSummary(summary);
  };

  const handleOpenWorkoutDetail = async (workoutId: string) => {
    try {
      // Synchronous 0ms local lookup first so slide transition starts on Frame 0
      const localFull = localDb.getWorkout(workoutId);
      if (localFull) {
        setSelectedWorkout(localFull);
      }
      const full = await api.getWorkout(workoutId);
      setSelectedWorkout(full);
    } catch {
      // ignore
    }
  };

  const handleUpdateWorkoutMeta = async (id: string, title: string, description: string) => {
    const updated = await api.updateWorkout(id, { title, description });
    setWorkouts((prev) =>
      prev.map((w) => (w.id === id ? { ...w, title: updated.title, description: updated.description } : w))
    );
    setSelectedWorkout(updated);
  };

  const hasMinimizedWorkout = Boolean(activeWorkout && activeWorkout.isMinimized);
  const hasOpenModal = Boolean(
    expandedWorkout ||
      selectedRoutine ||
      editingRoutine ||
      selectedWorkout ||
      selectedExercise ||
      showMigrationWizard
  );

  return (
    <div className="min-h-[100dvh] max-w-md mx-auto relative">
      {/* Main Tabs (marked inert while a full-screen sheet/modal is open above) */}
      <div key={activeTab} inert={hasOpenModal} className="animate-tab-enter">
        {activeTab === 'workout' && (
          <WorkoutTab
            routines={routines}
            folders={folders}
            exercises={exercises}
            hasActiveWorkout={hasMinimizedWorkout}
            onStartEmptyWorkout={handleStartEmptyWorkout}
            onStartRoutine={handleStartRoutine}
            onSelectRoutine={(r) => setSelectedRoutine(r)}
            onNewRoutine={() => setEditingRoutine({ mode: 'new', routine: null })}
            onEditRoutine={(r) => setEditingRoutine({ mode: 'edit', routine: r })}
            onDuplicateRoutine={handleDuplicateRoutine}
            onDeleteRoutine={handleDeleteRoutine}
            onCreateFolder={handleCreateFolder}
            onDeleteFolder={handleDeleteFolder}
            onStartTutorial={handleStartTutorial}
            onOpenMigrationWizard={() => setShowMigrationWizard(true)}
            showWelcomeBanner={!welcomeDismissed && tourStep === null}
            onDismissWelcomeBanner={dismissWelcome}
          />
        )}

        {activeTab === 'history' && (
          <HistoryTab
            workouts={workouts}
            exercises={exercises}
            statsSummary={statsSummary}
            settings={settings}
            hasActiveWorkout={hasMinimizedWorkout}
            onSelectWorkout={handleOpenWorkoutDetail}
            onSelectExercise={(ex) => setSelectedExercise(ex)}
            onStartTutorial={handleStartTutorial}
          />
        )}

        {activeTab === 'exercises' && (
          <ExercisesTab
            exercises={exercises}
            hasActiveWorkout={hasMinimizedWorkout}
            onSelectExercise={(ex) => setSelectedExercise(ex)}
            onCreateCustom={handleCreateCustomExercise}
            onStartTutorial={handleStartTutorial}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            settings={settings}
            hasActiveWorkout={hasMinimizedWorkout}
            onUpdateSettings={handleUpdateSettings}
            onDataImported={refreshAll}
            onStartTutorial={handleStartTutorial}
            onOpenMigrationWizard={() => setShowMigrationWizard(true)}
          />
        )}
      </div>

      {/* Bottom Navigation + Minimized Active Workout Banner */}
      <BottomNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        minimizedWorkout={
          hasMinimizedWorkout && activeWorkout
            ? {
                title: activeWorkout.title,
                elapsedSeconds,
                restRemainingSeconds: restTimer?.remainingSeconds || 0,
              }
            : null
        }
        onResumeWorkout={() =>
          setActiveWorkout((prev) => (prev ? { ...prev, isMinimized: false } : prev))
        }
      />

      {/* Full-Screen Active Workout Logger */}
      {renderedActiveWorkout && (
        <ActiveWorkoutView
          workout={activeWorkout || renderedActiveWorkout}
          settings={settings}
          exercises={exercises}
          elapsedSeconds={elapsedSeconds}
          isClosing={isActiveWorkoutClosing}
          restTimer={
            restTimer
              ? {
                  remainingSeconds: restTimer.remainingSeconds,
                  totalSeconds: restTimer.totalSeconds,
                  exerciseName: restTimer.exerciseName,
                }
              : null
          }
          onUpdateWorkout={handleUpdateActiveWorkout}
          onStartRestTimer={handleStartRestTimer}
          onAdjustRestTimer={handleAdjustRestTimer}
          onSkipRestTimer={handleSkipRestTimer}
          onMinimize={() =>
            setActiveWorkout((prev) => (prev ? { ...prev, isMinimized: true } : prev))
          }
          onDiscard={() => {
            setActiveWorkout(null);
            setRestTimer(null);
          }}
          onFinishSave={handleFinishSaveWorkout}
          onCreateCustomExercise={handleCreateCustomExercise}
        />
      )}

      {/* Routine Detail Screen (Slide-Over) */}
      {renderedRoutineDetail && (
        <RoutineDetailModal
          routine={
            routines.find((r) => r.id === renderedRoutineDetail.id) || renderedRoutineDetail
          }
          exercises={exercises}
          workouts={workouts}
          settings={settings}
          isClosing={isRoutineDetailClosing}
          onClose={() => setSelectedRoutine(null)}
          onStartRoutine={handleStartRoutine}
          onEditRoutine={(r) => setEditingRoutine({ mode: 'edit', routine: r })}
          onDuplicateRoutine={handleDuplicateRoutine}
          onDeleteRoutine={handleDeleteRoutine}
          onSelectExercise={(ex) => setSelectedExercise(ex)}
        />
      )}

      {/* Routine Editor Modal */}
      {renderedEditingRoutine && (
        <RoutineEditorModal
          routine={renderedEditingRoutine.routine}
          folders={folders}
          exercises={exercises}
          settings={settings}
          isClosing={isEditingRoutineClosing}
          onClose={() => setEditingRoutine(null)}
          onSave={handleSaveRoutine}
          onCreateCustomExercise={handleCreateCustomExercise}
        />
      )}

      {/* Workout Detail Modal */}
      {renderedWorkoutDetail && (
        <WorkoutDetailModal
          workout={renderedWorkoutDetail}
          exercises={exercises}
          settings={settings}
          isClosing={isWorkoutDetailClosing}
          onClose={() => setSelectedWorkout(null)}
          onDelete={handleDeleteWorkout}
          onSaveAsRoutine={handleSaveWorkoutAsRoutine}
          onUpdateMeta={handleUpdateWorkoutMeta}
          onSelectExercise={(ex) => setSelectedExercise(ex)}
        />
      )}

      {/* Exercise Detail Modal (renders at z-60 so it stacks seamlessly over RoutineDetail or WorkoutDetail!) */}
      {renderedExerciseDetail && (
        <ExerciseDetailModal
          exercise={renderedExerciseDetail}
          settings={settings}
          isClosing={isExerciseDetailClosing}
          onClose={() => setSelectedExercise(null)}
        />
      )}

      {/* Workout CSV Import Wizard */}
      {renderedCsvWizard && (
        <CsvImportWizard
          isClosing={isCsvWizardClosing}
          onClose={() => setShowMigrationWizard(false)}
          onImported={refreshAll}
          onGoToHistory={() => handleSelectTab('history')}
          onGoToWorkout={() => handleSelectTab('workout')}
        />
      )}

      {/* Interactive Step-by-Step Spotlight Tutorial */}
      {tourStep !== null && (
        <TutorialOverlay
          stepIndex={tourStep}
          onNext={handleTourNext}
          onBack={handleTourBack}
          onExit={handleExitTutorial}
        />
      )}
    </div>
  );
};

export default App;
