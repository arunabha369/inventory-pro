import { localDateStr } from './date';
import type { SaleStatus } from '../types';

/**
 * Dynamically computes a sale's payment status and remaining balance based on
 * final_amount, sum of payments, due_date, and current status.
 */
export function computeSaleStatusAndBalance(
  finalAmount: number,
  totalPaid: number,
  dueDate?: string | null,
  rawStatus?: SaleStatus
): { computedStatus: SaleStatus; remainingBalance: number } {
  const remainingBalance = Math.max(0, Number((finalAmount - totalPaid).toFixed(2)));

  if (rawStatus === 'Cancelled') {
    return { computedStatus: 'Cancelled', remainingBalance };
  }

  let computedStatus: SaleStatus = 'Pending';
  const today = localDateStr();

  if (remainingBalance <= 0) {
    computedStatus = 'Paid';
  } else if (dueDate && dueDate < today) {
    computedStatus = 'Overdue';
  } else if (totalPaid > 0) {
    computedStatus = 'Partial';
  } else {
    computedStatus = 'Pending';
  }

  return { computedStatus, remainingBalance };
}
