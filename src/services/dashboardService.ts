import { supabase } from './supabase';
import { enquiryService } from './enquiryService';
import type { Car, Appointment, Enquiry, Activity } from '../types';
import { localDateStr } from '../utils/date';

export interface DashboardStats {
  totalCars: number;
  availableCars: number;
  reservedCars: number;
  soldCars: number;
  totalClients: number;
  newEnquiries: number;
  todayAppointments: number;
  completedAppointments: number;
}

export interface ChartDataStatus {
  name: string;
  value: number;
  percentage: number;
  color: string;
}

export interface ChartDataTrend {
  date: string;
  count: number;
}

export interface EnquiryComparison {
  currentCount: number;
  previousCount: number;
  percentageChange: string; // e.g. "+18%" or "-5%"
}

export const dashboardService = {
  // Fetch stats in parallel
  getStats: async (): Promise<DashboardStats> => {
    // Units of archived vehicles do not count as stock
    const { data: archivedCars, error: archivedErr } = await supabase
      .from('cars')
      .select('id')
      .not('deleted_at', 'is', null);
    if (archivedErr) throw archivedErr;
    const archivedIds = (archivedCars || []).map((c: any) => `"${c.id}"`).join(',');
    const chassisCount = (status: string) => {
      const query = supabase!.from('vehicle_chassis').select('*', { count: 'exact', head: true }).eq('status', status);
      return archivedIds ? query.not('vehicle_id', 'in', `(${archivedIds})`) : query;
    };

    // Execute Supabase queries in parallel
    const [
      { count: totalCars },
      { count: availableChassis },
      { count: reservedChassis },
      { count: soldChassis },
      { count: totalClients },
      { count: newEnquiries },
      { count: todayAppointments },
      { count: completedAppointments },
    ] = await Promise.all([
      supabase.from('cars').select('*', { count: 'exact', head: true }).is('deleted_at', null),
      chassisCount('Available'),
      chassisCount('Reserved'),
      chassisCount('Sold'),
      supabase.from('clients').select('*', { count: 'exact', head: true }).is('deleted_at', null),
      supabase.from('enquiries').select('*', { count: 'exact', head: true }).eq('status', 'new').is('deleted_at', null),
      supabase.from('appointments').select('*', { count: 'exact', head: true }).eq('date', localDateStr()).in('status', ['scheduled', 'rescheduled']).is('deleted_at', null),
      supabase.from('appointments').select('*', { count: 'exact', head: true }).eq('status', 'completed').is('deleted_at', null),
    ]);

    return {
      totalCars: totalCars || 0,
      availableCars: availableChassis || 0,
      reservedCars: reservedChassis || 0,
      soldCars: soldChassis || 0,
      totalClients: totalClients || 0,
      newEnquiries: newEnquiries || 0,
      todayAppointments: todayAppointments || 0,
      completedAppointments: completedAppointments || 0,
    };
  
  },

  // Get car status pie chart data
  getCarsByStatus: async (): Promise<ChartDataStatus[]> => {
    let cars: Car[] = [];
    const { data, error } = await supabase.from('cars').select('*').is('deleted_at', null);
    if (error) throw error;
    cars = data || [];
  

    const available = cars.filter(c => c.status === 'available').length;
    const reserved = cars.filter(c => c.status === 'reserved').length;
    const sold = cars.filter(c => c.status === 'sold').length;
    const upcoming = cars.filter(c => c.status === 'upcoming').length;
    const total = available + reserved + sold + upcoming;
    const grandTotal = total || 1;

    return [
      { name: 'Available', value: available, percentage: Math.round((available / grandTotal) * 100), color: '#3B82F6' }, // Blue
      { name: 'Reserved', value: reserved, percentage: Math.round((reserved / grandTotal) * 100), color: '#F59E0B' }, // Warning Yellow
      { name: 'Sold', value: sold, percentage: Math.round((sold / grandTotal) * 100), color: '#22C55E' }, // Success Green
      { name: 'Upcoming', value: upcoming, percentage: Math.round((upcoming / grandTotal) * 100), color: '#A855F7' } // Purple Accent
    ];
  },

  // Get appointments trend chart data
  getAppointmentsTrend: async (days: 7 | 30 | 90): Promise<ChartDataTrend[]> => {
    let appointments: Appointment[] = [];
    const dateLimit = new Date();
    dateLimit.setDate(dateLimit.getDate() - days);
    const { data, error } = await supabase
      .from('appointments')
      .select('*')
      .gte('date', localDateStr(dateLimit))
      .is('deleted_at', null);
    if (error) throw error;
    appointments = data || [];
  

    // Generate date map
    const trendData: ChartDataTrend[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dStr = localDateStr(d);
      
      // Count appointments matching this date
      const count = appointments.filter(a => a.date === dStr).length;
      
      // Format as "Mon DD"
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      trendData.push({ date: label, count });
    }

    return trendData;
  },

  // Get monthly enquiries bar chart comparison
  getEnquiriesComparison: async (): Promise<{ comparison: EnquiryComparison; monthlyCounts: { month: string; count: number }[] }> => {
    let enquiries: Enquiry[] = [];
    const { data, error } = await supabase.from('enquiries').select('*').is('deleted_at', null);
    if (error) throw error;
    enquiries = data || [];
  

    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;

    const currentMonthEnq = enquiries.filter(e => {
      const d = new Date(e.created_at);
      return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    });

    const prevMonthEnq = enquiries.filter(e => {
      const d = new Date(e.created_at);
      return d.getMonth() === prevMonth && d.getFullYear() === prevYear;
    });

    const currentCount = currentMonthEnq.length;
    const previousCount = prevMonthEnq.length;

    const diff = currentCount - previousCount;
    let pct = 0;
    if (previousCount > 0) {
      pct = Math.round((diff / previousCount) * 100);
    }
    const percentageChange = previousCount > 0 
      ? (pct >= 0 ? `+${pct}%` : `${pct}%`) 
      : (currentCount > 0 ? '+100%' : '0%');

    // Monthly breakdown (last 6 months)
    const monthlyCounts: { month: string; count: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      // First of the month, so on the 31st the previous month is not skipped
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mLabel = d.toLocaleDateString('en-US', { month: 'short' });
      const mIdx = d.getMonth();
      const yIdx = d.getFullYear();

      const count = enquiries.filter(e => {
        const enqD = new Date(e.created_at);
        return enqD.getMonth() === mIdx && enqD.getFullYear() === yIdx;
      }).length;

      monthlyCounts.push({ month: mLabel, count });
    }

    return {
      comparison: {
        currentCount,
        previousCount,
        percentageChange
      },
      monthlyCounts
    };
  },

  // Get recent activities list
  getRecentActivities: async (): Promise<Activity[]> => {
    const { data, error } = await supabase
      .from('activities')
      .select('*')
      .order('timestamp', { ascending: false })
      .limit(10);
    if (error) throw error;
    return data || [];
  
  },

  // Get latest 5 enquiries
  getLatestEnquiries: async (): Promise<Enquiry[]> => {
    const res = await enquiryService.list({}, 'newest', 1, 5);
    return res.enquiries;
  },

  // Get upcoming (today) appointments
  getTodayAppointmentsList: async (): Promise<Appointment[]> => {
    const todayStr = localDateStr();
    const { data, error } = await supabase
      .from('appointments')
      .select('*')
      .eq('date', todayStr)
      .in('status', ['scheduled', 'rescheduled'])
      .is('deleted_at', null)
      .order('time', { ascending: true });
    if (error) throw error;
    return data || [];
  }
};
