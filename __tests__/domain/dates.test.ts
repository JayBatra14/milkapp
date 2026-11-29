import {
  today, addDays, getDayOfWeek, startOfMonth, endOfMonth,
  eachDayOfPeriod, isBetween, formatDate, formatMonthYear,
} from '../../src/domain/dates';

describe('date helpers', () => {
  test('addDays handles positive and negative offsets', () => {
    expect(addDays('2026-11-28', 1)).toBe('2026-11-29');
    expect(addDays('2026-11-28', -1)).toBe('2026-11-27');
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
  });

  test('getDayOfWeek returns correct day in IST', () => {
    // 2026-11-28 is a Saturday (6)
    expect(getDayOfWeek('2026-11-28')).toBe(6);
    // 2026-11-29 is a Sunday (0)
    expect(getDayOfWeek('2026-11-29')).toBe(0);
    // 2026-11-30 is a Monday (1)
    expect(getDayOfWeek('2026-11-30')).toBe(1);
  });

  test('startOfMonth returns first day of month', () => {
    expect(startOfMonth('2026-11-15')).toBe('2026-11-01');
    expect(startOfMonth('2026-01-31')).toBe('2026-01-01');
  });

  test('endOfMonth returns last day of month', () => {
    expect(endOfMonth('2026-11-15')).toBe('2026-11-30');
    expect(endOfMonth('2026-02-15')).toBe('2026-02-28'); // non-leap
    expect(endOfMonth('2024-02-15')).toBe('2024-02-29'); // leap year
    expect(endOfMonth('2026-01-01')).toBe('2026-01-31');
  });

  test('eachDayOfPeriod returns all days inclusive', () => {
    const days = eachDayOfPeriod('2026-11-28', '2026-12-02');
    expect(days).toEqual([
      '2026-11-28', '2026-11-29', '2026-11-30',
      '2026-12-01', '2026-12-02',
    ]);
  });

  test('isBetween checks boundary conditions', () => {
    expect(isBetween('2026-11-15', '2026-11-01', '2026-11-30')).toBe(true);
    expect(isBetween('2026-11-01', '2026-11-01', '2026-11-30')).toBe(true);
    expect(isBetween('2026-11-30', '2026-11-01', '2026-11-30')).toBe(true);
    expect(isBetween('2026-10-31', '2026-11-01', '2026-11-30')).toBe(false);
    expect(isBetween('2026-12-01', '2026-11-01', '2026-11-30')).toBe(false);
  });

  test('formatDate produces readable string', () => {
    expect(formatDate('2026-11-28')).toBe('28 Nov 2026');
    expect(formatDate('2026-01-05')).toBe('5 Jan 2026');
  });
});
