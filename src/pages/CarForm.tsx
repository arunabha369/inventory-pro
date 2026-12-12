import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import {
  ChevronLeft,
  ChevronRight,
  Save,
  Image as ImageIcon,
  Trash2,
  Star,
  Upload,
  Info,
  Sliders,
  IndianRupee,
  CheckCircle2,
  ArrowLeft,
  Search,
  X,
  Check,
  ChevronDown,
  Plus
} from 'lucide-react';
import { carSchema, type CarInput } from '../validation';
import { carService } from '../services/carService';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent } from '../components/ui/Card';

const BRANDS = ['Mahindra', 'Piaggio', 'Bajaj', 'Kinetic Green', 'Mayuri', 'Atul Auto', 'Yatri', 'Lohia', 'Terra Motors'];
const FUEL_TYPES = ['Electric', 'CNG', 'LPG', 'Diesel', 'Petrol'];
const TRANSMISSIONS = ['Direct Drive / Single-speed', 'Automatic', 'Manual'];

const DEFAULT_COLORS = [
  // Solid Colors
  'Black',
  'Blue',
  'Dark Blue',
  'Sky Blue',
  'Green',
  'Dark Green',
  'Yellow',
  'Red',
  'White',
  'Orange',
  'Pink',
  'Purple',
  'Brown',
  'Silver',
  'Gold',
  'Maroon',
  'Grey',
  // Dual-Tone & Combinations
  'Yellow & Green',
  'Yellow & Black',
  'Black & Yellow',
  'Blue & White',
  'Red & Black',
  'Black & Red',
  'White & Black',
  'Green & Black',
  'Silver & Black',
  'Red & White'
];

const STEPS = [
  { id: 'basic', label: 'Basic Info', icon: Info },
  { id: 'specs', label: 'Specs', icon: Sliders },
  { id: 'pricing', label: 'Pricing', icon: IndianRupee },
  { id: 'media', label: 'Media', icon: ImageIcon },
  { id: 'status', label: 'Status', icon: CheckCircle2 },
  { id: 'review', label: 'Review', icon: Save }
];

