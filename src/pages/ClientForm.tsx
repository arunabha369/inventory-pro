import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  User,
  Phone,
  Mail,
  MapPin,
  Car as CarIcon,
  FileText,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Save,
  ArrowLeft,
  Briefcase,
  Building2,
  X,
  Search,
  Wrench,
  Loader2
} from 'lucide-react';
import { clientService } from '../services/clientService';
import { carService } from '../services/carService';
import { accountService } from '../services/accountService';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent } from '../components/ui/Card';
import type { ClientStatus, ClientNote, Car, VehicleChassis, SaleWithDetails } from '../types';
import { localDateStr } from '../utils/date';
import { invalidateSalesAndStock } from '../utils/invalidateQueries';

// --- Constants ---
const CLIENT_STATUSES: ClientStatus[] = [
  'Lead', 'Interested', 'Appointment Scheduled', 'Negotiation', 'Booked', 'Delivered', 'Inactive'
];

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Delhi', 'Jammu & Kashmir', 'Ladakh', 'Chandigarh', 'Puducherry'
];

const STEPS = [
  { id: 'basic', label: 'Basic Info', icon: User },
  { id: 'address', label: 'Address', icon: MapPin },
  { id: 'vehicles', label: 'Vehicles', icon: CarIcon },
  { id: 'notes', label: 'Notes', icon: FileText },
  { id: 'review', label: 'Review', icon: CheckCircle2 },
];

// --- Validation ---
interface FormErrors {
  first_name?: string;
  phone?: string;
  email?: string;
  status?: string;
}

function validateStep1(data: Partial<ClientFormData>): FormErrors {
  const errors: FormErrors = {};
  
  if (!data.first_name?.trim()) {
    errors.first_name = 'First name is required.';
  } else if (!/^[a-zA-Z\s.-]+$/.test(data.first_name.trim())) {
    errors.first_name = 'First name can only contain letters, spaces, dots, or hyphens.';
  }

  if (!data.phone?.trim()) {
    errors.phone = 'Phone number is required.';
  } else {
    const cleanVal = data.phone.trim();
    if (!/^[+\s\d()-]+$/.test(cleanVal)) {
      errors.phone = 'Phone number can only contain digits, spaces, hyphens, and a leading plus (+).';
    } else {
      const digits = cleanVal.replace(/\D/g, '');
      // Expect 10 digits or 12 digits (with 91 prefix)
      if (!(digits.length === 10 || (digits.length === 12 && digits.startsWith('91')))) {
        errors.phone = 'Please enter a valid 10-digit mobile number.';
      }
    }
  }

  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    errors.email = 'Enter a valid email address.';
  }

  return errors;
}

// --- Types ---
interface ClientFormData {
  first_name: string;
  last_name: string;
  phone: string;
  email: string;
  occupation: string;
  company: string;
  status: ClientStatus;
  street: string;
  city: string;
  state: string;
  country: string;
  postal_code: string;
  interested_car_ids: string[];
  initial_note: string;
  purchased_car_id: string | null;
  chassis_number: string;
  purchase_date: string;
  purchase_price: string;
  delivery_date: string;
}

