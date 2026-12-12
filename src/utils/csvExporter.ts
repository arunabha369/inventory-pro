import type { SaleWithDetails, SalePayment, AccountSummary } from '../types';

/**
 * Escapes CSV field strings to safely handle commas, quotes, and newlines.
 */
const escapeCSVField = (field: any): string => {
  if (field === null || field === undefined) return '""';
  const str = String(field).replace(/"/g, '""');
  return `"${str}"`;
};

/**
 * Triggers a browser download of a CSV file string.
 * Strictly READ-ONLY (no API requests, no database side-effects).
 */
const downloadCSVFile = (csvContent: string, filename: string): void => {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

/**
 * Exports currently filtered Sales dataset to a clean CSV spreadsheet.
 */
export const exportSalesToCSV = (sales: SaleWithDetails[], filename = 'Sales_Ledger_Report.csv'): void => {
  const headers = [
    'Invoice Number',
    'Sale Date',
    'Client Name',
    'Client Phone',
    'Vehicle Model',
    'Chassis Number',
    'Sale Amount (INR)',
    'Discount Amount (INR)',
    'Final Amount (INR)',
    'Total Paid (INR)',
    'Remaining Balance (INR)',
    'Due Date',
    'Payment Status'
  ];

  const rows = sales.map(s => [
    escapeCSVField(s.invoice_number),
    escapeCSVField(s.sale_date),
    escapeCSVField(s.client_name),
    escapeCSVField(s.client_phone || ''),
    escapeCSVField(`${s.car_brand} ${s.car_model}${s.car_variant ? ' ' + s.car_variant : ''}`),
    escapeCSVField(s.chassis_number),
    escapeCSVField(s.sale_amount),
    escapeCSVField(s.discount_amount),
    escapeCSVField(s.final_amount),
    escapeCSVField(s.total_paid),
    escapeCSVField(s.remaining_balance),
    escapeCSVField(s.due_date || ''),
    escapeCSVField(s.status)
  ]);

  const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  downloadCSVFile(csvContent, filename);
};

/**
 * Exports Payment Receipts Ledger dataset to a clean CSV spreadsheet.
 */
export const exportPaymentsToCSV = (
  payments: SalePayment[],
  salesList: SaleWithDetails[],
  filename = 'Payment_Receipts_Ledger.csv'
): void => {
  const salesMap = new Map<string, SaleWithDetails>();
  salesList.forEach(s => salesMap.set(s.id, s));

  const headers = [
    'Receipt Number',
    'Payment Date',
    'Invoice Number',
    'Client Name',
    'Vehicle Model',
    'Chassis Number',
    'Amount Paid (INR)',
    'Payment Method',
    'Transaction Reference',
    'Notes',
    'Received By'
  ];

  const rows = payments.map(p => {
    const sale = salesMap.get(p.sale_id);
    return [
      escapeCSVField(p.receipt_number),
      escapeCSVField(p.payment_date),
      escapeCSVField(sale?.invoice_number || '—'),
      escapeCSVField(sale?.client_name || '—'),
      escapeCSVField(sale ? `${sale.car_brand} ${sale.car_model}` : '—'),
      escapeCSVField(sale?.chassis_number || '—'),
      escapeCSVField(p.amount),
      escapeCSVField(p.payment_method),
      escapeCSVField(p.transaction_reference || ''),
      escapeCSVField(p.notes || ''),
      escapeCSVField(p.received_by)
    ];
  });

  const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  downloadCSVFile(csvContent, filename);
};

/**
 * Exports Financial Summary and Breakdown Report to CSV.
 */
export const exportFinancialReportToCSV = (
  summary: AccountSummary,
  modelBreakdown: { model: string; count: number; totalSales: number; collected: number; outstanding: number }[],
  methodBreakdown: { method: string; count: number; amount: number }[],
  periodLabel = 'All Time'
): void => {
  const lines: string[] = [];

  // Report Header
  lines.push(`"DEALERSHIP FINANCIAL PERFORMANCE REPORT"`);
  lines.push(`"Report Period","${periodLabel}"`);
  lines.push(`"Generated Date","${new Date().toLocaleDateString('en-IN')}"`);
  lines.push('');

  // Executive Summary
  lines.push(`"EXECUTIVE FINANCIAL SUMMARY"`);
  lines.push(`"Metric","Value"`);
  lines.push(`"Total Sales Volume (INR)","${summary.total_sales_amount}"`);
  lines.push(`"Total Revenue Collected (INR)","${summary.total_collected_amount}"`);
  lines.push(`"Total Outstanding Balance (INR)","${summary.total_outstanding_amount}"`);
  lines.push(`"Total Discounts Given (INR)","${summary.total_discount_amount}"`);
  lines.push(`"Active Sales Count","${summary.sales_count}"`);
  lines.push(`"Fully Paid Sales","${summary.paid_count}"`);
  lines.push(`"Partially Paid Sales","${summary.partial_count}"`);
  lines.push(`"Pending Payment Sales","${summary.pending_count}"`);
  lines.push(`"Overdue Sales","${summary.overdue_count}"`);
  lines.push(`"Cancelled Sales","${summary.cancelled_count}"`);
  lines.push('');

  // Vehicle Model Breakdown
  lines.push(`"SALES PERFORMANCE BY VEHICLE MODEL"`);
  lines.push(`"Vehicle Model","Sales Count","Total Sales (INR)","Collected (INR)","Outstanding (INR)"`);
  modelBreakdown.forEach(m => {
    lines.push(`${escapeCSVField(m.model)},${m.count},${m.totalSales},${m.collected},${m.outstanding}`);
  });
  lines.push('');

  // Payment Method Breakdown
  lines.push(`"PAYMENT METHOD COLLECTION BREAKDOWN"`);
  lines.push(`"Payment Method","Number of Payments","Total Collected (INR)"`);
  methodBreakdown.forEach(pm => {
    lines.push(`${escapeCSVField(pm.method)},${pm.count},${pm.amount}`);
  });

  downloadCSVFile(lines.join('\n'), `Financial_Report_${periodLabel.replace(/\s+/g, '_')}.csv`);
};
