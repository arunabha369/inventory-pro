import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  User,
  Car as CarIcon,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Save,
  Search,
  Phone,
  Clock,
  UserCheck,
  Zap
} from 'lucide-react';
import { appointmentService } from '../services/appointmentService';
import { clientService } from '../services/clientService';
import { carService } from '../services/carService';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent } from '../components/ui/Card';
import type { AppointmentType, AppointmentStatus, Client, Car } from '../types';
import { localDateStr } from '../utils/date';

// --- Constants ---
const APPOINTMENT_TYPES: AppointmentType[] = ['Test Drive', 'Delivery', 'Inspection', 'Service', 'Meeting'];
const APPOINTMENT_STATUSES: AppointmentStatus[] = ['scheduled', 'completed', 'cancelled', 'rescheduled'];
const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120];

const STEPS = [
  { id: 'client', label: 'Client', icon: User },
  { id: 'vehicle', label: 'Vehicle', icon: CarIcon },
  { id: 'details', label: 'Details', icon: Calendar },
  { id: 'review', label: 'Review', icon: CheckCircle2 },
];

// --- Type colors ---
const typeColor = (t: AppointmentType) => {
  switch (t) {
    case 'Test Drive': return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
    case 'Delivery': return 'bg-green-500/10 text-green-400 border-green-500/20';
    case 'Inspection': return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
    case 'Service': return 'bg-purple-500/10 text-purple-400 border-purple-500/20';
    case 'Meeting': return 'bg-slate-500/10 text-text-secondary border-border-custom';
    default: return 'bg-slate-500/10 text-text-secondary border-border-custom';
  }
};

// --- Form Data ---
interface FormData {
  client_id: string;
  client_name: string;
  client_phone: string;
  car_id: string;
  car_name: string;
  appointment_type: AppointmentType;
  date: string;
  time: string;
  estimated_duration: number;
  status: AppointmentStatus;
  notes: string;
  assigned_staff: string;
}

interface FormErrors {
  client_id?: string;
  date?: string;
  time?: string;
  notes?: string;
}

const todayStr = () => localDateStr();