// --- Component ---
export const ClientForm: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditMode = !!id;

  const queryClient = useQueryClient();

  const [currentStep, setCurrentStep] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(isEditMode);
  const [errors, setErrors] = useState<FormErrors>({});
  const [availableCars, setAvailableCars] = useState<Car[]>([]);
  const [carSearch, setCarSearch] = useState('');

  // Chassis & Existing Sales state
  const [availableChassis, setAvailableChassis] = useState<VehicleChassis[]>([]);
  const [isLoadingChassis, setIsLoadingChassis] = useState(false);
  const [existingSales, setExistingSales] = useState<SaleWithDetails[]>([]);
  const [originalStatus, setOriginalStatus] = useState<ClientStatus | null>(null);

  // Load existing sales if in edit mode
  useEffect(() => {
    if (isEditMode && id) {
      accountService.getAllSalesByClientId(id).then(sales => setExistingSales(sales)).catch(() => {});
    }
  }, [isEditMode, id]);

  const [form, setForm] = useState<ClientFormData>({
    first_name: '',
    last_name: '',
    phone: '+91 ',
    email: '',
    occupation: '',
    company: '',
    status: 'Lead',
    street: '',
    city: '',
    state: '',
    country: 'India',
    postal_code: '',
    interested_car_ids: [],
    initial_note: '',
    purchased_car_id: null,
    chassis_number: '',
    purchase_date: '',
    purchase_price: '',
    delivery_date: '',
  });

  // Load cars for selection
  useEffect(() => {
    carService.list({}, 'newest', 1, 100).then(({ cars }) => setAvailableCars(cars));
  }, []);

  // Fetch available chassis dynamically when purchased vehicle is selected
  useEffect(() => {
    if (form.purchased_car_id) {
      setIsLoadingChassis(true);
      carService.getAvailableChassisForVehicle(form.purchased_car_id, isEditMode ? id : null)
        .then(chs => {
          setAvailableChassis(chs);
          // If no chassis is currently set or current set chassis isn't in options, auto-select first available
          if (chs.length > 0) {
            setForm(prev => chs.some(c => c.chassis_number === prev.chassis_number)
              ? prev
              : { ...prev, chassis_number: chs[0].chassis_number });
          }
        })
        .finally(() => setIsLoadingChassis(false));
    } else {
      setAvailableChassis([]);
    }
  }, [form.purchased_car_id, id, isEditMode]);

  // Load existing client in edit mode
  useEffect(() => {
    if (!isEditMode) return;
    const loadClient = async () => {
      try {
        const client = await clientService.get(id!);
        if (!client) {
          toast.error('Client not found');
          navigate('/clients');
          return;
        }
        setOriginalStatus(client.status);
        setForm({
          first_name: client.first_name || '',
          last_name: client.last_name || '',
          phone: client.phone || '+91 ',
          email: client.email || '',
          occupation: client.occupation || '',
          company: client.company || '',
          status: client.status || 'Lead',
          street: client.street || '',
          city: client.city || '',
          state: client.state || '',
          country: client.country || 'India',
          postal_code: client.postal_code || '',
          interested_car_ids: client.interested_car_ids || [],
          initial_note: '',
          purchased_car_id: client.purchased_car_id || null,
          chassis_number: client.chassis_number || '',
          purchase_date: client.purchase_date || '',
          purchase_price: client.purchase_price ? String(client.purchase_price) : '',
          delivery_date: client.delivery_date || '',
        });
      } catch {
        toast.error('Failed to load client data');
        navigate('/clients');
      } finally {
        setIsLoading(false);
      }
    };
    loadClient();
  }, [isEditMode, id, navigate]);

  const setField = <K extends keyof ClientFormData>(key: K, value: ClientFormData[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
    if (errors[key as keyof FormErrors]) {
      setErrors(prev => ({ ...prev, [key]: undefined }));
    }
  };

  const toggleCar = (carId: string) => {
    setForm(prev => ({
      ...prev,
      interested_car_ids: prev.interested_car_ids.includes(carId)
        ? prev.interested_car_ids.filter(id => id !== carId)
        : [...prev.interested_car_ids, carId]
    }));
  };

  const handleNext = async () => {
    if (currentStep === 0) {
      const stepErrors = validateStep1(form);
      if (Object.keys(stepErrors).length > 0) {
        setErrors(stepErrors);
        return;
      }
    }
    setErrors({});
    setCurrentStep(s => Math.min(s + 1, STEPS.length - 1));
  };

  const handleBack = () => {
    setErrors({});
    setCurrentStep(s => Math.max(s - 1, 0));
  };

  const handleSubmit = async () => {
    const stepErrors = validateStep1(form);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      setCurrentStep(0);
      toast.error('Please fix validation errors before saving.');
      return;
    }

    setIsSaving(true);
    try {
      const notes: ClientNote[] = [];
      if (form.initial_note.trim() && !isEditMode) {
        notes.push({
          id: Math.random().toString(36).substring(2, 9),
          date: localDateStr(),
          time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
          author: 'Admin',
          message: form.initial_note.trim()
        });
      }

      // A delivered customer who goes Inactive still owns the vehicle
      const hasPurchased = form.status === 'Booked' || form.status === 'Delivered' ||
        (form.status === 'Inactive' && originalStatus !== 'Booked' && !!form.purchased_car_id);
      // A delivery date is what turns a booking into a delivery
      const finalStatus = form.status === 'Booked' && !!form.delivery_date ? 'Delivered' : form.status;

      const payload: any = {
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim() || null,
        phone: form.phone.trim(),
        email: form.email.trim() || null,
        occupation: form.occupation.trim() || null,
        company: form.company.trim() || null,
        status: finalStatus,
        street: form.street.trim() || null,
        city: form.city.trim() || null,
        state: form.state || null,
        country: form.country || 'India',
        postal_code: form.postal_code.trim() || null,
        interested_car_ids: form.interested_car_ids,
        purchased_car_id: hasPurchased ? form.purchased_car_id : null,
        chassis_number: hasPurchased ? (form.chassis_number.trim() || null) : null,
        purchase_date: hasPurchased ? (form.purchase_date || null) : null,
        purchase_price: hasPurchased ? (form.purchase_price ? parseFloat(form.purchase_price) : null) : null,
        delivery_date: hasPurchased ? (form.delivery_date || null) : null,
      };

      if (!isEditMode) {
        payload.notes = notes;
      }

      if (isEditMode) {
        await clientService.update(id!, payload);
        toast.success('Client profile updated successfully!');
      } else {
        const created = await clientService.create(payload);
        toast.success('Client added successfully!');
        
        invalidateSalesAndStock(queryClient);

        navigate(`/clients/view/${created.id}`);
        return;
      }

      invalidateSalesAndStock(queryClient);

      navigate(`/clients/view/${id}`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to save client');
    } finally {
      setIsSaving(false);
    }
  };

  const filteredCars = availableCars.filter(car =>
    `${car.brand} ${car.model} ${car.variant || ''}`.toLowerCase().includes(carSearch.toLowerCase())
  );

  const selectedCars = availableCars.filter(c => form.interested_car_ids.includes(c.id));

  const getStatusColor = (status: ClientStatus) => {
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

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="text-center space-y-3 animate-pulse">
          <div className="h-12 w-12 rounded-full bg-primary-accent/20 mx-auto" />
          <p className="text-text-secondary text-sm">Loading client data…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl mx-auto pb-12">
      {/* Header */}
      <div className="flex items-center gap-4 border-b border-border-custom pb-5">
        <button
          onClick={() => navigate('/clients')}
          className="p-2 text-text-secondary hover:text-text-primary hover:bg-card-bg rounded-xl transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-2xl font-black text-text-primary tracking-tight">
            {isEditMode ? 'Edit Client Profile' : 'Add New Client'}
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            {isEditMode ? 'Update client information in the CRM database.' : 'Register a new customer in the CRM database.'}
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
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer
                  ${isActive
                    ? 'bg-primary-accent text-white shadow-md shadow-primary-accent/20'
                    : isCompleted
                    ? 'text-success bg-success/10 border border-success/20 hover:bg-success/20'
                    : 'text-text-secondary bg-card-bg border border-border-custom opacity-60 cursor-default'
                  }`}
                disabled={idx > currentStep}
              >
                {isCompleted ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <Icon className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">{step.label}</span>
                <span className="sm:hidden">{idx + 1}</span>
              </button>
              {idx < STEPS.length - 1 && (
                <div className={`h-px flex-1 min-w-[16px] transition-colors ${isCompleted ? 'bg-success/40' : 'bg-border-custom'}`} />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Step Content */}
      <Card className="border-border-custom bg-card-bg">
        <CardContent className="p-6 space-y-6">

          {/* STEP 1: Basic Info */}
          {currentStep === 0 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-bold text-text-primary">Basic Information</h2>
                <p className="text-xs text-text-secondary mt-0.5">Name, contact details, and CRM status.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
                    First Name <span className="text-danger">*</span>
                  </label>
                  <Input
                    placeholder="e.g. Ramesh"
                    value={form.first_name}
                    onChange={e => setField('first_name', e.target.value)}
                    error={errors.first_name}
                    leftIcon={<User className="h-4 w-4" />}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Last Name</label>
                  <Input
                    placeholder="e.g. Sharma"
                    value={form.last_name}
                    onChange={e => setField('last_name', e.target.value)}
                    leftIcon={<User className="h-4 w-4" />}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
                  Mobile Number <span className="text-danger">*</span>
                </label>
                <Input
                  placeholder="+91 98765 43210"
                  value={form.phone}
                  onChange={e => {
                    let val = e.target.value;
                    // Restrict user from typing letters or invalid chars in phone input
                    val = val.replace(/[^+\s\d()-]/g, '');
                    if (!val.startsWith('+91')) {
                      val = '+91 ' + val.replace(/^\+91\s?/, '');
                    }
                    setField('phone', val);
                  }}
                  error={errors.phone}
                  leftIcon={<Phone className="h-4 w-4" />}
                  helperText="Indian 10-digit mobile number with +91 prefix"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Email Address</label>
                <Input
                  type="email"
                  placeholder="e.g. ramesh@example.com"
                  value={form.email}
                  onChange={e => setField('email', e.target.value)}
                  error={errors.email}
                  leftIcon={<Mail className="h-4 w-4" />}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Occupation</label>
                  <Input
                    placeholder="e.g. Auto Driver, Businessman"
                    value={form.occupation}
                    onChange={e => setField('occupation', e.target.value)}
                    leftIcon={<Briefcase className="h-4 w-4" />}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Company / Organisation</label>
                  <Input
                    placeholder="e.g. Sharma Travels"
                    value={form.company}
                    onChange={e => setField('company', e.target.value)}
                    leftIcon={<Building2 className="h-4 w-4" />}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">CRM Status</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {CLIENT_STATUSES.map(st => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setField('status', st)}
                      className={`px-3 py-2 rounded-xl text-[10px] font-bold border text-left transition-all cursor-pointer
                        ${form.status === st
                          ? getStatusColor(st) + ' ring-1 ring-current'
                          : 'bg-primary-bg border-border-custom text-text-secondary hover:border-primary-accent/40'
                        }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Address */}
          {currentStep === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-bold text-text-primary">Address Details</h2>
                <p className="text-xs text-text-secondary mt-0.5">Client's residential or business address.</p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Street / Locality</label>
                <Input
                  placeholder="e.g. 12, Gandhi Nagar, Near Bus Stand"
                  value={form.street}
                  onChange={e => setField('street', e.target.value)}
                  leftIcon={<MapPin className="h-4 w-4" />}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">City / Town</label>
                  <Input
                    placeholder="e.g. Lucknow"
                    value={form.city}
                    onChange={e => setField('city', e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">PIN Code</label>
                  <Input
                    placeholder="e.g. 226001"
                    value={form.postal_code}
                    onChange={e => setField('postal_code', e.target.value)}
                    maxLength={6}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">State</label>
                  <select
                    value={form.state}
                    onChange={e => setField('state', e.target.value)}
                    className="w-full h-12 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm px-4 text-text-primary outline-none cursor-pointer transition-all"
                  >
                    <option value="">Select State</option>
                    {INDIAN_STATES.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Country</label>
                  <Input
                    value={form.country}
                    onChange={e => setField('country', e.target.value)}
                    disabled
                    className="opacity-70"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Vehicles */}
          {currentStep === 2 && (
            <div className="space-y-6">
              {/* Part A: Interested Vehicles */}
              <div className="space-y-4">
                <div>
                  <h2 className="text-base font-bold text-text-primary">Interested Vehicles</h2>
                  <p className="text-xs text-text-secondary mt-0.5">Tag which electric autos this client is interested in.</p>
                </div>

                {/* Selected chips */}
                {form.interested_car_ids.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {selectedCars.map(car => (
                      <div key={car.id} className="flex items-center gap-1.5 bg-primary-accent/10 border border-primary-accent/30 text-primary-accent rounded-full px-3 py-1 text-xs font-semibold">
                        <CarIcon className="h-3 w-3" />
                        {car.brand} {car.model}
                        <button
                          type="button"
                          onClick={() => toggleCar(car.id)}
                          className="text-primary-accent/70 hover:text-primary-accent ml-0.5 cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Search */}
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

                {/* Car list */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1 scrollbar-thin">
                  {filteredCars.length === 0 ? (
                    <p className="text-xs text-text-secondary col-span-2 py-6 text-center">No vehicles found in the catalog.</p>
                  ) : (
                    filteredCars.map(car => {
                      const isSelected = form.interested_car_ids.includes(car.id);
                      return (
                        <button
                          key={car.id}
                          type="button"
                          onClick={() => toggleCar(car.id)}
                          className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer
                            ${isSelected
                              ? 'border-primary-accent bg-primary-accent/10 text-text-primary'
                              : 'border-border-custom bg-primary-bg text-text-secondary hover:border-primary-accent/40 hover:bg-card-bg'
                            }`}
                        >
                          <div className="h-10 w-14 rounded-lg overflow-hidden border border-border-custom shrink-0 bg-secondary-bg flex items-center justify-center">
                            {car.images?.[0] ? (
                              <img src={car.images[0]} alt={car.model} className="h-full w-full object-cover" />
                            ) : (
                              <CarIcon className="h-4 w-4 text-text-secondary" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold truncate">{car.brand} {car.model}</p>
                            {car.variant && <p className="text-[10px] text-text-secondary truncate">{car.variant}</p>}
                            <p className="text-[10px] font-semibold text-success">₹{car.price.toLocaleString('en-IN')}</p>
                          </div>
                          {isSelected && <CheckCircle2 className="h-4 w-4 text-primary-accent ml-auto shrink-0" />}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Part B: Purchased Vehicle Details */}
              {(form.status === 'Booked' || form.status === 'Delivered') && (
                <div className="pt-6 border-t border-border-custom/60 space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-text-primary">Purchased Vehicle Details</h2>
                    <p className="text-xs text-text-secondary mt-0.5 font-medium">Record sales metadata of the vehicle booked/delivered.</p>
                  </div>

                  {/* Summary banner if client already owns purchased vehicles */}
                  {existingSales.length > 0 && (
                    <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl space-y-3 animate-fade-in">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                          <CarIcon className="h-4 w-4" />
                          <span>This client currently owns {existingSales.length} purchased vehicle{existingSales.length > 1 ? 's' : ''}</span>
                        </div>
                        <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          Active Accounts Ledger
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {existingSales.map((s, idx) => (
                          <div key={s.id} className="p-2.5 bg-secondary-bg/90 border border-border-custom/80 rounded-xl flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-bold text-text-primary text-xs truncate">{s.car_brand} {s.car_model}</p>
                              <p className="text-[10px] text-text-secondary font-mono">VIN: {s.chassis_number}</p>
                            </div>
                            <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-secondary-bg text-emerald-400 border border-border-custom shrink-0">
                              {idx === 0 ? 'Primary' : `Vehicle #${idx + 1}`}
                            </span>
                          </div>
                        ))}
                      </div>
                      <p className="text-[11px] text-text-secondary">
                        💡 <span className="font-semibold text-text-primary">Note:</span> Editing the form below updates the client's <span className="text-emerald-400 font-bold">Primary Vehicle</span>. To add additional new vehicle purchases, use the <span className="text-primary-accent font-semibold">+ Add Vehicle</span> button on the client profile page.
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider block">
                        Vehicle Model
                      </label>
                      <select
                        value={form.purchased_car_id || ''}
                        onChange={e => {
                          const val = e.target.value;
                          const selectedCar = availableCars.find(c => c.id === val);
                          setForm(prev => ({
                            ...prev,
                            purchased_car_id: val || null,
                            chassis_number: '',
                            purchase_price: selectedCar?.price ? String(selectedCar.price) : prev.purchase_price
                          }));
                        }}
                        className="w-full h-12 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm px-4 text-text-primary outline-none cursor-pointer transition-all"
                      >
                        <option value="">Select Purchased Vehicle</option>
                        {availableCars.map(car => (
                          <option key={car.id} value={car.id}>
                            {car.brand} {car.model} ({car.variant || 'Standard'})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider block">
                        Chassis Number
                      </label>
                      {!form.purchased_car_id ? (
                        <div className="w-full h-12 bg-secondary-bg/50 border border-border-custom rounded-xl text-xs px-4 text-text-secondary flex items-center">
                          Select a vehicle model first
                        </div>
                      ) : isLoadingChassis ? (
                        <div className="w-full h-12 bg-secondary-bg border border-border-custom rounded-xl text-xs px-4 text-text-secondary flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin text-primary-accent" /> Loading available chassis...
                        </div>
                      ) : availableChassis.length === 0 ? (
                        <div className="space-y-1">
                          <div className="w-full h-12 bg-danger/10 border border-danger/30 rounded-xl text-xs px-4 text-danger font-semibold flex items-center">
                            No available chassis for this vehicle.
                          </div>
                          <p className="text-[10px] text-danger font-medium">
                            ⚠️ Please add stock or chassis entries before marking this vehicle as delivered.
                          </p>
                        </div>
                      ) : (
                        <select
                          value={form.chassis_number}
                          onChange={e => setField('chassis_number', e.target.value)}
                          className="w-full h-12 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm px-4 text-text-primary outline-none cursor-pointer transition-all font-mono font-bold"
                        >
                          <option value="">Select Chassis Number</option>
                          {availableChassis.map(ch => (
                            <option key={ch.id} value={ch.chassis_number}>
                              {ch.chassis_number} {ch.assigned_client_id === id ? '(Currently Owned)' : ''}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider block">
                        Purchase Date
                      </label>
                      <input
                        type="date"
                        value={form.purchase_date}
                        onChange={e => setField('purchase_date', e.target.value)}
                        className="w-full h-12 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm px-4 text-text-primary outline-none cursor-pointer transition-all"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider block">
                        Purchase Price (₹)
                      </label>
                      <Input
                        type="number"
                        placeholder="Price"
                        value={form.purchase_price}
                        onChange={e => setField('purchase_price', e.target.value)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider block">
                        Delivery Date
                      </label>
                      <input
                        type="date"
                        value={form.delivery_date}
                        onChange={e => {
                          const val = e.target.value;
                          setForm(prev => ({
                            ...prev,
                            delivery_date: val,
                            status: val ? 'Delivered' : prev.status
                          }));
                        }}
                        className="w-full h-12 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm px-4 text-text-primary outline-none cursor-pointer transition-all"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: Notes */}
          {currentStep === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-bold text-text-primary">
                  {isEditMode ? 'Notes Preview' : 'Initial Note'}
                </h2>
                <p className="text-xs text-text-secondary mt-0.5">
                  {isEditMode
                    ? 'Notes are managed from the client profile. Additional notes can be added from there.'
                    : 'Add an opening note to start the communication timeline for this client.'}
                </p>
              </div>
              {!isEditMode ? (
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
                    First Note <span className="text-text-secondary font-normal">(optional)</span>
                  </label>
                  <textarea
                    rows={5}
                    placeholder="e.g. Customer walked in asking about Mahindra Treo. Very interested. Will call tomorrow."
                    value={form.initial_note}
                    onChange={e => setField('initial_note', e.target.value)}
                    className="w-full bg-secondary-bg border border-border-custom rounded-xl text-sm px-4 py-3 text-text-primary placeholder:text-text-secondary outline-none focus:border-primary-accent focus:ring-1 focus:ring-primary-accent transition-all resize-none"
                  />
                  <p className="text-[10px] text-text-secondary">This note will be timestamped and attributed to Admin.</p>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-secondary-bg border border-border-custom text-xs text-text-secondary text-center">
                  Notes and timeline are managed on the client detail page. Click &quot;Save Changes&quot; to continue.
                </div>
              )}
            </div>
          )}

          {/* STEP 5: Review */}
          {currentStep === 4 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-bold text-text-primary">Review & Save</h2>
                <p className="text-xs text-text-secondary mt-0.5">Confirm all details before submitting.</p>
              </div>

              <div className="space-y-4">
                {/* Personal */}
                <div className="rounded-xl border border-border-custom overflow-hidden">
                  <div className="bg-secondary-bg px-4 py-2.5 flex items-center gap-2 border-b border-border-custom">
                    <User className="h-3.5 w-3.5 text-primary-accent" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary">Personal</span>
                  </div>
                  <div className="p-4 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-text-secondary mb-0.5">Full Name</p>
                      <p className="font-bold text-text-primary">{[form.first_name, form.last_name].filter(Boolean).join(' ') || '—'}</p>
                    </div>
                    <div>
                      <p className="text-text-secondary mb-0.5">Mobile</p>
                      <p className="font-bold text-text-primary">{form.phone || '—'}</p>
                    </div>
                    <div>
                      <p className="text-text-secondary mb-0.5">Email</p>
                      <p className="font-semibold text-text-primary truncate">{form.email || '—'}</p>
                    </div>
                    <div>
                      <p className="text-text-secondary mb-0.5">Status</p>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getStatusColor(form.status)}`}>{form.status}</span>
                    </div>
                    {form.occupation && (
                      <div>
                        <p className="text-text-secondary mb-0.5">Occupation</p>
                        <p className="font-semibold text-text-primary">{form.occupation}</p>
                      </div>
                    )}
                    {form.company && (
                      <div>
                        <p className="text-text-secondary mb-0.5">Company</p>
                        <p className="font-semibold text-text-primary">{form.company}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Address */}
                {(form.street || form.city || form.state) && (
                  <div className="rounded-xl border border-border-custom overflow-hidden">
                    <div className="bg-secondary-bg px-4 py-2.5 flex items-center gap-2 border-b border-border-custom">
                      <MapPin className="h-3.5 w-3.5 text-primary-accent" />
                      <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary">Address</span>
                    </div>
                    <div className="p-4 text-xs">
                      <p className="font-semibold text-text-primary leading-relaxed">
                        {[form.street, form.city, form.state, form.postal_code, form.country].filter(Boolean).join(', ')}
                      </p>
                    </div>
                  </div>
                )}

                 {/* Vehicles */}
                {selectedCars.length > 0 && (
                  <div className="rounded-xl border border-border-custom overflow-hidden">
                    <div className="bg-secondary-bg px-4 py-2.5 flex items-center gap-2 border-b border-border-custom">
                      <CarIcon className="h-3.5 w-3.5 text-primary-accent" />
                      <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary">Interested Vehicles ({selectedCars.length})</span>
                    </div>
                    <div className="p-4 flex flex-wrap gap-2">
                      {selectedCars.map(car => (
                        <span key={car.id} className="text-[10px] font-semibold px-2.5 py-1 bg-primary-accent/10 text-primary-accent rounded-full border border-primary-accent/20">
                          {car.brand} {car.model}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Purchased Vehicle */}
                {(form.status === 'Booked' || form.status === 'Delivered') && form.purchased_car_id && (
                  <div className="rounded-xl border border-border-custom overflow-hidden">
                    <div className="bg-secondary-bg px-4 py-2.5 flex items-center gap-2 border-b border-border-custom">
                      <Wrench className="h-3.5 w-3.5 text-primary-accent" />
                      <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary">Purchased Vehicle Details</span>
                    </div>
                    <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                      <div>
                        <p className="text-text-secondary mb-0.5">Model</p>
                        <p className="font-bold text-text-primary">
                          {(() => {
                            const car = availableCars.find(c => c.id === form.purchased_car_id);
                            return car ? `${car.brand} ${car.model}` : 'Selected Model';
                          })()}
                        </p>
                      </div>
                      <div>
                        <p className="text-text-secondary mb-0.5">Chassis Number</p>
                        <p className="font-bold text-text-primary">{form.chassis_number || '—'}</p>
                      </div>
                      <div>
                        <p className="text-text-secondary mb-0.5">Purchase Date / Price</p>
                        <p className="font-bold text-text-primary">
                          {form.purchase_date || '—'} / {form.purchase_price ? `₹${Number(form.purchase_price).toLocaleString('en-IN')}` : '—'}
                        </p>
                      </div>
                      <div>
                        <p className="text-text-secondary mb-0.5">Delivery Date</p>
                        <p className="font-bold text-text-primary">{form.delivery_date || '—'}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Note preview */}
                {form.initial_note && !isEditMode && (
                  <div className="rounded-xl border border-border-custom overflow-hidden">
                    <div className="bg-secondary-bg px-4 py-2.5 flex items-center gap-2 border-b border-border-custom">
                      <FileText className="h-3.5 w-3.5 text-primary-accent" />
                      <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary">Initial Note</span>
                    </div>
                    <div className="p-4 text-xs text-text-primary leading-relaxed">{form.initial_note}</div>
                  </div>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Navigation */}
      <div className="flex items-center justify-between pt-1">
        <Button
          variant="ghost"
          onClick={currentStep === 0 ? () => navigate('/clients') : handleBack}
          leftIcon={<ChevronLeft className="h-4 w-4" />}
        >
          {currentStep === 0 ? 'Cancel' : 'Back'}
        </Button>

        {currentStep < STEPS.length - 1 ? (
          <Button
            variant="primary"
            onClick={handleNext}
            rightIcon={<ChevronRight className="h-4 w-4" />}
          >
            Next
          </Button>
        ) : (
          <Button
            variant="primary"
            onClick={handleSubmit}
            isLoading={isSaving}
            leftIcon={<Save className="h-4 w-4" />}
          >
            {isEditMode ? 'Save Changes' : 'Add Client'}
          </Button>
        )}
      </div>
    </div>
  );
};

export default ClientForm;
