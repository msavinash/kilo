import {
  CreatedMcpApiKeyResponse,
  Exercise,
  ExerciseHistoryEntry,
  ExerciseStats,
  CsvImportPreview,
  ImportResult,
  McpApiKey,
  OAuthClient,
  PreviousSet,
  Routine,
  RoutineFolder,
  Settings,
  StatsSummary,
  Workout,
  WorkoutSummaryItem,
} from './types';
import { localDb } from './localDb/store';

const CUSTOM_SERVER_KEY = 'kilo_custom_server_url';

export function getCustomServerUrl(): string {
  try {
    return (localStorage.getItem(CUSTOM_SERVER_KEY) || '').trim().replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function setCustomServerUrl(url: string): void {
  try {
    const cleaned = url.trim().replace(/\/+$/, '');
    if (cleaned) {
      localStorage.setItem(CUSTOM_SERVER_KEY, cleaned);
    } else {
      localStorage.removeItem(CUSTOM_SERVER_KEY);
    }
  } catch {
    // ignore
  }
}

async function remoteRequest<T>(baseUrl: string, path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${baseUrl}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
      else if (body?.message) message = body.message;
    } catch {
      // ignore
    }
    throw new Error(message);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

/**
 * Local-first API: runs 100% client-side against localDb by default (zero backend server required).
 * If a power user configures a Custom Self-Hosted MCP Server URL in Settings, OAuth & MCP key
 * management requests route to that server.
 */
export const api = {
  // Settings
  getSettings: async (): Promise<Settings> => localDb.getSettings(),
  updateSettings: async (patch: Partial<Settings>): Promise<Settings> =>
    localDb.updateSettings(patch),

  // Exercises
  listExercises: async (params?: {
    q?: string;
    muscleGroup?: string;
    equipment?: string;
  }): Promise<Exercise[]> => localDb.listExercises(params),
  createExercise: async (payload: {
    name: string;
    muscleGroup: string;
    equipment: string;
    exerciseType: Exercise['exerciseType'];
    notes?: string;
  }): Promise<Exercise> => localDb.createExercise(payload),
  deleteExercise: async (id: string): Promise<void> => localDb.deleteExercise(id),
  getPreviousSets: async (exerciseId: string): Promise<PreviousSet[]> =>
    localDb.getPreviousSets(exerciseId),
  getExerciseHistory: async (exerciseId: string, limit = 30): Promise<ExerciseHistoryEntry[]> =>
    localDb.getExerciseHistory(exerciseId, limit),
  getExerciseStats: async (exerciseId: string): Promise<ExerciseStats> =>
    localDb.getExerciseStats(exerciseId),

  // Folders
  listFolders: async (): Promise<RoutineFolder[]> => localDb.listFolders(),
  createFolder: async (name: string): Promise<RoutineFolder> => localDb.createFolder(name),
  updateFolder: async (id: string, name: string): Promise<RoutineFolder> =>
    localDb.updateFolder(id, name),
  deleteFolder: async (id: string): Promise<void> => localDb.deleteFolder(id),

  // Routines
  listRoutines: async (): Promise<Routine[]> => localDb.listRoutines(),
  getRoutine: async (id: string): Promise<Routine> => localDb.getRoutine(id),
  createRoutine: async (
    payload: Omit<Routine, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<Routine> => localDb.createRoutine(payload),
  updateRoutine: async (id: string, payload: Partial<Omit<Routine, 'id'>>): Promise<Routine> =>
    localDb.updateRoutine(id, payload),
  deleteRoutine: async (id: string): Promise<void> => localDb.deleteRoutine(id),

  // Workouts
  listWorkouts: async (limit = 50, offset = 0): Promise<WorkoutSummaryItem[]> =>
    localDb.listWorkouts(limit, offset),
  getWorkout: async (id: string): Promise<Workout> => localDb.getWorkout(id),
  createWorkout: async (
    payload: Omit<Workout, 'id' | 'totalVolumeKg' | 'totalSets' | 'prCount'>
  ): Promise<Workout> => localDb.createWorkout(payload),
  updateWorkout: async (id: string, payload: Partial<Omit<Workout, 'id'>>): Promise<Workout> =>
    localDb.updateWorkout(id, payload),
  deleteWorkout: async (id: string): Promise<void> => localDb.deleteWorkout(id),

  // Stats
  getStatsSummary: async (): Promise<StatsSummary> => localDb.getStatsSummary(),

  // Import / Export (100% client-side)
  previewWorkoutCsv: (csvText: string): CsvImportPreview => localDb.previewWorkoutCsv(csvText),
  importWorkoutCsv: async (
    csvText: string,
    options?: { autoCreateRoutines?: boolean; skipDuplicates?: boolean }
  ): Promise<ImportResult> => localDb.importWorkoutCsv(csvText, options),
  exportWorkoutCsv: (): string => localDb.exportWorkoutCsv(),
  exportAllJson: (): string => localDb.exportAllJson(),
  buildAiMarkdownSummary: (): string => localDb.buildAiMarkdownSummary(),

  // Optional Self-Hosted Server OAuth & MCP Keys (only makes network requests if custom server URL is set)
  listOAuthClients: async (): Promise<OAuthClient[]> => {
    const base = getCustomServerUrl();
    if (!base) return [];
    const res = await remoteRequest<OAuthClient[] | { clients: OAuthClient[] }>(
      base,
      '/api/oauth/clients'
    );
    return Array.isArray(res) ? res : res?.clients || [];
  },
  revokeOAuthClient: async (clientId: string): Promise<void> => {
    const base = getCustomServerUrl();
    if (!base) return;
    await remoteRequest<void>(base, `/api/oauth/clients/${encodeURIComponent(clientId)}`, {
      method: 'DELETE',
    });
  },
  listMcpKeys: async (): Promise<McpApiKey[]> => {
    const base = getCustomServerUrl();
    if (!base) return [];
    const res = await remoteRequest<McpApiKey[] | { keys: McpApiKey[] }>(base, '/api/mcp/keys');
    return Array.isArray(res) ? res : res?.keys || [];
  },
  createMcpKey: async (name: string): Promise<CreatedMcpApiKeyResponse> => {
    const base = getCustomServerUrl();
    if (!base) {
      throw new Error('Configure a Custom Self-Hosted MCP Server URL first.');
    }
    return remoteRequest<CreatedMcpApiKeyResponse>(base, '/api/mcp/keys', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  },
  revokeMcpKey: async (id: string): Promise<void> => {
    const base = getCustomServerUrl();
    if (!base) return;
    await remoteRequest<void>(base, `/api/mcp/keys/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};
