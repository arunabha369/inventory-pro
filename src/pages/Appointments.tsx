import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Calendar,
  List,
  Plus,
  Search,
  SlidersHorizontal,
  RefreshCw,
  Download,
  ChevronLeft,
  ChevronRight,
  Eye,
  Edit,
  Trash2,
  MoreVertical,
  X,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Phone,
  Clock,
  Car as CarIcon,
  User
} from 'lucide-react';
import { appointmentService } from '../services/appointmentService';
import { Button } from '../components/ui/Button';
import { Card, CardContent } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import type { Appointment, AppointmentType, AppointmentStatus } from '../types';
import { localDateStr } from '../utils/date';

// --- Constants ---
const APPOINTMENT_TYPES: AppointmentType[] = ['Test Drive', 'Delivery', 'Inspection', 'Service', 'Meeting'];
const APPOINTMENT_STATUSES: (AppointmentStatus | 'overdue')[] = ['scheduled', 'completed', 'cancelled', 'rescheduled', 'overdue'];

const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAY_NAMES = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

// --- Helpers ---
const todayStr = () => localDateStr();

const getStatusStyle = (status: AppointmentStatus | 'overdue') => {
  switch (status) {
    case 'scheduled': return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
    case 'completed': return 'bg-success/10 text-success border-success/20';
    case 'cancelled': return 'bg-danger/10 text-danger border-danger/20';
    case 'rescheduled': return 'bg-orange-500/10 text-orange-400 border-orange-500/20';
    case 'overdue': return 'bg-red-900/30 text-red-400 border-red-500/30';
    default: return 'bg-slate-500/10 text-text-secondary border-border-custom';
  }
};


const getTypeStyle = (t: AppointmentType) => {
  switch (t) {
    case 'Test Drive': return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
    case 'Delivery': return 'bg-success/10 text-success border-success/20';
    case 'Inspection': return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
    case 'Service': return 'bg-purple-500/10 text-purple-400 border-purple-500/20';
    case 'Meeting': return 'bg-slate-500/10 text-text-secondary border-border-custom';
    default: return 'bg-slate-500/10 text-text-secondary border-border-custom';
  }
};

const formatShortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

// --- Mini Calendar ---
interface MiniCalendarProps {
  appointments: Appointment[];
  onDayClick: (dateStr: string) => void;
  onAppointmentClick: (id: string) => void;
}

