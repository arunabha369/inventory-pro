export type CarStatus = 'available' | 'upcoming' | 'reserved' | 'sold';

export interface Car {
  id: string;
  brand: string;
  model: string;
  variant?: string;
  year: number;
  price: number;
  market_price?: number | null;
  status: CarStatus;
  mileage: number;
  transmission: string;
  fuel_type: string;
  color: string;
  images: string[]; // Replaces image_url and featured_image with a single array of strings
  description: string;
  created_at: string;
  updated_at?: string;
  deleted_at?: string | null;
  vin?: string;
  registration_number?: string;
  number_of_seats?: number;
  engine_capacity?: string;
  stock_quantity?: number;
  available_stock?: number;
  reserved_stock?: number;
  sold_stock?: number;
}

export interface CarActivity {
  id: string;
  car_id: string;
  type: 'created' | 'edited' | 'status_changed' | 'images_uploaded' | 'deleted';
  message: string;
  timestamp: string;
  user_name: string;
}

export type ClientStatus = 'Lead' | 'Interested' | 'Appointment Scheduled' | 'Negotiation' | 'Booked' | 'Delivered' | 'Inactive';

export interface ClientNote {
  id: string;
  date: string;
  time: string;
  author: string;
  message: string;
}

export interface Client {
  id: string;
  first_name: string;
  last_name?: string;
  phone: string;
  email?: string;
  occupation?: string;
  company?: string;
  street?: string;
  city?: string;
  state?: string;
  country?: string;
  postal_code?: string;
  status: ClientStatus;
  notes: ClientNote[];
  created_at: string;
  updated_at?: string;
  deleted_at?: string | null;
  interested_car_ids?: string[];
  purchased_car_id?: string | null;
  chassis_number?: string | null;
  purchase_date?: string | null;
  purchase_price?: number | null;
  delivery_date?: string | null;
}

export type AppointmentType = 'Test Drive' | 'Delivery' | 'Inspection' | 'Service' | 'Meeting';
export type AppointmentStatus = 'scheduled' | 'completed' | 'cancelled' | 'rescheduled';

export interface AppointmentActivity {
  id: string;
  action: 'created' | 'updated' | 'rescheduled' | 'completed' | 'cancelled' | 'note_added';
  timestamp: string;
  administrator: string;
  note?: string;
  previous_date?: string;
  previous_time?: string;
}

export interface Appointment {
  id: string;
  client_id: string;
  client_name: string;
  client_phone?: string | null;
  car_id?: string | null;
  car_name?: string | null;
  appointment_type: AppointmentType;
  date: string;           // YYYY-MM-DD
  time: string;           // HH:MM
  estimated_duration?: number; // minutes
  status: AppointmentStatus;
  notes: string;
  assigned_staff?: string | null;
  activity: AppointmentActivity[];
  created_at: string;
  updated_at?: string;
  deleted_at?: string | null;
}

export type EnquiryStatus = 'new' | 'read' | 'resolved';

export interface EnquiryActivity {
  id: string;
  action: 'created' | 'read' | 'resolved' | 'converted' | 'appointment_created';
  timestamp: string;
  administrator: string;
  note?: string;
}

export interface Enquiry {
  id: string;
  name: string;
  phone: string;
  email: string;
  vehicle_id?: string | null;
  message: string;
  status: EnquiryStatus;
  activity: EnquiryActivity[];
  created_at: string;
  updated_at?: string;
  resolved_at?: string | null;
  deleted_at?: string | null;
  converted_client_id?: string | null;
  
  // Joined/derived helper fields
  vehicle_name?: string;
  vehicle_thumbnail?: string;
}

export interface Activity {
  id: string;
  type: 'car' | 'client' | 'appointment' | 'enquiry' | 'image';
  message: string;
  timestamp: string;
  user_name: string;
}

export interface UserSession {
  user: {
    id: string;
    email: string;
  } | null;
}

export interface LoginSession {
  id: string;
  loginTime: string;
  device: string;
  browser: string;
}

export interface AdminProfileDetails {
  fullName: string;
  email: string;
  phone: string;
  avatarUrl: string | null;
  role: string;
  status: string;
  createdAt: string;
  lastLogin: string;
}

export type WorkType = 'Service' | 'Battery Warranty' | 'Charger Warranty' | 'Repair' | 'Inspection' | 'Other';
export type WorkStatus = 'Pending' | 'In Progress' | 'Completed';

