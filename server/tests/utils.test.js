import { describe, it, expect } from 'vitest';
import { addDays, hasStarted, nowInTz } from '../src/utils.js';

describe('time helpers', () => {
  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
  });

  it('reads the clock in the venue time zone', () => {
    // 20:00 UTC is 01:30 next day in India
    expect(nowInTz(new Date('2026-01-01T20:00:00Z'), 'Asia/Kolkata')).toEqual({ date: '2026-01-02', time: '01:30' });
  });

  it('decides whether a slot has started', () => {
    const now = { date: '2026-05-10', time: '09:30' };
    expect(hasStarted('2026-05-09', '23:00', now)).toBe(true);
    expect(hasStarted('2026-05-10', '09:00:00', now)).toBe(true);
    expect(hasStarted('2026-05-10', '10:00', now)).toBe(false);
    expect(hasStarted('2026-05-11', '06:00', now)).toBe(false);
  });
});
