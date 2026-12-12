import { supabase } from './supabase';
import { must } from './dbResult';
import { localDateStr } from '../utils/date';
import { computeSaleStatusAndBalance } from '../utils/paymentStatus';

export { computeSaleStatusAndBalance };
import type {
  SalePayment,
  SaleWithDetails,
  PaymentWithDetails,
  AccountSummary,
  MonthlySalesSummary,
  YearlySalesSummary,
  OutstandingSale,
  SaleStatus,
  PaymentMethod
} from '../types';

const SALE_DETAILS = `
  *,
  clients ( first_name, last_name, phone, email ),
  cars ( brand, model, variant ),
  vehicle_chassis ( chassis_number ),
  sales_payments ( * )
`;

const toSaleWithDetails = (s: any): SaleWithDetails => {
  const payments: SalePayment[] = (s.sales_payments || [])
    .map((p: any) => ({ ...p, amount: Number(p.amount) }))
    .sort((a: SalePayment, b: SalePayment) => new Date(b.payment_date).getTime() - new Date(a.payment_date).getTime());
  const totalPaid = payments.reduce((acc, p) => acc + p.amount, 0);
  const { computedStatus, remainingBalance } = computeSaleStatusAndBalance(Number(s.final_amount), totalPaid, s.due_date, s.status);

  return {
    id: s.id,
    invoice_number: s.invoice_number,
    client_id: s.client_id,
    car_id: s.car_id,
    chassis_id: s.chassis_id,
    sale_date: s.sale_date,
    sale_amount: Number(s.sale_amount),
    discount_amount: Number(s.discount_amount),
    final_amount: Number(s.final_amount),
    due_date: s.due_date,
    status: computedStatus,
    notes: s.notes,
    created_at: s.created_at,
    updated_at: s.updated_at,
    client_name: s.clients ? `${s.clients.first_name} ${s.clients.last_name || ''}`.trim() : 'Unknown Client',
    client_phone: s.clients?.phone,
    client_email: s.clients?.email,
    car_brand: s.cars?.brand || '',
    car_model: s.cars?.model || 'Unknown Model',
    car_variant: s.cars?.variant,
    chassis_number: s.vehicle_chassis?.chassis_number || '—',
    total_paid: totalPaid,
    remaining_balance: remainingBalance,
    payments
  };
};

// ====================================================================
// Accounts Service Implementation
// ====================================================================

