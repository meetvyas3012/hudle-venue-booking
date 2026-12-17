import { addDaysISO, formatTime, formatPrice } from './format';

describe('format helpers', () => {
  it('formats 24h times as 12h', () => {
    expect(formatTime('06:00')).toBe('6:00 AM');
    expect(formatTime('12:30')).toBe('12:30 PM');
    expect(formatTime('00:15')).toBe('12:15 AM');
    expect(formatTime('21:00')).toBe('9:00 PM');
  });

  it('adds days across month boundaries', () => {
    expect(addDaysISO('2026-01-31', 1)).toBe('2026-02-01');
  });

  it('formats rupees', () => {
    expect(formatPrice(1800)).toMatch(/₹\s?1,800/);
  });
});
