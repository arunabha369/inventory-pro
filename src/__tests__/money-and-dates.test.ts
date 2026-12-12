import { describe, expect, it, vi, afterEach } from 'vitest';
import { roundMoney } from '../utils/money';
import { localDateStr } from '../utils/date';

describe('roundMoney', () => {
  it('removes floating point noise so the database amount checks pass', () => {
    expect(1000.3 - 100.1).not.toBe(900.2);
    expect(roundMoney(1000.3 - 100.1)).toBe(900.2);
  });

  it('rounds half up to 2 decimals', () => {
    expect(roundMoney(1.005)).toBe(1.01);
    expect(roundMoney(2500)).toBe(2500);
  });
});

describe('localDateStr', () => {
  afterEach(() => vi.useRealTimers());

  it('uses the local calendar day, not the UTC one', () => {
    // 1 Nov 2026, 00:30 local time is still 31 Oct in UTC for India
    const d = new Date(2026, 10, 1, 0, 30);
    expect(localDateStr(d)).toBe('2026-11-01');
  });

  it('pads month and day', () => {
    expect(localDateStr(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});
