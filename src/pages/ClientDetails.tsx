import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  Briefcase,
  Building2,
  Car as CarIcon,
  Calendar,
  MessageSquare,
  Edit,
  Trash2,
  Plus,
  Send,
  Copy,
  ExternalLink,
  Clock,
  CheckCircle2,
  AlertCircle,
  Activity,
  FileText,
  Wrench,
  TrendingUp,
  X,
  Loader2,
  Receipt
} from 'lucide-react';
import { clientService } from '../services/clientService';
import { carService } from '../services/carService';
import { enquiryService } from '../services/enquiryService';
import { appointmentService } from '../services/appointmentService';
import { accountService } from '../services/accountService';
import { ClientPartsBills } from '../components/accounts/ClientPartsBills';
import { Button } from '../components/ui/Button';
import { Card, CardContent } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import type { Client, ClientStatus, ClientNote, Car, Appointment, Enquiry, VehicleChassis, SaleWithDetails } from '../types';
import { localDateStr } from '../utils/date';
import { invalidateSalesAndStock } from '../utils/invalidateQueries';

// --- Helpers ---
const formatINR = (amount: number) =>
  `₹${amount.toLocaleString('en-IN')}`;

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

const formatDateTime = (date: string, time?: string) => {
  if (time) return `${date} at ${time}`;
  return formatDate(date);
};

const daysSince = (iso: string) => {
  const diff = Date.now() - new Date(iso).getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
};

const CLIENT_STATUSES: ClientStatus[] = [
  'Lead', 'Interested', 'Appointment Scheduled', 'Negotiation', 'Booked', 'Delivered', 'Inactive'
];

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

const getInitials = (first: string, last?: string) => {
  return [(first?.[0] || ''), (last?.[0] || '')].join('').toUpperCase() || '??';
};

const getAvatarColor = (name: string) => {
  const colors = [
    'from-purple-500 to-blue-500',
    'from-pink-500 to-rose-500',
    'from-orange-500 to-amber-500',
    'from-teal-500 to-green-500',
    'from-blue-500 to-cyan-500',
    'from-violet-500 to-purple-500',
  ];
  const idx = name.charCodeAt(0) % colors.length;
  return colors[idx];
};

