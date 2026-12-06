import { addDays, dateRange, isMonday, isoWeekNumber, toIsoDate } from './dates';

describe('dates', () => {
  it('formats dates as ISO strings in local time', () => {
    expect(toIsoDate(new Date(2026, 11, 6))).toBe('2026-12-06');
  });

  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('builds a range of days', () => {
    expect(dateRange('2026-12-06', 3)).toEqual(['2026-12-06', '2026-12-07', '2026-12-08']);
  });

  it('calculates ISO calendar weeks', () => {
    expect(isoWeekNumber('2026-12-07')).toBe(50);
    expect(isoWeekNumber('2027-01-01')).toBe(53);
    expect(isoWeekNumber('2027-01-04')).toBe(1);
    expect(isoWeekNumber('2026-01-01')).toBe(1);
  });

  it('knows Mondays', () => {
    expect(isMonday('2026-12-07')).toBe(true);
    expect(isMonday('2026-12-06')).toBe(false);
  });
});
