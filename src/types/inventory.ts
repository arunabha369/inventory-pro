// Types for stock, spare parts, batteries, EMI plans and reports (migration 004).

export type PartCategory =
  | 'Spare Part'
  | 'Accessory'
  | 'Tyre'
  | 'Charger'
  | 'Controller'
  | 'Motor'
  | 'Body Part'
  | 'Other';

export const PART_CATEGORIES: PartCategory[] = [
  'Spare Part', 'Accessory', 'Tyre', 'Charger', 'Controller', 'Motor', 'Body Part', 'Other'
];

export type PartMovementType =
  | 'Opening'
  | 'Purchase'
  | 'Sale'
  | 'Used in Service'
  | 'Return'
  | 'Damage'
  | 'Adjustment';

/** Movements that add stock, take it away, or set a signed change. */
export const STOCK_IN_TYPES: PartMovementType[] = ['Purchase', 'Return'];
export const STOCK_OUT_TYPES: PartMovementType[] = ['Sale', 'Used in Service', 'Damage'];

export interface Part {
  id: string;
  sku: string;
  name: string;
  category: PartCategory;
  unit: string;
  compatible_models?: string | null;
  cost_price: number;
  selling_price: number;
  quantity: number;
  reorder_level: number;
  location?: string | null;
  supplier?: string | null;
  notes?: string | null;
  archived_at?: string | null;
  created_at: string;
  updated_at: string;
}

export type PartInput = Pick<
  Part,
  'sku' | 'name' | 'category' | 'unit' | 'compatible_models' | 'cost_price' | 'selling_price' | 'reorder_level' | 'location' | 'supplier' | 'notes'
>;

export interface PartMovement {
  id: string;
  part_id: string;
  movement_type: PartMovementType;
  quantity_change: number;
  balance_after: number;
  unit_cost?: number | null;
  reference?: string | null;
  notes?: string | null;
  user_name: string;
  created_at: string;
  part_name?: string;
  part_sku?: string;
  part_unit?: string;
}

export type BatteryType = 'Lithium-ion' | 'LFP' | 'Lead Acid' | 'Other';
export const BATTERY_TYPES: BatteryType[] = ['Lithium-ion', 'LFP', 'Lead Acid', 'Other'];

export type BatteryStatus = 'In Stock' | 'Fitted' | 'Sold' | 'Under Warranty Claim' | 'Returned' | 'Scrapped';
export const BATTERY_STATUSES: BatteryStatus[] = ['In Stock', 'Fitted', 'Sold', 'Under Warranty Claim', 'Returned', 'Scrapped'];

export interface Battery {
  id: string;
  serial_number: string;
  battery_type: BatteryType;
  brand?: string | null;
  model?: string | null;
  voltage?: number | null;
  capacity_ah?: number | null;
  cost_price: number;
  selling_price: number;
  status: BatteryStatus;
  chassis_id?: string | null;
  client_id?: string | null;
  purchase_date?: string | null;
  fitted_date?: string | null;
  warranty_months: number;
  supplier?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
  chassis_number?: string | null;
  client_name?: string | null;
}

export type BatteryInput = Omit<Battery, 'id' | 'created_at' | 'updated_at' | 'chassis_number' | 'client_name'>;

export interface StockModel {
  id: string;
  brand: string;
  model: string;
  variant?: string | null;
  price: number;
  status: string;
  reorder_level: number;
  available: number;
  reserved: number;
  sold: number;
  total: number;
}

export interface StockUnit {
  id: string;
  chassis_number: string;
  status: 'Available' | 'Reserved' | 'Sold';
  vehicle_id: string;
  vehicle_name: string;
  price: number;
  client_name?: string | null;
  created_at: string;
}

export interface StockMovement {
  id: string;
  vehicle_id: string;
  vehicle_name: string;
  action: string;
  quantity: number;
  reason: string;
  notes?: string | null;
  user_name: string;
  created_at: string;
}

export interface EmiInstallment {
  id: string;
  plan_id: string;
  installment_no: number;
  due_date: string;
  principal_part: number;
  interest_part: number;
  paid_on?: string | null;
  payment_id?: string | null;
  payment_method?: string | null;
}

export interface EmiPlan {
  id: string;
  sale_id: string;
  financier: string;
  principal: number;
  interest_rate: number;
  tenure_months: number;
  emi_amount: number;
  total_interest: number;
  first_due_date: string;
  notes?: string | null;
  created_at: string;
  invoice_number: string;
  client_name: string;
  client_phone?: string | null;
  vehicle_name: string;
  installments: EmiInstallment[];
}

export interface EmiEligibleSale {
  id: string;
  invoice_number: string;
  client_name: string;
  vehicle_name: string;
  final_amount: number;
  paid: number;
  outstanding: number;
}
