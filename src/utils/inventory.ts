import { localDateStr } from './date';
import { roundMoney } from './money';
import type { Battery, EmiInstallment } from '../types/inventory';

/** Indian-style rupee amount, e.g. ₹1,40,800. */
export const inr = (value: number, decimals = 0): string =>
  `₹${(Number(value) || 0).toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;

/** Short rupee amount for KPI tiles: ₹4.2L, ₹1.3Cr, ₹85K. */
export const inrShort = (value: number): string => {
  const v = Number(value) || 0;
  const abs = Math.abs(v);
  if (abs >= 1e7) return `₹${(v / 1e7).toFixed(abs >= 1e8 ? 0 : 1)}Cr`;
  if (abs >= 1e5) return `₹${(v / 1e5).toFixed(abs >= 1e6 ? 0 : 1)}L`;
  if (abs >= 1e3) return `₹${(v / 1e3).toFixed(0)}K`;
  return `₹${v.toFixed(0)}`;
};

export type StockHealth = 'out' | 'low' | 'ok';

/** Out of stock at zero, low at or below the reorder level. */
export const stockHealth = (quantity: number, reorderLevel: number): StockHealth => {
  if (quantity <= 0) return 'out';
  if (quantity <= reorderLevel) return 'low';
  return 'ok';
};

/** Adds whole months to a YYYY-MM-DD date, keeping month ends valid (31 Jan + 1 month = 28/29 Feb). */
export const addMonths = (dateStr: string, months: number): string => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(y, m - 1 + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d, lastDay));
  return localDateStr(target);
};

/** Whole days from today to a date (negative when it has passed). */
export const daysUntil = (dateStr: string, today: string = localDateStr()): number => {
  const [y1, m1, d1] = today.split('-').map(Number);
  const [y2, m2, d2] = dateStr.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
};

export type WarrantyState = 'none' | 'active' | 'ending' | 'expired';

/** Warranty runs from the fitted date, or from the purchase date for a battery not yet fitted. */
export const batteryWarranty = (
  b: Pick<Battery, 'fitted_date' | 'purchase_date' | 'warranty_months'>,
  today: string = localDateStr()
): { endsOn: string | null; state: WarrantyState; daysLeft: number | null } => {
  const start = b.fitted_date || b.purchase_date;
  if (!start || !b.warranty_months) return { endsOn: null, state: 'none', daysLeft: null };
  const endsOn = addMonths(start, b.warranty_months);
  const daysLeft = daysUntil(endsOn, today);
  const state: WarrantyState = daysLeft < 0 ? 'expired' : daysLeft <= 30 ? 'ending' : 'active';
  return { endsOn, state, daysLeft };
};

export type InstallmentState = 'paid' | 'overdue' | 'due-soon' | 'upcoming';

export const installmentState = (i: Pick<EmiInstallment, 'paid_on' | 'due_date'>, today: string = localDateStr()): InstallmentState => {
  if (i.paid_on) return 'paid';
  const days = daysUntil(i.due_date, today);
  if (days < 0) return 'overdue';
  if (days <= 7) return 'due-soon';
  return 'upcoming';
};

export const installmentTotal = (i: Pick<EmiInstallment, 'principal_part' | 'interest_part'>): number =>
  roundMoney(Number(i.principal_part) + Number(i.interest_part));

/**
 * Preview of a flat-rate EMI schedule. Mirrors create_emi_plan in migration 004,
 * so the form shows the same figures the database will save.
 */
export const previewEmi = (principal: number, annualRatePct: number, tenureMonths: number) => {
  if (principal <= 0 || tenureMonths <= 0) return { emi: 0, totalInterest: 0, totalPayable: 0 };
  const totalInterest = Math.round(principal * annualRatePct / 100 * tenureMonths / 12);
  const emi = Math.floor(principal / tenureMonths) + Math.floor(totalInterest / tenureMonths);
  return { emi, totalInterest, totalPayable: roundMoney(principal + totalInterest) };
};

/** Age bucket for an unpaid balance, counted from its due date. */
export const ageBucket = (dueDate: string | null | undefined, today: string = localDateStr()): 'Not due' | '0-30 days' | '31-60 days' | '61-90 days' | '90+ days' => {
  if (!dueDate) return 'Not due';
  const late = -daysUntil(dueDate, today);
  if (late <= 0) return 'Not due';
  if (late <= 30) return '0-30 days';
  if (late <= 60) return '31-60 days';
  if (late <= 90) return '61-90 days';
  return '90+ days';
};

/** Downloads rows as a CSV file that Excel opens with the rupee sign intact. */
export const downloadCsv = (filename: string, headers: string[], rows: (string | number | null | undefined)[][]): void => {
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers, ...rows].map(r => r.map(esc).join(',')).join('\r\n');
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};