export const CarForm: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditMode = !!id;

  const [currentStep, setCurrentStep] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(isEditMode);
  
  // Custom brand state
  const [isOtherBrand, setIsOtherBrand] = useState(false);
  const [customBrandVal, setCustomBrandVal] = useState('');
  
  // Multi-select color states
  const [availableColors, setAvailableColors] = useState<string[]>(DEFAULT_COLORS);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [isColorDropdownOpen, setIsColorDropdownOpen] = useState(false);
  const [colorSearchQuery, setColorSearchQuery] = useState('');
  const colorDropdownRef = React.useRef<HTMLDivElement>(null);

  // Close color dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (colorDropdownRef.current && !colorDropdownRef.current.contains(event.target as Node)) {
        setIsColorDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);
  
  // Media states
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [featuredIdx, setFeaturedIdx] = useState<number>(0);

  // Form initialization
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    trigger,
    formState: { errors },
  } = useForm<any>({
    resolver: zodResolver(carSchema) as any,
    defaultValues: {
      brand: '',
      model: '',
      variant: '',
      registration_number: '',
      year: new Date().getFullYear(),
      description: '',
      fuel_type: 'Electric',
      transmission: 'Automatic',
      engine_capacity: '',
      mileage: 0,
      color: '',
      number_of_seats: 5,
      vin: '',
      price: 0,
      market_price: 0,
      status: 'available',
    },
  });

  const priceVal = watch('price');
  const marketPriceVal = watch('market_price') || 0;
  const brandVal = watch('brand');
  const modelVal = watch('model');
  const variantVal = watch('variant');
  const statusVal = watch('status');
  const vinVal = watch('vin');
  const regVal = watch('registration_number');

  // Load existing data for Edit Mode
  useEffect(() => {
    if (!isEditMode) return;

    const loadCar = async () => {
      try {
        const details = await carService.get(id!);
        if (!details) {
          toast.error('Vehicle record not found');
          navigate('/cars');
          return;
        }

        const { car, images } = details;
        
        // Populate form
        if (car.brand && !BRANDS.includes(car.brand)) {
          setIsOtherBrand(true);
          setCustomBrandVal(car.brand);
        }
        setValue('brand', car.brand);
        setValue('model', car.model);
        setValue('variant', car.variant || '');
        setValue('year', car.year);
        setValue('description', car.description);
        setValue('fuel_type', car.fuel_type);
        setValue('transmission', car.transmission);
        setValue('mileage', car.mileage);
        setValue('registration_number', car.registration_number || '');
        setValue('engine_capacity', car.engine_capacity || '');
        setValue('number_of_seats', car.number_of_seats ?? 5);
        setValue('vin', car.vin || '');
        
        // Populate multi-select colors
        if (car.color) {
          const parsedColors = car.color
            .split(',')
            .map(s => s.trim())
            .filter(Boolean);
          setSelectedColors(parsedColors);
          setAvailableColors(prev => Array.from(new Set([...prev, ...parsedColors])));
          setValue('color', car.color);
        } else {
          setSelectedColors([]);
          setValue('color', '');
        }

        setValue('price', car.price);
        setValue('market_price', car.market_price || 0);
        setValue('status', car.status);

        // Populate images
        if (images.length > 0) {
          const urls = images.map(img => img.image_url);
          setPreviewUrls(urls);
          // Find featured index matching the first image in array
          const idx = urls.indexOf(car.images && car.images.length > 0 ? car.images[0] : '');
          setFeaturedIdx(idx >= 0 ? idx : 0);
        }
      } catch {
        toast.error('Failed to load vehicle details');
      } finally {
        setIsLoading(false);
      }
    };

    loadCar();
  }, [id, isEditMode, setValue, navigate]);

  // Color multi-select handlers
  const handleToggleColor = (colorOption: string) => {
    let nextColors: string[];
    if (selectedColors.includes(colorOption)) {
      nextColors = selectedColors.filter(c => c !== colorOption);
    } else {
      nextColors = Array.from(new Set([...selectedColors, colorOption]));
    }
    setSelectedColors(nextColors);
    const colorStr = nextColors.join(', ');
    setValue('color', colorStr, { shouldValidate: true });
  };

  const handleRemoveColor = (colorOption: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextColors = selectedColors.filter(c => c !== colorOption);
    setSelectedColors(nextColors);
    const colorStr = nextColors.join(', ');
    setValue('color', colorStr, { shouldValidate: true });
  };

  const handleAddCustomColor = (customColor: string) => {
    const trimmed = customColor.trim();
    if (!trimmed) return;

    // Check if color already exists case-insensitively
    const existingMatch = availableColors.find(c => c.toLowerCase() === trimmed.toLowerCase());
    const finalColorName = existingMatch || trimmed;

    if (!existingMatch) {
      setAvailableColors(prev => [finalColorName, ...prev]);
    }

    if (!selectedColors.includes(finalColorName)) {
      const nextColors = Array.from(new Set([...selectedColors, finalColorName]));
      setSelectedColors(nextColors);
      setValue('color', nextColors.join(', '), { shouldValidate: true });
    }
    setColorSearchQuery('');
  };

  // Calculate discount percentage
  const calculateDiscount = () => {
    if (!marketPriceVal || marketPriceVal <= priceVal) return null;
    const diff = marketPriceVal - priceVal;
    const pct = Math.round((diff / marketPriceVal) * 100);
    return { amount: diff, percentage: pct };
  };
  const discount = calculateDiscount();

  // Validate step fields before forwarding
  const handleNextStep = async () => {
    let fieldsToValidate: any[] = [];
    if (currentStep === 0) {
      fieldsToValidate = ['brand', 'model', 'description', 'year'];
    } else if (currentStep === 1) {
      fieldsToValidate = ['fuel_type', 'transmission', 'mileage', 'color', 'number_of_seats'];
    } else if (currentStep === 2) {
      fieldsToValidate = ['price'];
    }

    const isValid = await trigger(fieldsToValidate as any);
    if (isValid) {
      setCurrentStep(prev => Math.min(prev + 1, STEPS.length - 1));
    } else {
      toast.error('Please correct the validation errors before proceeding.');
    }
  };

  const handlePrevStep = () => {
    setCurrentStep(prev => Math.max(prev - 1, 0));
  };

  // Image upload handler
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    processFiles(Array.from(files));
  };

  const processFiles = (files: File[]) => {
    const validFiles: File[] = [];
    const newUrls: string[] = [];

    if (previewUrls.length + files.length > 10) {
      toast.error('Maximum limit of 10 images reached.');
      return;
    }

    files.forEach(file => {
      // Validate file size (5MB)
      if (file.size > 5 * 1024 * 1024) {
        toast.error(`File ${file.name} exceeds 5MB size limit.`);
        return;
      }
      // Validate file type
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
        toast.error(`File ${file.name} is not a valid type (PNG/JPEG/WEBP only).`);
        return;
      }

      validFiles.push(file);
      newUrls.push(URL.createObjectURL(file));
    });

    setUploadedFiles(prev => [...prev, ...validFiles]);
    setPreviewUrls(prev => [...prev, ...newUrls]);
  };

  // Drag and drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files) {
      processFiles(Array.from(e.dataTransfer.files));
    }
  };

  // Gallery ordering & deletes
  const removeImage = (idx: number) => {
    setPreviewUrls(prev => prev.filter((_, i) => i !== idx));
    setUploadedFiles(prev => prev.filter((_, i) => i !== idx));
    if (featuredIdx === idx) {
      setFeaturedIdx(0);
    } else if (featuredIdx > idx) {
      setFeaturedIdx(prev => prev - 1);
    }
  };

  const moveImage = (idx: number, direction: 'left' | 'right') => {
    const swapIdx = direction === 'left' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= previewUrls.length) return;

    // Swap Preview Urls
    const newUrls = [...previewUrls];
    const tempUrl = newUrls[idx];
    newUrls[idx] = newUrls[swapIdx];
    newUrls[swapIdx] = tempUrl;
    setPreviewUrls(newUrls);

    // Swap Uploaded Files (offset matched if exists)
    if (uploadedFiles.length === previewUrls.length) {
      const newFiles = [...uploadedFiles];
      const tempFile = newFiles[idx];
      newFiles[idx] = newFiles[swapIdx];
      newFiles[swapIdx] = tempFile;
      setUploadedFiles(newFiles);
    }

    // Adjust Featured index if swapped
    if (featuredIdx === idx) setFeaturedIdx(swapIdx);
    else if (featuredIdx === swapIdx) setFeaturedIdx(idx);
  };

  const handleSave = async (data: CarInput) => {
    setIsSaving(true);
    try {
      const tempCarId = id || `car-${Math.random().toString(36).substring(2, 9)}`;
      
      // 1. Upload new image files if any
      const uploadedUrls: string[] = [];
      
      for (let i = 0; i < previewUrls.length; i++) {
        const url = previewUrls[i];
        
        if (url.startsWith('blob:') && uploadedFiles.length > 0) {
          // Find matching File node in uploadedFiles
          // (Since we swap lists in tandem, index matches if sizes are equal, 
          // or we fetch the first un-uploaded file)
          const fileToUpload = uploadedFiles.shift();
          if (fileToUpload) {
            toast.loading(`Uploading image ${i+1}...`, { id: 'upload-toast' });
            const publicUrl = await carService.uploadImage(tempCarId, fileToUpload);
            uploadedUrls.push(publicUrl);
          }
        } else {
          // Keep existing remote URLs
          uploadedUrls.push(url);
        }
      }
      
      toast.dismiss('upload-toast');
      
      // Reorder urls: set featured one at index 0 for listing display
      if (featuredIdx < uploadedUrls.length && featuredIdx > 0) {
        const featUrl = uploadedUrls[featuredIdx];
        uploadedUrls.splice(featuredIdx, 1);
        uploadedUrls.unshift(featUrl);
      }

      // 2. Insert or update car record
      if (isEditMode) {
        await carService.update(id!, data, uploadedUrls);
        toast.success('Vehicle Updated Successfully');
      } else {
        await carService.create(data, uploadedUrls);
        toast.success('Vehicle Created Successfully');
      }

      navigate('/cars');
    } catch (err: any) {
      toast.error(err.message || 'Error occurred while saving');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="h-[75vh] flex flex-col items-center justify-center">
        <div className="h-10 w-10 border-2 border-primary-accent border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-xs text-text-secondary font-semibold uppercase tracking-widest">Loading vehicle parameters...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in pb-12">
      {/* Header breadcrumb */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate('/cars')}
          className="p-2 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-xl transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4.5 w-4.5" />
        </button>
        <div>
          <h1 className="text-xl font-black text-text-primary tracking-tight">
            {isEditMode ? 'Edit Auto Entry' : 'Register New Auto'}
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            {isEditMode ? `Updating parameters for ${watch('brand')} ${watch('model')}` : 'Fill in the specifications wizard below.'}
          </p>
        </div>
      </div>

      {/* Steps indicator */}
      <div className="grid grid-cols-7 gap-2 border border-border-custom bg-secondary-bg/50 p-2 rounded-2xl overflow-x-auto">
        {STEPS.map((step, idx) => {
          const Icon = step.icon;
          const isActive = idx === currentStep;
          const isCompleted = idx < currentStep;

          return (
            <div
              key={step.id}
              className={`flex flex-col items-center gap-1.5 p-2 rounded-xl text-center min-w-[70px] select-none transition-all duration-300
                ${isActive ? 'bg-primary-accent text-white shadow-md' : ''}
                ${isCompleted ? 'text-green-400' : isActive ? '' : 'text-text-secondary'}
              `}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="text-[9px] font-bold tracking-wider uppercase hidden md:inline">{step.label}</span>
            </div>
          );
        })}
      </div>

      {/* Main wizard forms */}
      <Card className="glass-panel border-border-custom rounded-2xl overflow-hidden shadow-xl">
        <CardContent className="p-8">
          
          <form onSubmit={handleSubmit(handleSave)}>
            
            {/* Step 1: Basic Info */}
            {currentStep === 0 && (
              <div className="space-y-6">
                <div className="border-b border-border-custom pb-4">
                  <h3 className="text-sm font-bold text-text-primary uppercase tracking-wider">Basic Information</h3>
                  <p className="text-xs text-text-secondary mt-0.5">General identifier settings for this vehicle.</p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Brand</label>
                    <select
                      value={isOtherBrand ? 'Other' : (watch('brand') || '')}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === 'Other') {
                          setIsOtherBrand(true);
                          setValue('brand', customBrandVal, { shouldValidate: true });
                        } else {
                          setIsOtherBrand(false);
                          setValue('brand', val, { shouldValidate: true });
                        }
                      }}
                      className="w-full h-12 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm px-4 text-text-primary transition-all duration-200 outline-none focus:ring-1 focus:ring-primary-accent cursor-pointer"
                    >
                      <option value="">Select Brand</option>
                      {BRANDS.map(b => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                      <option value="Other">Other / Custom Brand</option>
                    </select>
                    {errors.brand && <span className="text-xs font-medium text-danger">{errors.brand.message?.toString()}</span>}
                  </div>

                  {isOtherBrand && (
                    <Input
                      label="Custom Company/Brand Name"
                      placeholder="Enter manufacturer name"
                      value={customBrandVal}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCustomBrandVal(val);
                        setValue('brand', val, { shouldValidate: true });
                      }}
                      error={errors.brand?.message?.toString()}
                    />
                  )}

                  <Input
                    {...register('model')}
                    label="Model Name"
                    placeholder="e.g. Treo, Ape E-City"
                    error={errors.model?.message?.toString()}
                  />

                  <Input
                    {...register('variant')}
                    label="Variant (Optional)"
                    placeholder="e.g. HRT, Passenger, Loader"
                  />

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Year of Manufacture</label>
                    <select
                      {...register('year', { valueAsNumber: true })}
                      className="w-full h-12 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm px-4 text-text-primary transition-all duration-200 outline-none focus:ring-1 focus:ring-primary-accent"
                    >
                      {Array.from({ length: 40 }, (_, i) => new Date().getFullYear() + 1 - i).map(yr => (
                        <option key={yr} value={yr}>{yr}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Vehicle Description (Max 5,000 chars)</label>
                  <textarea
                    {...register('description')}
                    rows={6}
                    placeholder="Enter detailed description regarding battery life, load capacity, range, history, and status..."
                    className="w-full bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm p-4 text-text-primary transition-all duration-200 outline-none focus:ring-1 focus:ring-primary-accent"
                  />
                  {errors.description && <span className="text-xs font-medium text-danger">{errors.description.message?.toString()}</span>}
                </div>
              </div>
            )}

            {/* Step 2: Vehicle Specs */}
            {currentStep === 1 && (
              <div className="space-y-6">
                <div className="border-b border-border-custom pb-4">
                  <h3 className="text-sm font-bold text-text-primary uppercase tracking-wider">Vehicle Specifications</h3>
                  <p className="text-xs text-text-secondary mt-0.5">Physical and technical details of the vehicle.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Fuel Type</label>
                    <select
                      {...register('fuel_type')}
                      className="w-full h-12 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm px-4 text-text-primary transition-all duration-200 outline-none focus:ring-1 focus:ring-primary-accent"
                    >
                      {FUEL_TYPES.map(f => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Transmission</label>
                    <select
                      {...register('transmission')}
                      className="w-full h-12 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm px-4 text-text-primary transition-all duration-200 outline-none focus:ring-1 focus:ring-primary-accent"
                    >
                      {TRANSMISSIONS.map(t => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>

                  <Input
                    {...register('mileage', { valueAsNumber: true })}
                    type="number"
                    label="Current Mileage (km)"
                    placeholder="e.g. 8500"
                    error={errors.mileage?.message?.toString()}
                  />

                  {/* Multi-Select Color Theme Component */}
                  <div className="flex flex-col gap-1.5" ref={colorDropdownRef}>
                    <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider flex items-center justify-between">
                      <span>Color Theme *</span>
                      {selectedColors.length > 0 && (
                        <span className="text-[10px] text-primary-accent font-bold">
                          {selectedColors.length} Selected
                        </span>
                      )}
                    </label>

                    <div className="relative">
                      {/* Hidden registered input for react-hook-form validation */}
                      <input type="hidden" {...register('color')} />

                      {/* Trigger Container */}
                      <div
                        onClick={() => setIsColorDropdownOpen(prev => !prev)}
                        className={`min-h-[48px] w-full bg-secondary-bg border ${
                          errors.color ? 'border-danger' : isColorDropdownOpen ? 'border-primary-accent ring-1 ring-primary-accent' : 'border-border-custom hover:border-primary-accent/40'
                        } rounded-xl px-3 py-2 text-sm text-text-primary transition-all cursor-pointer flex items-center justify-between gap-2 flex-wrap`}
                      >
                        {/* Selected Color Chips */}
                        <div className="flex items-center gap-1.5 flex-wrap flex-1 min-w-0">
                          {selectedColors.length > 0 ? (
                            selectedColors.map(color => (
                              <span
                                key={color}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-primary-accent/15 border border-primary-accent/40 text-primary-accent text-xs font-bold rounded-lg animate-scale-in"
                              >
                                {color}
                                <button
                                  type="button"
                                  onClick={e => handleRemoveColor(color, e)}
                                  className="hover:bg-primary-accent/30 p-0.5 rounded-md transition-colors cursor-pointer"
                                  title={`Remove ${color}`}
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </span>
                            ))
                          ) : (
                            <span className="text-text-secondary text-sm font-medium">Select Colors</span>
                          )}
                        </div>

                        <ChevronDown className={`h-4 w-4 text-text-secondary transition-transform duration-200 shrink-0 ${isColorDropdownOpen ? 'rotate-180 text-primary-accent' : ''}`} />
                      </div>

                      {/* Searchable Dropdown Menu */}
                      {isColorDropdownOpen && (
                        <div className="absolute left-0 right-0 top-full mt-2 bg-card-bg border border-border-custom rounded-xl shadow-2xl z-30 p-2 space-y-2 animate-fade-in max-h-64 flex flex-col">
                          {/* Search Filter & Custom Add Input */}
                          <div className="relative shrink-0" onClick={e => e.stopPropagation()}>
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-secondary" />
                            <input
                              type="text"
                              placeholder="Search or type custom color..."
                              value={colorSearchQuery}
                              onChange={e => setColorSearchQuery(e.target.value)}
                              onKeyDown={e => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  if (colorSearchQuery.trim()) {
                                    handleAddCustomColor(colorSearchQuery);
                                  }
                                }
                              }}
                              className="w-full h-8 pl-8 pr-3 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-lg text-xs text-text-primary outline-none"
                            />
                          </div>

                          {/* Option to Add Custom Color if not in exact list */}
                          {colorSearchQuery.trim() && !availableColors.some(c => c.toLowerCase() === colorSearchQuery.trim().toLowerCase()) && (
                            <div
                              onClick={() => handleAddCustomColor(colorSearchQuery)}
                              className="flex items-center gap-2 px-3 py-2 bg-primary-accent/10 hover:bg-primary-accent/20 border border-primary-accent/30 text-primary-accent rounded-lg text-xs font-bold cursor-pointer transition-colors shrink-0"
                            >
                              <Plus className="h-4 w-4" />
                              <span>Add custom color "{colorSearchQuery.trim()}"</span>
                            </div>
                          )}

                          {/* Color Options Checklist */}
                          <div className="overflow-y-auto flex-1 space-y-1 pr-1 custom-scrollbar">
                            {availableColors.filter(c => c.toLowerCase().includes(colorSearchQuery.toLowerCase())).length > 0 ? (
                              availableColors
                                .filter(c => c.toLowerCase().includes(colorSearchQuery.toLowerCase()))
                                .map(color => {
                                  const isSelected = selectedColors.includes(color);
                                  return (
                                    <div
                                      key={color}
                                      onClick={() => handleToggleColor(color)}
                                      className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                                        isSelected
                                          ? 'bg-primary-accent/20 text-primary-accent border border-primary-accent/40'
                                          : 'text-text-primary hover:bg-secondary-bg/70'
                                      }`}
                                    >
                                      <span>{color}</span>
                                      {isSelected && <Check className="h-4 w-4 text-primary-accent shrink-0" />}
                                    </div>
                                  );
                                })
                            ) : (
                              <div className="py-4 text-center text-xs text-text-secondary">
                                No matching colors found. Type above and press Enter to add custom color.
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {errors.color && (
                      <span className="text-xs font-medium text-danger">
                        {errors.color.message?.toString()}
                      </span>
                    )}
                  </div>

                  <Input
                    {...register('number_of_seats', { valueAsNumber: true })}
                    type="number"
                    label="Number of Seats"
                    placeholder="e.g. 5"
                    error={errors.number_of_seats?.message?.toString()}
                  />

                  <Input
                    {...register('engine_capacity')}
                    label="Battery Capacity / Motor Size (Optional)"
                    placeholder="e.g. 48V 100Ah, 7.3kWh"
                  />

                  <Input
                    {...register('vin')}
                    label="Chassis Number / VIN (Optional)"
                    placeholder="Enter Chassis Number / VIN"
                  />

                  <Input
                    {...register('registration_number')}
                    label="Registration Number (Plate) (Optional)"
                    placeholder="e.g. DL-1AA-1234, BR-01-1234"
                  />
                </div>
              </div>
            )}

            {/* Step 3: Pricing */}
            {currentStep === 2 && (
              <div className="space-y-6">
                <div className="border-b border-border-custom pb-4">
                  <h3 className="text-sm font-bold text-text-primary uppercase tracking-wider">Pricing Configuration</h3>
                  <p className="text-xs text-text-secondary mt-0.5">Define selling points, market valuations, and discount calculations.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <Input
                    {...register('price', { valueAsNumber: true })}
                    type="number"
                    label="Selling Price (₹)"
                    placeholder="e.g. 145000"
                    error={errors.price?.message?.toString()}
                  />

                  <Input
                    {...register('market_price', { valueAsNumber: true })}
                    type="number"
                    label="Market Ex-Showroom Valuation (₹) (Optional)"
                    placeholder="e.g. 165000"
                  />
                </div>

                {/* Savings / Discount Badge auto calculation */}
                {discount && (
                  <div className="bg-green-500/10 border border-green-500/25 rounded-2xl p-5 flex items-center justify-between text-xs text-green-400 font-bold animate-fade-in select-none">
                    <div className="space-y-1">
                      <p className="text-text-primary">Auto-Calculated Listing Discount</p>
                      <p className="text-text-secondary font-medium">This savings amount will show on the public website.</p>
                    </div>
                    <div className="text-right">
                      <span className="text-lg font-black text-green-500">₹{discount.amount.toLocaleString()}</span>
                      <span className="text-[10px] bg-green-500/20 px-2 py-0.5 rounded ml-2">SAVE {discount.percentage}%</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step 4: Media Upload */}
            {currentStep === 3 && (
              <div className="space-y-6">
                <div className="border-b border-border-custom pb-4">
                  <h3 className="text-sm font-bold text-text-primary uppercase tracking-wider">Vehicle Image Gallery (Max 10)</h3>
                  <p className="text-xs text-text-secondary mt-0.5">Drag-and-drop or select up to 10 images. Choose one featured thumbnail.</p>
                </div>

                {/* Drag-Drop Target */}
                <div
                  onDragOver={handleDragOver}
                  onDrop={handleDrop}
                  className="border-2 border-dashed border-border-custom hover:border-primary-accent bg-secondary-bg/50 rounded-2xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-300 relative group"
                >
                  <input
                    type="file"
                    multiple
                    accept="image/png, image/jpeg, image/webp"
                    onChange={handleFileChange}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                  <div className="p-3.5 bg-secondary-bg rounded-2xl group-hover:scale-105 transition-transform duration-300">
                    <Upload className="h-6 w-6 text-text-secondary group-hover:text-primary-accent" />
                  </div>
                  <h4 className="text-xs font-bold text-text-primary mt-4">Drag and drop images here</h4>
                  <p className="text-[10px] text-text-secondary mt-1 max-w-[200px]">Supports PNG, JPEG, WEBP files up to 5MB each.</p>
                </div>

                {/* Image Gallery Lists */}
                {previewUrls.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                    {previewUrls.map((url, idx) => {
                      const isFeatured = featuredIdx === idx;
                      return (
                        <div key={url} className="relative aspect-video rounded-xl overflow-hidden group bg-secondary-bg border border-border-custom shadow">
                          <img src={url} alt="Gallery Preview" className="h-full w-full object-cover" />
                          
                          {/* Image controls overlay */}
                          <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col justify-between p-2">
                            
                            <div className="flex items-center justify-between">
                              {/* Set Featured */}
                              <button
                                type="button"
                                onClick={() => setFeaturedIdx(idx)}
                                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${isFeatured ? 'bg-amber-500 text-white' : 'bg-slate-800 text-text-secondary hover:text-white'}`}
                                title="Set as Featured image"
                              >
                                <Star className="h-3.5 w-3.5" />
                              </button>

                              {/* Delete */}
                              <button
                                type="button"
                                onClick={() => removeImage(idx)}
                                className="p-1.5 bg-danger/10 hover:bg-danger text-danger hover:text-white rounded-lg transition-colors cursor-pointer"
                                title="Delete image"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            {/* Reordering buttons */}
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => moveImage(idx, 'left')}
                                disabled={idx === 0}
                                className="px-2 py-0.5 bg-slate-850 hover:bg-slate-700 text-white rounded text-[10px] font-bold disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                              >
                                &larr;
                              </button>
                              <button
                                type="button"
                                onClick={() => moveImage(idx, 'right')}
                                disabled={idx === previewUrls.length - 1}
                                className="px-2 py-0.5 bg-slate-850 hover:bg-slate-700 text-white rounded text-[10px] font-bold disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                              >
                                &rarr;
                              </button>
                            </div>

                          </div>

                          {/* Featured Badge tag */}
                          {isFeatured && (
                            <span className="absolute bottom-2 left-2 bg-amber-500 text-white text-[8px] font-black uppercase tracking-wider px-2 py-0.5 rounded shadow">
                              Featured
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Step 5: Status */}
            {currentStep === 4 && (
              <div className="space-y-6">
                <div className="border-b border-border-custom pb-4">
                  <h3 className="text-sm font-bold text-text-primary uppercase tracking-wider">Availability Status</h3>
                  <p className="text-xs text-text-secondary mt-0.5">Control access and visibility tags across inventory listings.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  {([
                    { val: 'available', title: 'Available', desc: 'Ready for client test drives and viewings.', color: 'border-blue-500/20 hover:border-blue-500/80 bg-blue-500/5 text-blue-400' },
                    { val: 'upcoming', title: 'Upcoming', desc: 'Scheduled arrivals; in-transit inventory.', color: 'border-purple-500/20 hover:border-purple-500/80 bg-purple-500/5 text-purple-400' },
                    { val: 'reserved', title: 'Reserved', desc: 'Holding deposit received; transaction pending.', color: 'border-warning/20 hover:border-warning/80 bg-warning/5 text-warning' },
                    { val: 'sold', title: 'Sold', desc: 'Contract settled and vehicle delivered.', color: 'border-green-500/20 hover:border-green-500/80 bg-green-500/5 text-success' }
                  ] as const).map(item => {
                    const isSelected = statusVal === item.val;
                    return (
                      <div
                        key={item.val}
                        onClick={() => setValue('status', item.val)}
                        className={`border rounded-2xl p-5 cursor-pointer transition-all duration-300 flex flex-col justify-between min-h-[140px]
                          ${isSelected ? `${item.color} ring-2 ring-offset-2 ring-offset-primary-bg` : 'border-border-custom bg-secondary-bg/50 text-text-secondary hover:bg-secondary-bg/70'}
                        `}
                      >
                        <h4 className={`text-sm font-bold ${isSelected ? 'text-text-primary' : 'text-text-secondary'}`}>{item.title}</h4>
                        <p className="text-[10px] leading-relaxed mt-2">{item.desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Step 6: Review & Save */}
            {currentStep === 5 && (
              <div className="space-y-6">
                <div className="border-b border-border-custom pb-4">
                  <h3 className="text-sm font-bold text-text-primary uppercase tracking-wider">Review & Submit Parameters</h3>
                  <p className="text-xs text-text-secondary mt-0.5">Please check vehicle specifications before committing to database.</p>
                </div>

                {/* Structured Review summary */}
                <div className="bg-secondary-bg/50 border border-border-custom rounded-2xl p-6 space-y-4 text-xs">
                  <div className="grid grid-cols-2 gap-4 border-b border-border-custom pb-4">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-text-secondary">Auto Brand & Model</span>
                      <p className="text-sm font-bold text-text-primary mt-0.5">{brandVal} {modelVal} {variantVal && `(${variantVal})`}</p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-text-secondary">Availability Status</span>
                      <p className="text-sm font-bold mt-0.5 capitalize text-primary-accent">{statusVal}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4 border-b border-border-custom pb-4">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-text-secondary">Mileage</span>
                      <p className="font-semibold text-text-primary mt-0.5">{watch('mileage')?.toLocaleString()} km</p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-text-secondary">Transmission</span>
                      <p className="font-semibold text-text-primary mt-0.5">{watch('transmission')}</p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-text-secondary">Fuel Type</span>
                      <p className="font-semibold text-text-primary mt-0.5">{watch('fuel_type')}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 border-b border-border-custom pb-4">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-text-secondary">Selling Price</span>
                      <p className="text-base font-extrabold text-green-500 mt-0.5">₹{priceVal?.toLocaleString()}</p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-text-secondary">Ex-Showroom Value</span>
                      <p className="font-semibold text-text-primary mt-0.5">₹{marketPriceVal ? marketPriceVal.toLocaleString() : 'N/A'}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 border-b border-border-custom pb-4">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-text-secondary">Chassis / VIN</span>
                      <p className="font-semibold text-text-primary mt-0.5 font-mono">{vinVal || 'N/A'}</p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-text-secondary">Registration Plate</span>
                      <p className="font-semibold text-text-primary mt-0.5 font-mono">{regVal || 'N/A'}</p>
                    </div>
                  </div>

                  {previewUrls.length > 0 && (
                    <div>
                      <span className="text-[10px] font-bold uppercase text-text-secondary block mb-2">Selected Media ({previewUrls.length})</span>
                      <div className="flex flex-wrap gap-2">
                        {previewUrls.map((url, idx) => (
                          <div key={url} className="h-10 w-16 rounded overflow-hidden border border-border-custom relative">
                            <img src={url} alt="mini preview" className="h-full w-full object-cover" />
                            {featuredIdx === idx && (
                              <span className="absolute inset-0 bg-amber-500/20 border border-amber-500" />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Actions Footer */}
            <div className="flex items-center justify-between border-t border-border-custom mt-8 pt-6">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handlePrevStep}
                disabled={currentStep === 0 || isSaving}
                leftIcon={<ChevronLeft className="h-4.5 w-4.5" />}
              >
                Back
              </Button>

              {currentStep < STEPS.length - 1 ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={handleNextStep}
                  rightIcon={<ChevronRight className="h-4.5 w-4.5" />}
                >
                  Continue
                </Button>
              ) : (
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={isSaving}
                  leftIcon={<Save className="h-4.5 w-4.5" />}
                >
                  {isEditMode ? 'Save Vehicle' : 'Register Vehicle'}
                </Button>
              )}
            </div>

          </form>

        </CardContent>
      </Card>
    </div>
  );
};
export default CarForm;
