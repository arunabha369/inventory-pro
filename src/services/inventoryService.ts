import { supabase } from './supabase';
import { must } from './dbResult';
import type {
  Battery,
  BatteryInput,
  Part,
  PartInput,
  PartMovement,
  PartMovementType,
  StockModel,
  StockMovement,
  StockUnit
} from '../types/inventory';

const fullName = (c: { first_name?: string; last_name?: string | null } | null | undefined) =>
  c ? `${c.first_name || ''} ${c.last_name || ''}`.trim() : null;

const vehicleName = (c: { brand?: string; model?: string; variant?: string | null } | null | undefined) =>
  c ? [c.brand, c.model, c.variant].filter(Boolean).join(' ') : 'Unknown vehicle';

const toPart = (p: any): Part => ({
  ...p,
  cost_price: Number(p.cost_price),
  selling_price: Number(p.selling_price),
  quantity: Number(p.quantity),
  reorder_level: Number(p.reorder_level)
});

const toBattery = (b: any): Battery => ({
  ...b,
  cost_price: Number(b.cost_price),
  selling_price: Number(b.selling_price),
  voltage: b.voltage == null ? null : Number(b.voltage),
  capacity_ah: b.capacity_ah == null ? null : Number(b.capacity_ah),
  chassis_number: b.vehicle_chassis?.chassis_number ?? null,
  client_name: fullName(b.clients),
  vehicle_chassis: undefined,
  clients: undefined
});

const clean = <T extends Record<string, unknown>>(obj: T): T => {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) out[k] = typeof v === 'string' ? (v.trim() === '' ? null : v.trim()) : v;
  return out as T;
};

// ====================================================================
// Vehicle stock (built on cars + vehicle_chassis)
// ====================================================================

export const stockService = {
  /** Every live model with its unit counts by status. */
  getModels: async (): Promise<StockModel[]> => {
    const cars = await must(
      supabase
        .from('cars')
        .select('id, brand, model, variant, price, status, reorder_level, vehicle_chassis ( status )')
        .is('deleted_at', null)
        .order('brand')
    );
    return (cars || []).map((c: any) => {
      const units: { status: string }[] = c.vehicle_chassis || [];
      const count = (s: string) => units.filter(u => u.status === s).length;
      return {
        id: c.id,
        brand: c.brand,
        model: c.model,
        variant: c.variant,
        price: Number(c.price),
        status: c.status,
        reorder_level: Number(c.reorder_level ?? 2),
        available: count('Available'),
        reserved: count('Reserved'),
        sold: count('Sold'),
        total: units.length
      };
    });
  },

  /** Every chassis of a live model, newest first. */
  getUnits: async (): Promise<StockUnit[]> => {
    const rows = await must(
      supabase
        .from('vehicle_chassis')
        .select('id, chassis_number, status, vehicle_id, created_at, cars!inner ( brand, model, variant, price, deleted_at ), clients ( first_name, last_name )')
        .is('cars.deleted_at', null)
        .order('created_at', { ascending: false })
    );
    return (rows || []).map((r: any) => ({
      id: r.id,
      chassis_number: r.chassis_number,
      status: r.status,
      vehicle_id: r.vehicle_id,
      vehicle_name: vehicleName(r.cars),
      price: Number(r.cars?.price || 0),
      client_name: fullName(r.clients),
      created_at: r.created_at
    }));
  },

  getMovements: async (limit = 200): Promise<StockMovement[]> => {
    const rows = await must(
      supabase
        .from('vehicle_stock_history')
        .select('*, cars ( brand, model, variant )')
        .order('created_at', { ascending: false })
        .limit(limit)
    );
    return (rows || []).map((r: any) => ({ ...r, vehicle_name: vehicleName(r.cars), cars: undefined }));
  },

  setReorderLevel: async (carId: string, level: number): Promise<void> => {
    await must(supabase.from('cars').update({ reorder_level: Math.max(0, Math.round(level)) }).eq('id', carId));
  }
};

