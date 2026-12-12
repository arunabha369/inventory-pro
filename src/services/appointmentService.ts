import { supabase } from './supabase';
import type { Appointment, AppointmentType, AppointmentStatus, AppointmentActivity } from '../types';
import { localDateStr } from '../utils/date';

// --- Filter & Sort Types ---
export interface AppointmentFilters {
  search?: string;
  status?: AppointmentStatus | 'overdue' | '';
  appointment_type?: AppointmentType | '';
  dateRange?: 'today' | 'tomorrow' | 'this_week' | 'this_month' | 'all';
  clientId?: string;
}

export type AppointmentSortOption =
  | 'newest'
  | 'oldest'
  | 'upcoming_first'
  | 'past_first'
  | 'client_asc'
  | 'vehicle_asc'
  | 'status';

// --- Date helpers ---
const todayStr = () => localDateStr();

/** Scheduled or rescheduled: the appointment is still to happen. */
const isUpcoming = (apt: Appointment): boolean => apt.status === 'scheduled' || apt.status === 'rescheduled';

const isOverdue = (apt: Appointment): boolean =>
  isUpcoming(apt) && apt.date < todayStr();

const getDateRangeBounds = (range: string): { from: string; to: string } | null => {
  const now = new Date();
  const fmt = (d: Date) => localDateStr(d);

  switch (range) {
    case 'today': {
      const t = fmt(now);
      return { from: t, to: t };
    }
    case 'tomorrow': {
      const t = new Date(now);
      t.setDate(t.getDate() + 1);
      const ts = fmt(t);
      return { from: ts, to: ts };
    }
    case 'this_week': {
      const start = new Date(now);
      start.setDate(now.getDate() - now.getDay());
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      return { from: fmt(start), to: fmt(end) };
    }
    case 'this_month': {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      return { from: fmt(start), to: fmt(end) };
    }
    default:
      return null;
  }
};

const uuid = () => Math.random().toString(36).substring(2, 9);

