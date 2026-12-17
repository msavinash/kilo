import { localDb } from '../localDb/store';
import { formatDurationShort } from '../utils';

const SYNC_STORAGE_KEY = 'kilo_gdrive_sync_v1';
const SCOPES =
  'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/spreadsheets';

export interface GoogleDriveSyncState {
  clientId: string;
  spreadsheetId: string | null;
  spreadsheetUrl: string | null;
  lastSyncedAt: string | null;
  autoSyncEnabled: boolean;
}

interface GisTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: GisTokenResponse) => void;
          }) => GisTokenClient;
        };
      };
    };
  }
}

let cachedAccessToken: string | null = null;
let cachedTokenExpiresAt = 0;
let gisScriptPromise: Promise<void> | null = null;

export function getGoogleDriveSyncState(): GoogleDriveSyncState {
  const envClientId =
    (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_GOOGLE_CLIENT_ID || '';
  try {
    const raw = localStorage.getItem(SYNC_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GoogleDriveSyncState>;
      return {
        clientId: parsed.clientId || envClientId,
        spreadsheetId: parsed.spreadsheetId || null,
        spreadsheetUrl: parsed.spreadsheetUrl || null,
        lastSyncedAt: parsed.lastSyncedAt || null,
        autoSyncEnabled: parsed.autoSyncEnabled ?? true,
      };
    }
  } catch {
    // ignore
  }
  return {
    clientId: envClientId,
    spreadsheetId: null,
    spreadsheetUrl: null,
    lastSyncedAt: null,
    autoSyncEnabled: true,
  };
}

export function saveGoogleDriveSyncState(patch: Partial<GoogleDriveSyncState>): GoogleDriveSyncState {
  const next = { ...getGoogleDriveSyncState(), ...patch };
  try {
    localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function isGoogleDriveTokenActive(): boolean {
  return Boolean(cachedAccessToken && Date.now() < cachedTokenExpiresAt - 30_000);
}

export function disconnectGoogleDrive(): GoogleDriveSyncState {
  cachedAccessToken = null;
  cachedTokenExpiresAt = 0;
  return saveGoogleDriveSyncState({
    spreadsheetId: null,
    spreadsheetUrl: null,
    lastSyncedAt: null,
  });
}

function loadGisScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (gisScriptPromise) return gisScriptPromise;

  gisScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Identity Services script'));
    document.head.appendChild(script);
  });
  return gisScriptPromise;
}

async function requestAccessToken(clientId: string, interactive: boolean): Promise<string> {
  if (isGoogleDriveTokenActive() && cachedAccessToken) {
    return cachedAccessToken;
  }
  if (!clientId.trim()) {
    throw new Error('Enter a Google OAuth Client ID first (or set VITE_GOOGLE_CLIENT_ID).');
  }

  await loadGisScript();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google Identity Services unavailable in this browser.');
  }

  return new Promise((resolve, reject) => {
    const tokenClient = oauth2.initTokenClient({
      client_id: clientId.trim(),
      scope: SCOPES,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error_description || resp.error || 'Google sign-in cancelled'));
          return;
        }
        cachedAccessToken = resp.access_token;
        cachedTokenExpiresAt = Date.now() + (resp.expires_in || 3600) * 1000;
        resolve(resp.access_token);
      },
    });
    tokenClient.requestAccessToken({ prompt: interactive ? 'consent' : '' });
  });
}

