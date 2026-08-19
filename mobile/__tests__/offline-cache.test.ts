import { CacheTTL } from '@/lib/offline-cache';

describe('CacheTTL', () => {
  it('has expected TTL values', () => {
    expect(CacheTTL.timetable).toBe(7 * 24 * 60 * 60 * 1000);
    expect(CacheTTL.results).toBe(7 * 24 * 60 * 60 * 1000);
    expect(CacheTTL.courseWork).toBe(24 * 60 * 60 * 1000);
    expect(CacheTTL.profile).toBe(24 * 60 * 60 * 1000);
    expect(CacheTTL.notifications).toBe(60 * 60 * 1000);
    expect(CacheTTL.default).toBe(24 * 60 * 60 * 1000);
  });

  it('timetable TTL is longer than courseWork', () => {
    expect(CacheTTL.timetable).toBeGreaterThan(CacheTTL.courseWork);
  });
});
