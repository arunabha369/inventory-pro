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
  Image as ImageIcon
} from 'lucide-react';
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

  const { data: statusData, isError: statusError, refetch: refetchStatus } = useQuery({
    queryKey: ['dashboard-status-chart'],
    queryFn: dashboardService.getCarsByStatus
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
    refetchStatus();
    refetchTrend();
    refetchEnquiries();
    refetchActivities();
    refetchLatestEnqs();
    refetchTodayApps();
  };

  // Check if any error occurred
  const hasErrors =
    statsError ||
    statusError ||
    trendError ||
    enquiriesError ||
    activitiesError ||
    latestEnqsError ||
    todayAppsError;

  if (hasErrors) {
    return (
      <div className="h-[75vh] flex flex-col items-center justify-center text-center p-6 bg-card-bg/40 border border-border-custom rounded-2xl">
        <div className="h-12 w-12 bg-danger/10 text-danger rounded-xl flex items-center justify-center mb-4">
          <RefreshCw className="h-6 w-6 animate-spin-slow" />
        </div>
        <h3 className="text-lg font-bold text-text-primary">Dashboard Sync Failure</h3>
        <p className="text-sm text-text-secondary max-w-sm mt-2 leading-relaxed">
          We encountered a connection issue while fetching real-time database nodes. Please check your network environment.
        </p>
        <Button variant="secondary" size="sm" onClick={handleRetryAll} className="mt-6 flex items-center gap-2">
          <RefreshCw className="h-4 w-4" /> Retry Connection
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

  // Mock skeleton layouts
  const cardSkeleton = (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
      {[...Array(8)].map((_, i) => (
        <div key={i} className="h-[108px] bg-card-bg/40 border border-border-custom rounded-2xl animate-pulse p-5 flex justify-between items-center">
          <div className="space-y-2 flex-1">
            <div className="h-3 bg-slate-800 rounded w-2/3" />
            <div className="h-7 bg-slate-800 rounded w-1/2" />
          </div>
          <div className="h-10 w-10 bg-slate-800 rounded-xl" />
        </div>
      ))}
    </div>
  );

  const chartsSkeleton = (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      {[...Array(3)].map((_, i) => (
        <div key={i} className="h-[320px] bg-card-bg/40 border border-border-custom rounded-2xl animate-pulse p-6 flex flex-col justify-between">
          <div className="h-5 bg-slate-800 rounded w-1/3" />
          <div className="h-[180px] bg-slate-800/40 rounded-xl" />
          <div className="h-3 bg-slate-800 rounded w-1/2" />
        </div>
      ))}
    </div>
  );

  const widgetsSkeleton = (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      {[...Array(3)].map((_, i) => (
        <div key={i} className="h-[380px] bg-card-bg/40 border border-border-custom rounded-2xl animate-pulse p-6 space-y-4">
          <div className="h-5 bg-slate-800 rounded w-1/3" />
          <div className="space-y-3">
            {[...Array(4)].map((_, j) => (
              <div key={j} className="h-12 bg-slate-800/60 rounded-xl" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-8 animate-fade-in">
      
      {/* Header and Quick Actions Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-2xl font-black text-text-primary tracking-tight">OS Dashboard</h1>
          <p className="text-xs text-text-secondary mt-1">Real-time telemetry and management controls.</p>
        </div>

        {/* Quick Actions Panel */}
        <div className="flex items-center gap-3 overflow-x-auto pb-1 md:pb-0">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Plus className="h-4 w-4 text-primary-accent" />}
            onClick={() => navigate('/cars?action=add')}
            className="shrink-0"
          >
            Add Car
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Plus className="h-4 w-4 text-green-400" />}
            onClick={() => navigate('/clients/add')}
            className="shrink-0"
          >
            Add Client
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Plus className="h-4 w-4 text-purple-400" />}
            onClick={() => navigate('/appointments/add')}
            className="shrink-0"
          >
            Create Appointment
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/enquiries')}
            className="shrink-0 text-text-secondary hover:text-text-primary"
          >
            View Enquiries
          </Button>
        </div>
      </div>

      {/* Loading Skeletons */}
      {statsLoading ? (
        <>
          {cardSkeleton}
          {chartsSkeleton}
          {widgetsSkeleton}
        </>
      ) : (
        <>
          {/* Statistics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            
            <Card hoverEffect onClick={() => navigate('/cars')} className="group">
              <CardContent className="p-5 flex justify-between items-center h-full">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-text-secondary tracking-wider">Total Cars</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-black text-text-primary tracking-tight">{stats?.totalCars}</span>
                    <span className="text-[10px] text-green-500 font-semibold flex items-center bg-green-500/10 px-1 py-0.5 rounded">
                      <TrendingUp className="h-3 w-3 mr-0.5" /> +2
                    </span>
                  </div>
                </div>
                <div className="h-11 w-11 bg-slate-900 border border-border-custom group-hover:border-slate-500 text-text-secondary group-hover:text-text-primary rounded-xl flex items-center justify-center transition-all duration-300">
                  <Car className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card hoverEffect onClick={() => navigate('/cars?status=available')} className="group">
              <CardContent className="p-5 flex justify-between items-center h-full">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-text-secondary tracking-wider">Available Cars</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-black text-text-primary tracking-tight">{stats?.availableCars}</span>
                    <span className="text-[10px] text-text-secondary font-medium">Ready</span>
                  </div>
                </div>
                <div className="h-11 w-11 bg-slate-900 border border-border-custom group-hover:border-slate-500 text-text-secondary group-hover:text-text-primary rounded-xl flex items-center justify-center transition-all duration-300">
                  <CheckCircle2 className="h-5 w-5 text-blue-400" />
                </div>
              </CardContent>
            </Card>

            <Card hoverEffect onClick={() => navigate('/cars?status=reserved')} className="group">
              <CardContent className="p-5 flex justify-between items-center h-full">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-text-secondary tracking-wider">Reserved Cars</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-black text-text-primary tracking-tight">{stats?.reservedCars}</span>
                    <span className="text-[10px] text-text-secondary font-medium">Holds</span>
                  </div>
                </div>
                <div className="h-11 w-11 bg-slate-900 border border-border-custom group-hover:border-slate-500 text-text-secondary group-hover:text-text-primary rounded-xl flex items-center justify-center transition-all duration-300">
                  <Clock className="h-5 w-5 text-warning" />
                </div>
              </CardContent>
            </Card>

            <Card hoverEffect onClick={() => navigate('/cars?status=sold')} className="group">
              <CardContent className="p-5 flex justify-between items-center h-full">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-text-secondary tracking-wider">Sold Cars</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-black text-text-primary tracking-tight">{stats?.soldCars}</span>
                    <span className="text-[10px] text-text-secondary font-medium">Settled</span>
                  </div>
                </div>
                <div className="h-11 w-11 bg-slate-900 border border-border-custom group-hover:border-slate-500 text-text-secondary group-hover:text-text-primary rounded-xl flex items-center justify-center transition-all duration-300">
                  <DollarSign className="h-5 w-5 text-success" />
                </div>
              </CardContent>
            </Card>

            <Card hoverEffect onClick={() => navigate('/clients')} className="group">
              <CardContent className="p-5 flex justify-between items-center h-full">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-text-secondary tracking-wider">Total Clients</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-black text-text-primary tracking-tight">{stats?.totalClients}</span>
                    <span className="text-[10px] text-text-secondary font-medium">Registered</span>
                  </div>
                </div>
                <div className="h-11 w-11 bg-slate-900 border border-border-custom group-hover:border-slate-500 text-text-secondary group-hover:text-text-primary rounded-xl flex items-center justify-center transition-all duration-300">
                  <Users className="h-5 w-5 text-green-400" />
                </div>
              </CardContent>
            </Card>

            <Card hoverEffect onClick={() => navigate('/enquiries')} className="group">
              <CardContent className="p-5 flex justify-between items-center h-full">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-text-secondary tracking-wider">New Enquiries</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-black text-text-primary tracking-tight">{stats?.newEnquiries}</span>
                    <span className="text-[10px] text-blue-400 font-semibold bg-blue-500/10 px-1 py-0.5 rounded">Action required</span>
                  </div>
                </div>
                <div className="h-11 w-11 bg-slate-900 border border-border-custom group-hover:border-slate-500 text-text-secondary group-hover:text-text-primary rounded-xl flex items-center justify-center transition-all duration-300">
                  <Inbox className="h-5 w-5 text-blue-400" />
                </div>
              </CardContent>
            </Card>

            <Card hoverEffect onClick={() => navigate('/appointments?filter=today')} className="group">
              <CardContent className="p-5 flex justify-between items-center h-full">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-text-secondary tracking-wider">Today's Appointments</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-black text-text-primary tracking-tight">{stats?.todayAppointments}</span>
                    <span className="text-[10px] text-text-secondary font-medium">Scheduled</span>
                  </div>
                </div>
                <div className="h-11 w-11 bg-slate-900 border border-border-custom group-hover:border-slate-500 text-text-secondary group-hover:text-text-primary rounded-xl flex items-center justify-center transition-all duration-300">
                  <Calendar className="h-5 w-5 text-purple-400" />
                </div>
              </CardContent>
            </Card>

            <Card hoverEffect onClick={() => navigate('/appointments?filter=completed')} className="group">
              <CardContent className="p-5 flex justify-between items-center h-full">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-text-secondary tracking-wider">Completed Appts</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-black text-text-primary tracking-tight">{stats?.completedAppointments}</span>
                    <span className="text-[10px] text-green-500 font-medium">Done</span>
                  </div>
                </div>
                <div className="h-11 w-11 bg-slate-900 border border-border-custom group-hover:border-slate-500 text-text-secondary group-hover:text-text-primary rounded-xl flex items-center justify-center transition-all duration-300">
                  <CalendarCheck className="h-5 w-5 text-success" />
                </div>
              </CardContent>
            </Card>

          </div>

          {/* Charts Section */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            
            {/* Chart 1: Cars by Status Donut */}
            <Card className="flex flex-col h-[320px]">
              <CardHeader className="h-14">
                <CardTitle className="text-xs uppercase font-extrabold tracking-wider text-text-secondary">Cars by Status</CardTitle>
              </CardHeader>
              <CardContent className="flex-1 flex items-center justify-center">
                {statusData && <DonutChart data={statusData} />}
              </CardContent>
            </Card>

            {/* Chart 2: Appointment Trend Spline */}
            <Card className="flex flex-col h-[320px] xl:col-span-2">
              <CardHeader className="h-14 flex items-center justify-between">
                <CardTitle className="text-xs uppercase font-extrabold tracking-wider text-text-secondary flex items-center gap-1.5">
                  Appointment Trend
                </CardTitle>
                {/* Days Filter */}
                <div className="flex items-center bg-slate-900 border border-border-custom p-0.5 rounded-lg">
                  {([7, 30, 90] as const).map(d => (
                    <button
                      key={d}
                      onClick={() => setTrendDays(d)}
                      className={`px-2.5 py-1 text-[10px] font-bold rounded-md transition-all cursor-pointer ${trendDays === d ? 'bg-primary-accent text-white shadow-sm' : 'text-text-secondary hover:text-text-primary'}`}
                    >
                      {d}D
                    </button>
                  ))}
                </div>
              </CardHeader>
              <CardContent className="flex-1 flex items-center justify-center">
                {trendData && <LineChart data={trendData} />}
              </CardContent>
            </Card>

            {/* Chart 3: Monthly Enquiries Bar */}
            <Card className="flex flex-col h-[320px] xl:col-span-3">
              <CardHeader className="h-14 flex items-center justify-between">
                <CardTitle className="text-xs uppercase font-extrabold tracking-wider text-text-secondary">Monthly Enquiries</CardTitle>
                {enquiriesData && (
                  <div className="flex items-center gap-1 text-[10px] text-text-secondary font-bold">
                    vs last month:{' '}
                    <span className={`flex items-center font-black ${enquiriesData.comparison.percentageChange.startsWith('+') ? 'text-success' : 'text-danger'}`}>
                      {enquiriesData.comparison.percentageChange}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                )}
              </CardHeader>
              <CardContent className="flex-1 flex items-center justify-center">
                {enquiriesData && <BarChart data={enquiriesData.monthlyCounts} />}
              </CardContent>
            </Card>

          </div>

          {/* Widgets Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            
            {/* Widget 1: Upcoming Appointments */}
            <Card className="h-[380px] flex flex-col">
              <CardHeader className="h-14">
                <CardTitle className="text-xs uppercase font-extrabold tracking-wider text-text-secondary">Upcoming Appointments</CardTitle>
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
                      className="py-3 hover:bg-slate-800/40 px-3 rounded-xl transition-all duration-200 cursor-pointer flex items-center justify-between gap-4"
                    >
                      <div className="space-y-1 truncate">
                        <p className="text-xs font-bold text-text-primary truncate">{app.client_name}</p>
                        <p className="text-[10px] text-text-secondary truncate">{app.car_name}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-[10px] bg-slate-900 border border-border-custom px-2 py-1 rounded-lg text-text-primary font-mono font-bold">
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
                <CardTitle className="text-xs uppercase font-extrabold tracking-wider text-text-secondary">Latest Enquiries</CardTitle>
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
                <CardTitle className="text-xs uppercase font-extrabold tracking-wider text-text-secondary">Recent Activity</CardTitle>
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
