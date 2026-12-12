import { describe, expect, it } from 'vitest';
import { computeSaleStatusAndBalance } from '../utils/paymentStatus';
import { localDateStr } from '../utils/date';

const yesterday = localDateStr(new Date(Date.now() - 24 * 3600 * 1000));
const tomorrow = localDateStr(new Date(Date.now() + 24 * 3600 * 1000));

describe('computeSaleStatusAndBalance', () => {
  it('is Pending with nothing paid', () => {
    expect(computeSaleStatusAndBalance(1000, 0)).toEqual({ computedStatus: 'Pending', remainingBalance: 1000 });
  });

  it('is Partial with some paid', () => {
    expect(computeSaleStatusAndBalance(1000, 400, tomorrow)).toEqual({ computedStatus: 'Partial', remainingBalance: 600 });
  });

  it('is Paid once the balance reaches zero', () => {
    expect(computeSaleStatusAndBalance(1000, 1000, yesterday).computedStatus).toBe('Paid');
  });

  it('is Overdue when unpaid after the due date', () => {
    expect(computeSaleStatusAndBalance(1000, 400, yesterday).computedStatus).toBe('Overdue');
  });

  it('is not overdue on the due date itself', () => {
    expect(computeSaleStatusAndBalance(1000, 0, localDateStr()).computedStatus).toBe('Pending');
  });

  it('stays Cancelled whatever was paid', () => {
    expect(computeSaleStatusAndBalance(1000, 1000, null, 'Cancelled').computedStatus).toBe('Cancelled');
  });
});
