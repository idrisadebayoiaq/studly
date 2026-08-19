import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, type AppStateStatus } from 'react-native';

const KEY = '@studly_study_timer:v1';

export type StudyTimerSnapshot = {
  running: boolean;
  remainingSeconds: number;
  elapsedSeconds: number;
  presetSeconds: number;
  courseOfferingId: string | null;
  startedAtMs: number | null;
  updatedAtMs: number;
};

const defaultSnapshot = (): StudyTimerSnapshot => ({
  running: false,
  remainingSeconds: 25 * 60,
  elapsedSeconds: 0,
  presetSeconds: 25 * 60,
  courseOfferingId: null,
  startedAtMs: null,
  updatedAtMs: Date.now(),
});

export async function loadStudyTimerSnapshot(): Promise<StudyTimerSnapshot> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return defaultSnapshot();
    const parsed = JSON.parse(raw) as StudyTimerSnapshot;
    return reconcileStudyTimerSnapshot(parsed);
  } catch {
    return defaultSnapshot();
  }
}

export async function saveStudyTimerSnapshot(snapshot: StudyTimerSnapshot) {
  const next = { ...snapshot, updatedAtMs: Date.now() };
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export async function clearStudyTimerSnapshot() {
  await AsyncStorage.removeItem(KEY);
}

/** Advance a persisted running timer using wall clock so background/process death recovers. */
export function reconcileStudyTimerSnapshot(snapshot: StudyTimerSnapshot): StudyTimerSnapshot {
  if (!snapshot.running || !snapshot.startedAtMs) {
    return { ...snapshot, running: false, startedAtMs: null };
  }

  const now = Date.now();
  const elapsedDelta = Math.max(0, Math.floor((now - snapshot.startedAtMs) / 1000));
  const remaining = Math.max(0, snapshot.remainingSeconds - elapsedDelta);
  const elapsed = snapshot.elapsedSeconds + Math.min(elapsedDelta, snapshot.remainingSeconds);

  if (remaining <= 0) {
    return {
      ...snapshot,
      running: false,
      remainingSeconds: 0,
      elapsedSeconds: elapsed,
      startedAtMs: null,
      updatedAtMs: now,
    };
  }

  return {
    ...snapshot,
    remainingSeconds: remaining,
    elapsedSeconds: elapsed,
    startedAtMs: now,
    updatedAtMs: now,
  };
}

export function subscribeAppState(onChange: (state: AppStateStatus) => void) {
  const sub = AppState.addEventListener('change', onChange);
  return () => sub.remove();
}
