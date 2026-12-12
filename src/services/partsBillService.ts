import { supabase } from './supabase';
import { must } from './dbResult';
import { computeSaleStatusAndBalance } from './accountService';
import { roundMoney } from '../utils/money';
import type { PartsBill, PartsBillPayment, PartsBillType, PartsPaymentMethod, SaleStatus } from '../types';

export interface PartsBillFilters {
  clientId?: string;
  status?: SaleStatus;
  search?: string;
  startDate?: string;
  endDate?: string;
}

export interface PartsPaymentInput {
  amount: number;
  payment_method: PartsPaymentMethod;
  payment_date?: string;
  transaction_reference?: string | null;
  notes?: string | null;
}

export interface CreatePartsBillInput {
  client_id?: string | null;
  customer_name: string;
  customer_phone?: string | null;
  bill_type: PartsBillType;
  vehicle_details?: string | null;
  bill_date?: string;
  items: { description: string; quantity: number; unit_price: number }[];
  discount_amount?: number;
  due_date?: string | null;
  notes?: string | null;
  initial_payment?: PartsPaymentInput | null;
}

const toBill = (row: any): PartsBill => {
  const payments: PartsBillPayment[] = (row.parts_bill_payments || [])
    .map((p: any) => ({ ...p, amount: Number(p.amount) }))
    .sort((a: PartsBillPayment, b: PartsBillPayment) => a.created_at.localeCompare(b.created_at));
  const finalAmount = Number(row.final_amount);
  const totalPaid = roundMoney(payments.reduce((sum, p) => sum + p.amount, 0));
  const { computedStatus, remainingBalance } = computeSaleStatusAndBalance(
    finalAmount,
    totalPaid,
    row.due_date,
    row.cancelled_at ? 'Cancelled' : undefined
  );
  const { parts_bill_payments: _payments, ...bill } = row;

  return {
    ...bill,
    total_amount: Number(row.total_amount),
    discount_amount: Number(row.discount_amount),
    final_amount: finalAmount,
    status: computedStatus,
    total_paid: totalPaid,
    remaining_balance: remainingBalance,
    payments
  };
};

export const partsBillService = {
  list: async (filters: PartsBillFilters = {}): Promise<PartsBill[]> => {
    // Supabase caps a response at 1000 rows by default, so fetch in batches.
    const BATCH_SIZE = 1000;
    const rows: any[] = [];
    for (let from = 0; ; from += BATCH_SIZE) {
      let query = supabase.from('parts_bills').select('*, parts_bill_payments(*)');
      if (filters.clientId) query = query.eq('client_id', filters.clientId);
      if (filters.startDate) query = query.gte('bill_date', filters.startDate);
      if (filters.endDate) query = query.lte('bill_date', filters.endDate);

      const data = await must(
        query.order('created_at', { ascending: false }).order('id', { ascending: true }).range(from, from + BATCH_SIZE - 1)
      );
      rows.push(...(data || []));
      if (!data || data.length < BATCH_SIZE) break;
    }

    let bills = rows.map(toBill);
    if (filters.status) {
      bills = bills.filter(b => b.status === filters.status);
    }
    if (filters.search?.trim()) {
      const term = filters.search.trim().toLowerCase();
      bills = bills.filter(b =>
        b.bill_number.toLowerCase().includes(term) ||
        b.customer_name.toLowerCase().includes(term) ||
        (b.customer_phone || '').toLowerCase().includes(term) ||
        (b.vehicle_details || '').toLowerCase().includes(term) ||
        b.items.some(i => i.description.toLowerCase().includes(term))
      );
    }
    return bills;
  },

  get: async (id: string): Promise<PartsBill | null> => {
    const row = await must(supabase.from('parts_bills').select('*, parts_bill_payments(*)').eq('id', id).maybeSingle());
    return row ? toBill(row) : null;
  },

  /** Creates the bill and, if the customer paid at the counter, its first payment, in one transaction. */
  create: async (input: CreatePartsBillInput): Promise<{ bill: PartsBill; payment: PartsBillPayment | null }> => {
    const result = await must(supabase.rpc('create_parts_bill', {
      p_bill: {
        client_id: input.client_id || null,
        customer_name: input.customer_name,
        customer_phone: input.customer_phone || null,
        bill_type: input.bill_type,
        vehicle_details: input.vehicle_details || null,
        bill_date: input.bill_date || null,
        items: input.items,
        discount_amount: input.discount_amount || 0,
        due_date: input.due_date || null,
        notes: input.notes || null
      },
      p_payment: input.initial_payment && Number(input.initial_payment.amount) > 0 ? input.initial_payment : null
    }));

    const bill = (await partsBillService.get(result.bill_id))!;
    const payment = result.payment_id ? bill.payments.find(p => p.id === result.payment_id) || null : null;
    return { bill, payment };
  },

  /** Records a payment and gives it the next slip number. The bill is locked, so two payments cannot overpay it. */
  addPayment: async (billId: string, input: PartsPaymentInput): Promise<PartsBillPayment> => {
    const created = await must(supabase.rpc('add_parts_payment', {
      p_bill_id: billId,
      p_amount: input.amount,
      p_method: input.payment_method,
      p_payment_date: input.payment_date || null,
      p_reference: input.transaction_reference || null,
      p_notes: input.notes || null
    }));
    return { ...created, amount: Number(created.amount) };
  },

  deletePayment: async (paymentId: string): Promise<void> => {
    await must(supabase.from('parts_bill_payments').delete().eq('id', paymentId));
  },

  /** A cancelled bill stays on record. Money received must be removed first so it cannot disappear from the totals. */
  cancel: async (id: string): Promise<void> => {
    await must(supabase.rpc('cancel_parts_bill', { p_bill_id: id }));
  }
};
