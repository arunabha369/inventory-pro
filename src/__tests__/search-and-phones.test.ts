import { describe, expect, it } from 'vitest';
import { quoteFilterValue } from '../utils/filters';
import { phoneKey } from '../utils/phone';

describe('quoteFilterValue', () => {
  it('quotes values so commas and brackets in a search do not break the filter', () => {
    expect(quoteFilterValue('%Treo, 2024 (SFT)%')).toBe('"%Treo, 2024 (SFT)%"');
  });

  it('escapes quotes and backslashes', () => {
    expect(quoteFilterValue('a"b\\c')).toBe('"a\\"b\\\\c"');
  });
});

describe('phoneKey', () => {
  it('treats different formats of the same mobile number as one', () => {
    expect(phoneKey('+91 98765 43210')).toBe('9876543210');
    expect(phoneKey('9876543210')).toBe('9876543210');
    expect(phoneKey('098765-43210')).toBe('9876543210');
  });

  it('handles empty values', () => {
    expect(phoneKey(null)).toBe('');
  });
});
