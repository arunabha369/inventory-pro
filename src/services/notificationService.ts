import { supabase } from './supabase';
import { must } from './dbResult';
import { accountService } from './accountService';
import { partsBillService } from './partsBillService';
import { localDateStr } from '../utils/date';
import { stockService, partService, batteryService } from './inventoryService';
import { emiService } from './emiService';
import { batteryWarranty, daysUntil, installmentState, installmentTotal } from '../utils/inventory';

export interface AppNotification {
  id: string;
  message: string;
  date: string;
  link: string;
}

const READ_KEY = 'invpro_read_notifications';

/**
 * Inventory and EMI alerts. Kept separate and fault tolerant so the bell still works
 * on a database where migration 004 has not been run yet.
 */
const inventoryAlerts = async (today: string): Promise<AppNotification[]> => {
  const [models, parts, batteries, plans] = await Promise.allSettled([
    stockService.getModels(),
    partService.list(),
    batteryService.list(),
    emiService.listPlans()
  ]);
  const out: AppNotification[] = [];

  if (models.status === 'fulfilled') {
    for (const m of models.value) {
      if (m.status === 'upcoming' || m.available > m.reorder_level) continue;
      out.push({
        id: `stock-${m.id}-${m.available}-${today}`,
        message: m.available <= 0
          ? `${m.brand} ${m.model} is out of stock`
          : `${m.brand} ${m.model} is running low: ${m.available} left`,
        date: `Restock at ${m.reorder_level}`,
        link: '/stock'
      });
    }
  }

  if (parts.status === 'fulfilled') {
    const low = parts.value.filter(p => p.quantity <= p.reorder_level);
    if (low.length === 1) {
      out.push({ id: `parts-low-${low[0].id}-${low[0].quantity}-${today}`, message: `${low[0].name} is low: ${low[0].quantity} left`, date: 'Spare parts', link: '/parts' });
    } else if (low.length > 1) {
      out.push({ id: `parts-low-${low.map(p => p.id).join('.')}-${today}`.slice(0, 120), message: `${low.length} spare parts are at or below their reorder level`, date: 'Spare parts', link: '/parts' });
    }
  }

  if (plans.status === 'fulfilled') {
    for (const plan of plans.value) {
      const next = plan.installments.find(i => !i.paid_on);
      if (!next) continue;
      const state = installmentState(next, today);
      if (state !== 'overdue' && state !== 'due-soon') continue;
      const days = daysUntil(next.due_date, today);
      out.push({
        id: `emi-${next.id}-${state}-${today}`,
        message: state === 'overdue'
          ? `EMI ${next.installment_no} from ${plan.client_name} is ${-days} day${days === -1 ? '' : 's'} late`
          : `EMI ${next.installment_no} from ${plan.client_name} is due ${days === 0 ? 'today' : `in ${days} day${days === 1 ? '' : 's'}`}`,
        date: `₹${installmentTotal(next).toLocaleString('en-IN')}`,
        link: '/emi'
      });
    }
  }

  if (batteries.status === 'fulfilled') {
    for (const b of batteries.value) {
      if (!b.client_id) continue;
      const w = batteryWarranty(b, today);
      if (w.state !== 'ending') continue;
      out.push({
        id: `battery-${b.id}-${w.endsOn}`,
        message: `Battery ${b.serial_number}${b.client_name ? ` (${b.client_name})` : ''}: warranty ends in ${w.daysLeft} day${w.daysLeft === 1 ? '' : 's'}`,
        date: 'Batteries',
        link: '/batteries'
      });
    }
  }

  return out;
};

const formatWhen = (iso: string) => {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 60) return `${Math.max(minutes, 1)} min ago`;
  if (minutes < 24 * 60) return `${Math.round(minutes / 60)} hours ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

export const notificationService = {
  /** Things that need attention: enquiries, today's visits, overdue payments, low stock, EMIs and battery warranties. */
  list: async (): Promise<AppNotification[]> => {
    const today = localDateStr();
    const alertsPromise = inventoryAlerts(today).catch(() => [] as AppNotification[]);
    const [enquiries, appointments, sales, partsBills] = await Promise.all([
      must(supabase.from('enquiries').select('id, name, created_at').eq('status', 'new').is('deleted_at', null)
        .order('created_at', { ascending: false }).limit(5)),
      must(supabase.from('appointments').select('id, client_name, appointment_type, time').eq('date', today)
        .in('status', ['scheduled', 'rescheduled']).is('deleted_at', null).order('time', { ascending: true })),
      accountService.getOutstandingSales(),
      partsBillService.list({ status: 'Overdue' })
    ]);

    return [
      ...(enquiries || []).map((e: any) => ({
        id: `enquiry-${e.id}`,
        message: `New enquiry from ${e.name}`,
        date: formatWhen(e.created_at),
        link: `/enquiries/${e.id}`
      })),
      ...(appointments || []).map((a: any) => ({
        id: `appointment-${a.id}-${today}`,
        message: `${a.appointment_type} today at ${a.time} with ${a.client_name}`,
        date: 'Today',
        link: `/appointments/view/${a.id}`
      })),
      ...sales.filter(s => s.days_overdue > 0).map(s => ({
        id: `sale-${s.id}-${today}`,
        message: `Invoice ${s.invoice_number} (${s.client_name}) is ${s.days_overdue} day${s.days_overdue === 1 ? '' : 's'} overdue`,
        date: `₹${s.remaining_balance.toLocaleString('en-IN')} due`,
        link: `/accounts/${s.id}`
      })),
      ...partsBills.map(b => ({
        id: `parts-${b.id}-${today}`,
        message: `Parts bill ${b.bill_number} (${b.customer_name}) is overdue`,
        date: `₹${b.remaining_balance.toLocaleString('en-IN')} due`,
        link: `/accounts/parts/${b.id}`
      })),
      ...(await alertsPromise)
    ];
  },

  readIds: (): Set<string> => {
    try {
      return new Set(JSON.parse(localStorage.getItem(READ_KEY) || '[]'));
    } catch {
      return new Set();
    }
  },

  markRead: (ids: string[]): void => {
    try {
      const all = new Set([...notificationService.readIds(), ...ids]);
      localStorage.setItem(READ_KEY, JSON.stringify([...all].slice(-500)));
    } catch {
      // Read state is a convenience; storage may be unavailable.
    }
  }
};