export const accountService = {
  /**
   * Sales with client, vehicle and payment details. Status depends on payments and today's date,
   * and search covers joined columns, so both are applied after fetching.
   */
  getSales: async (
    filters?: {
      status?: SaleStatus;
      clientId?: string;
      carId?: string;
      search?: string;
      startDate?: string;
      endDate?: string;
    },
    sortBy: string = 'newest',
    page: number = 1,
    limit: number = 100
  ): Promise<{ data: SaleWithDetails[]; total: number }> => {
    // Supabase caps a response at 1000 rows by default, so fetch in batches.
    const BATCH_SIZE = 1000;
    const rows: any[] = [];
    for (let from = 0; ; from += BATCH_SIZE) {
      let query = supabase.from('sales').select(SALE_DETAILS);
      if (filters?.clientId) query = query.eq('client_id', filters.clientId);
      if (filters?.carId) query = query.eq('car_id', filters.carId);
      if (filters?.startDate) query = query.gte('sale_date', filters.startDate);
      if (filters?.endDate) query = query.lte('sale_date', filters.endDate);

      if (sortBy === 'oldest') query = query.order('created_at', { ascending: true });
      else if (sortBy === 'price-high') query = query.order('final_amount', { ascending: false });
      else if (sortBy === 'price-low') query = query.order('final_amount', { ascending: true });
      else query = query.order('created_at', { ascending: false });

      const data = await must(query.order('id', { ascending: true }).range(from, from + BATCH_SIZE - 1));
      rows.push(...(data || []));
      if (!data || data.length < BATCH_SIZE) break;
    }

    let sales = rows.map(toSaleWithDetails);
    if (filters?.status) {
      sales = sales.filter(s => s.status === filters.status);
    }
    if (filters?.search?.trim()) {
      const term = filters.search.trim().toLowerCase();
      sales = sales.filter(s =>
        s.invoice_number.toLowerCase().includes(term) ||
        s.client_name.toLowerCase().includes(term) ||
        (s.client_phone || '').toLowerCase().includes(term) ||
        s.chassis_number.toLowerCase().includes(term)
      );
    }

    const start = (page - 1) * limit;
    return { data: sales.slice(start, start + limit), total: sales.length };
  },

  getSaleById: async (id: string): Promise<SaleWithDetails | null> => {
    const row = await must(supabase.from('sales').select(SALE_DETAILS).eq('id', id).maybeSingle());
    return row ? toSaleWithDetails(row) : null;
  },

  /** The client's most recent active (non-cancelled) sale. */
  getSaleByClientId: async (clientId: string): Promise<SaleWithDetails | null> => {
    const rows = await must(
      supabase.from('sales').select(SALE_DETAILS).eq('client_id', clientId).neq('status', 'Cancelled')
        .order('created_at', { ascending: false }).limit(1)
    );
    return rows && rows.length > 0 ? toSaleWithDetails(rows[0]) : null;
  },

  /** All of the client's active (non-cancelled) sales, newest first. */
  getAllSalesByClientId: async (clientId: string): Promise<SaleWithDetails[]> => {
    const rows = await must(
      supabase.from('sales').select(SALE_DETAILS).eq('client_id', clientId).neq('status', 'Cancelled')
        .order('created_at', { ascending: false })
    );
    return (rows || []).map(toSaleWithDetails);
  },

  /** Changes price, discount, due date and notes. The database refuses a price below what was already received. */
  updateSale: async (
    id: string,
    data: Partial<{ sale_amount: number; discount_amount: number; due_date: string | null; notes: string | null }>
  ): Promise<SaleWithDetails> => {
    const existing = await accountService.getSaleById(id);
    if (!existing) throw new Error('Sale record not found');

    await must(supabase.rpc('update_sale_terms', {
      p_sale_id: id,
      p_sale_amount: data.sale_amount ?? existing.sale_amount,
      p_discount: data.discount_amount ?? existing.discount_amount,
      p_due_date: data.due_date !== undefined ? data.due_date : existing.due_date,
      p_notes: data.notes !== undefined ? data.notes : existing.notes
    }));
    return (await accountService.getSaleById(id))!;
  },

  // ------------------------------------------------------------------
  // PAYMENTS (each one locks its invoice, so two payments cannot overpay it)
  // ------------------------------------------------------------------

  getPaymentsBySaleId: async (saleId: string): Promise<SalePayment[]> => {
    const rows = await must(supabase.from('sales_payments').select('*').eq('sale_id', saleId).order('payment_date', { ascending: false }));
    return (rows || []).map((p: any) => ({ ...p, amount: Number(p.amount) }));
  },

  getPaymentById: async (id: string): Promise<PaymentWithDetails | null> => {
    const p = await must(supabase.from('sales_payments').select('*').eq('id', id).maybeSingle());
    if (!p) return null;

    const sale = await accountService.getSaleById(p.sale_id);
    if (!sale) return null;

    return {
      ...p,
      amount: Number(p.amount),
      invoice_number: sale.invoice_number,
      client_id: sale.client_id,
      client_name: sale.client_name,
      car_model: sale.car_model,
      chassis_number: sale.chassis_number
    };
  },

  createPayment: async (data: {
    sale_id: string;
    amount: number;
    payment_method: PaymentMethod;
    payment_date?: string;
    transaction_reference?: string | null;
    notes?: string | null;
  }): Promise<SalePayment> =>
    must(supabase.rpc('record_sale_payment', {
      p_sale_id: data.sale_id,
      p_amount: data.amount,
      p_method: data.payment_method,
      p_payment_date: data.payment_date || null,
      p_reference: data.transaction_reference || null,
      p_notes: data.notes || null
    })),

  updatePayment: async (
    id: string,
    data: Partial<{
      amount: number;
      payment_method: PaymentMethod;
      payment_date: string;
      transaction_reference: string | null;
      notes: string | null;
    }>
  ): Promise<SalePayment> => {
    const existing = await must(supabase.from('sales_payments').select('*').eq('id', id).maybeSingle());
    if (!existing) throw new Error('Payment record not found.');

    return must(supabase.rpc('update_sale_payment', {
      p_payment_id: id,
      p_amount: data.amount ?? Number(existing.amount),
      p_method: data.payment_method || existing.payment_method,
      p_payment_date: data.payment_date || existing.payment_date,
      p_reference: data.transaction_reference !== undefined ? data.transaction_reference : existing.transaction_reference,
      p_notes: data.notes !== undefined ? data.notes : existing.notes
    }));
  },

  deletePayment: async (id: string): Promise<boolean> => {
    await must(supabase.rpc('delete_sale_payment', { p_payment_id: id }));
    return true;
  },

  // ------------------------------------------------------------------
  // REPORTING & FINANCIAL SUMMARIES
  // ------------------------------------------------------------------

  /**
   * Aggregates high-level account financial summary metrics.
   */
  getAccountSummary: async (filters?: { startDate?: string; endDate?: string }): Promise<AccountSummary> => {
    const { data: allSales } = await accountService.getSales(
      { startDate: filters?.startDate, endDate: filters?.endDate },
      'newest',
      1,
      Number.MAX_SAFE_INTEGER
    );

    let totalSalesAmount = 0;
    let totalCollectedAmount = 0;
    let totalOutstandingAmount = 0;
    let totalDiscountAmount = 0;

    let paidCount = 0;
    let partialCount = 0;
    let pendingCount = 0;
    let overdueCount = 0;
    let cancelledCount = 0;

    allSales.forEach(s => {
      if (s.status === 'Cancelled') {
        cancelledCount++;
        return;
      }

      totalSalesAmount += s.final_amount;
      totalCollectedAmount += s.total_paid;
      totalOutstandingAmount += s.remaining_balance;
      totalDiscountAmount += s.discount_amount;

      if (s.status === 'Paid') paidCount++;
      else if (s.status === 'Partial') partialCount++;
      else if (s.status === 'Pending') pendingCount++;
      else if (s.status === 'Overdue') overdueCount++;
    });

    const activeSalesCount = allSales.filter(s => s.status !== 'Cancelled').length;

    return {
      total_sales_amount: totalSalesAmount,
      total_collected_amount: totalCollectedAmount,
      total_outstanding_amount: totalOutstandingAmount,
      total_discount_amount: totalDiscountAmount,
      sales_count: activeSalesCount,
      paid_count: paidCount,
      partial_count: partialCount,
      pending_count: pendingCount,
      overdue_count: overdueCount,
      cancelled_count: cancelledCount
    };
  },

  /**
   * Aggregates monthly sales metrics for a given year (defaults to current year).
   */
  getMonthlySalesSummary: async (targetYear?: number): Promise<MonthlySalesSummary[]> => {
    const year = targetYear || new Date().getFullYear();
    const { data: allSales } = await accountService.getSales({}, 'newest', 1, Number.MAX_SAFE_INTEGER);

    const monthNames = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
    ];

    const monthlyMap = new Map<number, { count: number; totalSales: number; collected: number; outstanding: number }>();
    for (let i = 1; i <= 12; i++) {
      monthlyMap.set(i, { count: 0, totalSales: 0, collected: 0, outstanding: 0 });
    }

    allSales.forEach(s => {
      if (s.status === 'Cancelled') return;
      const d = new Date(s.sale_date);
      if (d.getFullYear() === year) {
        const m = d.getMonth() + 1; // 1-12
        const entry = monthlyMap.get(m)!;
        entry.count += 1;
        entry.totalSales += s.final_amount;
        entry.collected += s.total_paid;
        entry.outstanding += s.remaining_balance;
      }
    });

    const result: MonthlySalesSummary[] = [];
    for (let i = 1; i <= 12; i++) {
      const entry = monthlyMap.get(i)!;
      result.push({
        month: `${monthNames[i - 1]} ${year}`,
        year,
        month_number: i,
        sales_count: entry.count,
        total_sales_amount: entry.totalSales,
        total_collected_amount: entry.collected,
        total_outstanding_amount: entry.outstanding
      });
    }

    return result;
  },

  /**
   * Aggregates yearly sales metrics across all historical active sales.
   */
  getYearlySalesSummary: async (): Promise<YearlySalesSummary[]> => {
    const { data: allSales } = await accountService.getSales({}, 'newest', 1, Number.MAX_SAFE_INTEGER);

    const yearlyMap = new Map<number, { count: number; totalSales: number; collected: number; outstanding: number }>();

    allSales.forEach(s => {
      if (s.status === 'Cancelled') return;
      const yr = new Date(s.sale_date).getFullYear();
      if (!yearlyMap.has(yr)) {
        yearlyMap.set(yr, { count: 0, totalSales: 0, collected: 0, outstanding: 0 });
      }
      const entry = yearlyMap.get(yr)!;
      entry.count += 1;
      entry.totalSales += s.final_amount;
      entry.collected += s.total_paid;
      entry.outstanding += s.remaining_balance;
    });

    const result: YearlySalesSummary[] = [];
    yearlyMap.forEach((val, yr) => {
      result.push({
        year: yr,
        sales_count: val.count,
        total_sales_amount: val.totalSales,
        total_collected_amount: val.collected,
        total_outstanding_amount: val.outstanding
      });
    });

    return result.sort((a, b) => b.year - a.year);
  },

  /**
   * Fetches outstanding (unsettled) sales records where remaining_balance > 0.
   */
  getOutstandingSales: async (): Promise<OutstandingSale[]> => {
    const { data: allSales } = await accountService.getSales({}, 'newest', 1, Number.MAX_SAFE_INTEGER);
    const today = localDateStr();

    const outstanding: OutstandingSale[] = allSales
      .filter(s => s.status !== 'Cancelled' && s.remaining_balance > 0)
      .map(s => {
        // Compare calendar dates so an invoice due today is not overdue
        const daysOverdue = s.due_date && s.due_date < today
          ? Math.round((Date.parse(today) - Date.parse(s.due_date)) / (1000 * 60 * 60 * 24))
          : 0;
        return {
          ...s,
          days_overdue: daysOverdue
        };
      });

    // Sort overdue sales first by days_overdue descending, then by due_date ascending
    return outstanding.sort((a, b) => {
      if (a.days_overdue !== b.days_overdue) {
        return b.days_overdue - a.days_overdue;
      }
      return new Date(a.due_date || '9999-12-31').getTime() - new Date(b.due_date || '9999-12-31').getTime();
    });
  },

  /**
   * Fetches all payment records across all sales (used for payment reporting & CSV export).
   */
  getAllPayments: async (): Promise<SalePayment[]> => {
    const rows = await must(supabase.from('sales_payments').select('*').order('payment_date', { ascending: false }));
    return (rows || []).map((p: any) => ({ ...p, amount: Number(p.amount) }));
  },

  /**
   * Aggregates detailed breakdown metrics (by vehicle model & payment method).
   */
  getFinancialBreakdowns: async (filters?: { startDate?: string; endDate?: string }) => {
    const { data: salesList } = await accountService.getSales(
      { startDate: filters?.startDate, endDate: filters?.endDate },
      'newest',
      1,
      Number.MAX_SAFE_INTEGER
    );
    const allPayments = await accountService.getAllPayments();

    // 1. Vehicle Model Breakdown
    const modelMap = new Map<string, { model: string; count: number; totalSales: number; collected: number; outstanding: number }>();

    salesList.forEach(s => {
      if (s.status === 'Cancelled') return;
      const modelName = `${s.car_brand} ${s.car_model}`;
      if (!modelMap.has(modelName)) {
        modelMap.set(modelName, { model: modelName, count: 0, totalSales: 0, collected: 0, outstanding: 0 });
      }
      const entry = modelMap.get(modelName)!;
      entry.count += 1;
      entry.totalSales += s.final_amount;
      entry.collected += s.total_paid;
      entry.outstanding += s.remaining_balance;
    });

    const modelBreakdown = Array.from(modelMap.values()).sort((a, b) => b.totalSales - a.totalSales);

    // 2. Payment Method Breakdown
    const validSaleIds = new Set(salesList.filter(s => s.status !== 'Cancelled').map(s => s.id));
    const methodMap = new Map<string, { method: string; count: number; amount: number }>();

    const knownMethods = ['Cash', 'Bank Transfer', 'UPI', 'Cheque', 'Vehicle Loan / Finance', 'Other'];
    knownMethods.forEach(m => methodMap.set(m, { method: m, count: 0, amount: 0 }));

    allPayments.forEach(p => {
      if (!validSaleIds.has(p.sale_id)) return;
      
      // Filter by payment_date if date filters exist
      if (filters?.startDate && p.payment_date < filters.startDate) return;
      if (filters?.endDate && p.payment_date > filters.endDate) return;

      const m = p.payment_method || 'Other';
      if (!methodMap.has(m)) {
        methodMap.set(m, { method: m, count: 0, amount: 0 });
      }
      const entry = methodMap.get(m)!;
      entry.count += 1;
      entry.amount += Number(p.amount) || 0;
    });

    const methodBreakdown = Array.from(methodMap.values());

    return {
      modelBreakdown,
      methodBreakdown
    };
  }
};
