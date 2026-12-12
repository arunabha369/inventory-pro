import { supabase } from './supabase';
import { must } from './dbResult';
import { roundMoney } from '../utils/money';
import { localDateStr } from '../utils/date';
import { ageBucket } from '../utils/inventory';
import { stockService, partService } from './inventoryService';

export interface MonthPoint {
  key: string;      // YYYY-MM
  label: string;    // "Jul"
  invoiced: number;
  collected: number;
  partsRevenue: number;
  units: number;
}

export interface BusinessReport {
  months: MonthPoint[];
  totals: {
    invoiced: number;
    collected: number;
    outstanding: number;
    overdue: number;
    unitsSold: number;
    avgDealSize: number;
    partsRevenue: number;
    emiInterestEarned: number;
    collectedThisMonth: number;
    invoicedThisMonth: number;
  };
  aging: { bucket: string; amount: number; count: number }[];
  topModels: { name: string; units: number; revenue: number }[];
  paymentMix: { method: string; amount: number }[];
  funnel: { stage: string; count: number }[];
  enquiries: { total: number; converted: number };
  stock: {
    vehicleUnits: number;
    vehicleValue: number;
    lowVehicleModels: number;
    partsValue: number;
    partsRetailValue: number;
    lowParts: number;
    partSkus: number;
  };
}

const monthKey = (d: string) => d.slice(0, 7);

/** Reads the whole business picture once; every figure on the dashboard and reports page comes from here. */
export const reportService = {
  getBusinessReport: async (monthsBack = 6): Promise<BusinessReport> => {
    const today = localDateStr();
    const now = new Date();
    const months: MonthPoint[] = [];
    for (let i = monthsBack - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        key: localDateStr(d).slice(0, 7),
        label: d.toLocaleDateString('en-IN', { month: 'short' }),
        invoiced: 0,
        collected: 0,
        partsRevenue: 0,
        units: 0
      });
    }
    const byKey = new Map(months.map(m => [m.key, m]));

    const [sales, partsBills, enquiryCount, convertedCount, clientRows, emiPaid, models, parts] = await Promise.all([
      must(
        supabase
          .from('sales')
          .select('id, sale_date, final_amount, due_date, status, cars ( brand, model ), sales_payments ( amount, payment_date, payment_method )')
          .neq('status', 'Cancelled')
      ),
      must(supabase.from('parts_bills').select('bill_date, final_amount, parts_bill_payments ( amount, payment_date )').is('cancelled_at', null)),
      supabase.from('enquiries').select('*', { count: 'exact', head: true }).is('deleted_at', null),
      supabase.from('enquiries').select('*', { count: 'exact', head: true }).is('deleted_at', null).not('converted_client_id', 'is', null),
      must(supabase.from('clients').select('id, purchased_car_id, delivery_date').is('deleted_at', null)),
      must(supabase.from('emi_installments').select('interest_part').not('paid_on', 'is', null)),
      stockService.getModels(),
      partService.list()
    ]);

    let invoiced = 0, collected = 0, outstanding = 0, overdue = 0, partsRevenue = 0;
    const agingMap = new Map<string, { amount: number; count: number }>();
    const modelMap = new Map<string, { units: number; revenue: number }>();
    const mixMap = new Map<string, number>();

    for (const s of sales || []) {
      const final = Number(s.final_amount);
      const payments: any[] = s.sales_payments || [];
      const paid = payments.reduce((a, p) => a + Number(p.amount), 0);
      const balance = roundMoney(final - paid);
      invoiced += final;
      collected += paid;
      if (balance > 0) {
        outstanding += balance;
        const bucket = ageBucket(s.due_date, today);
        if (bucket !== 'Not due') overdue += balance;
        const a = agingMap.get(bucket) || { amount: 0, count: 0 };
        agingMap.set(bucket, { amount: a.amount + balance, count: a.count + 1 });
      }
      const m = byKey.get(monthKey(s.sale_date));
      if (m) { m.invoiced += final; m.units += 1; }
      for (const p of payments) {
        const pm = byKey.get(monthKey(p.payment_date));
        if (pm) pm.collected += Number(p.amount);
        mixMap.set(p.payment_method, (mixMap.get(p.payment_method) || 0) + Number(p.amount));
      }
      const name = s.cars ? `${s.cars.brand} ${s.cars.model}` : 'Unknown';
      const mm = modelMap.get(name) || { units: 0, revenue: 0 };
      modelMap.set(name, { units: mm.units + 1, revenue: mm.revenue + final });
    }

    for (const b of partsBills || []) {
      partsRevenue += Number(b.final_amount);
      const m = byKey.get(monthKey(b.bill_date));
      if (m) m.partsRevenue += Number(b.final_amount);
    }

    const thisMonth = months[months.length - 1];
    const unitsSold = (sales || []).length;
    const order = ['Not due', '0-30 days', '31-60 days', '61-90 days', '90+ days'];

    const buyers = (clientRows || []).filter((c: any) => c.purchased_car_id).length;
    const delivered = (clientRows || []).filter((c: any) => c.delivery_date).length;

    return {
      months: months.map(m => ({ ...m, invoiced: roundMoney(m.invoiced), collected: roundMoney(m.collected), partsRevenue: roundMoney(m.partsRevenue) })),
      totals: {
        invoiced: roundMoney(invoiced),
        collected: roundMoney(collected),
        outstanding: roundMoney(outstanding),
        overdue: roundMoney(overdue),
        unitsSold,
        avgDealSize: unitsSold ? Math.round(invoiced / unitsSold) : 0,
        partsRevenue: roundMoney(partsRevenue),
        emiInterestEarned: roundMoney((emiPaid || []).reduce((a: number, i: any) => a + Number(i.interest_part), 0)),
        collectedThisMonth: roundMoney(thisMonth?.collected || 0),
        invoicedThisMonth: roundMoney(thisMonth?.invoiced || 0)
      },
      aging: order.map(bucket => ({ bucket, amount: roundMoney(agingMap.get(bucket)?.amount || 0), count: agingMap.get(bucket)?.count || 0 })),
      topModels: [...modelMap.entries()]
        .map(([name, v]) => ({ name, units: v.units, revenue: roundMoney(v.revenue) }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 6),
      paymentMix: [...mixMap.entries()].map(([method, amount]) => ({ method, amount: roundMoney(amount) })).sort((a, b) => b.amount - a.amount),
      enquiries: { total: enquiryCount.count || 0, converted: convertedCount.count || 0 },
      funnel: [
        { stage: 'Clients', count: (clientRows || []).length },
        { stage: 'Bought', count: buyers },
        { stage: 'Delivered', count: delivered }
      ],
      stock: {
        vehicleUnits: models.reduce((a, m) => a + m.available + m.reserved, 0),
        vehicleValue: roundMoney(models.reduce((a, m) => a + (m.available + m.reserved) * m.price, 0)),
        lowVehicleModels: models.filter(m => m.status !== 'upcoming' && m.available <= m.reorder_level).length,
        partsValue: roundMoney(parts.reduce((a, p) => a + p.quantity * p.cost_price, 0)),
        partsRetailValue: roundMoney(parts.reduce((a, p) => a + p.quantity * p.selling_price, 0)),
        lowParts: parts.filter(p => p.quantity <= p.reorder_level).length,
        partSkus: parts.length
      }
    };
  }
};