// --- Main Component ---
export const ClientDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [newNote, setNewNote] = useState('');
  const [isAddingNote, setIsAddingNote] = useState(false);
  const [activeTab, setActiveTab] = useState<'timeline' | 'appointments' | 'enquiries'>('timeline');

  // Purchased Vehicle Edit Modal States
  const [isVehicleModalOpen, setIsVehicleModalOpen] = useState(false);
  const [isAddVehicleMode, setIsAddVehicleMode] = useState(false);
  const [modalPurchasedCarId, setModalPurchasedCarId] = useState('');
  const [modalChassis, setModalChassis] = useState('');
  const [modalPurchaseDate, setModalPurchaseDate] = useState('');
  const [modalDeliveryDate, setModalDeliveryDate] = useState('');
  const [modalPurchasePrice, setModalPurchasePrice] = useState('');
  const [isSavingVehicle, setIsSavingVehicle] = useState(false);

  // Dynamic Modal Chassis states
  const [modalAvailableChassis, setModalAvailableChassis] = useState<VehicleChassis[]>([]);
  const [isLoadingModalChassis, setIsLoadingModalChassis] = useState(false);

  useEffect(() => {
    if (modalPurchasedCarId) {
      setIsLoadingModalChassis(true);
      carService.getAvailableChassisForVehicle(modalPurchasedCarId, isAddVehicleMode ? null : id || null)
        .then(chs => {
          setModalAvailableChassis(chs);
          if (chs.length > 0) {
            setModalChassis(prev => chs.some(c => c.chassis_number === prev) ? prev : chs[0].chassis_number);
          }
        })
        .finally(() => setIsLoadingModalChassis(false));
    } else {
      setModalAvailableChassis([]);
    }
  }, [modalPurchasedCarId, id, isAddVehicleMode]);

  const handleOpenVehicleModal = () => {
    setIsAddVehicleMode(false);
    if (client) {
      setModalPurchasedCarId(client.purchased_car_id || '');
      setModalChassis(client.chassis_number || '');
      setModalPurchaseDate(client.purchase_date || '');
      setModalDeliveryDate(client.delivery_date || '');
      setModalPurchasePrice(client.purchase_price ? String(client.purchase_price) : '');
      setIsVehicleModalOpen(true);
    }
  };

  const handleOpenAddVehicleModal = () => {
    setIsAddVehicleMode(true);
    setModalPurchasedCarId('');
    setModalChassis('');
    const todayStr = localDateStr();
    setModalPurchaseDate(todayStr);
    setModalDeliveryDate(todayStr);
    setModalPurchasePrice('');
    setIsVehicleModalOpen(true);
  };

  const handleCarSelect = (carId: string) => {
    setModalPurchasedCarId(carId);
    setModalChassis('');
    const car = (allCars || []).find(c => c.id === carId);
    if (car && car.price) {
      setModalPurchasePrice(String(car.price));
    }
  };

  const handleSaveVehicle = async () => {
    if (!client) return;
    setIsSavingVehicle(true);
    try {
      const finalChassis = modalChassis.trim();

      if (isAddVehicleMode && (!modalPurchasedCarId || !finalChassis)) {
        toast.error('Please select both a vehicle model and a chassis number.');
        setIsSavingVehicle(false);
        return;
      }

      // A delivery date means delivered; a vehicle without one is a booking
      const newStatus: ClientStatus = modalDeliveryDate || client.status === 'Delivered'
        ? 'Delivered'
        : modalPurchasedCarId
          ? 'Booked'
          : client.status;

      const updated = await clientService.update(client.id, {
        purchased_car_id: modalPurchasedCarId || null,
        chassis_number: finalChassis || null,
        purchase_date: modalPurchaseDate || null,
        purchase_price: modalPurchasePrice ? parseFloat(modalPurchasePrice) : null,
        delivery_date: modalDeliveryDate || null,
        status: newStatus
      }, { addVehicle: isAddVehicleMode });

      if (updated) {
        queryClient.setQueryData(['client-detail', id], updated);
      }

      toast.success(isAddVehicleMode ? 'New vehicle purchase added successfully!' : 'Purchased vehicle details saved successfully');
      setIsVehicleModalOpen(false);

      invalidateSalesAndStock(queryClient);
    } catch (err: any) {
      toast.error(err.message || 'Failed to save purchased vehicle details');
    } finally {
      setIsSavingVehicle(false);
    }
  };

  // Fetch client
  const { data: client, isLoading, isError } = useQuery<Client | undefined>({
    queryKey: ['client-detail', id],
    queryFn: () => clientService.get(id!),
    enabled: !!id,
  });

  const { data: clientSales = [] } = useQuery<SaleWithDetails[]>({
    queryKey: ['client-sales-all', id],
    queryFn: () => accountService.getAllSalesByClientId(id!),
    enabled: !!id
  });

  const displayVehicles = React.useMemo(() => {
    const items: Array<{
      id: string;
      saleId?: string;
      carId: string;
      chassisNumber: string;
      purchaseDate?: string | null;
      purchasePrice?: number | null;
      deliveryDate?: string | null;
      invoiceNumber?: string;
      saleStatus?: string;
      remainingBalance?: number;
      carBrand?: string;
      carModel?: string;
      carVariant?: string;
    }> = [];

    // 1. Add all sales from sales table
    clientSales.forEach(s => {
      items.push({
        id: s.id,
        saleId: s.id,
        carId: s.car_id,
        chassisNumber: s.chassis_number,
        purchaseDate: s.sale_date,
        purchasePrice: s.final_amount,
        deliveryDate: client?.delivery_date,
        invoiceNumber: s.invoice_number,
        saleStatus: s.status,
        remainingBalance: s.remaining_balance,
        carBrand: s.car_brand,
        carModel: s.car_model,
        carVariant: s.car_variant
      });
    });

    // 2. Fallback: If client has a purchased_car_id & chassis_number not in clientSales list
    if (client?.purchased_car_id && client?.chassis_number) {
      const exists = items.some(item => item.chassisNumber === client.chassis_number);
      if (!exists) {
        items.push({
          id: `legacy-${client.chassis_number}`,
          carId: client.purchased_car_id,
          chassisNumber: client.chassis_number,
          purchaseDate: client.purchase_date,
          purchasePrice: client.purchase_price,
          deliveryDate: client.delivery_date
        });
      }
    }

    return items;
  }, [clientSales, client]);

  // Fetch related data
  const { data: allCars } = useQuery<Car[]>({
    queryKey: ['cars-all-for-client'],
    queryFn: async () => {
      const { cars } = await carService.list({}, 'newest', 1, 200);
      return cars;
    }
  });

  const { data: appointments } = useQuery<Appointment[]>({
    queryKey: ['appointments-for-client', id],
    queryFn: async () => {
      const res = await appointmentService.list({ clientId: id });
      return res.appointments;
    },
    enabled: !!id,
  });

  const { data: enquiries } = useQuery<Enquiry[]>({
    queryKey: ['enquiries-for-client', id],
    queryFn: async () => {
      if (!client) return [];
      const res = await enquiryService.list({ search: client.phone }, 'newest', 1, 200);
      return res.enquiries.filter(e =>
        e.phone === client.phone ||
        (client.email && e.email?.toLowerCase() === client.email.toLowerCase()) ||
        e.converted_client_id === client.id
      );
    },
    enabled: !!client,
  });

  // Status update
  const statusMutation = useMutation({
    mutationFn: (status: ClientStatus) => clientService.update(id!, { status }),
    onSuccess: (updatedClient) => {
      toast.success('Status updated');
      
      // Synchronously update query data cache
      if (updatedClient) {
        queryClient.setQueryData(['client-detail', id], updatedClient);
      }
      
      invalidateSalesAndStock(queryClient);
      
      if (updatedClient && (updatedClient.status === 'Booked' || updatedClient.status === 'Delivered') && !updatedClient.purchased_car_id) {
        setModalPurchasedCarId('');
        setModalChassis('');
        setModalPurchaseDate(localDateStr());
        setModalDeliveryDate('');
        setModalPurchasePrice('');
        setIsVehicleModalOpen(true);
      }
    },
    onError: (err: any) => toast.error(err?.message || 'Failed to update status'),
  });

  // Delete
  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await clientService.delete(id!);
      toast.success('Client archived successfully');
      navigate('/clients');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to archive client');
    } finally {
      setIsDeleting(false);
      setDeleteOpen(false);
    }
  };

  // Add note
  const handleAddNote = async () => {
    if (!newNote.trim() || !client) return;
    setIsAddingNote(true);
    try {
      const note: ClientNote = {
        id: Math.random().toString(36).substring(2, 9),
        date: localDateStr(),
        time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        author: 'Admin',
        message: newNote.trim(),
      };
      const updatedNotes = [...(client.notes || []), note];
      await clientService.update(id!, { notes: updatedNotes });
      toast.success('Note added');
      setNewNote('');
      queryClient.invalidateQueries({ queryKey: ['client-detail', id] });
    } catch {
      toast.error('Failed to add note');
    } finally {
      setIsAddingNote(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    if (!client) return;
    try {
      const updatedNotes = (client.notes || []).filter(n => n.id !== noteId);
      await clientService.update(id!, { notes: updatedNotes });
      toast.success('Note removed');
      queryClient.invalidateQueries({ queryKey: ['client-detail', id] });
    } catch {
      toast.error('Failed to remove note');
    }
  };

  const copyPhone = () => {
    if (client?.phone) {
      navigator.clipboard.writeText(client.phone);
      toast.success('Phone number copied!');
    }
  };

  const openWhatsApp = () => {
    if (client?.phone) {
      const digits = client.phone.replace(/\D/g, '');
      window.open(`https://wa.me/${digits}`, '_blank');
    }
  };

  const interestedCars = (allCars || []).filter(c => (client?.interested_car_ids || []).includes(c.id));

  // --- Loading / Error States ---
  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 bg-card-bg rounded-xl w-1/3" />
        <div className="h-48 bg-card-bg rounded-2xl" />
        <div className="grid grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-20 bg-card-bg rounded-xl" />)}
        </div>
      </div>
    );
  }

  if (isError || !client) {
    return (
      <div className="flex flex-col items-center justify-center h-[50vh] text-center">
        <AlertCircle className="h-10 w-10 text-danger mb-3" />
        <h3 className="text-sm font-bold text-text-primary">Client not found</h3>
        <p className="text-xs text-text-secondary mt-1">This client may have been deleted or never existed.</p>
        <Button variant="secondary" size="sm" onClick={() => navigate('/clients')} className="mt-4">
          Back to Clients
        </Button>
      </div>
    );
  }

  const fullName = [client.first_name, client.last_name].filter(Boolean).join(' ');
  const sortedNotes = [...(client.notes || [])].sort((a, b) => {
    const da = new Date(`${a.date}T${a.time || '00:00'}:00`).getTime();
    const db = new Date(`${b.date}T${b.time || '00:00'}:00`).getTime();
    return db - da;
  });

  const lastActivity = client.updated_at || client.created_at;

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border-custom pb-5 gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/clients')}
            className="p-2 text-text-secondary hover:text-text-primary hover:bg-card-bg rounded-xl transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-2xl font-black text-text-primary tracking-tight">{fullName}</h1>
            <p className="text-xs text-text-secondary mt-0.5">Client Profile · Added {formatDate(client.created_at)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Wrench className="h-4 w-4" />}
            onClick={() => navigate(`/client-work?clientId=${client.id}`)}
          >
            Service History
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Edit className="h-4 w-4" />}
            onClick={() => navigate(`/clients/edit/${client.id}`)}
          >
            Edit
          </Button>
          <Button
            variant="danger"
            size="sm"
            leftIcon={<Trash2 className="h-4 w-4" />}
            onClick={() => setDeleteOpen(true)}
          >
            Archive
          </Button>
        </div>
      </div>

      {/* Profile Card */}
      <Card className="bg-card-bg border-border-custom overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-primary-accent via-purple-500 to-blue-500" />
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-6">
            {/* Avatar & Name */}
            <div className="flex items-start gap-5">
              <div className={`h-16 w-16 rounded-2xl bg-gradient-to-br ${getAvatarColor(client.first_name)} flex items-center justify-center text-white font-black text-xl shrink-0 shadow-lg`}>
                {getInitials(client.first_name, client.last_name)}
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-black text-text-primary">{fullName}</h2>
                {(client.occupation || client.company) && (
                  <p className="text-xs text-text-secondary flex items-center gap-1.5">
                    {client.occupation && <><Briefcase className="h-3.5 w-3.5" />{client.occupation}</>}
                    {client.occupation && client.company && <span className="text-border-custom">·</span>}
                    {client.company && <><Building2 className="h-3.5 w-3.5" />{client.company}</>}
                  </p>
                )}
                {/* Status Selector */}
                <div className="flex items-center gap-2 mt-1">
                  <select
                    value={client.status}
                    onChange={e => statusMutation.mutate(e.target.value as ClientStatus)}
                    className={`text-[10px] font-bold px-2.5 py-1 rounded-full border outline-none cursor-pointer transition-colors ${getStatusStyle(client.status)} bg-transparent`}
                  >
                    {CLIENT_STATUSES.map(st => (
                      <option key={st} value={st} className="bg-card-bg text-text-primary">{st}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Contact Info */}
            <div className="md:ml-auto grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="flex items-center gap-2.5 p-3 bg-secondary-bg rounded-xl border border-border-custom">
                <Phone className="h-4 w-4 text-primary-accent shrink-0" />
                <div>
                  <p className="text-text-secondary text-[10px] mb-0.5">Mobile</p>
                  <p className="font-bold text-text-primary">{client.phone}</p>
                </div>
              </div>
              {client.email && (
                <div className="flex items-center gap-2.5 p-3 bg-secondary-bg rounded-xl border border-border-custom">
                  <Mail className="h-4 w-4 text-primary-accent shrink-0" />
                  <div>
                    <p className="text-text-secondary text-[10px] mb-0.5">Email</p>
                    <p className="font-semibold text-text-primary truncate max-w-[140px]">{client.email}</p>
                  </div>
                </div>
              )}
              {(client.city || client.state) && (
                <div className="flex items-center gap-2.5 p-3 bg-secondary-bg rounded-xl border border-border-custom">
                  <MapPin className="h-4 w-4 text-primary-accent shrink-0" />
                  <div>
                    <p className="text-text-secondary text-[10px] mb-0.5">Location</p>
                    <p className="font-semibold text-text-primary">{[client.city, client.state].filter(Boolean).join(', ')}</p>
                  </div>
                </div>
              )}
              <div className="flex items-center gap-2.5 p-3 bg-secondary-bg rounded-xl border border-border-custom">
                <Clock className="h-4 w-4 text-primary-accent shrink-0" />
                <div>
                  <p className="text-text-secondary text-[10px] mb-0.5">Last Activity</p>
                  <p className="font-semibold text-text-primary">{daysSince(lastActivity)} days ago</p>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Action Bar */}
          <div className="flex flex-wrap gap-2 mt-5 pt-5 border-t border-border-custom">
            <button
              onClick={copyPhone}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border-custom bg-primary-bg text-xs font-semibold text-text-secondary hover:text-text-primary hover:border-primary-accent/40 transition-all cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy Number
            </button>
            <a
              href={`tel:${client.phone}`}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-green-500/20 bg-green-500/5 text-xs font-semibold text-green-400 hover:bg-green-500/10 transition-all cursor-pointer"
            >
              <Phone className="h-3.5 w-3.5" />
              Call
            </a>
            {client.email && (
              <a
                href={`mailto:${client.email}`}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-500/20 bg-blue-500/5 text-xs font-semibold text-blue-400 hover:bg-blue-500/10 transition-all cursor-pointer"
              >
                <Mail className="h-3.5 w-3.5" />
                Email
              </a>
            )}
            <button
              onClick={openWhatsApp}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-500/20 bg-emerald-500/5 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/10 transition-all cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              WhatsApp
            </button>
            <button
              onClick={() => navigate(`/clients/edit/${client.id}`)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border-custom bg-primary-bg text-xs font-semibold text-text-secondary hover:text-text-primary hover:border-primary-accent/40 transition-all cursor-pointer"
            >
              <Edit className="h-3.5 w-3.5" />
              Edit Profile
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Stats Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {
            label: 'Appointments',
            value: appointments?.length || 0,
            icon: Calendar,
            color: 'text-blue-400',
            bg: 'bg-blue-500/10',
          },
          {
            label: 'Enquiries',
            value: enquiries?.length || 0,
            icon: MessageSquare,
            color: 'text-purple-400',
            bg: 'bg-purple-500/10',
          },
          {
            label: 'Notes Logged',
            value: client.notes?.length || 0,
            icon: FileText,
            color: 'text-amber-400',
            bg: 'bg-amber-500/10',
          },
          {
            label: 'Days as Client',
            value: daysSince(client.created_at),
            icon: TrendingUp,
            color: 'text-green-400',
            bg: 'bg-green-500/10',
          },
        ].map(stat => (
          <Card key={stat.label} className="bg-card-bg border-border-custom">
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`h-10 w-10 rounded-xl ${stat.bg} ${stat.color} flex items-center justify-center shrink-0`}>
                <stat.icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-2xl font-black text-text-primary">{stat.value}</p>
                <p className="text-[10px] text-text-secondary font-semibold">{stat.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Purchased Vehicle Details */}
      {(client.status === 'Booked' || client.status === 'Delivered' || displayVehicles.length > 0) && (
        <Card className="bg-card-bg border-border-custom relative overflow-hidden shadow-sm">
          <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500" />
          <CardContent className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400">
                  <Wrench className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                    Purchased Vehicle Details
                    {displayVehicles.length > 0 && (
                      <span className="text-[10px] font-extrabold bg-emerald-500/10 text-emerald-400 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                        {displayVehicles.length} {displayVehicles.length === 1 ? 'Vehicle' : 'Vehicles'}
                      </span>
                    )}
                  </h3>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenAddVehicleModal}
                  className="px-3.5 py-1.5 text-xs font-bold rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20 transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Vehicle
                </button>
                {client.purchased_car_id && (
                  <button
                    type="button"
                    onClick={handleOpenVehicleModal}
                    className="px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-secondary-bg text-text-secondary border border-border-custom hover:text-text-primary hover:border-primary-accent/40 hover:bg-slate-800/80 transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <Edit className="h-3.5 w-3.5" />
                    Edit Primary
                  </button>
                )}
              </div>
            </div>
            
            {displayVehicles.length === 0 ? (
              <div className="p-6 text-center bg-secondary-bg/50 border border-dashed border-border-custom rounded-2xl">
                <p className="text-xs text-text-secondary mb-3">No vehicle has been assigned to this client yet.</p>
                <button
                  type="button"
                  onClick={handleOpenAddVehicleModal}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-primary-accent text-white hover:bg-primary-accent/90 transition-all inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Purchased Vehicle
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {displayVehicles.map((item, idx) => {
                  const car = (allCars || []).find(c => c.id === item.carId);
                  const brand = car?.brand || item.carBrand || 'Vehicle';
                  const model = car?.model || item.carModel || '';
                  const variant = car?.variant || item.carVariant || '';

                  return (
                    <div
                      key={item.id}
                      className={`p-4 rounded-2xl bg-secondary-bg/50 border ${
                        idx === 0 ? 'border-emerald-500/30 bg-emerald-500/[0.02]' : 'border-border-custom/80'
                      } space-y-4 transition-all hover:border-border-custom`}
                    >
                      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                        <div
                          onClick={() => car && navigate(`/cars/view/${car.id}`)}
                          className={`flex items-center gap-3 p-2.5 bg-secondary-bg border border-border-custom/80 ${
                            car ? 'hover:border-emerald-500/40 cursor-pointer group' : ''
                          } rounded-xl transition-all shrink-0`}
                        >
                          <div className="h-10 w-14 rounded-lg overflow-hidden border border-border-custom shrink-0 bg-primary-bg">
                            {car?.images?.[0] ? (
                              <img src={car.images[0]} alt={model} className="h-full w-full object-cover" />
                            ) : (
                              <div className="h-full w-full flex items-center justify-center">
                                <CarIcon className="h-4 w-4 text-text-secondary" />
                              </div>
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-xs font-bold text-text-primary group-hover:text-emerald-400 transition-colors">
                                {brand} {model}
                              </h4>
                              {idx === 0 ? (
                                <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                  Primary
                                </span>
                              ) : (
                                <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-slate-800 text-text-secondary border border-border-custom">
                                  Vehicle #{idx + 1}
                                </span>
                              )}
                            </div>
                            {variant && <p className="text-[10px] text-text-secondary mt-0.5">{variant}</p>}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 md:gap-6 w-full md:w-auto pt-3 md:pt-0 border-t md:border-t-0 border-border-custom/60 text-xs">
                          <div>
                            <p className="text-text-secondary mb-0.5 font-bold uppercase tracking-wider text-[9px]">Chassis / VIN</p>
                            <p className="font-bold text-text-primary font-mono">{item.chassisNumber || '—'}</p>
                          </div>
                          <div>
                            <p className="text-text-secondary mb-0.5 font-bold uppercase tracking-wider text-[9px]">Purchase Date</p>
                            <p className="font-semibold text-text-primary">
                              {item.purchaseDate ? new Date(item.purchaseDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                            </p>
                          </div>
                          <div>
                            <p className="text-text-secondary mb-0.5 font-bold uppercase tracking-wider text-[9px]">Purchase Price</p>
                            <p className="font-bold text-emerald-400">
                              ₹{item.purchasePrice ? item.purchasePrice.toLocaleString('en-IN') : '0'}
                            </p>
                          </div>
                          <div>
                            <p className="text-text-secondary mb-0.5 font-bold uppercase tracking-wider text-[9px]">Delivery Date</p>
                            <p className="font-semibold text-text-primary">
                              {item.deliveryDate ? new Date(item.deliveryDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                            </p>
                          </div>
                        </div>
                      </div>

                      {item.invoiceNumber && (
                        <div className="pt-3 border-t border-border-custom/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <Receipt className="h-4 w-4 text-emerald-400 shrink-0" />
                            <span className="text-xs font-bold text-text-primary">
                              Financial Sale Invoice: <span className="font-mono text-primary-accent">{item.invoiceNumber}</span>
                            </span>
                            {item.saleStatus && (
                              <span className={`text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border ${
                                item.saleStatus === 'Paid' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' :
                                item.saleStatus === 'Overdue' ? 'bg-rose-500/10 text-rose-400 border-rose-500/30' :
                                item.saleStatus === 'Partial' ? 'bg-blue-500/10 text-blue-400 border-blue-500/30' :
                                'bg-amber-500/10 text-amber-400 border-amber-500/30'
                              }`}>
                                {item.saleStatus} (Due: ₹{(item.remainingBalance || 0).toLocaleString('en-IN')})
                              </span>
                            )}
                          </div>
                          {item.saleId && (
                            <button
                              type="button"
                              onClick={() => navigate(`/accounts/${item.saleId}`)}
                              className="text-xs font-bold px-3 py-1.5 rounded-xl bg-secondary-bg hover:bg-slate-800 text-text-secondary hover:text-primary-accent border border-border-custom hover:border-primary-accent/40 transition-all shrink-0 cursor-pointer flex items-center gap-1"
                            >
                              View Accounts Invoice & Ledger →
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Parts & Repair Bills */}
      <ClientPartsBills client={client} />

      {/* Interested Vehicles */}
      {interestedCars.length > 0 && (
        <Card className="bg-card-bg border-border-custom">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <CarIcon className="h-4 w-4 text-primary-accent" />
              <h3 className="text-sm font-bold text-text-primary">Interested Vehicles</h3>
              <span className="ml-auto text-[10px] font-bold text-text-secondary bg-secondary-bg border border-border-custom px-2 py-0.5 rounded-full">
                {interestedCars.length}
              </span>
            </div>
            <div className="flex flex-wrap gap-3">
              {interestedCars.map(car => (
                <button
                  key={car.id}
                  onClick={() => navigate(`/cars/view/${car.id}`)}
                  className="flex items-center gap-3 p-3 bg-secondary-bg border border-border-custom hover:border-primary-accent/40 rounded-xl transition-all cursor-pointer group"
                >
                  <div className="h-10 w-14 rounded-lg overflow-hidden border border-border-custom shrink-0 bg-primary-bg">
                    {car.images?.[0]
                      ? <img src={car.images[0]} alt={car.model} className="h-full w-full object-cover" />
                      : <div className="h-full w-full flex items-center justify-center"><CarIcon className="h-4 w-4 text-text-secondary" /></div>
                    }
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-bold text-text-primary group-hover:text-primary-accent transition-colors">{car.brand} {car.model}</p>
                    <p className="text-[10px] text-success font-semibold">{formatINR(car.price)}</p>
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 text-text-secondary opacity-0 group-hover:opacity-100 transition-opacity ml-1" />
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Address Block */}
      {(client.street || client.city || client.state) && (
        <Card className="bg-card-bg border-border-custom">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <MapPin className="h-4 w-4 text-primary-accent" />
              <h3 className="text-sm font-bold text-text-primary">Address</h3>
            </div>
            <p className="text-sm text-text-primary leading-relaxed">
              {[client.street, client.city, client.state, client.postal_code, client.country].filter(Boolean).join(', ')}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Tabs: Timeline / Appointments / Enquiries */}
      <div className="space-y-4">
        <div className="flex items-center gap-1 bg-card-bg border border-border-custom rounded-xl p-1 w-fit">
          {[
            { id: 'timeline', label: 'Notes & Timeline', icon: Activity },
            { id: 'appointments', label: 'Appointments', icon: Calendar },
            { id: 'enquiries', label: 'Enquiries', icon: MessageSquare },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer
                ${activeTab === tab.id
                  ? 'bg-primary-accent text-white shadow'
                  : 'text-text-secondary hover:text-text-primary'
                }`}
            >
              <tab.icon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>

        {/* TIMELINE / NOTES */}
        {activeTab === 'timeline' && (
          <Card className="bg-card-bg border-border-custom">
            <CardContent className="p-5 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                  <Activity className="h-4 w-4 text-primary-accent" />
                  Communication Notes
                </h3>
                <span className="text-[10px] font-bold text-text-secondary">{sortedNotes.length} note{sortedNotes.length !== 1 ? 's' : ''}</span>
              </div>

              {/* Add Note Input */}
              <div className="flex gap-2 items-end">
                <div className="flex-1">
                  <textarea
                    rows={2}
                    placeholder="Add a new note… (e.g. Customer called, interested in Treo SFT)"
                    value={newNote}
                    onChange={e => setNewNote(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handleAddNote();
                    }}
                    className="w-full bg-secondary-bg border border-border-custom rounded-xl text-sm px-4 py-2.5 text-text-primary placeholder:text-text-secondary outline-none focus:border-primary-accent focus:ring-1 focus:ring-primary-accent transition-all resize-none"
                  />
                  <p className="text-[10px] text-text-secondary mt-1">Ctrl+Enter to save</p>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleAddNote}
                  isLoading={isAddingNote}
                  disabled={!newNote.trim()}
                  className="h-11 shrink-0"
                  leftIcon={<Send className="h-4 w-4" />}
                >
                  Add Note
                </Button>
              </div>

              {/* Notes Timeline */}
              {sortedNotes.length === 0 ? (
                <div className="text-center py-8 text-text-secondary">
                  <FileText className="h-8 w-8 mx-auto mb-2 opacity-30" />
                  <p className="text-xs">No notes yet. Add the first note above.</p>
                </div>
              ) : (
                <div className="relative space-y-0">
                  {/* Timeline line */}
                  <div className="absolute left-[19px] top-2 bottom-2 w-px bg-border-custom" />

                  {sortedNotes.map((note) => (
                    <div key={note.id} className="flex gap-4 relative group pb-5 last:pb-0">
                      <div className="relative z-10 h-10 w-10 shrink-0 rounded-full bg-secondary-bg border border-border-custom flex items-center justify-center text-text-secondary">
                        <span className="text-[9px] font-black">{note.author?.[0] || 'A'}</span>
                      </div>
                      <div className="flex-1 bg-secondary-bg border border-border-custom rounded-xl p-3.5 min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-[10px] font-bold text-text-secondary">{note.author} · {formatDateTime(note.date, note.time)}</span>
                          <button
                            onClick={() => handleDeleteNote(note.id)}
                            className="text-text-secondary hover:text-danger transition-colors opacity-0 group-hover:opacity-100 cursor-pointer shrink-0"
                            title="Remove note"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="text-sm text-text-primary leading-relaxed">{note.message}</p>
                      </div>
                    </div>
                  ))}

                  {/* Created event */}
                  <div className="flex gap-4 relative">
                    <div className="relative z-10 h-10 w-10 shrink-0 rounded-full bg-success/10 border border-success/20 flex items-center justify-center text-success">
                      <CheckCircle2 className="h-4 w-4" />
                    </div>
                    <div className="flex-1 bg-success/5 border border-success/10 rounded-xl p-3.5">
                      <p className="text-[10px] font-bold text-text-secondary">System · {formatDate(client.created_at)}</p>
                      <p className="text-sm text-success font-semibold mt-1">Client profile created</p>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* APPOINTMENTS */}
        {activeTab === 'appointments' && (
          <Card className="bg-card-bg border-border-custom">
            <CardContent className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-primary-accent" />
                  Appointments
                </h3>
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Plus className="h-4 w-4" />}
                  onClick={() => navigate('/appointments')}
                >
                  Schedule
                </Button>
              </div>

              {!appointments || appointments.length === 0 ? (
                <div className="text-center py-8">
                  <Calendar className="h-8 w-8 mx-auto mb-2 opacity-30 text-text-secondary" />
                  <p className="text-xs text-text-secondary">No appointments recorded for this client.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {appointments.map(apt => (
                    <div
                      key={apt.id}
                      onClick={() => navigate(`/appointments/view/${apt.id}`)}
                      className="flex items-start gap-3 p-4 bg-secondary-bg hover:bg-secondary-bg/85 border border-border-custom hover:border-primary-accent/40 rounded-xl cursor-pointer transition-all duration-200"
                    >
                      <div className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0
                        ${apt.status === 'completed' ? 'bg-success/10 text-success' :
                          apt.status === 'cancelled' ? 'bg-danger/10 text-danger' :
                          'bg-blue-500/10 text-blue-400'}`}>
                        <Calendar className="h-4 w-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <p className="text-xs font-bold text-text-primary truncate">
                            {apt.appointment_type} {apt.car_name ? `— ${apt.car_name}` : ''}
                          </p>
                          <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full border shrink-0
                            ${apt.status === 'completed' ? 'bg-success/10 text-success border-success/20' :
                              apt.status === 'cancelled' ? 'bg-danger/10 text-danger border-danger/20' :
                              'bg-blue-500/10 text-blue-400 border-blue-500/20'}`}>
                            {apt.status.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-[10px] text-text-secondary">{apt.date} · {apt.time}</p>
                        {apt.notes && <p className="text-[11px] text-text-secondary mt-1.5 leading-relaxed">{apt.notes}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* ENQUIRIES */}
        {activeTab === 'enquiries' && (
          <Card className="bg-card-bg border-border-custom">
            <CardContent className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-primary-accent" />
                  Enquiries
                </h3>
              </div>

              {!enquiries || enquiries.length === 0 ? (
                <div className="text-center py-8">
                  <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-30 text-text-secondary" />
                  <p className="text-xs text-text-secondary">No enquiries linked to this client.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {enquiries.map(enq => (
                    <div
                      key={enq.id}
                      onClick={() => navigate(`/enquiries/${enq.id}`)}
                      className="p-4 bg-secondary-bg hover:bg-secondary-bg/85 border border-border-custom hover:border-primary-accent/40 rounded-xl space-y-2 cursor-pointer transition-all duration-200"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-text-primary truncate">{enq.vehicle_name || 'General Enquiry'}</p>
                        <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full border shrink-0
                          ${enq.status === 'resolved' ? 'bg-success/10 text-success border-success/20' :
                            enq.status === 'read' ? 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20' :
                            'bg-blue-500/10 text-blue-400 border-blue-500/20'}`}>
                          {enq.status.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-[11px] text-text-secondary leading-relaxed">{enq.message}</p>
                      <p className="text-[10px] text-text-secondary">{formatDate(enq.created_at)}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Delete Confirm */}
      <ConfirmDialog
        isOpen={deleteOpen}
        title="Archive Client?"
        message={`This will soft-delete ${fullName}'s profile. You can restore it from the database later.`}
        confirmText="Archive"
        variant="danger"
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteOpen(false)}
      />

      {/* Purchased Vehicle Edit Modal */}
      {isVehicleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm shadow-inner" onClick={() => setIsVehicleModalOpen(false)} />
          <Card className="relative bg-card-bg border-border-custom max-w-md w-full shadow-2xl z-10 animate-scale-in">
            <div className="px-6 py-4.5 border-b border-border-custom flex items-center justify-between">
              <h3 className="text-sm font-black text-text-primary tracking-tight">
                {isAddVehicleMode
                  ? 'Add New Vehicle Purchase'
                  : client.purchased_car_id
                  ? 'Edit Primary Vehicle Details'
                  : 'Assign Purchased Vehicle'}
              </h3>
              <button
                onClick={() => setIsVehicleModalOpen(false)}
                className="text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
            <CardContent className="p-6 space-y-4">
              {/* Select Car */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider block">
                  Select Vehicle from Inventory
                </label>
                <select
                  value={modalPurchasedCarId}
                  onChange={e => handleCarSelect(e.target.value)}
                  className="w-full h-12 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm px-4 text-text-primary outline-none cursor-pointer transition-all"
                >
                  <option value="">Choose Vehicle Model</option>
                  {(allCars || []).map(car => (
                    <option key={car.id} value={car.id}>
                      {car.brand} {car.model} {car.variant ? `(${car.variant})` : ''} — {formatINR(car.price)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Chassis Number */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider block">
                  Chassis Number
                </label>
                {!modalPurchasedCarId ? (
                  <div className="w-full h-12 bg-secondary-bg/50 border border-border-custom rounded-xl text-xs px-4 text-text-secondary flex items-center">
                    Select a vehicle model first
                  </div>
                ) : isLoadingModalChassis ? (
                  <div className="w-full h-12 bg-secondary-bg border border-border-custom rounded-xl text-xs px-4 text-text-secondary flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-primary-accent" /> Loading available chassis...
                  </div>
                ) : modalAvailableChassis.length === 0 ? (
                  <div className="space-y-1">
                    <div className="w-full h-12 bg-danger/10 border border-danger/30 rounded-xl text-xs px-4 text-danger font-semibold flex items-center">
                      No available chassis for this vehicle.
                    </div>
                    <p className="text-[10px] text-danger font-medium">
                      ⚠️ Add stock or chassis entries before marking vehicle as delivered.
                    </p>
                  </div>
                ) : (
                  <select
                    value={modalChassis}
                    onChange={e => setModalChassis(e.target.value)}
                    className="w-full h-12 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm px-4 text-text-primary outline-none cursor-pointer transition-all font-mono font-bold"
                  >
                    <option value="">Select Chassis Number</option>
                    {modalAvailableChassis.map(ch => (
                      <option key={ch.id} value={ch.chassis_number}>
                        {ch.chassis_number} {ch.assigned_client_id === client?.id ? '(Currently Owned)' : ''}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Purchase Date & Price */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider block">
                    Purchase Date
                  </label>
                  <input
                    type="date"
                    value={modalPurchaseDate}
                    onChange={e => setModalPurchaseDate(e.target.value)}
                    className="w-full h-12 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm px-4 text-text-primary outline-none transition-all cursor-pointer"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider block">
                    Purchase Price (₹)
                  </label>
                  <input
                    type="number"
                    placeholder="Catalog Price"
                    value={modalPurchasePrice}
                    onChange={e => setModalPurchasePrice(e.target.value)}
                    className="w-full h-12 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm px-4 text-text-primary outline-none transition-all"
                  />
                </div>
              </div>

              {/* Delivery Date */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider block">
                  Delivery Date (Optional)
                </label>
                <input
                  type="date"
                  value={modalDeliveryDate}
                  onChange={e => setModalDeliveryDate(e.target.value)}
                  className="w-full h-12 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm px-4 text-text-primary outline-none transition-all cursor-pointer"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-3 pt-3 border-t border-border-custom/50">
                <Button
                  variant="ghost"
                  onClick={() => setIsVehicleModalOpen(false)}
                  className="font-bold text-xs cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  onClick={handleSaveVehicle}
                  isLoading={isSavingVehicle}
                  disabled={!modalPurchasedCarId}
                  className="font-bold text-xs cursor-pointer"
                >
                  {isAddVehicleMode ? 'Add Vehicle Purchase' : 'Save Vehicle Details'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default ClientDetails;
