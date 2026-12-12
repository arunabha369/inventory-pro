import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Users,
  Plus,
  Search,
  SlidersHorizontal,
  RefreshCw,
  Download,
  LayoutGrid,
  Table as TableIcon,
  ChevronLeft,
  ChevronRight,
  Eye,
  Edit,
  Trash2,
  MoreVertical,
  X,
  Phone,
  Mail,
  MapPin,
  Clock
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { invalidateSalesAndStock } from '../utils/invalidateQueries';
import { clientService, type ClientFilters, type ClientSortOption } from '../services/clientService';
import { carService } from '../services/carService';
import type { Client, ClientStatus, Car } from '../types';

// --- Constants ---
const CLIENT_STATUSES: ClientStatus[] = [
  'Lead', 'Interested', 'Appointment Scheduled', 'Negotiation', 'Booked', 'Delivered', 'Inactive'
];

// --- Helpers ---
const getInitials = (first: string, last?: string) =>
  [(first?.[0] || ''), (last?.[0] || '')].join('').toUpperCase() || '??';

const getAvatarGradient = (name: string) => {
  const gradients = [
    'from-purple-500 to-blue-500',
    'from-pink-500 to-rose-500',
    'from-orange-500 to-amber-500',
    'from-teal-500 to-green-500',
    'from-blue-500 to-cyan-500',
    'from-violet-500 to-purple-500',
    'from-rose-500 to-pink-500',
    'from-amber-500 to-yellow-500',
  ];
  return gradients[name.charCodeAt(0) % gradients.length];
};

