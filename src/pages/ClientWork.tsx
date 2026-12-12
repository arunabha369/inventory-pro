import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Wrench,
  Plus,
  Search,
  Trash2,
  Edit3,
  Calendar,
  Phone,
  Clock,
  CheckCircle,
  ClipboardList,
  ShieldAlert,
  Loader2,
  X
} from 'lucide-react';
import { clientWorkService } from '../services/clientWorkService';
import { clientService } from '../services/clientService';
import { carService } from '../services/carService';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import type { ClientWork, WorkType, WorkStatus, Client, Car } from '../types';
import { localDateStr } from '../utils/date';

export const ClientWorkModule: React.FC = () => {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const queryClientId = searchParams.get('clientId');
  
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(queryClientId || null);

  // Filters State
  const [filterType, setFilterType] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<string>('All');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<ClientWork | null>(null);
  const [modalClientId, setModalClientId] = useState('');
  const [workType, setWorkType] = useState<WorkType>('Service');
  const [status, setStatus] = useState<WorkStatus>('Pending');
  const [technician, setTechnician] = useState('');
  const [workDate, setWorkDate] = useState(() => localDateStr());
  const [notes, setNotes] = useState('');
  const [validationError, setValidationError] = useState('');

  // Delete Confirmation State
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isChangeConfirmOpen, setIsChangeConfirmOpen] = useState(false);

  const handleChangeClientClick = () => {
    const hasUnsavedChanges = technician.trim() !== '' || notes.trim() !== '';
    if (hasUnsavedChanges) {
      setIsChangeConfirmOpen(true);
    } else {
      setSelectedClientId(null);
      setTechnician('');
      setNotes('');
      setFilterType('All');
      setFilterStatus('All');
    }
  };

  // Queries
  const { data: clientsRes } = useQuery({
    queryKey: ['clients-list'],
    queryFn: () => clientService.list({}, 'newest', 1, 500)
  });

  const { data: carsRes } = useQuery({
    queryKey: ['cars-list'],
    queryFn: () => carService.list({}, 'newest', 1, 500)
  });

  const { data: workRecords, isLoading: isWorkLoading } = useQuery({
    queryKey: ['client-work-list', selectedClientId],
    queryFn: () => clientWorkService.list(selectedClientId || undefined),
    enabled: true
  });

  // Filtered work records
  const filteredRecords = useMemo(() => {
    if (!workRecords) return [];
    return workRecords.filter(r => {
      const matchType = filterType === 'All' || r.work_type === filterType;
      const matchStatus = filterStatus === 'All' || r.status === filterStatus;
      return matchType && matchStatus;
    });
  }, [workRecords, filterType, filterStatus]);

  // Client Maps for quick lookups
  const clientsMap = useMemo(() => {
    const map = new Map<string, Client>();
    (clientsRes?.clients || []).forEach(c => map.set(c.id, c));
    return map;
  }, [clientsRes]);

  const carsMap = useMemo(() => {
    const map = new Map<string, Car>();
    (carsRes?.cars || []).forEach(c => map.set(c.id, c));
    return map;
  }, [carsRes]);

  // Filter clients matching search query
  const matchingClients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return (clientsRes?.clients || []).filter(c => {
      const name = `${c.first_name} ${c.last_name || ''}`.toLowerCase();
      const phone = c.phone.replace(/\D/g, '');
      return name.includes(q) || phone.includes(q) || c.phone.includes(q);
    });
  }, [searchQuery, clientsRes]);

  // Query detailed selected client info with staleTime: 0 to bypass caching issues
  const { data: selectedClientDetailed } = useQuery({
    queryKey: ['client-detail', selectedClientId],
    queryFn: () => clientService.get(selectedClientId!),
    enabled: !!selectedClientId,
    staleTime: 0
  });

  // Selected client object
  const selectedClient = useMemo(() => {
    if (!selectedClientId) return null;
    return selectedClientDetailed || clientsMap.get(selectedClientId) || null;
  }, [selectedClientId, selectedClientDetailed, clientsMap]);

  // Selected client's purchased vehicle details
  const purchasedVehicleDetails = useMemo(() => {
    if (!selectedClient || !selectedClient.purchased_car_id) {
      return {
        model: 'No Vehicle Purchased',
        chassis: '—',
        purchaseDate: '—',
        deliveryDate: '—'
      };
    }
    
    const car = carsMap.get(selectedClient.purchased_car_id);
    const model = car ? `${car.brand} ${car.model}` : 'Unknown Vehicle Model';
    const chassis = selectedClient.chassis_number || '—';
    const purchaseDate = selectedClient.purchase_date 
      ? new Date(selectedClient.purchase_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) 
      : '—';
    const deliveryDate = selectedClient.delivery_date 
      ? new Date(selectedClient.delivery_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) 
      : '—';

    return { model, chassis, purchaseDate, deliveryDate };
  }, [selectedClient, carsMap]);

  // Statistics for selected client
  const clientStats = useMemo(() => {
    if (!selectedClientId || !workRecords) return { total: 0, lastServiceDate: '—' };
    const clientRecords = workRecords.filter(r => r.client_id === selectedClientId);
    const latest = clientRecords.length > 0 ? clientRecords[0].work_date : '';
    
    let formattedDate = '—';
    if (latest) {
      const d = new Date(latest);
      formattedDate = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    }

    return {
      total: clientRecords.length,
      lastServiceDate: formattedDate
    };
  }, [selectedClientId, workRecords]);

  // Mutations
  const createMutation = useMutation({
    mutationFn: (newRecord: Omit<ClientWork, 'id' | 'created_at' | 'updated_at'>) =>
      clientWorkService.create(newRecord),
    onMutate: async (newRecord) => {
      await queryClient.cancelQueries({ queryKey: ['client-work-list', selectedClientId] });
      const previous = queryClient.getQueryData<ClientWork[]>(['client-work-list', selectedClientId]);
      
      // Optimistic update
      const tempId = `temp-${Date.now()}`;
      const optimistic: ClientWork = {
        ...newRecord,
        id: tempId,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      queryClient.setQueryData<ClientWork[]>(
        ['client-work-list', selectedClientId],
        (old) => [optimistic, ...(old || [])]
      );

      return { previous };
    },
    onError: (_err, _newRecord, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['client-work-list', selectedClientId], context.previous);
      }
      toast.error('Failed to save service record');
    },
    onSuccess: () => {
      toast.success('Service record added successfully!');
      queryClient.invalidateQueries({ queryKey: ['client-work-list', selectedClientId] });
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<ClientWork> }) =>
      clientWorkService.update(id, payload),
    onMutate: async ({ id, payload }) => {
      await queryClient.cancelQueries({ queryKey: ['client-work-list', selectedClientId] });
      const previous = queryClient.getQueryData<ClientWork[]>(['client-work-list', selectedClientId]);

      // Optimistic update
      queryClient.setQueryData<ClientWork[]>(
        ['client-work-list', selectedClientId],
        (old) => (old || []).map(item => item.id === id ? { ...item, ...payload } : item)
      );

      return { previous };
    },
    onError: (_err, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['client-work-list', selectedClientId], context.previous);
      }
      toast.error('Failed to update service record');
    },
    onSuccess: () => {
      toast.success('Service record updated successfully!');
      queryClient.invalidateQueries({ queryKey: ['client-work-list', selectedClientId] });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => clientWorkService.delete(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ['client-work-list', selectedClientId] });
      const previous = queryClient.getQueryData<ClientWork[]>(['client-work-list', selectedClientId]);

      // Optimistic update
      queryClient.setQueryData<ClientWork[]>(
        ['client-work-list', selectedClientId],
        (old) => (old || []).filter(item => item.id !== id)
      );

      return { previous };
    },
    onError: (_err, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['client-work-list', selectedClientId], context.previous);
      }
      toast.error('Failed to delete service record');
    },
    onSuccess: () => {
      toast.success('Service record deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['client-work-list', selectedClientId] });
    }
  });

  // Handle open modal (New / Edit)
  const handleOpenModal = (record?: ClientWork) => {
    if (record) {
      setEditingRecord(record);
      setModalClientId(record.client_id);
      setWorkType(record.work_type);
      setStatus(record.status);
      setTechnician(record.technician);
      setWorkDate(record.work_date);
      setNotes(record.notes || '');
    } else {
      setEditingRecord(null);
      setModalClientId(selectedClientId || '');
      setWorkType('Service');
      setStatus('Pending');
      setTechnician('');
      setWorkDate(localDateStr());
      setNotes('');
    }
    setValidationError('');
    setIsModalOpen(true);
  };

  const handleSaveRecord = () => {
    if (!modalClientId) {
      setValidationError('Please select a client.');
      return;
    }
    if (!editingRecord && !clientsMap.get(modalClientId)?.purchased_car_id) {
      setValidationError('Service records can only be added for clients who have bought a vehicle.');
      return;
    }
    if (!technician.trim()) {
      setValidationError('Technician name is required.');
      return;
    }
    if (!workDate) {
      setValidationError('Please select a service date.');
      return;
    }

    const payload = {
      client_id: modalClientId,
      work_type: workType,
      status: status,
      technician: technician.trim(),
      work_date: workDate,
      notes: notes.trim() || undefined
    };

    if (editingRecord) {
      updateMutation.mutate({ id: editingRecord.id, payload });
    } else {
      createMutation.mutate(payload);
    }
    setIsModalOpen(false);
  };

  const handleDeleteConfirm = () => {
    if (deletingId) {
      deleteMutation.mutate(deletingId);
      setDeletingId(null);
    }
  };

  const getStatusStyle = (s: WorkStatus) => {
    switch (s) {
      case 'Pending':
        return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20';
      case 'In Progress':
        return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
      case 'Completed':
        return 'bg-green-500/10 text-green-400 border-green-500/20';
      default:
        return 'bg-slate-500/10 text-text-secondary border-border-custom';
    }
  };

  const getStatusIcon = (s: WorkStatus) => {
    switch (s) {
      case 'Pending':
        return <Clock className="h-3.5 w-3.5 text-yellow-500" />;
      case 'In Progress':
        return <Loader2 className="h-3.5 w-3.5 text-blue-400 animate-spin" />;
      case 'Completed':
        return <CheckCircle className="h-3.5 w-3.5 text-green-400" />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-custom pb-5">
        <div>
          <h1 className="text-2xl font-black text-text-primary tracking-tight">Client Work</h1>
          <p className="text-xs text-text-secondary mt-0.5">Manage customer service history and workshop records.</p>
        </div>
        <Button
          variant="primary"
          size="sm"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => handleOpenModal()}
          className="self-start sm:self-center"
        >
          New Work Entry
        </Button>
      </div>

      {/* Search Section */}
      <div className="space-y-3">
        <div className="relative max-w-xl">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-text-secondary pointer-events-none" />
          <input
            type="text"
            placeholder="Search client by name or phone..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full h-12 pl-11 pr-10 bg-secondary-bg border border-border-custom rounded-xl text-sm text-text-primary placeholder:text-text-secondary outline-none focus:border-primary-accent focus:ring-1 focus:ring-primary-accent transition-all duration-200"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-text-secondary hover:text-text-primary rounded-lg transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Search Results */}
        {searchQuery && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-h-80 overflow-y-auto p-1 scrollbar-thin">
            {matchingClients.length === 0 ? (
              <div className="p-4 col-span-full text-xs text-text-secondary bg-card-bg/40 border border-border-custom rounded-xl">
                No matching clients found in directory.
              </div>
            ) : (
              matchingClients.map(c => {
                let purchasedVehicleName = 'No Vehicle Purchased';
                if (c.purchased_car_id) {
                  const pCar = (carsRes?.cars || []).find(car => car.id === c.purchased_car_id);
                  if (pCar) purchasedVehicleName = `${pCar.brand} ${pCar.model}`;
                }

                return (
                  <Card
                    key={c.id}
                    hoverEffect
                    onClick={() => {
                      setSelectedClientId(c.id);
                      setSearchQuery('');
                    }}
                    className={`cursor-pointer border-border-custom bg-card-bg/60
                      ${selectedClientId === c.id ? 'ring-1 ring-primary-accent border-primary-accent/40' : ''}`}
                  >
                    <CardContent className="p-4 space-y-3">
                      <div className="flex justify-between items-start gap-2">
                        <div className="min-w-0">
                          <h4 className="text-xs font-bold text-text-primary truncate">
                            {c.first_name} {c.last_name || ''}
                          </h4>
                          <p className="text-[10px] text-text-secondary mt-0.5 font-medium">{c.phone}</p>
                        </div>
                        <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 bg-primary-accent/10 text-primary-accent border border-primary-accent/20 rounded-full select-none tracking-wide">
                          {c.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-text-secondary pt-2 border-t border-border-custom/50 font-medium">
                        <Wrench className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                        <span className="truncate">Vehicle: {purchasedVehicleName}</span>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Selected Client Workspace */}
      {selectedClient ? (
        <div className="space-y-6">
          {/* Client Summary Card */}
          <Card className="bg-card-bg border-border-custom shadow-sm overflow-hidden relative">
            <div className="absolute top-0 left-0 w-1.5 h-full bg-primary-accent" />
            <CardContent className="p-6">
              <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
                <div className="space-y-2 w-full">
                  <div className="flex items-center justify-between gap-3 w-full">
                    <div className="flex items-center gap-3">
                      <h2 className="text-lg font-black text-text-primary tracking-tight">
                        {selectedClient.first_name} {selectedClient.last_name || ''}
                      </h2>
                      <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 bg-primary-accent/15 text-primary-accent border border-primary-accent/20 rounded-full tracking-wider">
                        {selectedClient.status}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleChangeClientClick}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-danger/20 hover:border-danger/40 bg-danger/10 hover:bg-danger/20 text-[10px] font-bold text-danger transition-all cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5 shrink-0" />
                      Change Client
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-text-secondary font-medium">
                    <span className="flex items-center gap-1">
                      <Phone className="h-4 w-4 text-slate-500" /> {selectedClient.phone}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="h-4 w-4 text-slate-500" /> Registered: {selectedClient.created_at ? new Date(selectedClient.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 w-full pt-4 border-t border-border-custom/60">
                  <div className="space-y-0.5">
                    <span className="text-[9px] uppercase font-bold text-text-secondary tracking-wider">Purchased Auto</span>
                    <p className="text-xs font-bold text-text-primary truncate" title={purchasedVehicleDetails.model}>{purchasedVehicleDetails.model}</p>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[9px] uppercase font-bold text-text-secondary tracking-wider">Chassis Number</span>
                    <p className="text-xs font-bold text-text-primary truncate" title={purchasedVehicleDetails.chassis}>{purchasedVehicleDetails.chassis}</p>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[9px] uppercase font-bold text-text-secondary tracking-wider">Purchase Date</span>
                    <p className="text-xs font-bold text-text-primary truncate" title={purchasedVehicleDetails.purchaseDate}>{purchasedVehicleDetails.purchaseDate}</p>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[9px] uppercase font-bold text-text-secondary tracking-wider">Delivery Date</span>
                    <p className="text-xs font-bold text-text-primary truncate" title={purchasedVehicleDetails.deliveryDate}>{purchasedVehicleDetails.deliveryDate}</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Work History Timeline Section */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h3 className="text-sm font-black text-text-primary tracking-tight uppercase tracking-wider text-text-secondary flex items-center gap-2">
                <ClipboardList className="h-4.5 w-4.5 text-primary-accent" /> Service Timeline
                <span className="text-[10px] font-semibold text-text-secondary uppercase tracking-wider select-none bg-secondary-bg border border-border-custom/50 px-2 py-0.5 rounded-full ml-1">
                  {clientStats.total} Logs
                </span>
              </h3>

              {/* Filters */}
              {workRecords && workRecords.length > 0 && (
                <div className="flex items-center gap-2">
                  <select
                    value={filterType}
                    onChange={e => setFilterType(e.target.value)}
                    className="h-9 text-[11px] font-bold px-3 bg-secondary-bg border border-border-custom hover:border-primary-accent/40 rounded-xl text-text-primary outline-none cursor-pointer transition-all"
                  >
                    <option value="All">All Types</option>
                    <option value="Service">Service</option>
                    <option value="Battery Warranty">Battery Warranty</option>
                    <option value="Charger Warranty">Charger Warranty</option>
                    <option value="Repair">Repair</option>
                    <option value="Inspection">Inspection</option>
                    <option value="Other">Other</option>
                  </select>

                  <select
                    value={filterStatus}
                    onChange={e => setFilterStatus(e.target.value)}
                    className="h-9 text-[11px] font-bold px-3 bg-secondary-bg border border-border-custom hover:border-primary-accent/40 rounded-xl text-text-primary outline-none cursor-pointer transition-all"
                  >
                    <option value="All">All Statuses</option>
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
              )}
            </div>

            {isWorkLoading ? (
              <div className="py-20 flex flex-col items-center justify-center space-y-3">
                <Loader2 className="h-8 w-8 text-primary-accent animate-spin" />
                <p className="text-xs text-text-secondary">Loading workshop timeline...</p>
              </div>
            ) : !workRecords || workRecords.length === 0 ? (
              /* Empty State */
              <div className="flex flex-col items-center justify-center p-12 text-center bg-card-bg/40 border border-border-custom rounded-2xl">
                <Wrench className="h-10 w-10 text-text-secondary mb-4 opacity-75" />
                <h4 className="text-sm font-bold text-text-primary">No work history found</h4>
                <p className="text-xs text-text-secondary mt-1 max-w-xs">There are no maintenance, service, or warranty records logged for this client yet.</p>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<Plus className="h-4 w-4" />}
                  onClick={() => handleOpenModal()}
                  className="mt-6"
                >
                  Create First Work Record
                </Button>
              </div>
            ) : filteredRecords.length === 0 ? (
              /* Filtered Empty State */
              <div className="flex flex-col items-center justify-center p-12 text-center bg-card-bg/40 border border-border-custom rounded-2xl">
                <ClipboardList className="h-10 w-10 text-text-secondary mb-4 opacity-75" />
                <h4 className="text-sm font-bold text-text-primary">No matching records found</h4>
                <p className="text-xs text-text-secondary mt-1 max-w-xs">No service records match your selected type or status filters.</p>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setFilterType('All');
                    setFilterStatus('All');
                  }}
                  className="mt-4 text-primary-accent"
                >
                  Clear Filters
                </Button>
              </div>
            ) : (
              /* Timeline */
              <div className="relative border-l-2 border-border-custom/60 ml-4 pl-8 space-y-6 pt-2">
                {filteredRecords.map((record) => {
                  const formattedWorkDate = new Date(record.work_date).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  });
                  const formattedUpdated = record.updated_at
                    ? new Date(record.updated_at).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })
                    : '—';

                  return (
                    <div key={record.id} className="relative group">
                      {/* Timeline Node */}
                      <div className="absolute -left-[42px] top-4 bg-secondary-bg border-2 border-primary-accent rounded-full h-5 w-5 flex items-center justify-center transition-transform group-hover:scale-110">
                        <div className="h-2 w-2 bg-primary-accent rounded-full" />
                      </div>

                      {/* Content Card */}
                      <Card className="bg-card-bg border-border-custom hover:border-primary-accent/40 shadow-sm transition-all duration-300">
                        <CardContent className="p-5 space-y-4">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-3">
                              <span className="text-xs font-black text-text-primary tracking-tight">
                                {record.work_type}
                              </span>
                              <span className="text-[10px] text-text-secondary font-medium flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5 text-slate-500" /> {formattedWorkDate}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`text-[9px] font-extrabold uppercase px-2 py-0.5 border rounded-full tracking-wide flex items-center gap-1.5 ${getStatusStyle(record.status)}`}>
                                {getStatusIcon(record.status)}
                                {record.status}
                              </span>
                            </div>
                          </div>

                          {record.notes && (
                            <p className="text-xs text-text-secondary leading-relaxed bg-primary-bg/50 p-3 rounded-xl border border-border-custom/50">
                              {record.notes}
                            </p>
                          )}

                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-border-custom/40 text-[10px] text-text-secondary font-medium">
                            <div className="flex flex-wrap gap-x-4 gap-y-1">
                              <span>Technician: <strong className="text-text-primary">{record.technician}</strong></span>
                              <span>Updated: <strong className="text-text-primary">{formattedUpdated}</strong></span>
                            </div>
                            <div className="flex items-center gap-2 self-end">
                              <button
                                onClick={() => handleOpenModal(record)}
                                className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold text-text-secondary hover:text-text-primary bg-card-bg hover:bg-secondary-bg border border-border-custom rounded-lg transition-colors cursor-pointer"
                              >
                                <Edit3 className="h-3 w-3" /> Edit
                              </button>
                              <button
                                onClick={() => setDeletingId(record.id)}
                                className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold text-danger hover:bg-danger/10 bg-secondary-bg border border-border-custom rounded-lg transition-colors cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" /> Delete
                              </button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Empty Welcome View */
        <Card className="glass-panel border-dashed border-2 border-border-custom">
          <CardContent className="p-12 flex flex-col items-center justify-center text-center">
            <div className="h-16 w-16 bg-blue-500/10 text-primary-accent rounded-2xl flex items-center justify-center mb-4">
              <ClipboardList className="h-8 w-8" />
            </div>
            <h3 className="text-lg font-bold text-text-primary">Service & Workshop History</h3>
            <p className="text-xs text-text-secondary max-w-sm mt-2 leading-relaxed">
              Use the search bar above to look up a client profile, view their purchased vehicle specs, check warranty logs, and add maintenance work cards.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Modal - New/Edit Entry */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setIsModalOpen(false)} />

          {/* Modal Card */}
          <Card className="relative bg-card-bg border-border-custom max-w-lg w-full shadow-2xl z-10 animate-scale-in">
            <div className="px-6 py-4.5 border-b border-border-custom flex items-center justify-between">
              <h3 className="text-sm font-black text-text-primary tracking-tight">
                {editingRecord ? 'Edit Work Card' : 'New Workshop Entry'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
            <CardContent className="p-6 space-y-4">
              {validationError && (
                <div className="p-3 bg-danger/10 border border-danger/25 text-danger rounded-xl flex items-center gap-2 text-xs font-semibold">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  {validationError}
                </div>
              )}

              {/* Client Selection (Disabled/read-only if editing or opened from selection) */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider block">
                  Customer Name
                </label>
                <select
                  disabled={!!editingRecord || !!selectedClientId}
                  value={modalClientId}
                  onChange={e => setModalClientId(e.target.value)}
                  className="w-full h-12 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm px-4 text-text-primary outline-none cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed transition-all"
                >
                  <option value="">Choose Client</option>
                  {/* Service records are only for customers who bought a vehicle */}
                  {(clientsRes?.clients || []).filter(c => c.purchased_car_id || c.id === modalClientId).map(c => (
                    <option key={c.id} value={c.id}>
                      {c.first_name} {c.last_name || ''} ({c.phone})
                    </option>
                  ))}
                </select>
              </div>

              {/* Purchased Vehicle Reference (read-only) */}
              {modalClientId && (
                <div className="space-y-1.5 bg-primary-bg/50 p-3.5 border border-border-custom/50 rounded-xl animate-fade-in">
                  <span className="text-[10px] font-bold text-text-secondary uppercase tracking-wider block flex items-center gap-1.5 select-none">
                    <Wrench className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                    Purchased Vehicle Reference
                  </span>
                  <p className="text-xs font-bold text-text-primary">
                    {(() => {
                      const mClient = clientsMap.get(modalClientId);
                      if (!mClient || !mClient.purchased_car_id) return 'No Vehicle Purchased';
                      const car = carsMap.get(mClient.purchased_car_id);
                      if (!car) return 'No Vehicle Purchased';
                      return `${car.brand} ${car.model} (Chassis: ${mClient.chassis_number || '—'})`;
                    })()}
                  </p>
                </div>
              )}

              {/* Date & Technician */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider block">
                    Service Date
                  </label>
                  <input
                    type="date"
                    value={workDate}
                    onChange={e => setWorkDate(e.target.value)}
                    className="w-full h-12 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm px-4 text-text-primary outline-none cursor-pointer transition-all"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider block">
                    Technician
                  </label>
                  <Input
                    placeholder="e.g. Subir Kumar"
                    value={technician}
                    onChange={e => setTechnician(e.target.value)}
                  />
                </div>
              </div>

              {/* Work Type & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider block">
                    Work Type
                  </label>
                  <select
                    value={workType}
                    onChange={e => setWorkType(e.target.value as WorkType)}
                    className="w-full h-12 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm px-4 text-text-primary outline-none cursor-pointer transition-all"
                  >
                    <option value="Service">Service</option>
                    <option value="Battery Warranty">Battery Warranty</option>
                    <option value="Charger Warranty">Charger Warranty</option>
                    <option value="Repair">Repair</option>
                    <option value="Inspection">Inspection</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider block">
                    Work Status
                  </label>
                  <select
                    value={status}
                    onChange={e => setStatus(e.target.value as WorkStatus)}
                    className="w-full h-12 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm px-4 text-text-primary outline-none cursor-pointer transition-all"
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider block">
                  Diagnostic Notes / Repair Details
                </label>
                <textarea
                  rows={4}
                  placeholder="Describe details of battery checks, motor calibrations, parts replaced, or warranty logs..."
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  className="w-full bg-secondary-bg border border-border-custom rounded-xl text-sm px-4 py-3 text-text-primary placeholder:text-text-secondary outline-none focus:border-primary-accent focus:ring-1 focus:ring-primary-accent transition-all resize-none"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border-custom/40">
                <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </Button>
                <Button variant="primary" onClick={handleSaveRecord}>
                  Save Work Record
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Delete confirmation dialog */}
      <ConfirmDialog
        isOpen={deletingId !== null}
        onClose={() => setDeletingId(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete Workshop Record"
        message="Are you sure you want to permanently delete this client work entry? This action is irreversible."
        confirmText="Confirm Delete"
        cancelText="Cancel"
        variant="danger"
      />

      {/* Change client confirmation dialog */}
      <ConfirmDialog
        isOpen={isChangeConfirmOpen}
        onClose={() => setIsChangeConfirmOpen(false)}
        onConfirm={() => {
          setSelectedClientId(null);
          setTechnician('');
          setNotes('');
          setFilterType('All');
          setFilterStatus('All');
          setIsChangeConfirmOpen(false);
        }}
        title="Unsaved Workshop Entry"
        message="Are you sure you want to change the selected client? You have drafted technician or diagnostics notes inside the work record form that will be lost."
        confirmText="Change Client"
        cancelText="Cancel"
        variant="danger"
      />
    </div>
  );
};

export default ClientWorkModule;
