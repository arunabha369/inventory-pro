import { supabase } from './supabase';
import { must } from './dbResult';
import { clientService } from './clientService';
import { carService } from './carService';
import type { Enquiry, EnquiryStatus, EnquiryActivity, Client, Car } from '../types';
import { localDateStr } from '../utils/date';

export interface EnquiryFilters {
  search?: string;
  status?: EnquiryStatus | '';
  dateRange?: 'today' | 'this_week' | 'this_month' | 'all';
  vehicleId?: string | '';
}

export type EnquirySortOption =
  | 'newest'
  | 'oldest'
  | 'name_asc'
  | 'vehicle_asc'
  | 'status';

const todayStr = () => localDateStr();

const getDateRangeBounds = (range: string): { from: string; to: string } | null => {
  const now = new Date();
  // Timestamps are stored in UTC, so convert the local day's start and end to UTC
  const bounds = (start: Date, end: Date) => ({
    from: new Date(start.getFullYear(), start.getMonth(), start.getDate()).toISOString(),
    to: new Date(end.getFullYear(), end.getMonth(), end.getDate(), 23, 59, 59, 999).toISOString()
  });

  switch (range) {
    case 'today':
      return bounds(now, now);
    case 'this_week': {
      const start = new Date(now);
      start.setDate(now.getDate() - now.getDay());
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      return bounds(start, end);
    }
    case 'this_month':
      return bounds(new Date(now.getFullYear(), now.getMonth(), 1), new Date(now.getFullYear(), now.getMonth() + 1, 0));
    default:
      return null;
  }
};

const uuid = () => Math.random().toString(36).substring(2, 9);