const MiniCalendar: React.FC<MiniCalendarProps> = ({ appointments, onDayClick, onAppointmentClick }) => {
  const [view, setView] = useState<'month' | 'week' | 'day'>('month');
  const today = new Date();
  const [refDate, setRefDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1));

  // Derived
  const year = refDate.getFullYear();
  const month = refDate.getMonth();

  // map date → appointments
  const byDate = useMemo(() => {
    const map: Record<string, Appointment[]> = {};
    appointments.forEach(a => {
      if (!map[a.date]) map[a.date] = [];
      map[a.date].push(a);
    });
    return map;
  }, [appointments]);

  const getAptStatus = (a: Appointment): AppointmentStatus | 'overdue' =>
    a.status === 'scheduled' && a.date < todayStr() ? 'overdue' : a.status;

  /* MONTH VIEW */
  if (view === 'month') {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (number | null)[] = [...Array(firstDay).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
    while (cells.length % 7 !== 0) cells.push(null);

    return (
      <div className="space-y-4">
        {/* Calendar Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1 bg-secondary-bg border border-border-custom rounded-xl p-0.5">
            {(['month', 'week', 'day'] as const).map(v => (
              <button key={v} onClick={() => setView(v)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer capitalize ${view === v ? 'bg-primary-accent text-white' : 'text-text-secondary hover:text-text-primary'}`}>
                {v}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setRefDate(new Date(year, month - 1, 1))} className="p-1.5 hover:bg-secondary-bg rounded-lg text-text-secondary hover:text-text-primary transition-colors cursor-pointer"><ChevronLeft className="h-4 w-4" /></button>
            <span className="text-sm font-bold text-text-primary min-w-[140px] text-center">{MONTH_NAMES[month]} {year}</span>
            <button onClick={() => setRefDate(new Date(year, month + 1, 1))} className="p-1.5 hover:bg-secondary-bg rounded-lg text-text-secondary hover:text-text-primary transition-colors cursor-pointer"><ChevronRight className="h-4 w-4" /></button>
            <button onClick={() => setRefDate(new Date(today.getFullYear(), today.getMonth(), 1))} className="text-[10px] font-bold text-primary-accent px-2 py-1 border border-primary-accent/30 rounded-lg hover:bg-primary-accent/10 cursor-pointer">Today</button>
          </div>
        </div>

        {/* Day Headers */}
        <div className="grid grid-cols-7 text-center">
          {DAY_NAMES.map(d => (
            <div key={d} className="text-[10px] font-bold text-text-secondary py-1">{d}</div>
          ))}
        </div>

        {/* Cells */}
        <div className="grid grid-cols-7 gap-px bg-border-custom rounded-xl overflow-hidden border border-border-custom">
          {cells.map((day, i) => {
            const dateStr = day ? `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}` : '';
            const dayApts = day ? (byDate[dateStr] || []) : [];
            const isToday = dateStr === todayStr();
            const isPast = day ? dateStr < todayStr() : false;

            return (
              <div key={i} onClick={() => day && onDayClick(dateStr)}
                className={`bg-card-bg min-h-[80px] p-1.5 transition-colors ${day ? 'hover:bg-secondary-bg/60 cursor-pointer' : 'opacity-30'} ${isToday ? 'ring-1 ring-inset ring-primary-accent' : ''}`}>
                {day && (
                  <>
                    <span className={`text-xs font-bold block mb-1 ${isToday ? 'text-primary-accent' : isPast ? 'text-text-secondary' : 'text-text-primary'}`}>{day}</span>
                    <div className="space-y-0.5">
                      {dayApts.slice(0, 3).map(a => (
                        <button key={a.id} onClick={e => { e.stopPropagation(); onAppointmentClick(a.id); }}
                          className={`w-full text-left text-[8px] font-bold px-1 py-0.5 rounded truncate cursor-pointer hover:opacity-90 transition-opacity
                            ${getAptStatus(a) === 'completed' ? 'bg-success/20 text-success' :
                              getAptStatus(a) === 'cancelled' ? 'bg-danger/20 text-danger' :
                              getAptStatus(a) === 'overdue' ? 'bg-red-900/40 text-red-400' :
                              getAptStatus(a) === 'rescheduled' ? 'bg-orange-500/20 text-orange-400' :
                              'bg-blue-500/20 text-blue-400'}`}>
                          {a.time} {a.client_name.split(' ')[0]}
                        </button>
                      ))}
                      {dayApts.length > 3 && (
                        <p className="text-[8px] text-text-secondary pl-1">+{dayApts.length - 3} more</p>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  /* WEEK VIEW */
  if (view === 'week') {
    const startOfWeek = new Date(refDate);
    startOfWeek.setDate(refDate.getDate() - refDate.getDay());
    const weekDays = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(startOfWeek);
      d.setDate(d.getDate() + i);
      return d;
    });
    const weekStart = localDateStr(weekDays[0]);
    const weekEnd = localDateStr(weekDays[6]);

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1 bg-secondary-bg border border-border-custom rounded-xl p-0.5">
            {(['month', 'week', 'day'] as const).map(v => (
              <button key={v} onClick={() => setView(v)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer capitalize ${view === v ? 'bg-primary-accent text-white' : 'text-text-secondary hover:text-text-primary'}`}>
                {v}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => { const d = new Date(refDate); d.setDate(d.getDate() - 7); setRefDate(d); }} className="p-1.5 hover:bg-secondary-bg rounded-lg text-text-secondary hover:text-text-primary transition-colors cursor-pointer"><ChevronLeft className="h-4 w-4" /></button>
            <span className="text-sm font-bold text-text-primary min-w-[200px] text-center">{formatShortDate(weekStart)} – {formatShortDate(weekEnd)}</span>
            <button onClick={() => { const d = new Date(refDate); d.setDate(d.getDate() + 7); setRefDate(d); }} className="p-1.5 hover:bg-secondary-bg rounded-lg text-text-secondary hover:text-text-primary transition-colors cursor-pointer"><ChevronRight className="h-4 w-4" /></button>
            <button onClick={() => setRefDate(new Date())} className="text-[10px] font-bold text-primary-accent px-2 py-1 border border-primary-accent/30 rounded-lg hover:bg-primary-accent/10 cursor-pointer">Today</button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-px bg-border-custom rounded-xl overflow-hidden border border-border-custom">
          {weekDays.map(d => {
            const ds = localDateStr(d);
            const isToday = ds === todayStr();
            const dayApts = byDate[ds] || [];
            return (
              <div key={ds} onClick={() => onDayClick(ds)} className={`bg-card-bg min-h-[120px] p-1.5 cursor-pointer hover:bg-secondary-bg/60 transition-colors ${isToday ? 'ring-1 ring-inset ring-primary-accent' : ''}`}>
                <div className="mb-2 text-center">
                  <p className="text-[10px] text-text-secondary">{DAY_NAMES[d.getDay()]}</p>
                  <p className={`text-sm font-bold ${isToday ? 'text-primary-accent' : d < new Date(todayStr()) ? 'text-text-secondary' : 'text-text-primary'}`}>{d.getDate()}</p>
                </div>
                <div className="space-y-1">
                  {dayApts.map(a => (
                    <button key={a.id} onClick={e => { e.stopPropagation(); onAppointmentClick(a.id); }}
                      className={`w-full text-left text-[9px] font-bold px-1.5 py-1 rounded truncate cursor-pointer
                        ${getAptStatus(a) === 'completed' ? 'bg-success/20 text-success' :
                          getAptStatus(a) === 'cancelled' ? 'bg-danger/20 text-danger' :
                          getAptStatus(a) === 'overdue' ? 'bg-red-900/40 text-red-400' :
                          getAptStatus(a) === 'rescheduled' ? 'bg-orange-500/20 text-orange-400' :
                          'bg-blue-500/20 text-blue-400'}`}>
                      {a.time} {a.client_name.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  /* DAY VIEW */
  const dayStr = localDateStr(refDate);
  const dayApts = (byDate[dayStr] || []).sort((a, b) => a.time.localeCompare(b.time));
  const hours = Array.from({ length: 14 }, (_, i) => i + 7); // 7am–8pm

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1 bg-secondary-bg border border-border-custom rounded-xl p-0.5">
          {(['month', 'week', 'day'] as const).map(v => (
            <button key={v} onClick={() => setView(v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer capitalize ${view === v ? 'bg-primary-accent text-white' : 'text-text-secondary hover:text-text-primary'}`}>
              {v}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => { const d = new Date(refDate); d.setDate(d.getDate() - 1); setRefDate(d); }} className="p-1.5 hover:bg-secondary-bg rounded-lg text-text-secondary hover:text-text-primary transition-colors cursor-pointer"><ChevronLeft className="h-4 w-4" /></button>
          <span className="text-sm font-bold text-text-primary min-w-[160px] text-center">{formatShortDate(dayStr)}</span>
          <button onClick={() => { const d = new Date(refDate); d.setDate(d.getDate() + 1); setRefDate(d); }} className="p-1.5 hover:bg-secondary-bg rounded-lg text-text-secondary hover:text-text-primary transition-colors cursor-pointer"><ChevronRight className="h-4 w-4" /></button>
          <button onClick={() => setRefDate(new Date())} className="text-[10px] font-bold text-primary-accent px-2 py-1 border border-primary-accent/30 rounded-lg hover:bg-primary-accent/10 cursor-pointer">Today</button>
        </div>
      </div>
      <div className="border border-border-custom rounded-xl overflow-hidden">
        {hours.map(h => {
          const hStr = String(h).padStart(2, '0') + ':';
          const hApts = dayApts.filter(a => a.time.startsWith(hStr));
          return (
            <div key={h} className={`flex border-b border-border-custom last:border-0 min-h-[52px] hover:bg-secondary-bg/30 transition-colors ${hApts.length > 0 ? 'bg-primary-accent/3' : 'bg-card-bg'}`}>
              <div className="w-16 shrink-0 text-[10px] text-text-secondary font-semibold py-3 px-3 border-r border-border-custom">
                {h}:{String(0).padStart(2, '0')}
              </div>
              <div className="flex-1 p-1.5 flex flex-col gap-1">
                {hApts.map(a => (
                  <button key={a.id} onClick={() => onAppointmentClick(a.id)}
                    className={`text-left px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer hover:opacity-90 transition-opacity
                      ${getAptStatus(a) === 'completed' ? 'bg-success/20 text-success' :
                        getAptStatus(a) === 'cancelled' ? 'bg-danger/20 text-danger' :
                        getAptStatus(a) === 'overdue' ? 'bg-red-900/40 text-red-400' :
                        getAptStatus(a) === 'rescheduled' ? 'bg-orange-500/20 text-orange-400' :
                        'bg-blue-500/20 text-blue-400'}`}>
                    {a.time} · {a.client_name} · {a.appointment_type}
                  </button>
                ))}
                {hApts.length === 0 && (
                  <button onClick={() => onDayClick(`${dayStr}T${String(h).padStart(2, '0')}:00`)} className="w-full text-[10px] text-transparent hover:text-text-secondary py-1 cursor-pointer transition-colors">+ Schedule here</button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// --- Main Appointments Component ---
export const Appointments: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] = useState<'calendar' | 'list'>(
    (localStorage.getItem('appointments_view') as 'calendar' | 'list') || 'list'
  );

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>(searchParams.get('filter') === 'today' ? '' : '');
  const [filterType, setFilterType] = useState<string>('');
  const [filterDate, setFilterDate] = useState<string>(searchParams.get('filter') || 'all');
  const [sortBy, setSortBy] = useState<string>('upcoming_first');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<10 | 25 | 50>(10);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [aptToDelete, setAptToDelete] = useState<Appointment | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Debounce search
  useEffect(() => {
    const h = setTimeout(() => { setDebouncedSearch(search); setPage(1); }, 300);
    return () => clearTimeout(h);
  }, [search]);

  const handleToggleView = (v: 'calendar' | 'list') => {
    setViewMode(v);
    localStorage.setItem('appointments_view', v);
  };

  const hasActiveFilters = !!(filterStatus || filterType || (filterDate && filterDate !== 'all'));

  // Fetch all (for calendar) and paginated (for list)
  const { data: allData } = useQuery({
    queryKey: ['appointments-all'],
    queryFn: () => appointmentService.list({}, 'upcoming_first', 1, 1000),
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['appointments-list', debouncedSearch, filterStatus, filterType, filterDate, sortBy, page, pageSize],
    queryFn: () => appointmentService.list(
      { search: debouncedSearch, status: filterStatus as any, appointment_type: filterType as any, dateRange: filterDate as any },
      sortBy as any, page, pageSize
    ),
  });

  const allAppointments = allData?.appointments || [];
  const appointments = data?.appointments || [];
  const totalCount = data?.totalCount || 0;
  const totalPages = Math.ceil(totalCount / pageSize);

  const handleDeleteConfirm = async () => {
    if (!aptToDelete) return;
    setIsDeleting(true);
    try {
      await appointmentService.delete(aptToDelete.id);
      toast.success('Appointment deleted');
      queryClient.invalidateQueries({ queryKey: ['appointments-list'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-all'] });
    } catch { toast.error('Failed to delete'); }
    finally { setIsDeleting(false); setAptToDelete(null); }
  };

  const handleQuickAction = async (id: string, action: 'complete' | 'cancel') => {
    try {
      if (action === 'complete') { await appointmentService.complete(id); toast.success('Marked complete'); }
      else { await appointmentService.cancel(id); toast.success('Appointment cancelled'); }
      queryClient.invalidateQueries({ queryKey: ['appointments-list'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-all'] });
    } catch (e: any) { toast.error(e.message); }
    setActiveMenuId(null);
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12 relative">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border-custom pb-5">
        <div>
          <h1 className="text-2xl font-black text-text-primary tracking-tight">Appointments</h1>
          <p className="text-xs text-text-secondary mt-1">Schedule and manage customer appointments.</p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <Button variant="primary" size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => navigate('/appointments/add')}>Create Appointment</Button>
          <Button variant="secondary" size="sm" leftIcon={<Download className="h-4 w-4" />} onClick={() => appointmentService.exportCSV(appointments)}>Export CSV</Button>
          <Button variant="ghost" size="sm" className="p-2 h-9 w-9" onClick={() => refetch()} title="Refresh"><RefreshCw className="h-4 w-4" /></Button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary pointer-events-none" />
            <input type="text" placeholder="Search client, vehicle, type, notes…" value={search} onChange={e => setSearch(e.target.value)}
              className="w-full h-11 pl-10 pr-4 bg-secondary-bg border border-border-custom rounded-xl text-sm text-text-primary placeholder:text-text-secondary outline-none focus:border-primary-accent focus:ring-1 focus:ring-primary-accent transition-all" />
            {search && <button onClick={() => setSearch('')} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary cursor-pointer"><X className="h-4 w-4" /></button>}
          </div>
          <Button variant="secondary" onClick={() => setFilterDrawerOpen(true)} leftIcon={<SlidersHorizontal className="h-4 w-4" />} className="h-11 shrink-0">
            Filters
            {hasActiveFilters && <span className="h-2 w-2 rounded-full bg-primary-accent ml-1" />}
          </Button>
        </div>

        <div className="flex items-center gap-3 justify-end shrink-0">
          <select value={sortBy} onChange={e => setSortBy(e.target.value)}
            className="h-11 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs px-3 text-text-secondary font-semibold transition-all outline-none cursor-pointer">
            <option value="upcoming_first">Upcoming First</option>
            <option value="past_first">Past First</option>
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="client_asc">Client A–Z</option>
            <option value="vehicle_asc">Vehicle A–Z</option>
            <option value="status">By Status</option>
          </select>
          <div className="flex bg-secondary-bg border border-border-custom p-0.5 rounded-xl">
            <button onClick={() => handleToggleView('calendar')} className={`p-2 rounded-lg transition-all cursor-pointer ${viewMode === 'calendar' ? 'bg-primary-accent text-white shadow' : 'text-text-secondary hover:text-text-primary'}`} title="Calendar View"><Calendar className="h-4 w-4" /></button>
            <button onClick={() => handleToggleView('list')} className={`p-2 rounded-lg transition-all cursor-pointer ${viewMode === 'list' ? 'bg-primary-accent text-white shadow' : 'text-text-secondary hover:text-text-primary'}`} title="List View"><List className="h-4 w-4" /></button>
          </div>
        </div>
      </div>

      {/* Filter Drawer */}
      {filterDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setFilterDrawerOpen(false)} />
          <div className="relative w-72 max-w-full h-full bg-secondary-bg border-l border-border-custom p-6 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-border-custom pb-4">
                <h3 className="text-sm font-bold text-text-primary uppercase tracking-wider">Filters</h3>
                <button onClick={() => setFilterDrawerOpen(false)} className="text-text-secondary hover:text-text-primary cursor-pointer"><X className="h-4 w-4" /></button>
              </div>

              {/* Date Range */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-text-secondary uppercase tracking-widest block">Date Range</label>
                {[['all','All Time'], ['today','Today'], ['tomorrow','Tomorrow'], ['this_week','This Week'], ['this_month','This Month']].map(([v, l]) => (
                  <label key={v} className="flex items-center gap-2.5 cursor-pointer">
                    <input type="radio" name="dateRange" value={v} checked={filterDate === v} onChange={() => setFilterDate(v)} className="accent-purple-500 cursor-pointer" />
                    <span className="text-xs font-semibold text-text-primary">{l}</span>
                  </label>
                ))}
              </div>

              {/* Status */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-text-secondary uppercase tracking-widest block">Status</label>
                <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
                  className="w-full h-10 bg-primary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs px-3 text-text-primary outline-none cursor-pointer">
                  <option value="">All Statuses</option>
                  {APPOINTMENT_STATUSES.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
                </select>
              </div>

              {/* Type */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-text-secondary uppercase tracking-widest block">Appointment Type</label>
                <select value={filterType} onChange={e => setFilterType(e.target.value)}
                  className="w-full h-10 bg-primary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs px-3 text-text-primary outline-none cursor-pointer">
                  <option value="">All Types</option>
                  {APPOINTMENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>
            <div className="border-t border-border-custom pt-4 mt-6 grid grid-cols-2 gap-3">
              <Button variant="ghost" size="sm" onClick={() => { setFilterStatus(''); setFilterType(''); setFilterDate('all'); setFilterDrawerOpen(false); }}>Clear</Button>
              <Button variant="primary" size="sm" onClick={() => setFilterDrawerOpen(false)}>Apply</Button>
            </div>
          </div>
        </div>
      )}

      {/* Calendar View */}
      {viewMode === 'calendar' && (
        <Card className="bg-card-bg border-border-custom">
          <CardContent className="p-5">
            <MiniCalendar
              appointments={allAppointments}
              onDayClick={dateStr => navigate(`/appointments/add?date=${dateStr.split('T')[0]}`)}
              onAppointmentClick={id => navigate(`/appointments/view/${id}`)}
            />
          </CardContent>
        </Card>
      )}

      {/* Status Legend */}
      <div className="flex flex-wrap gap-3 text-[10px]">
        {[['scheduled','bg-blue-400','Scheduled'],['completed','bg-green-400','Completed'],['cancelled','bg-red-400','Cancelled'],['rescheduled','bg-orange-400','Rescheduled'],['overdue','bg-red-600','Overdue']].map(([k, c, l]) => (
          <div key={k} className="flex items-center gap-1.5 font-semibold text-text-secondary">
            <span className={`h-2 w-2 rounded-full ${c}`} />{l}
          </div>
        ))}
      </div>

      {/* List View */}
      {isLoading ? (
        <div className="space-y-3 animate-pulse">{[...Array(5)].map((_, i) => <div key={i} className="h-16 bg-card-bg border border-border-custom rounded-xl" />)}</div>
      ) : isError ? (
        <div className="h-[40vh] flex flex-col items-center justify-center bg-card-bg/20 border-dashed border-2 border-border-custom rounded-2xl">
          <p className="text-sm text-text-secondary">Failed to load appointments.</p>
          <Button variant="secondary" size="sm" onClick={() => refetch()} className="mt-4">Retry</Button>
        </div>
      ) : appointments.length === 0 ? (
        <div className="h-[40vh] flex flex-col items-center justify-center text-center p-8 bg-card-bg/20 border-dashed border-2 border-border-custom rounded-2xl">
          <div className="h-14 w-14 bg-primary-accent/10 text-primary-accent rounded-2xl flex items-center justify-center mb-4"><Calendar className="h-7 w-7" /></div>
          <h3 className="text-base font-bold text-text-primary">No Appointments Found</h3>
          <p className="text-xs text-text-secondary max-w-sm mt-1.5 leading-relaxed">{search || hasActiveFilters ? 'Try clearing your search or filters.' : 'No appointments scheduled yet.'}</p>
          {!search && !hasActiveFilters && (
            <Button variant="primary" size="sm" className="mt-5" leftIcon={<Plus className="h-4 w-4" />} onClick={() => navigate('/appointments/add')}>Schedule First Appointment</Button>
          )}
        </div>
      ) : (
        <>
          {/* Table — Desktop */}
          <div className="hidden md:block border border-border-custom bg-card-bg rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto max-h-[65vh] scrollbar-thin">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-[color:var(--card)] border-b border-border-custom text-text-secondary uppercase text-[10px] font-black z-10">
                  <tr>
                    <th className="py-4 px-4">Type</th>
                    <th className="py-4 px-4">Client</th>
                    <th className="py-4 px-4">Vehicle</th>
                    <th className="py-4 px-4">Date & Time</th>
                    <th className="py-4 px-4 text-center">Status</th>
                    <th className="py-4 px-4">Staff</th>
                    <th className="py-4 px-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-custom">
                  {appointments.map(apt => {
                    const isOverdue = appointmentService.isOverdue(apt);
                    const displayStatus = isOverdue ? 'overdue' : apt.status;
                    const canAct = apt.status === 'scheduled' || apt.status === 'rescheduled';
                    const isMenuOpen = activeMenuId === apt.id;

                    return (
                      <tr key={apt.id} className={`hover:bg-secondary-bg/50 transition-colors ${isOverdue ? 'bg-red-900/5' : ''}`}>
                        <td className="py-3 px-4">
                          <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full border ${getTypeStyle(apt.appointment_type)}`}>{apt.appointment_type}</span>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-bold text-text-primary">{apt.client_name}</p>
                          {apt.client_phone && <p className="text-[10px] text-text-secondary flex items-center gap-1"><Phone className="h-2.5 w-2.5" />{apt.client_phone}</p>}
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-text-secondary truncate max-w-[140px]">{apt.car_name || '—'}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-text-primary">{formatShortDate(apt.date)}</p>
                          <p className="text-[10px] text-text-secondary flex items-center gap-1"><Clock className="h-2.5 w-2.5" />{apt.time} {apt.estimated_duration ? `· ${apt.estimated_duration}min` : ''}</p>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full border ${getStatusStyle(displayStatus)}`}>
                            {isOverdue ? 'Overdue' : apt.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-text-secondary">{apt.assigned_staff || '—'}</td>
                        <td className="py-3 px-4 text-center relative">
                          <div className="flex items-center justify-center gap-1">
                            <button onClick={() => navigate(`/appointments/view/${apt.id}`)} className="p-1 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-lg cursor-pointer" title="View"><Eye className="h-4 w-4" /></button>
                            <button onClick={() => navigate(`/appointments/edit/${apt.id}`)} className="p-1 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-lg cursor-pointer" title="Edit"><Edit className="h-4 w-4" /></button>
                            <div className="relative">
                              <button onClick={() => setActiveMenuId(isMenuOpen ? null : apt.id)} className="p-1 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-lg cursor-pointer"><MoreVertical className="h-4 w-4" /></button>
                              {isMenuOpen && (
                                <div className="absolute right-0 mt-1 w-44 bg-card-bg border border-border-custom rounded-xl shadow-lg z-20 py-1 animate-scale-in">
                                  {canAct && (
                                    <>
                                      <button onClick={() => handleQuickAction(apt.id, 'complete')} className="flex items-center gap-2 px-3 py-1.5 w-full hover:bg-success/10 text-[11px] font-semibold text-success"><CheckCircle2 className="h-3.5 w-3.5" />Mark Complete</button>
                                      <button onClick={() => { navigate(`/appointments/view/${apt.id}`); setActiveMenuId(null); }} className="flex items-center gap-2 px-3 py-1.5 w-full hover:bg-orange-500/10 text-[11px] font-semibold text-orange-400"><RotateCcw className="h-3.5 w-3.5" />Reschedule</button>
                                      <button onClick={() => handleQuickAction(apt.id, 'cancel')} className="flex items-center gap-2 px-3 py-1.5 w-full hover:bg-danger/10 text-[11px] font-semibold text-danger"><XCircle className="h-3.5 w-3.5" />Cancel</button>
                                      <div className="border-t border-border-custom my-1" />
                                    </>
                                  )}
                                  <button onClick={() => { setAptToDelete(apt); setActiveMenuId(null); }} className="flex items-center gap-2 px-3 py-1.5 w-full hover:bg-danger/10 text-[11px] font-semibold text-danger"><Trash2 className="h-3.5 w-3.5" />Delete</button>
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Cards — Mobile */}
          <div className="md:hidden grid grid-cols-1 gap-3">
            {appointments.map(apt => {
              const isOverdue = appointmentService.isOverdue(apt);
              const displayStatus = isOverdue ? 'overdue' : apt.status;
              return (
                <Card key={apt.id} className="bg-card-bg border-border-custom hover:border-primary-accent/30 transition-all">
                  <div className={`h-1 rounded-t-2xl ${apt.status === 'completed' ? 'bg-success' : apt.status === 'cancelled' ? 'bg-danger' : apt.status === 'rescheduled' ? 'bg-orange-500' : isOverdue ? 'bg-red-700' : 'bg-blue-500'}`} />
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full border ${getTypeStyle(apt.appointment_type)}`}>{apt.appointment_type}</span>
                        <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full border ${getStatusStyle(displayStatus)}`}>{isOverdue ? 'Overdue' : apt.status}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={() => navigate(`/appointments/view/${apt.id}`)} className="p-1.5 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-lg cursor-pointer"><Eye className="h-3.5 w-3.5" /></button>
                        <button onClick={() => navigate(`/appointments/edit/${apt.id}`)} className="p-1.5 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-lg cursor-pointer"><Edit className="h-3.5 w-3.5" /></button>
                        <button onClick={() => setAptToDelete(apt)} className="p-1.5 hover:bg-danger/10 text-text-secondary hover:text-danger rounded-lg cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </div>
                    <div className="space-y-1 text-xs">
                      <p className="font-bold text-text-primary flex items-center gap-1.5"><User className="h-3.5 w-3.5 text-primary-accent" />{apt.client_name}</p>
                      {apt.car_name && <p className="text-text-secondary flex items-center gap-1.5"><CarIcon className="h-3.5 w-3.5 text-primary-accent" />{apt.car_name}</p>}
                      <p className="font-semibold text-text-primary flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5 text-primary-accent" />{formatShortDate(apt.date)} at {apt.time}</p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* Pagination */}
      {!isLoading && !isError && totalCount > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <div className="flex items-center gap-3">
            <p className="text-xs text-text-secondary">Showing <span className="font-bold text-text-primary">{(page - 1) * pageSize + 1}–{Math.min(page * pageSize, totalCount)}</span> of <span className="font-bold text-text-primary">{totalCount}</span></p>
            <select value={pageSize} onChange={e => { setPageSize(Number(e.target.value) as any); setPage(1); }}
              className="h-8 bg-secondary-bg border border-border-custom rounded-lg text-xs px-2 text-text-secondary font-semibold outline-none cursor-pointer">
              <option value={10}>10 / page</option>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" className="h-8 px-3" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} leftIcon={<ChevronLeft className="h-4 w-4" />}>Prev</Button>
            <span className="text-xs font-bold text-text-primary px-2">{page} / {totalPages || 1}</span>
            <Button variant="secondary" size="sm" className="h-8 px-3" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} rightIcon={<ChevronRight className="h-4 w-4" />}>Next</Button>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      <ConfirmDialog
        isOpen={!!aptToDelete}
        title="Delete Appointment?"
        message={`Delete appointment for ${aptToDelete?.client_name || 'this client'}? This action uses soft delete.`}
        confirmText="Delete"
        variant="danger"
        isLoading={isDeleting}
        onConfirm={handleDeleteConfirm}
        onClose={() => setAptToDelete(null)}
      />
    </div>
  );
};

export default Appointments;