// --- Main Service ---
export const appointmentService = {

  /** List appointments with filters, sort, and pagination */
  list: async (
    filters: AppointmentFilters = {},
    sortBy: AppointmentSortOption = 'upcoming_first',
    page = 1,
    pageSize = 10
  ): Promise<{ appointments: Appointment[]; totalCount: number }> => {
    let list: Appointment[] = [];
    
    const { data, error } = await supabase
      .from('appointments')
      .select('*')
      .is('deleted_at', null);
    
    if (error) throw error;
    list = data || [];
  

    // Compute overdue flag for sorting/filtering (not stored in DB)
    const enriched = list.map(a => ({ ...a, _overdue: isOverdue(a) }));

    // --- Filter: status (including synthetic 'overdue') ---
    let filtered = enriched;
    if (filters.status === 'overdue') {
      filtered = filtered.filter(a => a._overdue);
    } else if (filters.status) {
      filtered = filtered.filter(a => a.status === filters.status);
    }

    // --- Filter: appointment type ---
    if (filters.appointment_type) {
      filtered = filtered.filter(a => a.appointment_type === filters.appointment_type);
    }

    // --- Filter: date range ---
    if (filters.dateRange && filters.dateRange !== 'all') {
      const bounds = getDateRangeBounds(filters.dateRange);
      if (bounds) {
        filtered = filtered.filter(a => a.date >= bounds.from && a.date <= bounds.to);
      }
    }

    // --- Filter: client ---
    if (filters.clientId) {
      filtered = filtered.filter(a => a.client_id === filters.clientId);
    }

    // --- Filter: search ---
    if (filters.search?.trim()) {
      const q = filters.search.toLowerCase().trim();
      filtered = filtered.filter(a => {
        return (
          a.client_name.toLowerCase().includes(q) ||
          (a.client_phone || '').includes(q) ||
          (a.car_name || '').toLowerCase().includes(q) ||
          a.appointment_type.toLowerCase().includes(q) ||
          a.status.toLowerCase().includes(q) ||
          (a.notes || '').toLowerCase().includes(q) ||
          (a.assigned_staff || '').toLowerCase().includes(q)
        );
      });
    }

    // --- Sort ---
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'newest':
          return b.created_at.localeCompare(a.created_at);
        case 'oldest':
          return a.created_at.localeCompare(b.created_at);
        case 'upcoming_first':
          if (a.date !== b.date) return a.date.localeCompare(b.date);
          return a.time.localeCompare(b.time);
        case 'past_first':
          if (a.date !== b.date) return b.date.localeCompare(a.date);
          return b.time.localeCompare(a.time);
        case 'client_asc':
          return a.client_name.localeCompare(b.client_name);
        case 'vehicle_asc':
          return (a.car_name || '').localeCompare(b.car_name || '');
        case 'status':
          return a.status.localeCompare(b.status);
        default:
          if (a.date !== b.date) return a.date.localeCompare(b.date);
          return a.time.localeCompare(b.time);
      }
    });

    const totalCount = filtered.length;
    const start = (page - 1) * pageSize;
    const paginated = filtered.slice(start, start + pageSize).map(({ _overdue, ...apt }) => apt);

    return { appointments: paginated as Appointment[], totalCount };
  },

  /** Fetch all appointments for a specific month (for calendar) */
  listForMonth: async (year: number, month: number): Promise<Appointment[]> => {
    let list: Appointment[] = [];
    const { data, error } = await supabase.from('appointments').select('*').is('deleted_at', null);
    if (error) throw error;
    list = data || [];
  
    const monthStr = `${year}-${String(month).padStart(2, '0')}`;
    return list.filter(a => a.date.startsWith(monthStr));
  },

  /** Fetch all appointments for a specific week */
  listForWeek: async (weekStart: string, weekEnd: string): Promise<Appointment[]> => {
    let list: Appointment[] = [];
    const { data, error } = await supabase.from('appointments').select('*').is('deleted_at', null);
    if (error) throw error;
    list = data || [];
  
    return list.filter(a => a.date >= weekStart && a.date <= weekEnd);
  },

  /** Fetch a single appointment */
  get: async (id: string): Promise<Appointment | undefined> => {
    const { data, error } = await supabase.from('appointments').select('*').eq('id', id).is('deleted_at', null).single();
    if (error) throw error;
    return data || undefined;
  
  },

  /** Create appointment with overlap validation */
  create: async (
    data: Omit<Appointment, 'id' | 'created_at' | 'updated_at' | 'deleted_at' | 'activity'>
  ): Promise<Appointment> => {
    // Overlap detection: same client, same date, within 30 min, scheduled
    const { data: existingApps } = await supabase
      .from('appointments')
      .select('*')
      .eq('client_id', data.client_id)
      .eq('date', data.date)
      .in('status', ['scheduled', 'rescheduled'])
      .is('deleted_at', null);
    
    const newMinutes = parseInt(data.time.split(':')[0]) * 60 + parseInt(data.time.split(':')[1]);
    if (existingApps) {
      for (const existing of existingApps) {
        const exMinutes = parseInt(existing.time.split(':')[0]) * 60 + parseInt(existing.time.split(':')[1]);
        if (Math.abs(newMinutes - exMinutes) < 30) {
          throw new Error(`Overlap detected: ${data.client_name} already has an appointment at ${existing.time} on ${data.date}.`);
        }
      }
    }

    const newApp = {
      ...data,
      activity: [{ id: `aact-${uuid()}`, action: 'created', timestamp: new Date().toISOString(), administrator: 'Admin', note: 'Appointment created' }]
    };

    const { data: created, error } = await supabase.from('appointments').insert([newApp]).select().single();
    if (error) throw error;
    
    supabase.from('activities').insert([{ type: 'appointment', message: `Appointment created for ${newApp.client_name} — ${newApp.appointment_type} on ${newApp.date}`, user_name: 'Admin' }]).then();
    
    return created;
  
  },

  /** Update appointment */
  update: async (id: string, data: Partial<Appointment>): Promise<Appointment> => {
    const { data: old } = await supabase.from('appointments').select('*').eq('id', id).single();
    if (!old) throw new Error('Appointment not found');

    const now = new Date().toISOString();
    const actEntry: AppointmentActivity = {
      id: `aact-${uuid()}`,
      action: 'updated',
      timestamp: now,
      administrator: 'Admin',
      note: 'Appointment details updated'
    };

    const updatedActivity = [...(old.activity || []), actEntry];
    
    const { data: updated, error } = await supabase
      .from('appointments')
      .update({ ...data, activity: updatedActivity })
      .eq('id', id)
      .select()
      .single();
      
    if (error) throw error;
    supabase.from('activities').insert([{ type: 'appointment', message: `Appointment updated for ${updated.client_name}`, user_name: 'Admin' }]).then();
    
    return updated;
  
  },

  /** Cancel an appointment with optional reason */
  cancel: async (id: string, reason?: string): Promise<Appointment> => {
    const { data: old } = await supabase.from('appointments').select('*').eq('id', id).single();
    if (!old) throw new Error('Appointment not found');

    const now = new Date().toISOString();
    const actEntry: AppointmentActivity = {
      id: `aact-${uuid()}`,
      action: 'cancelled',
      timestamp: now,
      administrator: 'Admin',
      note: reason || 'Appointment cancelled'
    };

    const { data: updated, error } = await supabase
      .from('appointments')
      .update({ status: 'cancelled', activity: [...(old.activity || []), actEntry] })
      .eq('id', id)
      .select()
      .single();
      
    if (error) throw error;
    supabase.from('activities').insert([{ type: 'appointment', message: `Appointment cancelled for ${updated.client_name}${reason ? ': ' + reason : ''}`, user_name: 'Admin' }]).then();
    
    return updated;
  
  },

  /** Mark appointment as completed with optional note */
  complete: async (id: string, note?: string): Promise<Appointment> => {
    const { data: old } = await supabase.from('appointments').select('*').eq('id', id).single();
    if (!old) throw new Error('Appointment not found');

    const now = new Date().toISOString();
    const actEntry: AppointmentActivity = {
      id: `aact-${uuid()}`,
      action: 'completed',
      timestamp: now,
      administrator: 'Admin',
      note: note || 'Appointment marked as completed'
    };

    const { data: updated, error } = await supabase
      .from('appointments')
      .update({ status: 'completed', activity: [...(old.activity || []), actEntry] })
      .eq('id', id)
      .select()
      .single();
      
    if (error) throw error;
    supabase.from('activities').insert([{ type: 'appointment', message: `Appointment completed: ${updated.client_name} — ${updated.appointment_type}`, user_name: 'Admin' }]).then();
    
    return updated;
  
  },

  /** Reschedule to a new date/time with optional reason */
  reschedule: async (id: string, newDate: string, newTime: string, reason?: string): Promise<Appointment> => {
    const { data: old } = await supabase.from('appointments').select('*').eq('id', id).single();
    if (!old) throw new Error('Appointment not found');

    const now = new Date().toISOString();
    const actEntry: AppointmentActivity = {
      id: `aact-${uuid()}`,
      action: 'rescheduled',
      timestamp: now,
      administrator: 'Admin',
      note: reason || 'Appointment rescheduled',
      previous_date: old.date,
      previous_time: old.time
    };

    const { data: updated, error } = await supabase
      .from('appointments')
      .update({ 
        status: 'rescheduled', 
        date: newDate, 
        time: newTime, 
        activity: [...(old.activity || []), actEntry] 
      })
      .eq('id', id)
      .select()
      .single();
      
    if (error) throw error;
    supabase.from('activities').insert([{ type: 'appointment', message: `Appointment rescheduled: ${updated.client_name} to ${newDate} at ${newTime}`, user_name: 'Admin' }]).then();
    
    return updated;
  
  },

  /** Archive (soft delete) */
  delete: async (id: string): Promise<boolean> => {
    const { error } = await supabase.from('appointments').update({ deleted_at: new Date().toISOString() }).eq('id', id);
    if (error) throw error;
    return true;
  
  },

  /** Get summary stats for dashboard */
  getDashboardStats: async (): Promise<{
    todayCount: number;
    upcomingCount: number;
    overdueCount: number;
    completedTodayCount: number;
  }> => {
    let list: Appointment[] = [];
    const { data, error } = await supabase.from('appointments').select('*').is('deleted_at', null);
    if (error) throw error;
    list = data || [];
  
    
    const today = todayStr();

    return {
      todayCount: list.filter(a => a.date === today && isUpcoming(a)).length,
      upcomingCount: list.filter(a => a.date > today && isUpcoming(a)).length,
      overdueCount: list.filter(a => isOverdue(a)).length,
      completedTodayCount: list.filter(a => a.date === today && a.status === 'completed').length,
    };
  },

  /** Helper: compute if an appointment is overdue */
  isOverdue,

  /** Export appointments as CSV string */
  exportCSV: (appointments: Appointment[]): void => {
    const headers = 'Client,Phone,Vehicle,Type,Date,Time,Duration (min),Status,Staff,Created At\n';
    const rows = appointments.map(a =>
      [
        `"${a.client_name}"`,
        `"${a.client_phone || ''}"`,
        `"${a.car_name || ''}"`,
        `"${a.appointment_type}"`,
        `"${a.date}"`,
        `"${a.time}"`,
        `"${a.estimated_duration || ''}"`,
        `"${a.status}"`,
        `"${a.assigned_staff || ''}"`,
        `"${a.created_at}"`
      ].join(',')
    ).join('\n');

    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', `appointments_export_${Date.now()}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
};