// ====================================================================
// Spare parts and accessories
// ====================================================================

export const partService = {
  list: async (includeArchived = false): Promise<Part[]> => {
    let q = supabase.from('parts').select('*').order('name');
    if (!includeArchived) q = q.is('archived_at', null);
    return ((await must(q)) || []).map(toPart);
  },

  create: async (input: PartInput, openingQty: number): Promise<Part> => {
    const data = await must(supabase.rpc('create_part', { p_data: clean(input), p_opening: Math.max(0, Math.round(openingQty || 0)) }));
    return toPart(data);
  },

  /** Edits the catalogue details. Quantity only changes through stock movements. */
  update: async (id: string, input: Partial<PartInput>): Promise<Part> => {
    const data = await must(supabase.from('parts').update({ ...clean(input), updated_at: new Date().toISOString() }).eq('id', id).select().single());
    return toPart(data);
  },

  archive: async (id: string, archived: boolean): Promise<void> => {
    await must(supabase.from('parts').update({ archived_at: archived ? new Date().toISOString() : null }).eq('id', id));
  },

  move: async (partId: string, type: PartMovementType, quantity: number, opts: { unitCost?: number | null; reference?: string; notes?: string } = {}): Promise<Part> => {
    const data = await must(
      supabase.rpc('move_part_stock', {
        p_part_id: partId,
        p_type: type,
        p_quantity: Math.round(quantity),
        p_unit_cost: opts.unitCost ?? null,
        p_reference: opts.reference || null,
        p_notes: opts.notes || null
      })
    );
    return toPart(data);
  },

  movements: async (partId?: string, limit = 200): Promise<PartMovement[]> => {
    let q = supabase.from('part_movements').select('*, parts ( name, sku, unit )').order('created_at', { ascending: false }).limit(limit);
    if (partId) q = q.eq('part_id', partId);
    return ((await must(q)) || []).map((m: any) => ({
      ...m,
      unit_cost: m.unit_cost == null ? null : Number(m.unit_cost),
      part_name: m.parts?.name,
      part_sku: m.parts?.sku,
      part_unit: m.parts?.unit,
      parts: undefined
    }));
  }
};

// ====================================================================
// Batteries (serial-tracked, with warranty)
// ====================================================================

const BATTERY_SELECT = '*, vehicle_chassis ( chassis_number ), clients ( first_name, last_name )';

// Only real columns may go to the batteries table. The form's state also holds
// joined display fields (chassis_number, client_name) and row metadata.
const BATTERY_COLUMNS = [
  'serial_number', 'battery_type', 'brand', 'model', 'voltage', 'capacity_ah', 'cost_price', 'selling_price', 'status',
  'chassis_id', 'client_id', 'purchase_date', 'fitted_date', 'warranty_months', 'supplier', 'notes'
] as const;
const batteryRow = (input: Partial<BatteryInput>) => {
  const out: Record<string, unknown> = {};
  for (const k of BATTERY_COLUMNS) if (k in input) out[k] = (input as Record<string, unknown>)[k];
  return clean(out);
};

export const batteryService = {
  list: async (): Promise<Battery[]> =>
    ((await must(supabase.from('batteries').select(BATTERY_SELECT).order('created_at', { ascending: false }))) || []).map(toBattery),

  create: async (input: BatteryInput): Promise<Battery> =>
    toBattery(await must(supabase.from('batteries').insert([batteryRow(input)]).select(BATTERY_SELECT).single())),

  update: async (id: string, input: Partial<BatteryInput>): Promise<Battery> =>
    toBattery(
      await must(
        supabase.from('batteries').update({ ...batteryRow(input), updated_at: new Date().toISOString() }).eq('id', id).select(BATTERY_SELECT).single()
      )
    ),

  remove: async (id: string): Promise<void> => {
    await must(supabase.from('batteries').delete().eq('id', id));
  }
};
