import { supabase } from './supabase';
import { must } from './dbResult';
import { phoneKey } from '../utils/phone';
import type { Client, ClientStatus } from '../types';

export interface ClientFilters {
  search?: string;
  status?: string;
  hasAppointments?: boolean;
  hasEnquiries?: boolean;
  noActivity?: boolean;
  recentlyAdded?: boolean;
  recentlyUpdated?: boolean;
}

export type ClientSortOption =
  | 'newest'
  | 'oldest'
  | 'name_asc'
  | 'name_desc'
  | 'last_contact'
  | 'most_appointments'
  | 'most_activity';

export interface ClientUpdateOptions {
  /** The chassis on this save is an additional vehicle. Without this, a changed chassis is a correction of the current one. */
  addVehicle?: boolean;
}


const toClient = (row: any): Client => {
  const { client_interested_cars, ...client } = row;
  return { ...client, interested_car_ids: (client_interested_cars || []).map((j: any) => j.car_id) };
};

/** Client fields as the database function expects them. Only keys present are changed. */
const toClientData = (data: Partial<Client>) => {
  const { interested_car_ids: _ids, id: _id, created_at: _c, updated_at: _u, deleted_at: _d, ...fields } = data as any;
  return Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined));
};

const noteTime = (date: string, time?: string) => {
  const parsed = new Date(`${date}T${(time || '12:00').slice(0, 5)}:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
};

export const clientService = {
  // 1. List Clients with filters, sorting, search, and pagination
  list: async (
    filters: ClientFilters = {},
    sortBy: ClientSortOption = 'newest',
    page = 1,
    pageSize = 10
  ): Promise<{ clients: Client[]; totalCount: number }> => {
    const [clientRows, appointments, enquiries] = await Promise.all([
      must(supabase.from('clients').select('*, client_interested_cars(car_id)').is('deleted_at', null)),
      must(supabase.from('appointments').select('client_id, created_at').is('deleted_at', null)),
      must(supabase.from('enquiries').select('phone, email, converted_client_id, created_at').is('deleted_at', null))
    ]);
    const list: Client[] = (clientRows || []).map(toClient);

    // Activity counts from the real appointment and enquiry records
    const listWithStats = list.map(client => {
      const clientApps = (appointments || []).filter((a: any) => a.client_id === client.id);
      const clientEnqs = (enquiries || []).filter((e: any) =>
        e.converted_client_id === client.id ||
        (phoneKey(e.phone) !== '' && phoneKey(e.phone) === phoneKey(client.phone)) ||
        (!!client.email && e.email?.toLowerCase() === client.email.toLowerCase())
      );

      const dates = [
        client.created_at,
        client.updated_at,
        ...clientApps.map((a: any) => a.created_at),
        ...clientEnqs.map((e: any) => e.created_at),
        ...(client.notes || []).map(n => noteTime(n.date, n.time))
      ].filter(Boolean) as string[];

      return {
        client,
        appCount: clientApps.length,
        hasEnquiries: clientEnqs.length > 0,
        lastActivity: new Date(Math.max(...dates.map(d => new Date(d).getTime()))).toISOString()
      };
    });

    let filtered = listWithStats;
    if (filters.status) filtered = filtered.filter(x => x.client.status === filters.status);
    if (filters.hasAppointments) filtered = filtered.filter(x => x.appCount > 0);
    if (filters.hasEnquiries) filtered = filtered.filter(x => x.hasEnquiries);
    if (filters.noActivity) filtered = filtered.filter(x => x.appCount === 0 && !x.hasEnquiries);

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
    if (filters.recentlyAdded) filtered = filtered.filter(x => x.client.created_at >= sevenDaysAgo);
    if (filters.recentlyUpdated) filtered = filtered.filter(x => !!x.client.updated_at && x.client.updated_at >= sevenDaysAgo);

    if (filters.search?.trim()) {
      const q = filters.search.toLowerCase().trim();
      const qDigits = q.replace(/\D/g, '');
      const cars = await must(supabase.from('cars').select('id, brand, model'));
      const carText = new Map<string, string>((cars || []).map((c: any) => [c.id, `${c.brand} ${c.model}`.toLowerCase()]));

      filtered = filtered.filter(({ client: c }) => {
        const fullName = `${c.first_name} ${c.last_name || ''}`.toLowerCase();
        const address = `${c.street || ''} ${c.city || ''} ${c.state || ''} ${c.country || ''} ${c.postal_code || ''}`.toLowerCase();
        return (
          fullName.includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          (qDigits.length >= 4 && c.phone.replace(/\D/g, '').includes(qDigits)) ||
          (c.email || '').toLowerCase().includes(q) ||
          address.includes(q) ||
          (c.chassis_number || '').toLowerCase().includes(q) ||
          (c.notes || []).some(n => n.message.toLowerCase().includes(q)) ||
          (c.interested_car_ids || []).some(id => (carText.get(id) || '').includes(q))
        );
      });
    }

    const fullName = (c: Client) => `${c.first_name} ${c.last_name || ''}`.toLowerCase();
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'oldest': return a.client.created_at.localeCompare(b.client.created_at);
        case 'name_asc': return fullName(a.client).localeCompare(fullName(b.client));
        case 'name_desc': return fullName(b.client).localeCompare(fullName(a.client));
        case 'last_contact':
        case 'most_activity': return b.lastActivity.localeCompare(a.lastActivity);
        case 'most_appointments': return b.appCount - a.appCount;
        default: return b.client.created_at.localeCompare(a.client.created_at);
      }
    });

    const start = (page - 1) * pageSize;
    return {
      clients: filtered.slice(start, start + pageSize).map(x => x.client),
      totalCount: filtered.length
    };
  },

  // 2. Fetch unique client detail
  get: async (id: string): Promise<Client | undefined> => {
    const row = await must(
      supabase.from('clients').select('*, client_interested_cars(car_id)').eq('id', id).is('deleted_at', null).maybeSingle()
    );
    return row ? toClient(row) : undefined;
  },

  /**
   * Creates a client. Booking or delivering a vehicle, the chassis, stock history and the invoice
   * are all saved together by the database, or none of it is.
   */
  create: async (data: Omit<Client, 'id' | 'created_at' | 'updated_at' | 'deleted_at'>): Promise<Client> => {
    const id: string = await must(supabase.rpc('save_client', {
      p_id: null,
      p_data: toClientData(data),
      p_interested: data.interested_car_ids || [],
      p_add_vehicle: false
    }));
    return (await clientService.get(id))!;
  },

  /** Updates a client. Fields left undefined keep their value; null clears them. */
  update: async (id: string, data: Partial<Client>, options: ClientUpdateOptions = {}): Promise<Client> => {
    await must(supabase.rpc('save_client', {
      p_id: id,
      p_data: toClientData(data),
      p_interested: data.interested_car_ids ?? null,
      p_add_vehicle: options.addVehicle ?? false
    }));
    return (await clientService.get(id))!;
  },

  // Archive (soft delete). Clients with invoices, bills or vehicles keep their records.
  delete: async (id: string): Promise<boolean> => {
    await must(supabase.rpc('archive_clients', { p_ids: [id] }));
    return true;
  },

  bulkDelete: async (ids: string[]): Promise<boolean> => {
    await must(supabase.rpc('archive_clients', { p_ids: ids }));
    return true;
  },

  // Bulk status change. Each client goes through the same rules as a single update.
  bulkUpdateStatus: async (
    ids: string[],
    status: ClientStatus
  ): Promise<{ updated: number; failed: { id: string; message: string }[] }> => {
    const failed: { id: string; message: string }[] = [];
    for (const id of ids) {
      try {
        await clientService.update(id, { status });
      } catch (err: any) {
        failed.push({ id, message: err?.message || 'Update failed' });
      }
    }
    return { updated: ids.length - failed.length, failed };
  }
};
