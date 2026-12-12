import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Inbox,
  Search,
  SlidersHorizontal,
  RefreshCw,
  Download,
  Eye,
  CheckCircle2,
  AlertCircle,
  Phone,
  Mail,
  Car as CarIcon,
  Trash2,
  UserPlus,
  BookOpen
} from 'lucide-react';
import { enquiryService } from '../services/enquiryService';
import { carService } from '../services/carService';
import { Button } from '../components/ui/Button';
import { Card, CardContent } from '../components/ui/Card';
import type { EnquiryStatus } from '../types';

export const Enquiries: React.FC = () => {
  const navigate = useNavigate();

  // Filters State
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState<EnquiryStatus | ''>('');
  const [dateRange, setDateRange] = useState<'today' | 'this_week' | 'this_month' | 'all'>('all');
  const [vehicleId, setVehicleId] = useState<string>('');
  const [sortBy, setSortBy] = useState<any>('newest');
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [showFilters, setShowFilters] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Debounce search input
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1); // Reset page on search
    }, 300);
    return () => clearTimeout(handler);
  }, [search]);

  // Load vehicles for filter dropdown
  const { data: carsData } = useQuery({
    queryKey: ['filter-cars'],
    queryFn: () => carService.list({}, 'newest', 1, 200)
  });
  const carsList = carsData?.cars || [];

  // Query Enquiries
  const {
    data: listData,
    isLoading: isListLoading,
    isError: isListError,
    refetch: refetchList
  } = useQuery({
    queryKey: ['enquiries-list', debouncedSearch, status, dateRange, vehicleId, sortBy, page],
    queryFn: () =>
      enquiryService.list(
        { search: debouncedSearch, status, dateRange, vehicleId },
        sortBy,
        page,
        pageSize
      )
  });

  // Query Stats
  const {
    data: stats,
    refetch: refetchStats
  } = useQuery({
    queryKey: ['enquiries-stats'],
    queryFn: () => enquiryService.getDashboardStats()
  });

  const handleRefresh = () => {
    refetchList();
    refetchStats();
    toast.success('Enquiries refreshed!');
  };

  const handleResetFilters = () => {
    setSearch('');
    setStatus('');
    setDateRange('all');
    setVehicleId('');
    setSortBy('newest');
    setPage(1);
    toast.success('Filters reset');
  };

  const handleExportCSV = () => {
    if (listData?.enquiries) {
      enquiryService.exportCSV(listData.enquiries);
      toast.success('CSV export triggered');
    } else {
      toast.error('No data available to export');
    }
  };

  const handleQuickMarkRead = async (id: string, name: string) => {
    try {
      await enquiryService.updateStatus(id, 'read');
      toast.success(`Enquiry from ${name} marked as read`);
      refetchList();
      refetchStats();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update status');
    }
  };

  const handleQuickMarkResolved = async (id: string, name: string) => {
    try {
      await enquiryService.updateStatus(id, 'resolved');
      toast.success(`Enquiry from ${name} marked as resolved`);
      refetchList();
      refetchStats();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update status');
    }
  };

  const handleQuickConvert = async (id: string) => {
    try {
      const res = await enquiryService.convertToClient(id);
      if (res.alreadyExists) {
        toast.error('This customer already exists. Opening existing profile.');
        navigate(`/clients/view/${res.client.id}?warning=duplicate`);
      } else {
        toast.success(`Client profile created for ${res.client.first_name}!`);
        navigate(`/clients/view/${res.client.id}`);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to convert to client');
    }
  };

  const handleDeleteEnquiry = async () => {
    if (!deleteConfirmId) return;
    setIsDeleting(true);
    try {
      await enquiryService.delete(deleteConfirmId);
      toast.success('Enquiry deleted successfully');
      setDeleteConfirmId(null);
      refetchList();
      refetchStats();
    } catch {
      toast.error('Failed to delete enquiry');
    } finally {
      setIsDeleting(false);
    }
  };

  const totalPages = listData ? Math.ceil(listData.totalCount / pageSize) : 1;

  // Status Style Helper
  const getStatusBadge = (s: EnquiryStatus) => {
    const base = 'text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full border tracking-wide inline-flex items-center gap-1.5';
    switch (s) {
      case 'new':
        return <span className={`${base} bg-blue-500/10 text-blue-400 border-blue-500/20`}>● New</span>;
      case 'read':
        return <span className={`${base} bg-warning/10 text-warning border-warning/20`}>● Read</span>;
      case 'resolved':
        return <span className={`${base} bg-success/10 text-success border-success/20`}>✓ Resolved</span>;
      default:
        return <span className={`${base} bg-slate-500/10 text-text-secondary border-border-custom`}>{s}</span>;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-custom pb-5">
        <div>
          <h1 className="text-2xl font-black text-text-primary tracking-tight">Customer Enquiries</h1>
          <p className="text-xs text-text-secondary mt-0.5">Manage all inquiries received from the public website portal.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleRefresh}
            leftIcon={<RefreshCw className="h-4 w-4" />}
          >
            Refresh
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleExportCSV}
            leftIcon={<Download className="h-4 w-4" />}
          >
            Export CSV
          </Button>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <Card>
          <CardContent className="p-4 flex flex-col justify-between">
            <span className="text-[10px] font-bold text-text-secondary uppercase tracking-wider">Total Inbound</span>
            <span className="text-xl font-black text-text-primary mt-2">{stats?.total ?? 0}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex flex-col justify-between border-l-2 border-blue-500">
            <span className="text-[10px] font-bold text-blue-400 uppercase tracking-wider">New</span>
            <span className="text-xl font-black text-blue-400 mt-2">{stats?.newCount ?? 0}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex flex-col justify-between border-l-2 border-warning">
            <span className="text-[10px] font-bold text-warning uppercase tracking-wider">Read</span>
            <span className="text-xl font-black text-warning mt-2">{stats?.readCount ?? 0}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex flex-col justify-between border-l-2 border-success">
            <span className="text-[10px] font-bold text-success uppercase tracking-wider">Resolved</span>
            <span className="text-xl font-black text-success mt-2">{stats?.resolvedCount ?? 0}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex flex-col justify-between">
            <span className="text-[10px] font-bold text-text-secondary uppercase tracking-wider">Today</span>
            <span className="text-xl font-black text-text-primary mt-2">{stats?.todayCount ?? 0}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex flex-col justify-between">
            <span className="text-[10px] font-bold text-text-secondary uppercase tracking-wider">This Month</span>
            <span className="text-xl font-black text-text-primary mt-2">{stats?.monthCount ?? 0}</span>
          </CardContent>
        </Card>
      </div>

      {/* Action Toolbar */}
      <div className="flex flex-col gap-3.5 bg-card-bg border border-border-custom p-4 rounded-2xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Search bar */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-text-secondary" />
            <input
              type="text"
              placeholder="Search by name, phone, email, vehicle, message…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full h-11 pl-10 pr-4 bg-secondary-bg border border-border-custom rounded-xl text-sm text-text-primary placeholder:text-text-secondary outline-none focus:border-primary-accent transition-all"
            />
          </div>

          <div className="flex items-center gap-2 self-end md:self-auto">
            {/* Toggle filter options */}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowFilters(!showFilters)}
              leftIcon={<SlidersHorizontal className="h-4 w-4" />}
              className={showFilters ? 'bg-secondary-bg border-primary-accent/40' : ''}
            >
              Filters
            </Button>
            {/* Reset Filters */}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleResetFilters}
            >
              Reset
            </Button>
          </div>
        </div>

        {/* Hidden Filters Panel */}
        {showFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-3 border-t border-border-custom border-dashed animate-slide-down">
            {/* Status Filter */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-text-secondary uppercase tracking-wider">Status</label>
              <select
                value={status}
                onChange={e => { setStatus(e.target.value as any); setPage(1); }}
                className="w-full h-10 px-3 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs text-text-primary outline-none transition-all cursor-pointer"
              >
                <option value="">All Statuses</option>
                <option value="new">New</option>
                <option value="read">Read</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>

            {/* Date Range Filter */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-text-secondary uppercase tracking-wider">Date Submitted</label>
              <select
                value={dateRange}
                onChange={e => { setDateRange(e.target.value as any); setPage(1); }}
                className="w-full h-10 px-3 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs text-text-primary outline-none transition-all cursor-pointer"
              >
                <option value="all">All Dates</option>
                <option value="today">Today</option>
                <option value="this_week">This Week</option>
                <option value="this_month">This Month</option>
              </select>
            </div>

            {/* Vehicle Filter */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-text-secondary uppercase tracking-wider">Interested Vehicle</label>
              <select
                value={vehicleId}
                onChange={e => { setVehicleId(e.target.value); setPage(1); }}
                className="w-full h-10 px-3 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs text-text-primary outline-none transition-all cursor-pointer"
              >
                <option value="">All Vehicles</option>
                {carsList.map(c => (
                  <option key={c.id} value={c.id}>{c.brand} {c.model}</option>
                ))}
              </select>
            </div>

            {/* Sorting */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-text-secondary uppercase tracking-wider">Sort By</label>
              <select
                value={sortBy}
                onChange={e => { setSortBy(e.target.value as any); setPage(1); }}
                className="w-full h-10 px-3 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs text-text-primary outline-none transition-all cursor-pointer"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="name_asc">Name (A-Z)</option>
                <option value="vehicle_asc">Vehicle (A-Z)</option>
                <option value="status">Status</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Main List Table / Cards View */}
      {isListLoading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-16 bg-card-bg/40 border border-border-custom rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : isListError ? (
        <div className="h-64 border border-border-custom border-dashed rounded-2xl flex flex-col items-center justify-center text-center p-6 bg-card-bg/30">
          <AlertCircle className="h-8 w-8 text-danger mb-3" />
          <p className="text-sm font-bold text-text-primary">Unable to Load Enquiries</p>
          <p className="text-xs text-text-secondary mt-1 max-w-sm leading-relaxed">We encountered a connection issue while querying database tables. Please check your network parameters.</p>
          <Button variant="secondary" size="sm" onClick={handleRefresh} className="mt-4 flex items-center gap-2">
            <RefreshCw className="h-4 w-4" /> Retry Connection
          </Button>
        </div>
      ) : listData?.enquiries.length === 0 ? (
        <div className="h-72 border border-border-custom border-dashed rounded-2xl flex flex-col items-center justify-center text-center p-6 bg-card-bg/30">
          <div className="p-4 bg-primary-accent/10 text-primary-accent rounded-2xl mb-4">
            <Inbox className="h-8 w-8" />
          </div>
          <p className="text-sm font-black text-text-primary">No Enquiries Yet</p>
          <p className="text-xs text-text-secondary mt-1 max-w-xs leading-relaxed">Customer enquiries submitted from the public website portal will automatically appear here.</p>
        </div>
      ) : (
        <>
          {/* Table View (Desktop & Tablet) */}
          <div className="hidden md:block overflow-hidden bg-card-bg border border-border-custom rounded-2xl">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border-custom bg-secondary-bg/50 text-text-secondary font-bold select-none">
                    <th className="p-4">Customer</th>
                    <th className="p-4">Phone</th>
                    <th className="p-4">Email</th>
                    <th className="p-4">Interested Vehicle</th>
                    <th className="p-4">Message Preview</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Submitted Date</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-custom font-medium">
                  {listData?.enquiries.map((enq) => (
                    <tr
                      key={enq.id}
                      className={`hover:bg-secondary-bg/30 transition-colors ${enq.status === 'new' ? 'bg-primary-accent/[0.01] font-semibold' : ''}`}
                    >
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <div className="h-7 w-7 rounded-lg bg-secondary-bg border border-border-custom flex items-center justify-center text-text-primary font-bold text-[10px]">
                            {(enq.name || (enq as any).client_name || 'U')[0]}
                          </div>
                          <span className="text-text-primary text-[13px]">{enq.name || (enq as any).client_name || 'Unknown'}</span>
                        </div>
                      </td>
                      <td className="p-4 text-text-secondary font-mono">{enq.phone || (enq as any).client_phone || ''}</td>
                      <td className="p-4 text-text-secondary">{enq.email || (enq as any).client_email || ''}</td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          {enq.vehicle_thumbnail ? (
                            <img src={enq.vehicle_thumbnail} alt="" className="h-5 w-7 rounded object-cover border border-border-custom" />
                          ) : (
                            <CarIcon className="h-3.5 w-3.5 text-text-secondary opacity-60" />
                          )}
                          <span className="text-text-primary text-[12px] truncate max-w-[120px]">
                            {enq.vehicle_name || 'General Enquiry'}
                          </span>
                        </div>
                      </td>
                      <td className="p-4 text-text-secondary max-w-[200px] truncate leading-normal">
                        {enq.message}
                      </td>
                      <td className="p-4">{getStatusBadge(enq.status)}</td>
                      <td className="p-4 text-text-secondary font-mono">
                        {new Date(enq.created_at).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric'
                        })}
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => navigate(`/enquiries/${enq.id}`)}
                            title="View Details"
                            className="p-2 text-text-secondary hover:text-primary-accent hover:bg-secondary-bg rounded-lg transition-colors cursor-pointer"
                          >
                            <Eye className="h-4.5 w-4.5" />
                          </button>
                          {enq.status === 'new' && (
                            <button
                              onClick={() => handleQuickMarkRead(enq.id, enq.name)}
                              title="Mark Read"
                              className="p-2 text-text-secondary hover:text-warning hover:bg-secondary-bg rounded-lg transition-colors cursor-pointer"
                            >
                              <BookOpen className="h-4.5 w-4.5" />
                            </button>
                          )}
                          {enq.status !== 'resolved' && (
                            <>
                              <button
                                onClick={() => handleQuickMarkResolved(enq.id, enq.name)}
                                title="Mark Resolved"
                                className="p-2 text-text-secondary hover:text-success hover:bg-secondary-bg rounded-lg transition-colors cursor-pointer"
                              >
                                <CheckCircle2 className="h-4.5 w-4.5" />
                              </button>
                              <button
                                onClick={() => handleQuickConvert(enq.id)}
                                title="Convert to Client"
                                className="p-2 text-text-secondary hover:text-purple-400 hover:bg-secondary-bg rounded-lg transition-colors cursor-pointer"
                              >
                                <UserPlus className="h-4.5 w-4.5" />
                              </button>
                            </>
                          )}
                          <button
                            onClick={() => setDeleteConfirmId(enq.id)}
                            title="Delete Enquiry"
                            className="p-2 text-text-secondary hover:text-danger hover:bg-secondary-bg rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-4.5 w-4.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Card View (Mobile Screen Layout) */}
          <div className="grid grid-cols-1 gap-4 md:hidden">
            {listData?.enquiries.map((enq) => (
              <Card
                key={enq.id}
                className={`bg-card-bg border-border-custom relative ${enq.status === 'new' ? 'ring-1 ring-blue-500/20' : ''}`}
              >
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <div className="h-8 w-8 rounded-lg bg-secondary-bg border border-border-custom flex items-center justify-center text-text-primary font-bold text-xs">
                        {(enq.name || (enq as any).client_name || 'U')[0]}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-text-primary">{enq.name || (enq as any).client_name || 'Unknown'}</h4>
                        <span className="text-[10px] text-text-secondary font-mono">{new Date(enq.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                    {getStatusBadge(enq.status)}
                  </div>

                  <div className="space-y-1 text-xs">
                    <p className="text-text-secondary flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" /> {enq.phone || (enq as any).client_phone || ''}</p>
                    <p className="text-text-secondary flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" /> {enq.email || (enq as any).client_email || ''}</p>
                    <p className="text-text-primary flex items-center gap-1.5 font-semibold mt-1">
                      <CarIcon className="h-3.5 w-3.5 text-text-secondary" /> {enq.vehicle_name || 'General Inquiry'}
                    </p>
                  </div>

                  <p className="text-xs text-text-secondary bg-secondary-bg p-2.5 rounded-xl line-clamp-3">
                    {enq.message}
                  </p>

                  <div className="flex items-center justify-end gap-2 border-t border-border-custom pt-3 mt-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => navigate(`/enquiries/${enq.id}`)}
                      leftIcon={<Eye className="h-3.5 w-3.5" />}
                    >
                      View Details
                    </Button>

                    {enq.status !== 'resolved' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleQuickConvert(enq.id)}
                        leftIcon={<UserPlus className="h-3.5 w-3.5" />}
                        className="text-purple-400 hover:text-purple-300"
                      >
                        Convert
                      </Button>
                    )}

                    <button
                      onClick={() => setDeleteConfirmId(enq.id)}
                      className="p-2 text-text-secondary hover:text-danger hover:bg-secondary-bg rounded-lg cursor-pointer transition-colors"
                    >
                      <Trash2 className="h-4.5 w-4.5" />
                    </button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border-custom pt-4">
              <span className="text-xs text-text-secondary">
                Showing page <strong className="text-text-primary">{page}</strong> of <strong className="text-text-primary">{totalPages}</strong>
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page === 1}
                  onClick={() => setPage(p => Math.max(p - 1, 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page === totalPages}
                  onClick={() => setPage(p => Math.min(p + 1, totalPages))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Confirmation Soft Delete Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-sm bg-card-bg border border-border-custom rounded-2xl shadow-xl p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-danger/10 text-danger rounded-xl">
                <AlertCircle className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-text-primary">Delete Enquiry?</h3>
                <p className="text-xs text-text-secondary mt-0.5">This action uses soft deletion and is reversible.</p>
              </div>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">
              Are you sure you want to delete this enquiry? It will be removed from your active inbox.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDeleteConfirmId(null)}
                disabled={isDeleting}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={handleDeleteEnquiry}
                isLoading={isDeleting}
              >
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default Enquiries;