async function sheetsFetch<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Google Sheets API error (${res.status}): ${text.slice(0, 140)}`);
  }
  return res.json() as Promise<T>;
}

function buildSheetTabsData() {
  const workouts = localDb.listAllWorkoutsFull();
  const routines = localDb.listRoutines();
  const exercises = localDb.listExercises();

  const workoutsRows: (string | number)[][] = [
    ['Workout ID', 'Title', 'Date', 'Duration', 'Total Volume (kg)', 'Total Sets', 'PRs', 'Notes'],
    ...workouts.map((w) => [
      w.id,
      w.title,
      w.startTime,
      formatDurationShort(w.durationSeconds),
      w.totalVolumeKg || 0,
      w.totalSets || 0,
      w.prCount || 0,
      w.description || '',
    ]),
  ];

  const setsRows: (string | number)[][] = [
    ['Date', 'Workout', 'Exercise', 'Muscle Group', 'Set #', 'Type', 'Weight (kg)', 'Reps', 'RPE', 'PR'],
  ];
  for (const w of workouts) {
    for (const ex of w.exercises) {
      ex.sets.forEach((s, idx) => {
        const isPr = s.isPrWeight || s.isPr1rm || s.isPrVolume;
        setsRows.push([
          w.startTime,
          w.title,
          ex.exerciseName || ex.exerciseId,
          ex.muscleGroup || '',
          idx + 1,
          s.setType,
          s.weightKg ?? '',
          s.reps ?? '',
          s.rpe ?? '',
          isPr ? 'PR' : '',
        ]);
      });
    }
  }

  const routinesRows: (string | number)[][] = [
    ['Routine', 'Exercise', 'Sets', 'Target Weight (kg)', 'Target Reps', 'Rest (s)', 'Notes'],
  ];
  for (const r of routines) {
    for (const ex of r.exercises) {
      const firstSet = ex.sets[0];
      routinesRows.push([
        r.title,
        ex.exerciseName || ex.exerciseId,
        ex.sets.length,
        firstSet?.weightKg ?? '',
        firstSet?.reps ?? '',
        ex.restTimerSeconds,
        ex.notes || '',
      ]);
    }
  }

  const prsRows: (string | number)[][] = [
    ['Exercise', 'Muscle Group', 'Heaviest Weight (kg)', 'Best Est. 1RM (kg)', 'Best Set Volume (kg)', 'Total Sessions'],
  ];
  for (const ex of exercises) {
    const st = localDb.getExerciseStats(ex.id);
    if (st.totalSessions > 0) {
      prsRows.push([
        ex.name,
        ex.muscleGroup,
        st.bestWeightKg ?? '',
        st.best1rmKg ?? '',
        st.bestSetVolumeKg ?? '',
        st.totalSessions,
      ]);
    }
  }

  return { workoutsRows, setsRows, routinesRows, prsRows };
}

export async function syncToGoogleDrive(options?: {
  interactive?: boolean;
  clientId?: string;
}): Promise<GoogleDriveSyncState> {
  const current = getGoogleDriveSyncState();
  const clientId = options?.clientId ?? current.clientId;
  const token = await requestAccessToken(clientId, options?.interactive ?? true);

  let spreadsheetId = current.spreadsheetId;
  let spreadsheetUrl = current.spreadsheetUrl;

  // Create spreadsheet on first sync
  if (!spreadsheetId) {
    const created = await sheetsFetch<{ spreadsheetId: string; spreadsheetUrl: string }>(
      'https://sheets.googleapis.com/v4/spreadsheets',
      token,
      {
        method: 'POST',
        body: JSON.stringify({
          properties: { title: 'KILO — Workouts' },
          sheets: [
            { properties: { title: 'Workouts' } },
            { properties: { title: 'Sets' } },
            { properties: { title: 'Routines' } },
            { properties: { title: 'PRs' } },
          ],
        }),
      }
    );
    spreadsheetId = created.spreadsheetId;
    spreadsheetUrl = created.spreadsheetUrl;
  }

  const { workoutsRows, setsRows, routinesRows, prsRows } = buildSheetTabsData();

  // Clear existing ranges first so deleted workouts don't linger
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        ranges: ['Workouts!A:Z', 'Sets!A:Z', 'Routines!A:Z', 'PRs!A:Z'],
      }),
    }
  );

  // Batch update all 4 tabs
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: 'Workouts!A1', values: workoutsRows },
          { range: 'Sets!A1', values: setsRows },
          { range: 'Routines!A1', values: routinesRows },
          { range: 'PRs!A1', values: prsRows },
        ],
      }),
    }
  );

  return saveGoogleDriveSyncState({
    clientId,
    spreadsheetId,
    spreadsheetUrl,
    lastSyncedAt: new Date().toISOString(),
  });
}

export async function autoSyncToGoogleDriveIfConnected(): Promise<void> {
  const st = getGoogleDriveSyncState();
  if (!st.autoSyncEnabled || !st.spreadsheetId || !isGoogleDriveTokenActive()) {
    return;
  }
  try {
    await syncToGoogleDrive({ interactive: false });
  } catch {
    // Silent best-effort background sync
  }
}