export const enquiryService = {
  /** List enquiries with filters, sort, and pagination */
  list: async (
    filters: EnquiryFilters = {},
    sortBy: EnquirySortOption = 'newest',
    page = 1,
    pageSize = 10
  ): Promise<{ enquiries: Enquiry[]; totalCount: number }> => {
    let list: Enquiry[] = [];
    let cars: Car[] = [];

    // Fetch cars first to help resolve names/thumbnails locally if needed
    try {
      const { cars: allCars } = await carService.list({}, 'newest', 1, 200);
      cars = allCars;
    } catch {
      // Ignore
    }

    const { data, error } = await supabase
      .from('enquiries')
      .select('*, vehicle:cars(*)')
      .is('deleted_at', null);

    if (error) throw error;
    list = (data || []).map(e => ({
      ...e,
      name: e.name || e.client_name,
      phone: e.phone || e.client_phone,
      email: e.email || e.client_email,
      vehicle_name: e.vehicle ? `${e.vehicle.brand} ${e.vehicle.model}`.trim() : undefined,
      vehicle_thumbnail: e.vehicle?.images?.[0] || undefined
    }));
  

    // Older rows used client_name / client_phone / client_email
    list = list.map(e => ({
      ...e,
      name: e.name || (e as any).client_name || '',
      phone: e.phone || (e as any).client_phone || '',
      email: e.email || (e as any).client_email || ''
    }));

    // Hydrate vehicles locally for items that don't have joined fields populated
    list = list.map(item => {
      if (item.vehicle_id && !item.vehicle_name) {
        const matched = cars.find(c => c.id === item.vehicle_id);
        if (matched) {
          return {
            ...item,
            vehicle_name: `${matched.brand} ${matched.model}`.trim(),
            vehicle_thumbnail: matched.images?.[0]
          };
        }
      }
      return item;
    });

    // --- Apply Filter: status ---
    let filtered = list;
    if (filters.status) {
      filtered = filtered.filter(e => e.status === filters.status);
    }

    // --- Apply Filter: date range ---
    if (filters.dateRange && filters.dateRange !== 'all') {
      const bounds = getDateRangeBounds(filters.dateRange);
      if (bounds) {
        filtered = filtered.filter(e => {
          const created = new Date(e.created_at).toISOString();
          return created >= bounds.from && created <= bounds.to;
        });
      }
    }

    // --- Apply Filter: vehicle ---
    if (filters.vehicleId) {
      filtered = filtered.filter(e => e.vehicle_id === filters.vehicleId);
    }

    // --- Apply Filter: search (Customer name, phone, email, vehicle name, message) ---
    if (filters.search?.trim()) {
      const q = filters.search.toLowerCase().trim();
      filtered = filtered.filter(e => {
        return (
          e.name.toLowerCase().includes(q) ||
          e.phone.includes(q) ||
          e.email.toLowerCase().includes(q) ||
          (e.vehicle_name || '').toLowerCase().includes(q) ||
          e.message.toLowerCase().includes(q)
        );
      });
    }

    // --- Sorting ---
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'newest':
          return b.created_at.localeCompare(a.created_at);
        case 'oldest':
          return a.created_at.localeCompare(b.created_at);
        case 'name_asc':
          return a.name.localeCompare(b.name);
        case 'vehicle_asc':
          return (a.vehicle_name || '').localeCompare(b.vehicle_name || '');
        case 'status':
          return a.status.localeCompare(b.status);
        default:
          return b.created_at.localeCompare(a.created_at);
      }
    });

    const totalCount = filtered.length;
    const start = (page - 1) * pageSize;
    const paginated = filtered.slice(start, start + pageSize);

    return { enquiries: paginated, totalCount };
  },

  /** Fetch single enquiry */
  get: async (id: string): Promise<Enquiry | undefined> => {
    const { data, error } = await supabase
      .from('enquiries')
      .select('*, vehicle:cars(*)')
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle();

    if (error) throw error;
    if (data) {
      return {
        ...data,
        name: data.name || data.client_name,
        phone: data.phone || data.client_phone,
        email: data.email || data.client_email,
        vehicle_name: data.vehicle ? `${data.vehicle.brand} ${data.vehicle.model}`.trim() : undefined,
        vehicle_thumbnail: data.vehicle?.images?.[0] || undefined
      };
    }
  

    return undefined;
  },

  /** Update Enquiry Status with State Transition Validation */
  updateStatus: async (id: string, newStatus: EnquiryStatus): Promise<Enquiry> => {
    // Fetch current to validate
    const { data: current, error: getErr } = await supabase
      .from('enquiries')
      .select('*')
      .eq('id', id)
      .single();

    if (getErr || !current) throw new Error('Enquiry not found');

    const from = current.status;
    const to = newStatus;

    let invalid = false;
    if (from === 'resolved') {
      invalid = true; // Cannot move out of resolved
    } else if (from === 'read' && to === 'new') {
      invalid = true; // Cannot go backward
    }

    if (invalid) {
      throw new Error(`Invalid status transition from '${from}' to '${to}'`);
    }

    const actionMap: Record<string, 'read' | 'resolved'> = {
      read: 'read',
      resolved: 'resolved'
    };
    const actEntry: EnquiryActivity = {
      id: `enqact-${uuid()}`,
      action: actionMap[to] || 'read',
      timestamp: new Date().toISOString(),
      administrator: 'Admin',
      note: `Status updated from ${from} to ${to}`
    };

    const updatedActivity = [...(current.activity || []), actEntry];
    const updatePayload: any = {
      status: to,
      activity: updatedActivity,
      updated_at: new Date().toISOString()
    };

    if (to === 'resolved') {
      updatePayload.resolved_at = new Date().toISOString();
    }

    const { data: updated, error: updateErr } = await supabase
      .from('enquiries')
      .update(updatePayload)
      .eq('id', id)
      .select()
      .single();

    if (updateErr) throw updateErr;

    // Log to activity log
    supabase.from('activities').insert([{ type: 'enquiry', message: `Enquiry from ${updated.name} marked ${to}`, user_name: 'Admin' }]).then();

    return updated;
  
  },

  /** Turns the enquiry into a client, or links it to the client who already has that phone number (any format). */
  convertToClient: async (id: string): Promise<{ client: Client; alreadyExists: boolean }> => {
    const result = await must(supabase.rpc('convert_enquiry_to_client', { p_enquiry_id: id }));
    const client = await clientService.get(result.client_id);
    if (!client) throw new Error('The client could not be loaded after conversion.');
    return { client, alreadyExists: result.already_exists };
  },

  /** Archive (soft delete): the enquiry is hidden but stays in the database. */
  delete: async (id: string): Promise<boolean> => {
    await must(supabase.from('enquiries').update({ deleted_at: new Date().toISOString() }).eq('id', id));
    return true;
  },

  /** Get dashboard metrics for Enquiries */
  getDashboardStats: async (): Promise<{
    total: number;
    newCount: number;
    readCount: number;
    resolvedCount: number;
    todayCount: number;
    monthCount: number;
  }> => {
    let list: Enquiry[] = [];
    const { data, error } = await supabase
      .from('enquiries')
      .select('*')
      .is('deleted_at', null);

    if (error) throw error;
    list = data || [];
  

    const today = todayStr();
    const currentMonthPrefix = today.substring(0, 7); // YYYY-MM

    return {
      total: list.length,
      newCount: list.filter(e => e.status === 'new').length,
      readCount: list.filter(e => e.status === 'read').length,
      resolvedCount: list.filter(e => e.status === 'resolved').length,
      todayCount: list.filter(e => localDateStr(new Date(e.created_at)) === today).length,
      monthCount: list.filter(e => localDateStr(new Date(e.created_at)).startsWith(currentMonthPrefix)).length
    };
  },

  /** Export enquiries to CSV file download */
  exportCSV: (enquiries: Enquiry[]): void => {
    const headers = 'Customer,Phone,Email,Vehicle,Status,Created Date,Resolved Date\n';
    const rows = enquiries
      .map(e =>
        [
          `"${e.name}"`,
          `"${e.phone}"`,
          `"${e.email}"`,
          `"${e.vehicle_name || ''}"`,
          `"${e.status}"`,
          `"${e.created_at}"`,
          `"${e.resolved_at || ''}"`
        ].join(',')
      )
      .join('\n');

    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', `enquiries_export_${Date.now()}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
};
