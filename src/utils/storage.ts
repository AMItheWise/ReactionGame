import type { AttemptRecord, ExtendedResultsResponse, LeadSubmissionResponse } from '../api/types.ts';

const lastAttemptKey = 'gridlight:last-attempt';
const sessionHistoryKey = 'gridlight:session-history';
const bestTodayKey = 'gridlight:best-today';
const maxHistoryEntries = 6;

interface BestTodayRecord {
  bestMs: number;
  day: string;
}

export interface PersistedAttemptState {
  attempt: AttemptRecord;
  extendedResults: ExtendedResultsResponse | null;
  leadSubmission: LeadSubmissionResponse | null;
}

function readJson<T>(storage: Storage | null, key: string): T | null {
  if (!storage) {
    return null;
  }

  try {
    const rawValue = storage.getItem(key);

    if (!rawValue) {
      return null;
    }

    return JSON.parse(rawValue) as T;
  } catch {
    return null;
  }
}

function writeJson(storage: Storage | null, key: string, value: unknown): void {
  if (!storage) {
    return;
  }

  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota and privacy mode failures.
  }
}

function getLocalStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function getSessionStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function getLocalDayStamp(): string {
  return new Date().toLocaleDateString('en-CA');
}

export function getLastAttemptState(): PersistedAttemptState | null {
  return readJson<PersistedAttemptState>(getLocalStorage(), lastAttemptKey);
}

export function saveLastAttemptState(value: PersistedAttemptState): void {
  writeJson(getLocalStorage(), lastAttemptKey, value);
}

export function getSessionHistory(): AttemptRecord[] {
  return readJson<AttemptRecord[]>(getSessionStorage(), sessionHistoryKey) ?? [];
}

export function upsertSessionAttempt(attempt: AttemptRecord): AttemptRecord[] {
  const nextHistory = [attempt, ...getSessionHistory().filter((entry) => entry.attemptId !== attempt.attemptId)].slice(
    0,
    maxHistoryEntries,
  );

  writeJson(getSessionStorage(), sessionHistoryKey, nextHistory);
  return nextHistory;
}

export function getBestToday(): number | null {
  const record = readJson<BestTodayRecord>(getLocalStorage(), bestTodayKey);

  if (!record || record.day !== getLocalDayStamp()) {
    return null;
  }

  return record.bestMs;
}

export function updateBestToday(reactionMs: number | null): number | null {
  const currentBest = getBestToday();

  if (reactionMs == null) {
    return currentBest;
  }

  const nextBest = currentBest == null ? reactionMs : Math.min(currentBest, reactionMs);
  writeJson(getLocalStorage(), bestTodayKey, { bestMs: nextBest, day: getLocalDayStamp() } satisfies BestTodayRecord);
  return nextBest;
}
