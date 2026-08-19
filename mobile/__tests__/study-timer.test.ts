import { reconcileStudyTimerSnapshot, type StudyTimerSnapshot } from '@/lib/study-timer';

function snapshot(partial: Partial<StudyTimerSnapshot>): StudyTimerSnapshot {
  return {
    running: false,
    remainingSeconds: 1500,
    elapsedSeconds: 0,
    presetSeconds: 1500,
    courseOfferingId: null,
    startedAtMs: null,
    updatedAtMs: Date.now(),
    ...partial,
  };
}

describe('reconcileStudyTimerSnapshot', () => {
  it('stops a timer that is not running', () => {
    const next = reconcileStudyTimerSnapshot(snapshot({ running: false, remainingSeconds: 900 }));
    expect(next.running).toBe(false);
    expect(next.startedAtMs).toBeNull();
    expect(next.remainingSeconds).toBe(900);
  });

  it('counts down a running timer using wall clock', () => {
    const startedAtMs = Date.now() - 10_000;
    const next = reconcileStudyTimerSnapshot(
      snapshot({ running: true, remainingSeconds: 60, startedAtMs, elapsedSeconds: 0 })
    );
    expect(next.remainingSeconds).toBeLessThanOrEqual(50);
    expect(next.remainingSeconds).toBeGreaterThanOrEqual(49);
    expect(next.elapsedSeconds).toBeGreaterThanOrEqual(10);
  });

  it('completes when remaining time is exhausted', () => {
    const next = reconcileStudyTimerSnapshot(
      snapshot({
        running: true,
        remainingSeconds: 5,
        elapsedSeconds: 10,
        startedAtMs: Date.now() - 8_000,
      })
    );
    expect(next.running).toBe(false);
    expect(next.remainingSeconds).toBe(0);
    expect(next.startedAtMs).toBeNull();
  });
});