export interface ClientWork {
  id: string;
  client_id: string;
  work_type: WorkType;
  status: WorkStatus;
  technician: string;
  notes?: string;
  work_date: string;
  created_at?: string;
  updated_at?: string;
}

export interface VehicleImage {
  id: string;
  vehicle_id: string;
  image_url: string;
  sort_order: number;
  created_at: string;
}

export type ChassisStatus = 'Available' | 'Reserved' | 'Sold';

export interface VehicleChassis {
  id: string;
  vehicle_id: string;
  chassis_number: string;
  status: ChassisStatus;
  assigned_client_id?: string | null;
  created_at: string;
  // Join helpers
  client_name?: string;
  client_phone?: string;
}

export interface VehicleStockHistory {
  id: string;
  vehicle_id: string;
  action: string;
  quantity: number;
  reason: 'Purchase' | 'Return' | 'Sale' | 'Damage' | 'Adjustment' | 'Other';
  notes?: string | null;
  user_name: string;
  created_at: string;
}

// ====================================================================
// Accounts V1 Types & Interfaces
// ====================================================================

export type SaleStatus = 'Pending' | 'Partial' | 'Paid' | 'Overdue' | 'Cancelled';
export type PaymentMethod = 'Cash' | 'Bank Transfer' | 'UPI' | 'Cheque' | 'Vehicle Loan / Finance' | 'Other';

export interface Sale {
  id: string;
  invoice_number: string;
  client_id: string;
  car_id: string;
  chassis_id: string;
  sale_date: string;
  sale_amount: number;
  discount_amount: number;
  final_amount: number;
  due_date?: string | null;
  status: SaleStatus;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SalePayment {
  id: string;
  receipt_number: string;
  sale_id: string;
  payment_date: string;
  amount: number;
  payment_method: PaymentMethod;
  transaction_reference?: string | null;
  notes?: string | null;
  received_by: string;
  created_at: string;
}

export interface SaleWithDetails extends Sale {
  // Joined Client info
  client_name: string;
  client_phone?: string;
  client_email?: string;
  // Joined Vehicle info
  car_brand: string;
  car_model: string;
  car_variant?: string;
  // Joined Chassis info
  chassis_number: string;
  // Computed Financial info
  total_paid: number;
  remaining_balance: number;
  payments?: SalePayment[];
}

export interface PaymentWithDetails extends SalePayment {
  invoice_number: string;
  client_id: string;
  client_name: string;
  car_model: string;
  chassis_number: string;
}

export interface AccountSummary {
  total_sales_amount: number;
  total_collected_amount: number;
  total_outstanding_amount: number;
  total_discount_amount: number;
  sales_count: number;
  paid_count: number;
  partial_count: number;
  pending_count: number;
  overdue_count: number;
  cancelled_count: number;
}

export interface MonthlySalesSummary {
  month: string;
  year: number;
  month_number: number;
  sales_count: number;
  total_sales_amount: number;
  total_collected_amount: number;
  total_outstanding_amount: number;
}

export interface YearlySalesSummary {
  year: number;
  sales_count: number;
  total_sales_amount: number;
  total_collected_amount: number;
  total_outstanding_amount: number;
}

export interface OutstandingSale extends SaleWithDetails {
  days_overdue: number;
}

// ====================================================================
// Parts & Repair Bills
// ====================================================================
export type PartsBillType = 'Parts' | 'Repair' | 'Parts & Repair' | 'Other';
export type PartsPaymentMethod = 'Cash' | 'Bank Transfer' | 'UPI' | 'Cheque' | 'Other';

export interface PartsBillItem {
  description: string;
  quantity: number;
  unit_price: number;
  amount: number;
}

export interface PartsBillPayment {
  id: string;
  slip_number: string;
  bill_id: string;
  payment_date: string;
  amount: number;
  payment_method: PartsPaymentMethod;
  transaction_reference?: string | null;
  notes?: string | null;
  received_by: string;
  created_at: string;
}

export interface PartsBill {
  id: string;
  bill_number: string;
  client_id?: string | null;
  customer_name: string;
  customer_phone?: string | null;
  bill_type: PartsBillType;
  vehicle_details?: string | null;
  bill_date: string;
  items: PartsBillItem[];
  total_amount: number;
  discount_amount: number;
  final_amount: number;
  due_date?: string | null;
  notes?: string | null;
  cancelled_at?: string | null;
  created_at: string;
  updated_at: string;
  status: SaleStatus;
  total_paid: number;
  remaining_balance: number;
  payments: PartsBillPayment[];
}
