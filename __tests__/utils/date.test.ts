// T017: Unit tests for date utility functions
// Tests formatDate, formatProcessingTime, getTimezone, isAfterThreshold, getTodayDateString

import {
  formatDate,
  formatProcessingTime,
  getTimezone,
  isAfterThreshold,
  getTodayDateString,
} from '../../src/utils/date';

describe('formatDate', () => {
  it('should format ISO string to readable date', () => {
    const result = formatDate('2026-02-15T10:30:00.000');
    expect(result).toContain('February');
    expect(result).toContain('15');
    expect(result).toContain('2026');
  });

  it('should handle midnight time', () => {
    const result = formatDate('2026-01-01T00:00:00.000');
    expect(result).toContain('January');
    expect(result).toContain('1');
    expect(result).toContain('2026');
  });

  it('should handle end of year', () => {
    const result = formatDate('2025-12-31T23:59:59.000');
    expect(result).toContain('December');
    expect(result).toContain('31');
    expect(result).toContain('2025');
  });
});

describe('formatProcessingTime', () => {
  it('should format as "Processed at" with AM time', () => {
    const result = formatProcessingTime('2026-02-15T02:34:00.000');
    expect(result).toMatch(/^Processed at/);
    expect(result).toContain('2:34');
    expect(result).toContain('AM');
  });

  it('should format PM time correctly', () => {
    const result = formatProcessingTime('2026-02-15T14:30:00.000');
    expect(result).toMatch(/^Processed at/);
    expect(result).toContain('2:30');
    expect(result).toContain('PM');
  });

  it('should handle midnight', () => {
    const result = formatProcessingTime('2026-02-15T00:05:00.000');
    expect(result).toMatch(/^Processed at/);
    expect(result).toContain('12:05');
    expect(result).toContain('AM');
  });

  it('should handle noon', () => {
    const result = formatProcessingTime('2026-02-15T12:00:00.000');
    expect(result).toMatch(/^Processed at/);
    expect(result).toContain('12:00');
    expect(result).toContain('PM');
  });
});

describe('getTimezone', () => {
  it('should return a valid IANA timezone string', () => {
    const tz = getTimezone();
    expect(typeof tz).toBe('string');
    expect(tz.length).toBeGreaterThan(0);
    // IANA timezone strings contain a / (e.g., America/New_York, UTC)
    // Some valid strings don't have / (like UTC), but most do
    expect(tz).toBeTruthy();
  });
});

describe('isAfterThreshold', () => {
  // We need to mock Date to test time-dependent logic
  const realDate = Date;

  afterEach(() => {
    global.Date = realDate;
  });

  const mockDateWithHour = (hour: number) => {
    const mockDate = new Date(2026, 1, 15, hour, 30, 0);
    const DateMock = class extends realDate {
      constructor(...args: any[]) {
        if (args.length === 0) {
          super(mockDate.getTime());
        } else {
          // @ts-ignore
          super(...args);
        }
      }
    } as DateConstructor;
    global.Date = DateMock;
  };

  it('should return true when current hour equals threshold', () => {
    mockDateWithHour(23);
    expect(isAfterThreshold(23)).toBe(true);
  });

  it('should return true when current hour is after threshold', () => {
    mockDateWithHour(23);
    expect(isAfterThreshold(22)).toBe(true);
  });

  it('should return false when current hour is before threshold', () => {
    mockDateWithHour(20);
    expect(isAfterThreshold(23)).toBe(false);
  });

  it('should return true at midnight (hour 0) with threshold 0', () => {
    mockDateWithHour(0);
    expect(isAfterThreshold(0)).toBe(true);
  });

  it('should return false at hour 22 with threshold 23', () => {
    mockDateWithHour(22);
    expect(isAfterThreshold(23)).toBe(false);
  });

  it('should return true at hour 1 with threshold 0', () => {
    mockDateWithHour(1);
    expect(isAfterThreshold(0)).toBe(true);
  });
});

describe('getTodayDateString', () => {
  it('should return a string in YYYY-MM-DD format', () => {
    const result = getTodayDateString();
    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('should match current date', () => {
    const result = getTodayDateString();
    const now = new Date();
    const expected = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    expect(result).toBe(expected);
  });
});
