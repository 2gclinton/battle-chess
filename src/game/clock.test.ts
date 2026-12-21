import { describe, expect, it } from 'vitest';
import { controlById, formatClock, timeSwing } from './clock';

describe('chess clocks', () => {
  it('formats minutes, and tenths near the end', () => {
    expect(formatClock(180_000)).toBe('3:00');
    expect(formatClock(61_200)).toBe('1:02');
    expect(formatClock(9_340)).toBe('0:09.3');
    expect(formatClock(-5)).toBe('0:00.0');
  });

  it('treats no clock as none', () => {
    expect(controlById('off')).toBeNull();
    expect(controlById('nonsense')).toBeNull();
    expect(controlById('3+2')?.increment).toBe(2000);
  });

  it('moves a fifth of the starting time with a clock power, at least ten seconds', () => {
    expect(timeSwing(controlById('1+0')!)).toBe(12_000);
    expect(timeSwing(controlById('10+0')!)).toBe(120_000);
  });
});
