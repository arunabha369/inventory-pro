import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Car,
  CheckCircle2,
  Clock,
  DollarSign,
  Users,
  Inbox,
  Calendar,
  CalendarCheck,
  Plus,
  ArrowUpRight,
  TrendingUp,
  RefreshCw,
  Eye,
  FileText,
  UserPlus,
  CalendarPlus,
  MessageSquare,
  Image as ImageIcon,
  Wallet,
  HandCoins,
  Boxes,
  AlertTriangle,
  BarChart3
} from 'lucide-react';
import { StatTile } from '../components/ui/kit';
import { MonthlyBars } from '../components/reports/ReportCharts';
import { reportService } from '../services/reportService';
import { inrShort } from '../utils/inventory';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { DonutChart, LineChart, BarChart } from '../components/dashboard/DashboardCharts';
import { dashboardService } from '../services/dashboardService';

export const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [trendDays, setTrendDays] = useState<7 | 30 | 90>(7);

  // Queries
  const { data: stats, isLoading: statsLoading, isError: statsError, refetch: refetchStats } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: dashboardService.getStats
  });

  const { data: report } = useQuery({
    queryKey: ['business-report', 6],
    queryFn: () => reportService.getBusinessReport(6)
  });

  const { data: trendData, isError: trendError, refetch: refetchTrend } = useQuery({
    queryKey: ['dashboard-trend-chart', trendDays],
    queryFn: () => dashboardService.getAppointmentsTrend(trendDays)
  });

  const { data: enquiriesData, isError: enquiriesError, refetch: refetchEnquiries } = useQuery({
    queryKey: ['dashboard-enquiries-chart'],
    queryFn: dashboardService.getEnquiriesComparison
  });

  const { data: activities, isError: activitiesError, refetch: refetchActivities } = useQuery({
    queryKey: ['dashboard-activities'],
    queryFn: dashboardService.getRecentActivities
  });

  const { data: latestEnquiries, isError: latestEnqsError, refetch: refetchLatestEnqs } = useQuery({
    queryKey: ['dashboard-latest-enquiries'],
    queryFn: dashboardService.getLatestEnquiries
  });

  const { data: todayAppointments, isError: todayAppsError, refetch: refetchTodayApps } = useQuery({
    queryKey: ['dashboard-today-appointments'],
    queryFn: dashboardService.getTodayAppointmentsList
  });

  const handleRetryAll = () => {
    refetchStats();
    refetchTrend();
    refetchEnquiries();
    refetchActivities();
    refetchLatestEnqs();
    refetchTodayApps();
  };

  // Check if any error occurred
  const hasErrors =
    statsError ||
    trendError ||
    enquiriesError ||
    activitiesError ||
    latestEnqsError ||
    todayAppsError;

  if (hasErrors) {
    return (
      <div className="h-[75vh] flex flex-col items-center justify-center text-center p-6 bg-card-bg/40 border border-border-custom rounded-2xl">
        <div className="h-12 w-12 bg-danger/10 text-danger rounded-xl flex items-center justify-center mb-4">
          <RefreshCw className="h-6 w-6" />
        </div>
        <h3 className="text-lg font-bold text-text-primary">The dashboard could not load</h3>
        <p className="text-sm text-text-secondary max-w-sm mt-2 leading-relaxed">
          Check your internet connection, then try again.
        </p>
        <Button variant="secondary" size="sm" onClick={handleRetryAll} className="mt-6 flex items-center gap-2">
          <RefreshCw className="h-4 w-4" /> Try again
        </Button>
      </div>
    );
  }

  // Activity icon helper
  const getActivityIcon = (type: string) => {
    const classStr = 'h-4 w-4 text-text-primary';
    switch (type) {
      case 'car':
        return <div className="p-2 bg-blue-500/15 text-blue-400 rounded-lg"><FileText className={classStr} /></div>;
      case 'client':
        return <div className="p-2 bg-green-500/15 text-green-400 rounded-lg"><UserPlus className={classStr} /></div>;
      case 'appointment':
        return <div className="p-2 bg-purple-500/15 text-purple-400 rounded-lg"><CalendarPlus className={classStr} /></div>;
      case 'enquiry':
        return <div className="p-2 bg-amber-500/15 text-amber-400 rounded-lg"><MessageSquare className={classStr} /></div>;
      case 'image':
        return <div className="p-2 bg-cyan-500/15 text-cyan-400 rounded-lg"><ImageIcon className={classStr} /></div>;
      default:
        return <div className="p-2 bg-slate-500/15 text-slate-400 rounded-lg"><FileText className={classStr} /></div>;
    }
  };

  const getStatusBadge = (status: string) => {
    const base = 'text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full select-none tracking-wide';
    switch (status) {
      case 'new':
        return <span className={`${base} bg-blue-500/10 text-blue-400 border border-blue-500/20`}>New</span>;
      case 'read':
      case 'contacted':
        return <span className={`${base} bg-warning/10 text-warning border border-warning/20`}>Read</span>;
      case 'resolved':
        return <span className={`${base} bg-success/10 text-success border border-success/20`}>Resolved</span>;
      default:
        return <span className={`${base} bg-slate-500/10 text-slate-400`}>{status}</span>;
    }
  };

  const greeting = () => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  };

  const miniTone: Record<'violet' | 'emerald' | 'amber' | 'sky' | 'rose', string> = {
    violet: 'bg-violet-500/12 text-violet-600 dark:text-violet-300',
    emerald: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-300',
    amber: 'bg-amber-500/14 text-amber-600 dark:text-amber-300',
    sky: 'bg-sky-500/12 text-sky-600 dark:text-sky-300',
    rose: 'bg-rose-500/12 text-rose-600 dark:text-rose-300'
  };

  const unitTotal = (stats?.availableCars || 0) + (stats?.reservedCars || 0) + (stats?.soldCars || 0) || 1;
  const unitStatus = [
    { name: 'Available', value: stats?.availableCars || 0, color: '#10b981' },
    { name: 'Reserved', value: stats?.reservedCars || 0, color: '#f59e0b' },
    { name: 'Sold', value: stats?.soldCars || 0, color: '#7c5cff' }
  ].map(d => ({ ...d, percentage: Math.round((d.value / unitTotal) * 100) }));

  // Mock skeleton layouts
  const cardSkeleton = (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
      {[...Array(8)].map((_, i) => (
        <div key={i} className="h-[108px] bg-card-bg/40 border border-border-custom rounded-2xl animate-pulse p-5 flex justify-between items-center">
          <div className="space-y-2 flex-1">
            <div className="h-3 bg-secondary-bg rounded w-2/3" />
            <div className="h-7 bg-secondary-bg rounded w-1/2" />
          </div>
          <div className="h-10 w-10 bg-secondary-bg rounded-xl" />
        </div>
      ))}
    </div>
  );

  const chartsSkeleton = (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      {[...Array(3)].map((_, i) => (
        <div key={i} className="h-[320px] bg-card-bg/40 border border-border-custom rounded-2xl animate-pulse p-6 flex flex-col justify-between">
          <div className="h-5 bg-secondary-bg rounded w-1/3" />
          <div className="h-[180px] bg-secondary-bg rounded-xl" />
          <div className="h-3 bg-secondary-bg rounded w-1/2" />
        </div>
      ))}
    </div>
  );

  const widgetsSkeleton = (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      {[...Array(3)].map((_, i) => (
        <div key={i} className="h-[380px] bg-card-bg/40 border border-border-custom rounded-2xl animate-pulse p-6 space-y-4">
          <div className="h-5 bg-secondary-bg rounded w-1/3" />
          <div className="space-y-3">
            {[...Array(4)].map((_, j) => (
              <div key={j} className="h-12 bg-secondary-bg rounded-xl" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-8 animate-fade-in">
      
      {/* Welcome and quick actions */}
      <section className="relative overflow-hidden rounded-3xl brand-gradient p-[1px] shadow-pop">
        <div className="relative overflow-hidden rounded-[23px] bg-card-bg px-6 py-6 sm:px-8">
          <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-primary-accent/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-28 right-40 h-56 w-56 rounded-full bg-pink-500/10 blur-3xl" />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="kpi-label text-primary-accent">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
              <h1 className="page-title mt-1.5">{greeting()}, welcome back</h1>
              <p className="mt-1.5 max-w-xl text-sm text-text-secondary">
                {report
                  ? <>You have <span className="font-semibold text-text-primary">{stats?.availableCars ?? 0} vehicles</span> ready to sell, <span className="font-semibold text-text-primary">{inrShort(report.totals.outstanding)}</span> still owed by customers and <span className="font-semibold text-text-primary">{(report.stock.lowVehicleModels + report.stock.lowParts)} low stock alerts</span>.</>
                  : 'Here is how the dealership is doing today.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => navigate('/cars/add')}>Add vehicle</Button>
              <Button variant="secondary" size="sm" leftIcon={<UserPlus className="h-4 w-4" />} onClick={() => navigate('/clients/add')}>Add client</Button>
              <Button variant="secondary" size="sm" leftIcon={<CalendarPlus className="h-4 w-4" />} onClick={() => navigate('/appointments/add')}>Book appointment</Button>
              <Button variant="ghost" size="sm" leftIcon={<BarChart3 className="h-4 w-4" />} onClick={() => navigate('/reports')}>Reports</Button>
            </div>
          </div>
        </div>
      </section>

      {/* Loading Skeletons */}
      {statsLoading ? (
        <>
          {cardSkeleton}
          {chartsSkeleton}
          {widgetsSkeleton}
        </>
      ) : (
        <>
          {/* Money and stock */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile label="Collected this month" value={report ? inrShort(report.totals.collectedThisMonth) : '—'} icon={<Wallet className="h-5 w-5" />} tone="emerald"
              hint={report ? `${inrShort(report.totals.invoicedThisMonth)} invoiced this month` : undefined} onClick={() => navigate('/accounts')} />
            <StatTile label="Still owed" value={report ? inrShort(report.totals.outstanding) : '—'} icon={<HandCoins className="h-5 w-5" />} tone="amber"
              hint={report ? `${inrShort(report.totals.overdue)} past due date` : undefined} onClick={() => navigate('/accounts')} />
            <StatTile label="Stock value" value={report ? inrShort(report.stock.vehicleValue + report.stock.partsValue) : '—'} icon={<Boxes className="h-5 w-5" />} tone="sky"
              hint={report ? `${report.stock.vehicleUnits} vehicles and ${report.stock.partSkus} parts` : undefined} onClick={() => navigate('/stock')} />
            <StatTile label="Low stock alerts" value={report ? report.stock.lowVehicleModels + report.stock.lowParts : '—'} icon={<AlertTriangle className="h-5 w-5" />}
              tone={report && report.stock.lowVehicleModels + report.stock.lowParts > 0 ? 'rose' : 'emerald'}
              hint={report ? `${report.stock.lowVehicleModels} vehicle models · ${report.stock.lowParts} parts` : undefined} onClick={() => navigate('/stock')} />
          </div>

          {/* Showroom today */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 2xl:grid-cols-8">
            {[
              { label: 'Vehicle models', value: stats?.totalCars, icon: <Car className="h-4 w-4" />, tone: 'violet' as const, to: '/cars' },
              { label: 'Units available', value: stats?.availableCars, icon: <CheckCircle2 className="h-4 w-4" />, tone: 'emerald' as const, to: '/stock' },
              { label: 'Units reserved', value: stats?.reservedCars, icon: <Clock className="h-4 w-4" />, tone: 'amber' as const, to: '/stock' },
              { label: 'Units sold', value: stats?.soldCars, icon: <DollarSign className="h-4 w-4" />, tone: 'sky' as const, to: '/stock' },
              { label: 'Clients', value: stats?.totalClients, icon: <Users className="h-4 w-4" />, tone: 'violet' as const, to: '/clients' },
              { label: 'New enquiries', value: stats?.newEnquiries, icon: <Inbox className="h-4 w-4" />, tone: 'rose' as const, to: '/enquiries' },
              { label: "Today's visits", value: stats?.todayAppointments, icon: <Calendar className="h-4 w-4" />, tone: 'sky' as const, to: '/appointments?filter=today' },
              { label: 'Visits completed', value: stats?.completedAppointments, icon: <CalendarCheck className="h-4 w-4" />, tone: 'emerald' as const, to: '/appointments?filter=completed' }
            ].map(t => (
              <button key={t.label} onClick={() => navigate(t.to)}
                className="surface group flex cursor-pointer items-center gap-3 p-3.5 text-left transition-all hover:-translate-y-0.5 hover:border-primary-accent/40 hover:shadow-pop">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${miniTone[t.tone]}`}>{t.icon}</span>
                <span className="min-w-0">
                  <span className="block font-display text-lg font-extrabold leading-tight text-text-primary">{t.value ?? 0}</span>
                  <span className="block truncate text-[11px] font-medium text-text-secondary">{t.label}</span>
                </span>
              </button>
            ))}
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader className="flex items-center justify-between">
                <div>
                  <CardTitle>Invoiced vs collected</CardTitle>
                  <p className="mt-0.5 text-xs text-text-secondary">Vehicle sales, last 6 months</p>
                </div>
                <Button variant="ghost" size="sm" rightIcon={<ArrowUpRight className="h-4 w-4" />} onClick={() => navigate('/reports')}>Full report</Button>
              </CardHeader>
              <CardContent>
                {report ? <MonthlyBars data={report.months.map(m => ({ label: m.label, a: m.invoiced, b: m.collected }))} aLabel="Invoiced" bLabel="Collected" />
                  : <div className="h-64 animate-pulse rounded-xl bg-secondary-bg" />}
              </CardContent>
            </Card>

            <Card className="flex flex-col">
              <CardHeader>
                <CardTitle>Units by status</CardTitle>
                <p className="mt-0.5 text-xs text-text-secondary">Every chassis in the system</p>
              </CardHeader>
              <CardContent className="flex flex-1 items-center justify-center">
                <DonutChart data={unitStatus} />
              </CardContent>
            </Card>

            <Card className="flex h-[340px] flex-col xl:col-span-2">
              <CardHeader className="flex items-center justify-between">
                <CardTitle>Appointment trend</CardTitle>
                <div className="flex items-center rounded-lg border border-border-custom bg-secondary-bg p-0.5">
                  {([7, 30, 90] as const).map(d => (
                    <button
                      key={d}
                      onClick={() => setTrendDays(d)}
                      className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-bold transition-all ${trendDays === d ? 'bg-card-bg text-text-primary shadow-card' : 'text-text-secondary hover:text-text-primary'}`}
                    >
                      {d}D
                    </button>
                  ))}
                </div>
              </CardHeader>
              <CardContent className="flex flex-1 items-center justify-center">
                {trendData && <LineChart data={trendData} />}
              </CardContent>
            </Card>

            <Card className="flex h-[340px] flex-col">
              <CardHeader className="flex items-center justify-between">
                <CardTitle>Monthly enquiries</CardTitle>
                {enquiriesData && (
                  <span className={`chip border-transparent ${enquiriesData.comparison.percentageChange.startsWith('-') ? 'bg-rose-500/10 text-rose-600 dark:text-rose-300' : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'}`}>
                    <TrendingUp className="h-3 w-3" /> {enquiriesData.comparison.percentageChange} vs last month
                  </span>
                )}
              </CardHeader>
              <CardContent className="flex flex-1 items-center justify-center">
                {enquiriesData && <BarChart data={enquiriesData.monthlyCounts} />}
              </CardContent>
            </Card>
          </div>

          {/* Widgets Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            
            {/* Widget 1: Upcoming Appointments */}
            <Card className="h-[380px] flex flex-col">
              <CardHeader className="h-14">
                <CardTitle >Upcoming Appointments</CardTitle>
              </CardHeader>
              <CardContent className="flex-1 overflow-y-auto p-4 divide-y divide-border-custom">
                {todayAppointments && todayAppointments.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-4">
                    <Calendar className="h-8 w-8 text-text-secondary mb-2 opacity-50" />
                    <p className="text-xs font-semibold text-text-secondary">No Appointments Scheduled Today</p>
                    <Button variant="outline" size="sm" onClick={() => navigate('/appointments?action=add')} className="mt-4 text-xs h-8">
                      Book Appointment
                    </Button>
                  </div>
                ) : (
                  todayAppointments?.map(app => (
                    <div
                      key={app.id}
                      onClick={() => navigate(`/appointments?id=${app.id}`)}
                      className="py-3 hover:bg-secondary-bg/70 px-3 rounded-xl transition-all duration-200 cursor-pointer flex items-center justify-between gap-4"
                    >
                      <div className="space-y-1 truncate">
                        <p className="text-xs font-bold text-text-primary truncate">{app.client_name}</p>
                        <p className="text-[10px] text-text-secondary truncate">{app.car_name}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-[10px] bg-primary-soft text-primary-accent px-2 py-1 rounded-lg font-mono font-bold">
                          {app.time}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* Widget 2: Latest Enquiries */}
            <Card className="h-[380px] flex flex-col">
              <CardHeader className="h-14">
                <CardTitle >Latest Enquiries</CardTitle>
              </CardHeader>
              <CardContent className="flex-1 overflow-y-auto p-4 divide-y divide-border-custom">
                {latestEnquiries && latestEnquiries.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-4">
                    <Inbox className="h-8 w-8 text-text-secondary mb-2 opacity-50" />
                    <p className="text-xs font-semibold text-text-secondary">No Enquiries Pending</p>
                  </div>
                ) : (
                  latestEnquiries?.map(enq => (
                    <div
                      key={enq.id}
                      className="py-3 flex items-center justify-between gap-4"
                    >
                      <div className="space-y-1 truncate flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-bold text-text-primary truncate">{enq.name}</p>
                          {getStatusBadge(enq.status)}
                        </div>
                        <p className="text-[10px] text-text-secondary truncate">{enq.vehicle_name || 'General Inquiry'}</p>
                      </div>
                      <div className="shrink-0">
                        <Button
                          variant="secondary"
                          size="sm"
                          className="h-8 px-3 rounded-lg text-xs"
                          leftIcon={<Eye className="h-3.5 w-3.5" />}
                          onClick={() => navigate(`/enquiries/${enq.id}`)}
                        >
                          View
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* Widget 3: Recent Activity Panel */}
            <Card className="h-[380px] flex flex-col">
              <CardHeader className="h-14">
                <CardTitle >Recent Activity</CardTitle>
              </CardHeader>
              <CardContent className="flex-1 overflow-y-auto p-4 space-y-3">
                {activities && activities.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-4">
                    <p className="text-xs font-semibold text-text-secondary">No logs available</p>
                  </div>
                ) : (
                  activities?.map(act => (
                    <div
                      key={act.id}
                      className="flex gap-3 text-xs leading-normal items-start"
                    >
                      {getActivityIcon(act.type)}
                      <div className="flex-1 min-w-0">
                        <p className="text-text-primary text-[11px] font-semibold">{act.message}</p>
                        <div className="flex items-center gap-1.5 text-[9px] text-text-secondary font-medium mt-0.5">
                          <span>by {act.user_name}</span>
                          <span>•</span>
                          <span>{new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

          </div>
        </>
      )}
    </div>
  );
};
export default Dashboard;