const getStatusStyle = (status: ClientStatus) => {
  switch (status) {
    case 'Lead': return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
    case 'Interested': return 'bg-purple-500/10 text-purple-400 border-purple-500/20';
    case 'Appointment Scheduled': return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20';
    case 'Negotiation': return 'bg-orange-500/10 text-orange-400 border-orange-500/20';
    case 'Booked': return 'bg-green-500/10 text-green-400 border-green-500/20';
    case 'Delivered': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
    case 'Inactive': return 'bg-slate-500/10 text-text-secondary border-border-custom';
    default: return 'bg-slate-500/10 text-text-secondary border-border-custom';
  }
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

// --- Component ---
export const Clients: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState<'table' | 'grid'>(
    (localStorage.getItem('clients_view_preference') as 'table' | 'grid') || 'table'
  );

  // Filters
  const [searchVal, setSearchVal] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState('');
  const [filterHasAppointments, setFilterHasAppointments] = useState(false);
  const [filterHasEnquiries, setFilterHasEnquiries] = useState(false);
  const [filterNoActivity, setFilterNoActivity] = useState(false);
  const [filterRecentlyAdded, setFilterRecentlyAdded] = useState(false);

  // Sort & Pagination
  const [sortBy, setSortBy] = useState<ClientSortOption>('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<10 | 25 | 50>(10);

  // Selection / Dialogs
  const [selectedRowIds, setSelectedRowIds] = useState<string[]>([]);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [clientToDelete, setClientToDelete] = useState<Client | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [bulkStatusTarget, setBulkStatusTarget] = useState<ClientStatus | ''>('');

  // Debounce search
  useEffect(() => {
    const h = setTimeout(() => {
      setDebouncedSearch(searchVal);
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(h);
  }, [searchVal]);

  const handleToggleView = (mode: 'table' | 'grid') => {
    setViewMode(mode);
    localStorage.setItem('clients_view_preference', mode);
  };

  const filters: ClientFilters = {
    search: debouncedSearch,
    status: selectedStatus || undefined,
    hasAppointments: filterHasAppointments || undefined,
    hasEnquiries: filterHasEnquiries || undefined,
    noActivity: filterNoActivity || undefined,
    recentlyAdded: filterRecentlyAdded || undefined,
  };

  const hasActiveFilters = !!(selectedStatus || filterHasAppointments || filterHasEnquiries || filterNoActivity || filterRecentlyAdded);

  // Queries
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['clients-list', filters, sortBy, currentPage, pageSize],
    queryFn: () => clientService.list(filters, sortBy, currentPage, pageSize),
  });

  const { data: allCars } = useQuery<Car[]>({
    queryKey: ['cars-all-for-clients'],
    queryFn: async () => {
      const { cars } = await carService.list({}, 'newest', 1, 200);
      return cars;
    },
  });

  const clients = data?.clients || [];
  const totalCount = data?.totalCount || 0;
  const totalPages = Math.ceil(totalCount / pageSize);

  // Selection
  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedRowIds(e.target.checked ? clients.map(c => c.id) : []);
  };
  const handleSelectRow = (id: string) => {
    setSelectedRowIds(prev =>
      prev.includes(id) ? prev.filter(r => r !== id) : [...prev, id]
    );
  };

  // Delete single
  const handleDeleteConfirm = async () => {
    if (!clientToDelete) return;
    setIsDeleting(true);
    try {
      await clientService.delete(clientToDelete.id);
      toast.success('Client archived');
      setClientToDelete(null);
      queryClient.invalidateQueries({ queryKey: ['clients-list'] });
    } catch (err: any) {
      toast.error(err?.message || 'Deletion failed');
    } finally {
      setIsDeleting(false);
    }
  };

  // Bulk delete
  const handleBulkDeleteConfirm = async () => {
    setIsBulkDeleting(true);
    try {
      await clientService.bulkDelete(selectedRowIds);
      toast.success(`${selectedRowIds.length} clients archived`);
      setSelectedRowIds([]);
      queryClient.invalidateQueries({ queryKey: ['clients-list'] });
    } catch (err: any) {
      toast.error(err?.message || 'Bulk deletion failed');
    } finally {
      setIsBulkDeleting(false);
      setIsBulkDeleteOpen(false);
    }
  };

  // Bulk status
  const handleBulkStatus = async () => {
    if (!bulkStatusTarget) return;
    try {
      const { updated, failed } = await clientService.bulkUpdateStatus(selectedRowIds, bulkStatusTarget);
      if (updated > 0) {
        toast.success(`Status updated for ${updated} client${updated !== 1 ? 's' : ''}`);
      }
      if (failed.length > 0) {
        toast.error(`${failed.length} not updated: ${failed[0].message}`, { duration: 8000 });
      }
      setSelectedRowIds(failed.map(f => f.id));
      setBulkStatusTarget('');
      invalidateSalesAndStock(queryClient);
    } catch {
      toast.error('Bulk status update failed');
    }
  };

  // CSV Export
  const exportToCSV = (items: Client[]) => {
    const headers = 'Name,Phone,Email,Status,City,State,Created At\n';
    const rows = items.map(c =>
      `"${c.first_name} ${c.last_name || ''}","${c.phone}","${c.email || ''}","${c.status}","${c.city || ''}","${c.state || ''}","${c.created_at}"`
    ).join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', `clients_export_${Date.now()}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast.success('CSV exported');
  };

  const handleResetFilters = () => {
    setSelectedStatus('');
    setFilterHasAppointments(false);
    setFilterHasEnquiries(false);
    setFilterNoActivity(false);
    setFilterRecentlyAdded(false);
    setSearchVal('');
    setCurrentPage(1);
    toast.success('Filters cleared');
  };

  // The vehicle a client bought comes first, then the ones they are interested in.
  const getCarNamesForClient = (client: Client): string[] => {
    if (!allCars) return [];
    const ids = [client.purchased_car_id, ...(client.interested_car_ids || [])].filter((id): id is string => !!id);
    if (!ids.length) return [];
    const names = ids
      .map(id => allCars.find(car => car.id === id))
      .filter((car): car is NonNullable<typeof car> => !!car)
      .map(car => `${car.brand} ${car.model}`);
    return Array.from(new Set(names));
  };

  return (
    <div className="space-y-6 animate-fade-in relative pb-12">

      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border-custom pb-5">
        <div>
          <h1 className="text-2xl font-black text-text-primary tracking-tight">Clients</h1>
          <p className="text-xs text-text-secondary mt-1">Manage every customer from one centralized location.</p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => navigate('/clients/add')}
          >
            Add Client
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={() => exportToCSV(clients)}
          >
            Export CSV
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="p-2 h-9 w-9"
            onClick={() => refetch()}
            title="Refresh"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Search + Filter */}
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary pointer-events-none" />
            <input
              type="text"
              placeholder="Search by name, phone, email, city…"
              value={searchVal}
              onChange={e => setSearchVal(e.target.value)}
              className="w-full h-11 pl-10 pr-4 bg-secondary-bg border border-border-custom rounded-xl text-sm text-text-primary placeholder:text-text-secondary outline-none focus:border-primary-accent focus:ring-1 focus:ring-primary-accent transition-all"
            />
            {searchVal && (
              <button onClick={() => setSearchVal('')} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <Button
            variant="secondary"
            onClick={() => setIsFilterDrawerOpen(true)}
            leftIcon={<SlidersHorizontal className="h-4 w-4" />}
            className="h-11 shrink-0"
          >
            Filters
            {hasActiveFilters && <span className="h-2 w-2 rounded-full bg-primary-accent ml-1 pulse-indicator" />}
          </Button>
        </div>

        {/* Sort + View Toggle */}
        <div className="flex items-center gap-3 justify-end shrink-0">
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as ClientSortOption)}
            className="h-11 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs px-3 text-text-secondary font-semibold transition-all outline-none cursor-pointer"
          >
            <option value="newest">Sort: Newest</option>
            <option value="oldest">Sort: Oldest</option>
            <option value="name_asc">Name: A–Z</option>
            <option value="name_desc">Name: Z–A</option>
            <option value="last_contact">Last Activity</option>
            <option value="most_appointments">Most Appointments</option>
          </select>

          <div className="flex bg-secondary-bg border border-border-custom p-0.5 rounded-xl">
            <button
              onClick={() => handleToggleView('table')}
              className={`p-2 rounded-lg transition-all cursor-pointer ${viewMode === 'table' ? 'bg-primary-accent text-white shadow' : 'text-text-secondary hover:text-text-primary'}`}
              title="Table View"
            >
              <TableIcon className="h-4 w-4" />
            </button>
            <button
              onClick={() => handleToggleView('grid')}
              className={`p-2 rounded-lg transition-all cursor-pointer ${viewMode === 'grid' ? 'bg-primary-accent text-white shadow' : 'text-text-secondary hover:text-text-primary'}`}
              title="Card View"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedRowIds.length > 0 && (
        <div className="bg-secondary-bg border border-border-custom rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 animate-scale-in">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-primary-accent pulse-indicator" />
            <span className="text-xs font-bold text-text-primary">{selectedRowIds.length} client{selectedRowIds.length !== 1 ? 's' : ''} selected</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* Bulk Status */}
            <div className="flex items-center gap-2 bg-primary-bg border border-border-custom p-1 rounded-xl">
              <select
                value={bulkStatusTarget}
                onChange={e => setBulkStatusTarget(e.target.value as ClientStatus | '')}
                className="bg-transparent text-[10px] font-bold text-text-secondary outline-none cursor-pointer px-1"
              >
                <option value="">Change Status…</option>
                {CLIENT_STATUSES.map(st => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
              {bulkStatusTarget && (
                <button
                  onClick={handleBulkStatus}
                  className="px-2 py-1 text-[10px] font-bold bg-primary-accent text-white rounded-lg cursor-pointer"
                >
                  Apply
                </button>
              )}
            </div>

            <Button variant="outline" size="sm" className="h-8 text-[10px]" leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={() => exportToCSV(clients.filter(c => selectedRowIds.includes(c.id)))}>
              Export
            </Button>
            <Button variant="danger" size="sm" className="h-8 text-[10px]" leftIcon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={() => setIsBulkDeleteOpen(true)}>
              Archive
            </Button>
            <button onClick={() => setSelectedRowIds([])} className="text-xs text-text-secondary hover:text-text-primary font-semibold pl-2 cursor-pointer">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Filter Drawer */}
      {isFilterDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setIsFilterDrawerOpen(false)} />
          <div className="relative w-80 max-w-full h-full bg-secondary-bg border-l border-border-custom p-6 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-border-custom pb-4">
                <h3 className="text-sm font-bold text-text-primary uppercase tracking-wider">Client Filters</h3>
                <button onClick={() => setIsFilterDrawerOpen(false)} className="text-text-secondary hover:text-text-primary cursor-pointer">
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>

              {/* Status */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-text-secondary uppercase tracking-widest block">CRM Status</label>
                <select
                  value={selectedStatus}
                  onChange={e => setSelectedStatus(e.target.value)}
                  className="w-full h-10 bg-primary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs px-3 text-text-primary outline-none cursor-pointer"
                >
                  <option value="">All Statuses</option>
                  {CLIENT_STATUSES.map(st => <option key={st} value={st}>{st}</option>)}
                </select>
              </div>

              {/* Activity Filters */}
              <div className="space-y-3">
                <label className="text-[10px] font-bold text-text-secondary uppercase tracking-widest block">Activity</label>
                {[
                  { label: 'Has Appointments', value: filterHasAppointments, setter: setFilterHasAppointments },
                  { label: 'Has Enquiries', value: filterHasEnquiries, setter: setFilterHasEnquiries },
                  { label: 'No Activity', value: filterNoActivity, setter: setFilterNoActivity },
                  { label: 'Recently Added (7 days)', value: filterRecentlyAdded, setter: setFilterRecentlyAdded },
                ].map(opt => (
                  <label key={opt.label} className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={opt.value}
                      onChange={e => opt.setter(e.target.checked)}
                      className="h-4 w-4 rounded accent-purple-500 cursor-pointer"
                    />
                    <span className="text-xs font-semibold text-text-primary">{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="border-t border-border-custom pt-4 mt-6 grid grid-cols-2 gap-3">
              <Button variant="ghost" size="sm" onClick={handleResetFilters}>Clear</Button>
              <Button variant="primary" size="sm" onClick={() => setIsFilterDrawerOpen(false)}>Apply</Button>
            </div>
          </div>
        </div>
      )}

      {/* Content */}
      {isLoading ? (
        viewMode === 'table' ? (
          <div className="border border-border-custom bg-card-bg rounded-2xl p-6 space-y-4 animate-pulse">
            <div className="h-6 bg-secondary-bg rounded w-1/4 mb-4" />
            {[...Array(6)].map((_, i) => <div key={i} className="h-14 bg-secondary-bg/50 rounded-xl" />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => <div key={i} className="h-52 bg-card-bg border border-border-custom rounded-2xl animate-pulse" />)}
          </div>
        )
      ) : isError ? (
        <div className="h-[50vh] flex flex-col items-center justify-center text-center p-6 bg-card-bg/40 border border-border-custom rounded-2xl">
          <p className="text-sm text-text-secondary">Failed to load clients.</p>
          <Button variant="secondary" size="sm" onClick={() => refetch()} className="mt-4">Retry</Button>
        </div>
      ) : clients.length === 0 ? (
        <div className="h-[50vh] flex flex-col items-center justify-center text-center p-8 bg-card-bg/20 border-dashed border-2 border-border-custom rounded-2xl">
          <div className="h-16 w-16 bg-primary-accent/10 text-primary-accent rounded-2xl flex items-center justify-center mb-4">
            <Users className="h-8 w-8" />
          </div>
          <h3 className="text-base font-bold text-text-primary">No Clients Found</h3>
          <p className="text-xs text-text-secondary max-w-sm mt-1.5 leading-relaxed">
            {debouncedSearch || hasActiveFilters
              ? 'No clients match your search or filters. Try clearing them.'
              : 'Start building your CRM by adding your first customer.'}
          </p>
          {!debouncedSearch && !hasActiveFilters && (
            <Button variant="primary" size="sm" onClick={() => navigate('/clients/add')} className="mt-6" leftIcon={<Plus className="h-4 w-4" />}>
              Add First Client
            </Button>
          )}
        </div>
      ) : (
        <>
          {/* Table View */}
          {viewMode === 'table' && (
            <div className="hidden lg:block border border-border-custom bg-card-bg rounded-2xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto max-h-[62vh] scrollbar-thin">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-[color:var(--card)] border-b border-border-custom text-text-secondary uppercase text-[10px] font-black z-10 select-none">
                    <tr>
                      <th className="py-4 px-4 w-12">
                        <input
                          type="checkbox"
                          checked={selectedRowIds.length === clients.length && clients.length > 0}
                          onChange={handleSelectAll}
                          className="h-4 w-4 rounded cursor-pointer accent-purple-500"
                        />
                      </th>
                      <th className="py-4 px-4">Client</th>
                      <th className="py-4 px-4">Phone</th>
                      <th className="py-4 px-4">Email</th>
                      <th className="py-4 px-4">Location</th>
                      <th className="py-4 px-4">Vehicles</th>
                      <th className="py-4 px-4 text-center">Status</th>
                      <th className="py-4 px-4">Added</th>
                      <th className="py-4 px-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-custom">
                    {clients.map(client => {
                      const isSelected = selectedRowIds.includes(client.id);
                      const isMenuOpen = activeMenuId === client.id;
                      const carNames = getCarNamesForClient(client);

                      return (
                        <tr
                          key={client.id}
                          className={`hover:bg-secondary-bg/50 transition-colors ${isSelected ? 'bg-primary-accent/5' : ''}`}
                        >
                          {/* Checkbox */}
                          <td className="py-3 px-4">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleSelectRow(client.id)}
                              className="h-4 w-4 rounded cursor-pointer accent-purple-500"
                            />
                          </td>

                          {/* Client Name + Avatar */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className={`h-8 w-8 rounded-lg bg-gradient-to-br ${getAvatarGradient(client.first_name)} flex items-center justify-center text-white text-[10px] font-black shrink-0`}>
                                {getInitials(client.first_name, client.last_name)}
                              </div>
                              <div>
                                <p className="font-bold text-text-primary text-xs">{client.first_name} {client.last_name || ''}</p>
                                {client.occupation && <p className="text-[10px] text-text-secondary truncate max-w-[120px]">{client.occupation}</p>}
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-4 font-medium text-text-primary">{client.phone}</td>
                          <td className="py-3 px-4 text-text-secondary truncate max-w-[140px]">{client.email || '—'}</td>
                          <td className="py-3 px-4 text-text-secondary truncate max-w-[120px]">
                            {[client.city, client.state].filter(Boolean).join(', ') || '—'}
                          </td>

                          {/* Vehicles */}
                          <td className="py-3 px-4">
                            {carNames.length > 0 ? (
                              <div className="flex flex-wrap gap-1 max-w-[160px]">
                                {carNames.slice(0, 2).map(name => (
                                  <span key={name} className="text-[9px] font-bold px-1.5 py-0.5 bg-primary-accent/10 text-primary-accent rounded-full border border-primary-accent/20 truncate max-w-[80px]">
                                    {name}
                                  </span>
                                ))}
                                {carNames.length > 2 && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 bg-secondary-bg text-text-secondary rounded-full border border-border-custom">
                                    +{carNames.length - 2}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-[10px] text-text-secondary">—</span>
                            )}
                          </td>

                          {/* Status */}
                          <td className="py-3 px-4 text-center">
                            <span className={`text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full border ${getStatusStyle(client.status)}`}>
                              {client.status}
                            </span>
                          </td>

                          <td className="py-3 px-4 text-text-secondary text-[10px]">{formatDate(client.created_at)}</td>

                          {/* Actions */}
                          <td className="py-3 px-4 text-center relative">
                            <div className="flex items-center justify-center gap-1">
                              <button onClick={() => navigate(`/clients/view/${client.id}`)} className="p-1 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-lg transition-colors cursor-pointer" title="View Profile">
                                <Eye className="h-4 w-4" />
                              </button>
                              <button onClick={() => navigate(`/clients/edit/${client.id}`)} className="p-1 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-lg transition-colors cursor-pointer" title="Edit">
                                <Edit className="h-4 w-4" />
                              </button>
                              <div className="relative">
                                <button
                                  onClick={() => setActiveMenuId(isMenuOpen ? null : client.id)}
                                  className="p-1 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-lg transition-colors cursor-pointer"
                                >
                                  <MoreVertical className="h-4 w-4" />
                                </button>
                                {isMenuOpen && (
                                  <div className="absolute right-0 mt-1 w-36 bg-card-bg border border-border-custom rounded-xl shadow-lg z-20 py-1 animate-scale-in">
                                    <button
                                      onClick={() => { setClientToDelete(client); setActiveMenuId(null); }}
                                      className="flex items-center gap-2 px-3 py-1.5 w-full hover:bg-danger/10 text-[11px] font-semibold text-danger"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" /> Archive Client
                                    </button>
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
          )}

          {/* Card Grid View & Mobile Fallback */}
          {(viewMode === 'grid' || viewMode === 'table') && (
            <div className={`${viewMode === 'grid' ? 'grid' : 'lg:hidden grid'} grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4`}>
              {clients.map(client => {
                const isSelected = selectedRowIds.includes(client.id);
                const carNames = getCarNamesForClient(client);
                return (
                  <Card
                    key={client.id}
                    className={`group relative flex flex-col hover:shadow-lg transition-all duration-300 bg-card-bg
                      ${isSelected ? 'border-primary-accent ring-1 ring-primary-accent' : 'border-border-custom hover:border-primary-accent/30'}`}
                  >
                    {/* Top Bar */}
                    <div className="h-1 bg-gradient-to-r from-primary-accent to-purple-500 rounded-t-2xl" />

                    <div className="p-4 flex-1 flex flex-col space-y-3">
                      {/* Header row */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div className={`h-11 w-11 rounded-xl bg-gradient-to-br ${getAvatarGradient(client.first_name)} flex items-center justify-center text-white font-black text-sm shrink-0`}>
                            {getInitials(client.first_name, client.last_name)}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-text-primary leading-tight">{client.first_name} {client.last_name || ''}</p>
                            {client.occupation && <p className="text-[10px] text-text-secondary mt-0.5">{client.occupation}</p>}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleSelectRow(client.id)}
                            className="h-4 w-4 rounded cursor-pointer accent-purple-500"
                          />
                          <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full border whitespace-nowrap ${getStatusStyle(client.status)}`}>
                            {client.status}
                          </span>
                        </div>
                      </div>

                      {/* Contact details */}
                      <div className="space-y-1.5 text-[11px] text-text-secondary">
                        <div className="flex items-center gap-2">
                          <Phone className="h-3 w-3 text-primary-accent shrink-0" />
                          <span className="font-semibold text-text-primary">{client.phone}</span>
                        </div>
                        {client.email && (
                          <div className="flex items-center gap-2">
                            <Mail className="h-3 w-3 text-primary-accent shrink-0" />
                            <span className="truncate">{client.email}</span>
                          </div>
                        )}
                        {(client.city || client.state) && (
                          <div className="flex items-center gap-2">
                            <MapPin className="h-3 w-3 text-primary-accent shrink-0" />
                            <span className="truncate">{[client.city, client.state].filter(Boolean).join(', ')}</span>
                          </div>
                        )}
                      </div>

                      {/* Interested Vehicles */}
                      {carNames.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {carNames.slice(0, 3).map(name => (
                            <span key={name} className="text-[9px] font-bold px-1.5 py-0.5 bg-primary-accent/10 text-primary-accent rounded-full border border-primary-accent/20 truncate max-w-[90px]">
                              {name}
                            </span>
                          ))}
                          {carNames.length > 3 && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 bg-secondary-bg text-text-secondary rounded-full border border-border-custom">
                              +{carNames.length - 3}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Footer */}
                      <div className="flex items-center justify-between pt-2 border-t border-border-custom mt-auto">
                        <span className="text-[10px] text-text-secondary flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatDate(client.created_at)}
                        </span>
                        <div className="flex items-center gap-1">
                          <button onClick={() => navigate(`/clients/view/${client.id}`)} className="p-1.5 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-lg transition-colors cursor-pointer" title="View Profile">
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button onClick={() => navigate(`/clients/edit/${client.id}`)} className="p-1.5 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-lg transition-colors cursor-pointer" title="Edit">
                            <Edit className="h-3.5 w-3.5" />
                          </button>
                          <button onClick={() => setClientToDelete(client)} className="p-1.5 hover:bg-danger/10 text-text-secondary hover:text-danger rounded-lg transition-colors cursor-pointer" title="Archive">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Pagination */}
      {!isLoading && !isError && totalCount > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <div className="flex items-center gap-3">
            <p className="text-xs text-text-secondary">
              Showing <span className="font-bold text-text-primary">{(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, totalCount)}</span> of <span className="font-bold text-text-primary">{totalCount}</span> clients
            </p>
            <select
              value={pageSize}
              onChange={e => { setPageSize(Number(e.target.value) as 10 | 25 | 50); setCurrentPage(1); }}
              className="h-8 bg-secondary-bg border border-border-custom rounded-lg text-xs px-2 text-text-secondary font-semibold outline-none cursor-pointer"
            >
              <option value={10}>10 / page</option>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="h-8 px-3"
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
              leftIcon={<ChevronLeft className="h-4 w-4" />}
            >
              Prev
            </Button>
            <span className="text-xs font-bold text-text-primary px-2">
              {currentPage} / {totalPages || 1}
            </span>
            <Button
              variant="secondary"
              size="sm"
              className="h-8 px-3"
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages}
              rightIcon={<ChevronRight className="h-4 w-4" />}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Delete confirm */}
      <ConfirmDialog
        isOpen={!!clientToDelete}
        title="Archive Client?"
        message={`This will archive ${clientToDelete ? `${clientToDelete.first_name} ${clientToDelete.last_name || ''}`.trim() : 'this client'}. Their record will be soft-deleted.`}
        confirmText="Archive"
        variant="danger"
        isLoading={isDeleting}
        onConfirm={handleDeleteConfirm}
        onClose={() => setClientToDelete(null)}
      />
      <ConfirmDialog
        isOpen={isBulkDeleteOpen}
        title={`Archive ${selectedRowIds.length} Clients?`}
        message="Selected client profiles will be soft-deleted. This action can be undone from the database."
        confirmText="Archive All"
        variant="danger"
        isLoading={isBulkDeleting}
        onConfirm={handleBulkDeleteConfirm}
        onClose={() => setIsBulkDeleteOpen(false)}
      />
    </div>
  );
};

export default Clients;