// --- Component ---
export const AppointmentForm: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const isEditMode = !!id;

  const [currentStep, setCurrentStep] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(isEditMode);
  const [errors, setErrors] = useState<FormErrors>({});

  const [clients, setClients] = useState<Client[]>([]);
  const [cars, setCars] = useState<Car[]>([]);
  const [clientSearch, setClientSearch] = useState('');
  const [carSearch, setCarSearch] = useState('');

  const [form, setForm] = useState<FormData>({
    client_id: '',
    client_name: '',
    client_phone: '',
    car_id: '',
    car_name: '',
    appointment_type: 'Test Drive',
    date: '',
    time: '',
    estimated_duration: 60,
    status: 'scheduled',
    notes: '',
    assigned_staff: 'Admin',
  });

  // Load clients and cars
  useEffect(() => {
    clientService.list({}, 'name_asc', 1, 200).then(r => setClients(r.clients));
    carService.list({}, 'newest', 1, 200).then(r => setCars(r.cars));
  }, []);

  // Prefill client/car from query parameters if provided (e.g. from Enquiry detail conversion redirect)
  useEffect(() => {
    if (isEditMode || clients.length === 0) return;
    const queryParams = new URLSearchParams(location.search);
    const paramClientId = queryParams.get('clientId');
    const paramCarId = queryParams.get('carId');

    if (paramClientId) {
      const matchedClient = clients.find(c => c.id === paramClientId);
      if (matchedClient) {
        setForm(prev => ({
          ...prev,
          client_id: matchedClient.id,
          client_name: `${matchedClient.first_name} ${matchedClient.last_name || ''}`.trim(),
          client_phone: matchedClient.phone
        }));
      }
    }

    if (paramCarId && cars.length > 0) {
      const matchedCar = cars.find(c => c.id === paramCarId);
      if (matchedCar) {
        setForm(prev => ({
          ...prev,
          car_id: matchedCar.id,
          car_name: `${matchedCar.brand} ${matchedCar.model}${matchedCar.variant ? ' ' + matchedCar.variant : ''}`
        }));
      }
    }
  }, [clients, cars, location.search, isEditMode]);

  // Load existing appointment in edit mode
  useEffect(() => {
    if (!isEditMode) return;
    appointmentService.get(id!).then(apt => {
      if (!apt) { toast.error('Appointment not found'); navigate('/appointments'); return; }
      setForm({
        client_id: apt.client_id,
        client_name: apt.client_name,
        client_phone: apt.client_phone || '',
        car_id: apt.car_id || '',
        car_name: apt.car_name || '',
        appointment_type: apt.appointment_type,
        date: apt.date,
        time: apt.time,
        estimated_duration: apt.estimated_duration || 60,
        status: apt.status,
        notes: apt.notes || '',
        assigned_staff: apt.assigned_staff || 'Admin',
      });
      setIsLoading(false);
    });
  }, [isEditMode, id, navigate]);

  const setField = <K extends keyof FormData>(key: K, value: FormData[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
    if (errors[key as keyof FormErrors]) setErrors(prev => ({ ...prev, [key]: undefined }));
  };

  const selectClient = (c: Client) => {
    setForm(prev => ({
      ...prev,
      client_id: c.id,
      client_name: `${c.first_name} ${c.last_name || ''}`.trim(),
      client_phone: c.phone,
    }));
    setClientSearch('');
    setErrors(prev => ({ ...prev, client_id: undefined }));
  };

  const selectCar = (c: Car) => {
    setForm(prev => ({ ...prev, car_id: c.id, car_name: `${c.brand} ${c.model}${c.variant ? ' ' + c.variant : ''}` }));
    setCarSearch('');
  };

  const clearCar = () => setForm(prev => ({ ...prev, car_id: '', car_name: '' }));

  const validateStep = (step: number): FormErrors => {
    const errs: FormErrors = {};
    if (step === 0 && !form.client_id) errs.client_id = 'Please select a client.';
    if (step === 2) {
      if (!form.date) errs.date = 'Appointment date is required.';
      else if (form.date < todayStr() && !isEditMode) errs.date = 'Date cannot be in the past.';
      if (!form.time) errs.time = 'Appointment time is required.';
      if (form.notes.length > 5000) errs.notes = 'Notes cannot exceed 5000 characters.';
    }
    return errs;
  };

  const handleNext = () => {
    const errs = validateStep(currentStep);
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    setErrors({});
    setCurrentStep(s => Math.min(s + 1, STEPS.length - 1));
  };

  const handleBack = () => { setErrors({}); setCurrentStep(s => Math.max(s - 1, 0)); };

  const handleSubmit = async () => {
    const step0 = validateStep(0);
    const step2 = validateStep(2);
    const allErrs = { ...step0, ...step2 };
    if (Object.keys(allErrs).length > 0) {
      toast.error('Please fix validation errors.');
      setErrors(allErrs);
      if (step0.client_id) setCurrentStep(0);
      else if (step2.date || step2.time) setCurrentStep(2);
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        client_id: form.client_id,
        client_name: form.client_name,
        client_phone: form.client_phone || null,
        car_id: form.car_id || null,
        car_name: form.car_name || null,
        appointment_type: form.appointment_type,
        date: form.date,
        time: form.time,
        estimated_duration: form.estimated_duration,
        status: form.status,
        notes: form.notes,
        assigned_staff: form.assigned_staff || null,
      };

      if (isEditMode) {
        await appointmentService.update(id!, payload);
        toast.success('Appointment updated!');
        navigate(`/appointments/view/${id}`);
      } else {
        const created = await appointmentService.create(payload);
        toast.success('Appointment scheduled!');
        navigate(`/appointments/view/${created.id}`);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to save appointment');
    } finally {
      setIsSaving(false);
    }
  };

  const filteredClients = clients.filter(c =>
    `${c.first_name} ${c.last_name || ''} ${c.phone}`.toLowerCase().includes(clientSearch.toLowerCase())
  );

  const filteredCars = cars.filter(c =>
    `${c.brand} ${c.model} ${c.variant || ''} ${c.year}`.toLowerCase().includes(carSearch.toLowerCase())
  );

  const selectedClient = clients.find(c => c.id === form.client_id);
  const selectedCar = cars.find(c => c.id === form.car_id);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[60vh] animate-pulse">
        <div className="text-center space-y-3">
          <div className="h-12 w-12 rounded-full bg-primary-accent/20 mx-auto" />
          <p className="text-text-secondary text-sm">Loading appointment…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl mx-auto pb-12">
      {/* Header */}
      <div className="flex items-center gap-4 border-b border-border-custom pb-5">
        <button onClick={() => navigate('/appointments')} className="p-2 text-text-secondary hover:text-text-primary hover:bg-card-bg rounded-xl transition-colors cursor-pointer">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-2xl font-black text-text-primary tracking-tight">
            {isEditMode ? 'Edit Appointment' : 'Create Appointment'}
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            {isEditMode ? 'Update appointment details.' : 'Schedule a new customer appointment.'}
          </p>
        </div>
      </div>

      {/* Step Navigator */}
      <div className="flex items-center gap-0 overflow-x-auto pb-1">
        {STEPS.map((step, idx) => {
          const Icon = step.icon;
          const isActive = idx === currentStep;
          const isCompleted = idx < currentStep;
          return (
            <React.Fragment key={step.id}>
              <button
                onClick={() => idx < currentStep && setCurrentStep(idx)}
                disabled={idx > currentStep}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer
                  ${isActive ? 'bg-primary-accent text-white shadow-md shadow-primary-accent/20'
                    : isCompleted ? 'text-success bg-success/10 border border-success/20 hover:bg-success/20'
                    : 'text-text-secondary bg-card-bg border border-border-custom opacity-60 cursor-default'}`}
              >
                {isCompleted ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                <span className="hidden sm:inline">{step.label}</span>
              </button>
              {idx < STEPS.length - 1 && (
                <div className={`h-px flex-1 min-w-4 transition-colors ${isCompleted ? 'bg-success/40' : 'bg-border-custom'}`} />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Step Content */}
      <Card className="bg-card-bg border-border-custom">
        <CardContent className="p-6 space-y-5">

          {/* STEP 1: Client Selection */}
          {currentStep === 0 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-bold text-text-primary">Client Information</h2>
                <p className="text-xs text-text-secondary mt-0.5">Search and select the client for this appointment.</p>
              </div>

              {/* Selected Client Card */}
              {selectedClient ? (
                <div className="flex items-center gap-4 p-4 bg-success/5 border border-success/20 rounded-xl">
                  <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center text-white font-black text-sm shrink-0">
                    {selectedClient.first_name[0]}{selectedClient.last_name?.[0] || ''}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-bold text-text-primary">{form.client_name}</p>
                    <p className="text-xs text-text-secondary flex items-center gap-1"><Phone className="h-3 w-3" />{form.client_phone}</p>
                  </div>
                  <button onClick={() => setForm(prev => ({ ...prev, client_id: '', client_name: '', client_phone: '' }))} className="text-xs text-text-secondary hover:text-danger font-semibold cursor-pointer px-2 py-1 border border-border-custom rounded-lg">
                    Change
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary" />
                    <input
                      type="text"
                      placeholder="Search by name or phone number…"
                      value={clientSearch}
                      onChange={e => setClientSearch(e.target.value)}
                      className="w-full h-11 pl-10 pr-4 bg-secondary-bg border border-border-custom rounded-xl text-sm text-text-primary placeholder:text-text-secondary outline-none focus:border-primary-accent transition-all"
                      autoFocus
                    />
                  </div>
                  {errors.client_id && <p className="text-xs text-danger">{errors.client_id}</p>}
                  <div className="max-h-64 overflow-y-auto space-y-1.5 scrollbar-thin pr-1">
                    {filteredClients.length === 0 ? (
                      <p className="text-xs text-text-secondary text-center py-6">No clients found. <button onClick={() => navigate('/clients/add')} className="text-primary-accent cursor-pointer hover:underline">Add a client first.</button></p>
                    ) : (
                      filteredClients.slice(0, 20).map(c => (
                        <button key={c.id} onClick={() => selectClient(c)}
                          className="w-full flex items-center gap-3 p-3 rounded-xl border border-border-custom bg-primary-bg hover:border-primary-accent/50 hover:bg-card-bg text-left transition-all cursor-pointer">
                          <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center text-white font-black text-xs shrink-0">
                            {c.first_name[0]}{c.last_name?.[0] || ''}
                          </div>
                          <div>
                            <p className="text-xs font-bold text-text-primary">{c.first_name} {c.last_name || ''}</p>
                            <p className="text-[10px] text-text-secondary">{c.phone}</p>
                          </div>
                          <span className={`ml-auto text-[9px] font-extrabold px-2 py-0.5 rounded-full border ${
                            c.status === 'Booked' || c.status === 'Delivered' ? 'bg-success/10 text-success border-success/20' :
                            c.status === 'Lead' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                            'bg-secondary-bg text-text-secondary border-border-custom'
                          }`}>{c.status}</span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 2: Vehicle Selection (Optional) */}
          {currentStep === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-bold text-text-primary">Vehicle Information</h2>
                <p className="text-xs text-text-secondary mt-0.5">Optionally link an electric auto from the catalog.</p>
              </div>

              {selectedCar ? (
                <div className="flex items-center gap-4 p-4 bg-success/5 border border-success/20 rounded-xl">
                  <div className="h-12 w-16 rounded-lg overflow-hidden border border-border-custom shrink-0 bg-secondary-bg flex items-center justify-center">
                    {selectedCar.images?.[0]
                      ? <img src={selectedCar.images[0]} alt={selectedCar.model} className="h-full w-full object-cover" />
                      : <CarIcon className="h-5 w-5 text-text-secondary" />}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-bold text-text-primary">{form.car_name}</p>
                    <p className="text-[10px] text-success font-semibold">₹{selectedCar.price.toLocaleString('en-IN')}</p>
                  </div>
                  <button onClick={clearCar} className="text-xs text-text-secondary hover:text-danger font-semibold cursor-pointer px-2 py-1 border border-border-custom rounded-lg">Remove</button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary" />
                    <input
                      type="text"
                      placeholder="Search vehicles by brand or model…"
                      value={carSearch}
                      onChange={e => setCarSearch(e.target.value)}
                      className="w-full h-11 pl-10 pr-4 bg-secondary-bg border border-border-custom rounded-xl text-sm text-text-primary placeholder:text-text-secondary outline-none focus:border-primary-accent transition-all"
                    />
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-1.5 scrollbar-thin pr-1">
                    {filteredCars.slice(0, 15).map(c => (
                      <button key={c.id} onClick={() => selectCar(c)}
                        className="w-full flex items-center gap-3 p-3 rounded-xl border border-border-custom bg-primary-bg hover:border-primary-accent/50 hover:bg-card-bg text-left transition-all cursor-pointer">
                        <div className="h-10 w-14 rounded-lg overflow-hidden border border-border-custom shrink-0 bg-secondary-bg flex items-center justify-center">
                          {c.images?.[0]
                            ? <img src={c.images[0]} alt={c.model} className="h-full w-full object-cover" />
                            : <CarIcon className="h-4 w-4 text-text-secondary" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-text-primary truncate">{c.brand} {c.model}</p>
                          <p className="text-[10px] text-text-secondary">{c.year} · {c.fuel_type}</p>
                        </div>
                        <p className="text-[10px] font-bold text-success shrink-0">₹{c.price.toLocaleString('en-IN')}</p>
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-text-secondary text-center">Vehicle is optional — skip if not needed.</p>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: Appointment Details */}
          {currentStep === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-bold text-text-primary">Appointment Details</h2>
                <p className="text-xs text-text-secondary mt-0.5">Schedule the date, time, and type of appointment.</p>
              </div>

              {/* Type Selection */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Appointment Type</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {APPOINTMENT_TYPES.map(t => (
                    <button key={t} type="button" onClick={() => setField('appointment_type', t)}
                      className={`px-3 py-2.5 rounded-xl text-xs font-bold border text-left transition-all cursor-pointer
                        ${form.appointment_type === t ? typeColor(t) + ' ring-1 ring-current' : 'bg-primary-bg border-border-custom text-text-secondary hover:border-primary-accent/40'}`}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Date & Time */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Date <span className="text-danger">*</span></label>
                  <input
                    type="date"
                    value={form.date}
                    min={isEditMode ? undefined : todayStr()}
                    onChange={e => setField('date', e.target.value)}
                    className="w-full h-12 bg-secondary-bg border border-border-custom rounded-xl text-sm px-4 text-text-primary outline-none focus:border-primary-accent focus:ring-1 focus:ring-primary-accent transition-all cursor-pointer"
                  />
                  {errors.date && <p className="text-xs text-danger">{errors.date}</p>}
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Time <span className="text-danger">*</span></label>
                  <input
                    type="time"
                    value={form.time}
                    onChange={e => setField('time', e.target.value)}
                    className="w-full h-12 bg-secondary-bg border border-border-custom rounded-xl text-sm px-4 text-text-primary outline-none focus:border-primary-accent focus:ring-1 focus:ring-primary-accent transition-all cursor-pointer"
                  />
                  {errors.time && <p className="text-xs text-danger">{errors.time}</p>}
                </div>
              </div>

              {/* Duration, Staff, Status */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider flex items-center gap-1"><Clock className="h-3 w-3" /> Duration</label>
                  <select value={form.estimated_duration} onChange={e => setField('estimated_duration', Number(e.target.value))}
                    className="w-full h-12 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm px-4 text-text-primary outline-none cursor-pointer transition-all">
                    {DURATION_OPTIONS.map(d => <option key={d} value={d}>{d} min</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider flex items-center gap-1"><UserCheck className="h-3 w-3" /> Assigned Staff</label>
                  <Input placeholder="e.g. Admin" value={form.assigned_staff} onChange={e => setField('assigned_staff', e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider flex items-center gap-1"><Zap className="h-3 w-3" /> Status</label>
                  <select value={form.status} onChange={e => setField('status', e.target.value as AppointmentStatus)}
                    className="w-full h-12 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm px-4 text-text-primary outline-none cursor-pointer transition-all capitalize">
                    {APPOINTMENT_STATUSES.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
                  </select>
                </div>
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider flex items-center justify-between">
                  Notes
                  <span className={`font-normal ${form.notes.length > 4800 ? 'text-warning' : 'text-text-secondary'}`}>{form.notes.length}/5000</span>
                </label>
                <textarea rows={4} maxLength={5000} value={form.notes} onChange={e => setField('notes', e.target.value)}
                  placeholder="Any special instructions, requirements, or context for this appointment…"
                  className="w-full bg-secondary-bg border border-border-custom rounded-xl text-sm px-4 py-3 text-text-primary placeholder:text-text-secondary outline-none focus:border-primary-accent focus:ring-1 focus:ring-primary-accent transition-all resize-none" />
                {errors.notes && <p className="text-xs text-danger">{errors.notes}</p>}
              </div>
            </div>
          )}

          {/* STEP 4: Review */}
          {currentStep === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-bold text-text-primary">Review & Save</h2>
                <p className="text-xs text-text-secondary mt-0.5">Confirm all appointment details before scheduling.</p>
              </div>

              <div className="space-y-3">
                {/* Client */}
                <div className="rounded-xl border border-border-custom overflow-hidden">
                  <div className="bg-secondary-bg px-4 py-2.5 flex items-center gap-2 border-b border-border-custom">
                    <User className="h-3.5 w-3.5 text-primary-accent" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary">Client</span>
                  </div>
                  <div className="p-4 grid grid-cols-2 gap-3 text-xs">
                    <div><p className="text-text-secondary mb-0.5">Name</p><p className="font-bold text-text-primary">{form.client_name}</p></div>
                    <div><p className="text-text-secondary mb-0.5">Phone</p><p className="font-bold text-text-primary">{form.client_phone || '—'}</p></div>
                  </div>
                </div>

                {/* Vehicle */}
                <div className="rounded-xl border border-border-custom overflow-hidden">
                  <div className="bg-secondary-bg px-4 py-2.5 flex items-center gap-2 border-b border-border-custom">
                    <CarIcon className="h-3.5 w-3.5 text-primary-accent" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary">Vehicle</span>
                  </div>
                  <div className="p-4 text-xs">
                    <p className="font-semibold text-text-primary">{form.car_name || 'No vehicle linked'}</p>
                  </div>
                </div>

                {/* Details */}
                <div className="rounded-xl border border-border-custom overflow-hidden">
                  <div className="bg-secondary-bg px-4 py-2.5 flex items-center gap-2 border-b border-border-custom">
                    <Calendar className="h-3.5 w-3.5 text-primary-accent" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary">Appointment Details</span>
                  </div>
                  <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    <div><p className="text-text-secondary mb-0.5">Type</p>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${typeColor(form.appointment_type)}`}>{form.appointment_type}</span>
                    </div>
                    <div><p className="text-text-secondary mb-0.5">Date</p><p className="font-bold text-text-primary">{form.date}</p></div>
                    <div><p className="text-text-secondary mb-0.5">Time</p><p className="font-bold text-text-primary">{form.time}</p></div>
                    <div><p className="text-text-secondary mb-0.5">Duration</p><p className="font-semibold text-text-primary">{form.estimated_duration} min</p></div>
                    <div><p className="text-text-secondary mb-0.5">Staff</p><p className="font-semibold text-text-primary">{form.assigned_staff || '—'}</p></div>
                    <div><p className="text-text-secondary mb-0.5">Status</p><p className="font-semibold text-text-primary capitalize">{form.status}</p></div>
                  </div>
                  {form.notes && (
                    <div className="px-4 pb-4 pt-0 text-xs border-t border-border-custom">
                      <p className="text-text-secondary mb-1 mt-3">Notes</p>
                      <p className="text-text-primary leading-relaxed">{form.notes}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Navigation */}
      <div className="flex items-center justify-between pt-1">
        <Button variant="ghost" onClick={currentStep === 0 ? () => navigate('/appointments') : handleBack} leftIcon={<ChevronLeft className="h-4 w-4" />}>
          {currentStep === 0 ? 'Cancel' : 'Back'}
        </Button>
        {currentStep < STEPS.length - 1 ? (
          <Button variant="primary" onClick={handleNext} rightIcon={<ChevronRight className="h-4 w-4" />}>Next</Button>
        ) : (
          <Button variant="primary" onClick={handleSubmit} isLoading={isSaving} leftIcon={<Save className="h-4 w-4" />}>
            {isEditMode ? 'Save Changes' : 'Schedule Appointment'}
          </Button>
        )}
      </div>
    </div>
  );
};

export default AppointmentForm;
