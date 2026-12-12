import { supabase } from './supabase';
import { must } from './dbResult';
import { roundMoney } from '../utils/money';
import type { PaymentMethod } from '../types';
import type { EmiEligibleSale, EmiInstallment, EmiPlan } from '../types/inventory';

const clientName = (c: any) => (c ? `${c.first_name || ''} ${c.last_name || ''}`.trim() : 'Unknown client');
const vehicleName = (c: any) => (c ? [c.brand, c.model, c.variant].filter(Boolean).join(' ') : 'Unknown vehicle');

const toInstallment = (i: any): EmiInstallment => ({
  ...i,
  principal_part: Number(i.principal_part),
  interest_part: Number(i.interest_part)
});

export const emiService = {
  listPlans: async (): Promise<EmiPlan[]> => {
    const rows = await must(
      supabase
        .from('emi_plans')
        .select('*, emi_installments ( * ), sales ( invoice_number, clients ( first_name, last_name, phone ), cars ( brand, model, variant ) )')
        .order('created_at', { ascending: false })
    );
    return (rows || []).map((p: any) => ({
      id: p.id,
      sale_id: p.sale_id,
      financier: p.financier,
      principal: Number(p.principal),
      interest_rate: Number(p.interest_rate),
      tenure_months: p.tenure_months,
      emi_amount: Number(p.emi_amount),
      total_interest: Number(p.total_interest),
      first_due_date: p.first_due_date,
      notes: p.notes,
      created_at: p.created_at,
      invoice_number: p.sales?.invoice_number || '—',
      client_name: clientName(p.sales?.clients),
      client_phone: p.sales?.clients?.phone,
      vehicle_name: vehicleName(p.sales?.cars),
      installments: (p.emi_installments || []).map(toInstallment).sort((a: EmiInstallment, b: EmiInstallment) => a.installment_no - b.installment_no)
    }));
  },

  /** Invoices with money still owed and no EMI plan yet. */
  eligibleSales: async (): Promise<EmiEligibleSale[]> => {
    const [sales, plans] = await Promise.all([
      must(
        supabase
          .from('sales')
          .select('id, invoice_number, final_amount, status, clients ( first_name, last_name ), cars ( brand, model, variant ), sales_payments ( amount )')
          .neq('status', 'Cancelled')
          .order('sale_date', { ascending: false })
      ),
      must(supabase.from('emi_plans').select('sale_id'))
    ]);
    const planned = new Set((plans || []).map((p: any) => p.sale_id));
    return (sales || [])
      .map((s: any) => {
        const paid = roundMoney((s.sales_payments || []).reduce((a: number, p: any) => a + Number(p.amount), 0));
        const final = Number(s.final_amount);
        return {
          id: s.id,
          invoice_number: s.invoice_number,
          client_name: clientName(s.clients),
          vehicle_name: vehicleName(s.cars),
          final_amount: final,
          paid,
          outstanding: roundMoney(final - paid)
        };
      })
      .filter((s: EmiEligibleSale) => s.outstanding > 0 && !planned.has(s.id));
  },

  create: async (input: { saleId: string; tenure: number; rate: number; firstDue: string; financier?: string; notes?: string }) =>
    must(
      supabase.rpc('create_emi_plan', {
        p_sale_id: input.saleId,
        p_tenure: input.tenure,
        p_interest_rate: input.rate,
        p_first_due: input.firstDue,
        p_financier: input.financier || 'In-house',
        p_notes: input.notes || null
      })
    ),

  payInstallment: async (installmentId: string, method: PaymentMethod, date: string, reference?: string) =>
    must(
      supabase.rpc('pay_emi_installment', {
        p_installment_id: installmentId,
        p_method: method,
        p_payment_date: date,
        p_reference: reference || null
      })
    ),

  deletePlan: async (planId: string) => must(supabase.rpc('delete_emi_plan', { p_plan_id: planId }))
};
