import { describe, expect, it } from 'vitest';
import { addMonths, ageBucket, batteryWarranty, daysUntil, inrShort, installmentState, previewEmi, stockHealth } from '../utils/inventory';

describe('stockHealth', () => {
  it('flags empty and low stock against the reorder level', () => {
    expect(stockHealth(0, 2)).toBe('out');
    expect(stockHealth(2, 2)).toBe('low');
    expect(stockHealth(3, 2)).toBe('ok');
  });
});

describe('addMonths', () => {
  it('keeps month ends valid', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-11-15', 3)).toBe('2027-02-15');
  });
});

describe('daysUntil', () => {
  it('counts calendar days either way', () => {
    expect(daysUntil('2026-12-20', '2026-12-12')).toBe(8);
    expect(daysUntil('2026-12-01', '2026-12-12')).toBe(-11);
  });
});

describe('batteryWarranty', () => {
  it('runs from the fitted date when there is one', () => {
    const w = batteryWarranty({ fitted_date: '2026-01-10', purchase_date: '2025-11-01', warranty_months: 12 }, '2026-12-12');
    expect(w.endsOn).toBe('2027-01-10');
    expect(w.state).toBe('ending');
  });

  it('reports expired and missing warranties', () => {
    expect(batteryWarranty({ fitted_date: null, purchase_date: '2024-01-01', warranty_months: 12 }, '2026-12-12').state).toBe('expired');
    expect(batteryWarranty({ fitted_date: null, purchase_date: null, warranty_months: 12 }).state).toBe('none');
  });
});

describe('installmentState', () => {
  it('orders paid, overdue, due soon and upcoming', () => {
    expect(installmentState({ paid_on: '2026-12-01', due_date: '2026-11-01' }, '2026-12-12')).toBe('paid');
    expect(installmentState({ paid_on: null, due_date: '2026-12-11' }, '2026-12-12')).toBe('overdue');
    expect(installmentState({ paid_on: null, due_date: '2026-12-18' }, '2026-12-12')).toBe('due-soon');
    expect(installmentState({ paid_on: null, due_date: '2027-01-30' }, '2026-12-12')).toBe('upcoming');
  });
});

describe('previewEmi', () => {
  it('matches the database plan (flat interest, rounded down per month)', () => {
    // Same figures the SQL function produced in testing: 140800 over 6 months at 12%.
    expect(previewEmi(140800, 12, 6)).toEqual({ emi: 24874, totalInterest: 8448, totalPayable: 149248 });
  });
});

describe('ageBucket and inrShort', () => {
  it('buckets late balances by days past due', () => {
    expect(ageBucket('2026-12-20', '2026-12-12')).toBe('Not due');
    expect(ageBucket('2026-11-30', '2026-12-12')).toBe('0-30 days');
    expect(ageBucket('2026-08-01', '2026-12-12')).toBe('90+ days');
  });

  it('shortens rupees the Indian way', () => {
    expect(inrShort(420000)).toBe('₹4.2L');
    expect(inrShort(13000000)).toBe('₹1.3Cr');
    expect(inrShort(85000)).toBe('₹85K');
  });
});
