import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Car as CarIcon,
  ChevronLeft,
  Edit,
  Trash2,
  Calendar,
  Activity,
  Sliders,
  Palette,
  Users2,
  FileSpreadsheet,
  Clock,
  ShieldAlert,
  Image as ImageIcon,
  Plus,
  Minus,
  Search,
  Upload,
  ArrowLeft,
  ArrowRight,
  PlusCircle,
  X,
  TrendingUp,
  Boxes,
  CheckCircle2,
  Copy,
  Maximize2,
  ChevronRight,
  Info,
  Tag
} from 'lucide-react';
import { carService } from '../services/carService';
import { clientService } from '../services/clientService';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import type { CarStatus, ChassisStatus, VehicleChassis } from '../types';

export const CarDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [activeImgUrl, setActiveImgUrl] = useState<string>('');
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'stock' | 'chassis' | 'images' | 'history' | 'timeline'>('overview');
  
  // Dialog/Modal states
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  
  // Stock Adjust Modal states
  const [isStockModalOpen, setIsStockModalOpen] = useState(false);
  const [stockModalType, setStockModalType] = useState<'increase' | 'decrease'>('increase');
  const [stockQty, setStockQty] = useState<number>(1);
  const [stockReason, setStockReason] = useState<'Purchase' | 'Return' | 'Damage' | 'Adjustment' | 'Other'>('Purchase');
  const [stockNotes, setStockNotes] = useState<string>('');

  // Keep stockReason valid whenever stockModalType changes
  useEffect(() => {
    setStockReason(prev => {
      if (stockModalType === 'decrease' && (prev === 'Purchase' || prev === 'Return')) return 'Damage';
      if (stockModalType === 'increase' && prev === 'Damage') return 'Purchase';
      return prev;
    });
  }, [stockModalType]);

  // Chassis Modal states
  const [isChassisModalOpen, setIsChassisModalOpen] = useState(false);
  const [chassisIdEditing, setChassisIdEditing] = useState<string | null>(null);
  const [chassisNum, setChassisNum] = useState<string>('');
  const [chassisStatus, setChassisStatus] = useState<ChassisStatus>('Available');
  const [chassisClientId, setChassisClientId] = useState<string>('');
  const [chassisSearch, setChassisSearch] = useState<string>('');
  const [chassisToDelete, setChassisToDelete] = useState<VehicleChassis | null>(null);

  const [isUploading, setIsUploading] = useState(false);

  // Queries
  const { data: details, isLoading, isError } = useQuery({
    queryKey: ['car-details', id],
    queryFn: () => carService.get(id!)
  });

  const { data: clientsRes } = useQuery({
    queryKey: ['clients-list'],
    queryFn: () => clientService.list({}, 'newest', 1, 1000)
  });

  const clients = clientsRes?.clients || [];

  // Sync active preview image on load
  useEffect(() => {
    if (details?.images && details.images.length > 0) {
      setActiveImgUrl(details.images[0].image_url);
    }
  }, [details]);

  // Mutations
  const statusMutation = useMutation({
    mutationFn: ({ status }: { status: CarStatus }) => carService.changeStatus(id!, status),
    onSuccess: (updatedCar) => {
      toast.success(`Status updated to ${updatedCar.status}`);
      queryClient.invalidateQueries({ queryKey: ['car-details', id] });
      queryClient.invalidateQueries({ queryKey: ['cars-list'] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Status transition blocked');
    }
  });

  const adjustStockMutation = useMutation({
    mutationFn: ({ qty, reason, notes }: { qty: number; reason: any; notes: string }) => 
      carService.adjustStock(id!, qty, reason, notes),
    onSuccess: () => {
      toast.success('Stock adjusted successfully');
      setIsStockModalOpen(false);
      setStockQty(1);
      setStockNotes('');
      queryClient.invalidateQueries({ queryKey: ['car-details', id] });
      queryClient.invalidateQueries({ queryKey: ['cars-list'] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to adjust stock');
    }
  });

  const saveChassisMutation = useMutation({
    mutationFn: async () => {
      if (chassisIdEditing) {
        return carService.updateChassis(chassisIdEditing, {
          chassis_number: chassisNum.trim(),
          status: chassisStatus,
          assigned_client_id: chassisClientId || null
        });
      } else {
        return carService.addChassis(id!, chassisNum.trim(), chassisStatus, chassisClientId || null);
      }
    },
    onSuccess: () => {
      toast.success(chassisIdEditing ? 'Chassis updated successfully' : 'Chassis added successfully');
      setIsChassisModalOpen(false);
      setChassisNum('');
      setChassisClientId('');
      setChassisIdEditing(null);
      queryClient.invalidateQueries({ queryKey: ['car-details', id] });
      queryClient.invalidateQueries({ queryKey: ['cars-list'] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to save chassis');
    }
  });

  const deleteChassisMutation = useMutation({
    mutationFn: (chassisId: string) => carService.deleteChassis(chassisId),
    onSuccess: () => {
      toast.success('Chassis deleted successfully');
      setChassisToDelete(null);
      queryClient.invalidateQueries({ queryKey: ['car-details', id] });
      queryClient.invalidateQueries({ queryKey: ['cars-list'] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to delete chassis');
    }
  });

  const uploadPhotosMutation = useMutation({
    mutationFn: (urls: string[]) => carService.uploadPhotos(id!, urls),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['car-details', id] });
    }
  });

  const deletePhotoMutation = useMutation({
    mutationFn: ({ imgId, url }: { imgId: string; url: string }) => carService.deletePhoto(id!, imgId, url),
    onSuccess: () => {
      toast.success('Photo deleted');
      queryClient.invalidateQueries({ queryKey: ['car-details', id] });
    }
  });

  const reorderPhotosMutation = useMutation({
    mutationFn: (orderedIds: string[]) => carService.reorderPhotos(id!, orderedIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['car-details', id] });
    }
  });

  const handleDeleteConfirm = async () => {
    setIsDeleting(true);
    try {
      const success = await carService.delete(id!);
      if (success) {
        toast.success('Vehicle archived');
        queryClient.invalidateQueries({ queryKey: ['cars-list'] });
        navigate('/cars');
      } else {
        toast.error('Failed to delete vehicle');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Error deleting vehicle');
    } finally {
      setIsDeleting(false);
      setIsDeleteOpen(false);
    }
  };

  const handleMoveImage = async (imgId: string, direction: 'left' | 'right') => {
    if (!details?.images) return;
    const index = details.images.findIndex(img => img.id === imgId);
    if (index === -1) return;
    
    const newImages = [...details.images];
    if (direction === 'left' && index > 0) {
      const temp = newImages[index];
      newImages[index] = newImages[index - 1];
      newImages[index - 1] = temp;
    } else if (direction === 'right' && index < details.images.length - 1) {
      const temp = newImages[index];
      newImages[index] = newImages[index + 1];
      newImages[index + 1] = temp;
    }
    
    const orderedIds = newImages.map(img => img.id);
    await reorderPhotosMutation.mutateAsync(orderedIds);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    
    setIsUploading(true);
    const urls: string[] = [];
    try {
      for (let i = 0; i < files.length; i++) {
        const url = await carService.uploadImage(id!, files[i]);
        urls.push(url);
      }
      await uploadPhotosMutation.mutateAsync(urls);
      toast.success('Photos uploaded successfully');
      
      if (urls.length > 0) {
        setActiveImgUrl(urls[0]);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to upload photos');
    } finally {
      setIsUploading(false);
    }
  };

  const openAddChassis = () => {
    setChassisIdEditing(null);
    setChassisNum('');
    setChassisStatus('Available');
    setChassisClientId('');
    setIsChassisModalOpen(true);
  };

  const openEditChassis = (ch: VehicleChassis) => {
    setChassisIdEditing(ch.id);
    setChassisNum(ch.chassis_number);
    setChassisStatus(ch.status);
    setChassisClientId(ch.assigned_client_id || '');
    setIsChassisModalOpen(true);
  };

  const copyListingLink = () => {
    const url = `${window.location.origin}/cars/view/${id}`;
    navigator.clipboard.writeText(url);
    toast.success('Listing link copied to clipboard');
  };

  if (isLoading) {
    return (
      <div className="h-[75vh] flex flex-col items-center justify-center">
        <div className="h-10 w-10 border-2 border-primary-accent border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-xs text-text-secondary font-semibold uppercase tracking-widest">Loading vehicle record...</p>
      </div>
    );
  }

  if (isError || !details) {
    return (
      <div className="h-[75vh] flex flex-col items-center justify-center text-center p-6 bg-card-bg/40 border border-border-custom rounded-2xl">
        <div className="h-12 w-12 bg-danger/10 text-danger rounded-xl flex items-center justify-center mb-4">
          <ShieldAlert className="h-6 w-6 animate-pulse" />
        </div>
        <h3 className="text-lg font-bold text-text-primary">Unable to locate vehicle record</h3>
        <p className="text-xs text-text-secondary max-w-sm mt-2 leading-relaxed">
          The vehicle you are trying to inspect might have been permanently removed or is unavailable.
        </p>
        <Button variant="secondary" size="sm" onClick={() => navigate('/cars')} className="mt-6">
          Back to Catalog
        </Button>
      </div>
    );
  }

  const { car, images, chassis, stockHistory, timeline } = details;

  // Image Gallery Index Helpers
  const currentImgIdx = images.findIndex(img => img.image_url === activeImgUrl);
  const validIdx = currentImgIdx >= 0 ? currentImgIdx : 0;

  const handlePrevImage = () => {
    if (!images || images.length === 0) return;
    const prevIdx = (validIdx - 1 + images.length) % images.length;
    setActiveImgUrl(images[prevIdx].image_url);
  };

  const handleNextImage = () => {
    if (!images || images.length === 0) return;
    const nextIdx = (validIdx + 1) % images.length;
    setActiveImgUrl(images[nextIdx].image_url);
  };

  // Filter chassis by search query
  const filteredChassis = (chassis || []).filter(c => 
    c.chassis_number.toLowerCase().includes(chassisSearch.toLowerCase()) ||
    (c.client_name && c.client_name.toLowerCase().includes(chassisSearch.toLowerCase()))
  );

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'available': return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
      case 'upcoming': return 'bg-blue-500/15 text-blue-400 border-blue-500/30';
      case 'reserved': return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
      case 'sold': return 'bg-slate-500/15 text-text-secondary border-border-custom';
      default: return 'bg-secondary-bg text-text-primary border-border-custom';
    }
  };

  const getChassisStatusColor = (status: ChassisStatus) => {
    switch (status) {
      case 'Available': return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
      case 'Reserved': return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
      case 'Sold': return 'bg-purple-500/15 text-purple-400 border-purple-500/30';
      default: return 'bg-secondary-bg text-text-primary border-border-custom';
    }
  };

  const getStockMovementStatusBadge = (item: any) => {
    const reason = (item.reason || '').toLowerCase();
    const action = (item.action || '').toLowerCase();
    const qty = item.quantity ?? item.change_amount ?? 0;

    if (reason === 'purchase' || reason === 'return' || action.includes('increase')) {
      return (
        <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border bg-emerald-500/15 text-emerald-400 border-emerald-500/30">
          Available
        </span>
      );
    }

    if (reason === 'sale' || reason === 'delivery' || reason === 'sold' || action.includes('deliver')) {
      return (
        <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border bg-purple-500/15 text-purple-400 border-purple-500/30">
          Sold
        </span>
      );
    }

    if (reason === 'reserved' || reason === 'booked' || reason === 'booking') {
      return (
        <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border bg-amber-500/15 text-amber-400 border-amber-500/30">
          Reserved
        </span>
      );
    }

    if (reason === 'damage' || reason === 'scrap') {
      return (
        <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border bg-rose-500/15 text-rose-400 border-rose-500/30">
          Damaged
        </span>
      );
    }

    if (qty > 0) {
      return (
        <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border bg-emerald-500/15 text-emerald-400 border-emerald-500/30">
          Available
        </span>
      );
    }

    return (
      <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border bg-blue-500/15 text-blue-400 border-blue-500/30">
        Adjusted
      </span>
    );
  };

  const getActivityIcon = (type: string) => {
    const classStr = 'h-3.5 w-3.5 text-text-primary';
    switch (type) {
      case 'created':
        return <div className="p-1.5 bg-blue-500/20 text-blue-400 rounded-lg"><CarIcon className={classStr} /></div>;
      case 'edited':
        return <div className="p-1.5 bg-green-500/20 text-green-400 rounded-lg"><Edit className={classStr} /></div>;
      case 'status_changed':
        return <div className="p-1.5 bg-purple-500/20 text-purple-400 rounded-lg"><Clock className={classStr} /></div>;
      case 'images_uploaded':
        return <div className="p-1.5 bg-amber-500/20 text-warning rounded-lg"><ImageIcon className={classStr} /></div>;
      case 'deleted':
        return <div className="p-1.5 bg-red-500/20 text-danger rounded-lg"><Trash2 className={classStr} /></div>;
      default:
        return <div className="p-1.5 bg-slate-500/20 text-slate-400 rounded-lg"><Activity className={classStr} /></div>;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border-custom/60 pb-5">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/cars')}
            className="p-2.5 bg-card-bg hover:bg-secondary-bg border border-border-custom text-text-secondary hover:text-text-primary rounded-xl transition-all cursor-pointer"
            title="Back to Catalog"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl md:text-3xl font-black text-text-primary tracking-tight">{car.brand} {car.model}</h1>
              <span className={`text-[10px] font-extrabold uppercase px-3 py-1 rounded-full border ${getStatusBadgeColor(car.status)} shadow-xs`}>
                {car.status}
              </span>
            </div>
            <p className="text-xs text-text-secondary mt-1 flex items-center gap-2">
              <span>{car.variant || 'Standard base model'}</span>
              <span>•</span>
              <span className="font-semibold text-text-primary">Year Model {car.year}</span>
              <span>•</span>
              <span className="text-primary-accent font-bold">{car.fuel_type}</span>
            </p>
          </div>
        </div>

        {/* Action Panel */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Edit className="h-4 w-4 text-primary-accent" />}
            onClick={() => navigate(`/cars/edit/${car.id}`)}
            className="font-bold text-xs h-9"
          >
            Edit Model
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Copy className="h-4 w-4 text-text-secondary" />}
            onClick={copyListingLink}
            className="font-bold text-xs h-9"
          >
            Copy Link
          </Button>
          <Button
            variant="danger"
            size="sm"
            leftIcon={<Trash2 className="h-4 w-4" />}
            onClick={() => setIsDeleteOpen(true)}
            className="font-bold text-xs h-9"
          >
            Delete
          </Button>
        </div>
      </div>

      {/* Stock Summary Dashboard */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-card-bg border-border-custom hover:border-primary-accent/40 transition-all hover:shadow-lg">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-extrabold uppercase text-text-secondary tracking-wider block">Total Stock</span>
              <span className="text-2xl font-black text-text-primary mt-1 block">{car.stock_quantity || 0} <span className="text-xs font-semibold text-text-secondary">units</span></span>
            </div>
            <div className="h-10 w-10 bg-secondary-bg border border-border-custom text-text-secondary rounded-xl flex items-center justify-center">
              <Boxes className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card-bg border-border-custom hover:border-emerald-500/40 transition-all hover:shadow-lg">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-extrabold uppercase text-emerald-400 tracking-wider block">Available Stock</span>
              <span className="text-2xl font-black text-emerald-400 mt-1 block">{car.available_stock || 0} <span className="text-xs font-semibold text-emerald-500/70">units</span></span>
            </div>
            <div className="h-10 w-10 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 rounded-xl flex items-center justify-center">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card-bg border-border-custom hover:border-amber-500/40 transition-all hover:shadow-lg">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-extrabold uppercase text-amber-400 tracking-wider block">Reserved Stock</span>
              <span className="text-2xl font-black text-amber-400 mt-1 block">{car.reserved_stock || 0} <span className="text-xs font-semibold text-amber-500/70">units</span></span>
            </div>
            <div className="h-10 w-10 bg-amber-500/10 border border-amber-500/30 text-amber-400 rounded-xl flex items-center justify-center">
              <Clock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card-bg border-border-custom hover:border-purple-500/40 transition-all hover:shadow-lg">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-extrabold uppercase text-purple-400 tracking-wider block">Sold Stock</span>
              <span className="text-2xl font-black text-purple-400 mt-1 block">{car.sold_stock || 0} <span className="text-xs font-semibold text-purple-500/70">units</span></span>
            </div>
            <div className="h-10 w-10 bg-purple-500/10 border border-purple-500/30 text-purple-400 rounded-xl flex items-center justify-center">
              <TrendingUp className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main split grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Image Viewer & Tabs */}
        <div className="lg:col-span-2 space-y-6">
          {/* Main Cover Image Showcase */}
          <Card className="glass-panel overflow-hidden border-border-custom rounded-2xl relative aspect-video flex items-center justify-center bg-secondary-bg shadow-xl group">
            {activeImgUrl ? (
              <>
                <img
                  src={activeImgUrl}
                  alt={car.model}
                  onClick={() => setIsLightboxOpen(true)}
                  className="h-full w-full object-cover cursor-pointer transition-transform duration-300 group-hover:scale-[1.02]"
                />

                {/* Left/Right Gallery Navigation Overlay Arrows */}
                {images.length > 1 && (
                  <>
                    <button
                      onClick={handlePrevImage}
                      className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 bg-black/60 hover:bg-black/90 text-white rounded-full transition-all cursor-pointer backdrop-blur-xs border border-white/10 opacity-80 group-hover:opacity-100"
                      title="Previous Image"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      onClick={handleNextImage}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 bg-black/60 hover:bg-black/90 text-white rounded-full transition-all cursor-pointer backdrop-blur-xs border border-white/10 opacity-80 group-hover:opacity-100"
                      title="Next Image"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </>
                )}

                {/* Cover Photo Badge */}
                {validIdx === 0 && (
                  <span className="absolute top-3 left-3 bg-primary-accent text-white text-[10px] font-black px-2.5 py-1 rounded-lg shadow-md uppercase tracking-wider">
                    Cover Photo
                  </span>
                )}

                {/* Photo Counter & Lightbox Zoom Button */}
                <div className="absolute bottom-3 right-3 flex items-center gap-2">
                  <span className="px-2.5 py-1 bg-black/70 text-white text-[10px] font-bold rounded-lg backdrop-blur-xs border border-white/10">
                    Photo {validIdx + 1} of {images.length}
                  </span>
                  <button
                    onClick={() => setIsLightboxOpen(true)}
                    className="p-1.5 bg-black/70 hover:bg-black/90 text-white rounded-lg transition-all cursor-pointer backdrop-blur-xs border border-white/10"
                    title="Fullscreen Lightbox View"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center p-6 text-center text-text-secondary">
                <ImageIcon className="h-12 w-12 opacity-30 mb-2" />
                <span className="text-xs font-semibold">No vehicle images uploaded yet</span>
              </div>
            )}
          </Card>

          {/* Thumbnails Gallery Manager */}
          <Card className="bg-card-bg border-border-custom p-4 rounded-2xl space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-xs font-black uppercase text-text-secondary tracking-wider flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-primary-accent" /> Vehicle Gallery ({images.length})
              </span>
              <label className="h-8 px-3 rounded-lg text-xs font-bold bg-primary-accent hover:bg-blue-600 text-white flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs">
                <Upload className="h-3.5 w-3.5" />
                {isUploading ? 'Uploading...' : 'Upload Photos'}
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  disabled={isUploading}
                  className="hidden"
                />
              </label>
            </div>

            {images.length > 0 ? (
              <div className="flex gap-3 overflow-x-auto pb-2 custom-scrollbar">
                {images.map((img, index) => {
                  const isSelected = activeImgUrl === img.image_url;
                  const isCover = index === 0;
                  return (
                    <div
                      key={img.id}
                      className={`group relative h-20 w-28 rounded-xl overflow-hidden cursor-pointer shrink-0 transition-all border duration-200
                        ${isSelected ? 'border-primary-accent ring-2 ring-primary-accent/40 scale-[0.98]' : 'border-border-custom opacity-80 hover:opacity-100'}
                      `}
                    >
                      <img 
                        src={img.image_url} 
                        alt="thumbnail" 
                        onClick={() => setActiveImgUrl(img.image_url)}
                        className="h-full w-full object-cover" 
                      />
                      
                      {/* Photo Overlay Actions */}
                      <div className="absolute inset-0 bg-slate-950/75 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-1 transition-opacity">
                        {index > 0 && (
                          <button
                            onClick={() => handleMoveImage(img.id, 'left')}
                            className="p-1.5 bg-slate-800 text-white rounded-md hover:bg-slate-700 transition-colors"
                            title="Move Left / Make Cover"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {index < images.length - 1 && (
                          <button
                            onClick={() => handleMoveImage(img.id, 'right')}
                            className="p-1.5 bg-slate-800 text-white rounded-md hover:bg-slate-700 transition-colors"
                            title="Move Right"
                          >
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => deletePhotoMutation.mutate({ imgId: img.id, url: img.image_url })}
                          className="p-1.5 bg-rose-600/80 hover:bg-rose-600 text-white rounded-md transition-colors"
                          title="Delete Photo"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {isCover && (
                        <span className="absolute top-1 left-1 bg-primary-accent text-[8px] font-black text-white px-1.5 py-0.5 rounded uppercase tracking-wider">
                          Cover
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-text-secondary">
                No images uploaded yet. Drag or click upload button above.
              </div>
            )}
          </Card>

          {/* Polished Navigation Tabs with Counts */}
          <div className="border-b border-border-custom flex gap-1 overflow-x-auto">
            {[
              { id: 'overview', label: 'Overview', icon: Info },
              { id: 'stock', label: `Stock (${car.available_stock || 0}/${car.stock_quantity || 0})`, icon: Boxes },
              { id: 'chassis', label: `Chassis Numbers (${chassis?.length || 0})`, icon: FileSpreadsheet },
              { id: 'images', label: `Images (${images?.length || 0})`, icon: ImageIcon },
              { id: 'history', label: `Stock History (${stockHistory?.length || 0})`, icon: TrendingUp },
              { id: 'timeline', label: 'Audit Log', icon: Activity }
            ].map(tab => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-2 py-3 px-4 border-b-2 text-xs font-bold transition-all cursor-pointer outline-none whitespace-nowrap
                    ${isSelected 
                      ? 'border-primary-accent text-primary-accent bg-primary-accent/5' 
                      : 'border-transparent text-text-secondary hover:text-text-primary hover:bg-secondary-bg/70'
                    }
                  `}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Tab Workspaces */}
          <div className="mt-4">
            {activeTab === 'overview' && (
              <Card className="glass-panel border-border-custom rounded-2xl">
                <CardHeader className="h-12 border-b border-border-custom/50 flex justify-between items-center">
                  <CardTitle className="text-xs uppercase font-extrabold tracking-wider text-text-secondary flex items-center gap-2">
                    <Info className="h-4 w-4 text-primary-accent" /> Vehicle Overview & Feature Highlights
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-5">
                  <p className="text-xs leading-relaxed text-text-primary whitespace-pre-line">
                    {car.description || 'No detailed description specified for this vehicle model catalog entry.'}
                  </p>
                </CardContent>
              </Card>
            )}

            {activeTab === 'stock' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <Card className="bg-card-bg border-border-custom p-4">
                    <span className="text-[10px] font-bold uppercase text-text-secondary tracking-wider block">Total Quantity</span>
                    <span className="text-2xl font-black text-text-primary mt-1 block">{car.stock_quantity || 0} units</span>
                  </Card>
                  <Card className="bg-card-bg border-border-custom p-4">
                    <span className="text-[10px] font-bold uppercase text-emerald-400 tracking-wider block">Available Stock</span>
                    <span className="text-2xl font-black text-emerald-400 mt-1 block">{car.available_stock || 0} units</span>
                  </Card>
                  <Card className="bg-card-bg border-border-custom p-4">
                    <span className="text-[10px] font-bold uppercase text-amber-400 tracking-wider block">Reserved Stock</span>
                    <span className="text-2xl font-black text-amber-400 mt-1 block">{car.reserved_stock || 0} units</span>
                  </Card>
                  <Card className="bg-card-bg border-border-custom p-4">
                    <span className="text-[10px] font-bold uppercase text-purple-400 tracking-wider block">Sold Stock</span>
                    <span className="text-2xl font-black text-purple-400 mt-1 block">{car.sold_stock || 0} units</span>
                  </Card>
                </div>

                <div className="flex items-center justify-between p-5 bg-card-bg border border-border-custom rounded-2xl">
                  <div>
                    <h3 className="text-sm font-extrabold text-text-primary">Stock Quantity Management</h3>
                    <p className="text-xs text-text-secondary mt-0.5">Adjust inventory levels, add new shipments, or log stock changes.</p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      leftIcon={<Plus className="h-4 w-4 text-emerald-400" />}
                      onClick={() => { setStockModalType('increase'); setStockReason('Purchase'); setIsStockModalOpen(true); }}
                    >
                      Increase Stock
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      leftIcon={<Minus className="h-4 w-4 text-rose-400" />}
                      onClick={() => { setStockModalType('decrease'); setStockReason('Damage'); setIsStockModalOpen(true); }}
                    >
                      Decrease Stock
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'images' && (
              <Card className="bg-card-bg border-border-custom p-4 rounded-2xl space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-black uppercase text-text-secondary tracking-wider">Image Gallery & Cover Selection</span>
                  <label className="h-8 px-3 rounded-lg text-xs font-bold bg-primary-accent hover:bg-blue-600 text-white flex items-center gap-1.5 cursor-pointer transition-colors">
                    <Upload className="h-3.5 w-3.5" />
                    {isUploading ? 'Uploading...' : 'Upload Photos'}
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      disabled={isUploading}
                      className="hidden"
                    />
                  </label>
                </div>

                {images.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                    {images.map((img, index) => {
                      const isCover = index === 0;
                      return (
                        <div key={img.id} className="relative group border border-border-custom rounded-xl overflow-hidden bg-secondary-bg aspect-video flex items-center justify-center">
                          <img src={img.image_url} alt="Gallery" className="h-full w-full object-cover" />
                          
                          {isCover && (
                            <span className="absolute top-2 left-2 bg-primary-accent text-white text-[9px] font-black px-2 py-0.5 rounded-md shadow-md uppercase">
                              Cover Image
                            </span>
                          )}

                          <div className="absolute inset-0 bg-slate-950/75 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-2">
                            {index > 0 && (
                              <button
                                onClick={() => handleMoveImage(img.id, 'left')}
                                className="p-1.5 bg-slate-800 text-white rounded-lg hover:bg-slate-700 cursor-pointer"
                                title="Move Left / Make Cover"
                              >
                                <ArrowLeft className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {index < images.length - 1 && (
                              <button
                                onClick={() => handleMoveImage(img.id, 'right')}
                                className="p-1.5 bg-slate-800 text-white rounded-lg hover:bg-slate-700 cursor-pointer"
                                title="Move Right"
                              >
                                <ArrowRight className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              onClick={() => deletePhotoMutation.mutate({ imgId: img.id, url: img.image_url })}
                              className="p-1.5 bg-rose-600/80 text-white rounded-lg hover:bg-rose-600 cursor-pointer"
                              title="Delete Photo"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-8 text-center text-xs text-text-secondary">
                    No images uploaded yet. Click the upload button to add vehicle photos.
                  </div>
                )}
              </Card>
            )}

            {activeTab === 'chassis' && (
              <div className="space-y-4">
                <div className="flex gap-3">
                  <div className="flex-1 relative">
                    <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-text-secondary" />
                    <input
                      type="text"
                      placeholder="Search chassis number or assigned client..."
                      value={chassisSearch}
                      onChange={e => setChassisSearch(e.target.value)}
                      className="w-full bg-secondary-bg text-xs border border-border-custom rounded-xl pl-10 pr-4 py-2 text-text-primary outline-none focus:border-primary-accent/40 transition-colors"
                    />
                  </div>
                  <Button
                    size="sm"
                    leftIcon={<Plus className="h-4 w-4" />}
                    onClick={openAddChassis}
                  >
                    Add Chassis
                  </Button>
                </div>

                <Card className="bg-card-bg border border-border-custom rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-secondary-bg text-text-secondary uppercase font-bold text-[10px] tracking-wider border-b border-border-custom">
                        <tr>
                          <th className="py-3 px-4">Chassis Number</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4">Assigned Client</th>
                          <th className="py-3 px-4">Created Date</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-custom">
                        {filteredChassis.length > 0 ? (
                          filteredChassis.map(ch => (
                            <tr key={ch.id} className="hover:bg-secondary-bg/70">
                              <td className="py-3 px-4 font-mono font-bold text-text-primary">{ch.chassis_number}</td>
                              <td className="py-3 px-4">
                                <span className={`text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full border ${getChassisStatusColor(ch.status)}`}>
                                  {ch.status}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                {ch.client_name ? (
                                  <div>
                                    <p className="font-bold text-text-primary">{ch.client_name}</p>
                                    <p className="text-[10px] text-text-secondary mt-0.5">{ch.client_phone}</p>
                                  </div>
                                ) : (
                                  <span className="text-text-secondary">—</span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-text-secondary">
                                {new Date(ch.created_at).toLocaleDateString([], { dateStyle: 'medium' })}
                              </td>
                              <td className="py-3 px-4 text-right space-x-1">
                                <button
                                  onClick={() => openEditChassis(ch)}
                                  className="p-1.5 hover:bg-secondary-bg rounded-lg text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
                                >
                                  <Edit className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  onClick={() => {
                                    if (ch.status !== 'Available') {
                                      toast.error(`Cannot delete ${ch.status} chassis (${ch.chassis_number}). ${
                                        ch.status === 'Sold'
                                          ? 'It has been delivered to a client.'
                                          : 'It is currently reserved for a client.'
                                      }`);
                                    } else {
                                      setChassisToDelete(ch);
                                    }
                                  }}
                                  className="p-1.5 hover:bg-rose-950/40 text-rose-400 rounded-lg transition-colors cursor-pointer"
                                  title="Delete Chassis"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-text-secondary">
                              No chassis records found. Click "Add Chassis" to add physical inventory.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            )}

            {activeTab === 'history' && (
              <Card className="bg-card-bg border border-border-custom rounded-2xl overflow-hidden">
                <CardHeader className="h-12 border-b border-border-custom/50 flex justify-between items-center">
                  <CardTitle className="text-xs uppercase font-extrabold tracking-wider text-text-secondary flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-emerald-400" /> Inventory Stock Movement History
                  </CardTitle>
                </CardHeader>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-secondary-bg text-text-secondary uppercase font-bold text-[10px] tracking-wider border-b border-border-custom">
                      <tr>
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Change</th>
                        <th className="py-3 px-4">Reason</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-custom">
                      {stockHistory && stockHistory.length > 0 ? (
                        stockHistory.map((item: any) => {
                          const qty = item.quantity ?? item.change_amount ?? 0;
                          return (
                            <tr key={item.id} className="hover:bg-secondary-bg/70">
                              <td className="py-3 px-4 font-semibold text-text-primary">
                                {new Date(item.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                              </td>
                              <td className="py-3 px-4 font-extrabold">
                                <span className={qty > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                                  {qty > 0 ? `+${qty}` : qty}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <span className="px-2 py-0.5 rounded-md bg-secondary-bg border border-border-custom text-text-primary text-[10px] font-bold">
                                  {item.reason}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                {getStockMovementStatusBadge(item)}
                              </td>
                              <td className="py-3 px-4 text-text-secondary">{item.notes || '—'}</td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-text-secondary">
                            No stock movement history recorded yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {activeTab === 'timeline' && (
              <Card className="bg-card-bg border border-border-custom rounded-2xl">
                <CardHeader className="h-12 border-b border-border-custom/50">
                  <CardTitle className="text-xs uppercase font-extrabold tracking-wider text-text-secondary flex items-center gap-2">
                    <Activity className="h-4 w-4 text-purple-400" /> Audit Log & System History
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-5">
                  {!timeline || timeline.length === 0 ? (
                    <p className="text-xs text-text-secondary text-center py-6">No audit activity logged for this model.</p>
                  ) : (
                    <div className="space-y-4">
                      {timeline.map((item: any) => (
                        <div key={item.id} className="flex gap-3 items-start border-b border-border-custom/40 pb-3 last:border-none">
                          {getActivityIcon(item.activity_type)}
                          <div className="flex-1">
                            <p className="font-bold text-text-primary text-xs">{item.message}</p>
                            <div className="flex items-center gap-2 mt-1 text-[10px] text-text-secondary font-semibold">
                              <span>by {item.user_name}</span>
                              <span>•</span>
                              <span>{new Date(item.timestamp).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        {/* Right Column: Pricing, Specifications, Stock controls */}
        <div className="space-y-6">
          
          {/* Pricing Panel */}
          <Card className="glass-panel border-border-custom rounded-2xl">
            <CardContent className="p-6 space-y-5">
              <div>
                <span className="text-[10px] font-extrabold uppercase text-text-secondary tracking-wider block">Selling Price</span>
                <div className="flex items-baseline gap-2 mt-1.5">
                  <span className="text-3xl font-black text-emerald-400 tracking-tight">₹{car.price.toLocaleString('en-IN')}</span>
                  {Boolean(car.market_price && car.market_price > car.price) && (
                    <span className="text-xs text-text-secondary line-through font-semibold">₹{car.market_price!.toLocaleString('en-IN')}</span>
                  )}
                </div>
              </div>

              {Boolean(car.market_price && car.market_price > car.price) && (
                <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-bold px-3.5 py-2.5 rounded-xl flex items-center justify-between text-xs">
                  <span>Savings off Ex-Showroom:</span>
                  <span className="bg-emerald-500/20 px-2 py-0.5 rounded text-[10px] font-black">
                    -₹{(car.market_price! - car.price).toLocaleString('en-IN')} ({Math.round(((car.market_price! - car.price) / car.market_price!) * 100)}%)
                  </span>
                </div>
              )}

              {/* Status Controls */}
              <div className="border-t border-border-custom/60 pt-4">
                <span className="text-[10px] font-extrabold uppercase text-text-secondary tracking-wider block mb-2.5">Status Controls</span>
                <div className="grid grid-cols-2 gap-2">
                  {(['available', 'upcoming', 'reserved', 'sold'] as CarStatus[]).map(st => (
                    <button
                      key={st}
                      onClick={() => statusMutation.mutate({ status: st })}
                      disabled={statusMutation.isPending || car.status === st}
                      className={`h-9 px-3 rounded-xl text-xs font-bold transition-all duration-200 capitalize cursor-pointer
                        ${car.status === st
                          ? 'bg-primary-accent text-white border-none shadow-md shadow-blue-500/20'
                          : 'bg-primary-bg border border-border-custom text-text-secondary hover:text-text-primary hover:bg-secondary-bg/60'
                        }
                      `}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Dealership Stock Management Actions */}
          <Card className="bg-card-bg border border-border-custom rounded-2xl">
            <CardHeader className="h-12 border-b border-border-custom/50 flex justify-between items-center">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-text-secondary flex items-center gap-2">
                <Boxes className="h-4 w-4 text-primary-accent" /> Stock Operations
              </span>
            </CardHeader>
            <CardContent className="p-5 space-y-3">
              <Button
                variant="primary"
                className="w-full justify-center h-10 font-bold text-xs bg-emerald-600 hover:bg-emerald-500 text-white border-none shadow-md"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => {
                  setStockModalType('increase');
                  setIsStockModalOpen(true);
                }}
              >
                Increase Stock
              </Button>
              <Button
                variant="danger"
                className="w-full justify-center h-10 border border-rose-500/30 text-rose-400 hover:bg-rose-950/40 font-bold text-xs"
                leftIcon={<Minus className="h-4 w-4" />}
                onClick={() => {
                  setStockModalType('decrease');
                  setIsStockModalOpen(true);
                }}
              >
                Decrease Stock
              </Button>
            </CardContent>
          </Card>

          {/* Specifications Grid */}
          <Card className="glass-panel border border-border-custom rounded-2xl">
            <CardHeader className="h-12 border-b border-border-custom/50 flex justify-between items-center">
              <CardTitle className="text-xs uppercase font-extrabold tracking-wider text-text-secondary flex items-center gap-2">
                <Sliders className="h-4 w-4 text-purple-400" /> Specs Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 divide-y divide-border-custom/60 text-xs">
              <div className="flex items-center justify-between py-2.5">
                <span className="text-text-secondary font-semibold flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" /> Year</span>
                <span className="font-bold text-text-primary">{car.year}</span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-text-secondary font-semibold flex items-center gap-1.5"><Sliders className="h-3.5 w-3.5" /> Mileage</span>
                <span className="font-bold text-text-primary">{car.mileage.toLocaleString('en-IN')} km</span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-text-secondary font-semibold flex items-center gap-1.5"><Sliders className="h-3.5 w-3.5" /> Gearbox</span>
                <span className="font-bold text-text-primary truncate max-w-[140px] text-right">{car.transmission}</span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-text-secondary font-semibold flex items-center gap-1.5"><Sliders className="h-3.5 w-3.5" /> Fuel</span>
                <span className="font-bold text-text-primary">{car.fuel_type}</span>
              </div>

              {/* Color Display (Multi-Color Chips) */}
              <div className="flex items-center justify-between py-2.5">
                <span className="text-text-secondary font-semibold flex items-center gap-1.5"><Palette className="h-3.5 w-3.5" /> Color Theme</span>
                <div className="flex items-center gap-1 flex-wrap justify-end max-w-[200px]">
                  {car.color ? (
                    car.color.split(',').map((c, idx) => (
                      <span key={idx} className="px-2 py-0.5 bg-secondary-bg border border-border-custom text-text-primary rounded-md text-[11px] font-bold">
                        {c.trim()}
                      </span>
                    ))
                  ) : (
                    <span className="font-bold text-text-primary">N/A</span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between py-2.5">
                <span className="text-text-secondary font-semibold flex items-center gap-1.5"><Users2 className="h-3.5 w-3.5" /> Capacity</span>
                <span className="font-bold text-text-primary">{car.number_of_seats || 5} Seats</span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-text-secondary font-semibold flex items-center gap-1.5"><Tag className="h-3.5 w-3.5" /> Base VIN</span>
                <span className="font-bold text-text-primary font-mono text-[10px]">{car.vin || 'N/A'}</span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-text-secondary font-semibold flex items-center gap-1.5"><Sliders className="h-3.5 w-3.5" /> Battery Capacity</span>
                <span className="font-bold text-text-primary">{car.engine_capacity || 'N/A'}</span>
              </div>
            </CardContent>
          </Card>

        </div>
      </div>

      {/* FULLSCREEN LIGHTBOX MODAL */}
      {isLightboxOpen && activeImgUrl && (
        <div className="fixed inset-0 bg-black/95 backdrop-blur-md z-50 flex flex-col justify-between p-4 animate-fade-in">
          {/* Lightbox Header */}
          <div className="flex items-center justify-between text-white shrink-0 p-2">
            <span className="text-xs font-bold text-slate-300">
              {car.brand} {car.model} • Photo {validIdx + 1} of {images.length}
            </span>
            <button
              onClick={() => setIsLightboxOpen(false)}
              className="p-2 hover:bg-slate-800 text-white rounded-xl transition-colors cursor-pointer"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          {/* Lightbox Main Image & Arrows */}
          <div className="flex-1 relative flex items-center justify-center overflow-hidden my-2">
            <img
              src={activeImgUrl}
              alt={car.model}
              className="max-h-[80vh] max-w-full object-contain rounded-xl shadow-2xl"
            />

            {images.length > 1 && (
              <>
                <button
                  onClick={handlePrevImage}
                  className="absolute left-4 top-1/2 -translate-y-1/2 p-3 bg-slate-900/80 hover:bg-slate-900 text-white rounded-full transition-all cursor-pointer border border-white/10"
                  title="Previous Image"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <button
                  onClick={handleNextImage}
                  className="absolute right-4 top-1/2 -translate-y-1/2 p-3 bg-slate-900/80 hover:bg-slate-900 text-white rounded-full transition-all cursor-pointer border border-white/10"
                  title="Next Image"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              </>
            )}
          </div>

          {/* Lightbox Bottom Thumbnails */}
          {images.length > 1 && (
            <div className="flex justify-center gap-2 overflow-x-auto p-2 shrink-0 custom-scrollbar">
              {images.map(img => (
                <img
                  key={img.id}
                  src={img.image_url}
                  alt="thumbnail"
                  onClick={() => setActiveImgUrl(img.image_url)}
                  className={`h-14 w-20 object-cover rounded-lg cursor-pointer border-2 transition-all ${
                    activeImgUrl === img.image_url ? 'border-primary-accent scale-105' : 'border-transparent opacity-60 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleDeleteConfirm}
        title="Delete Vehicle Model"
        message={`Are you sure you want to archive the ${car.brand} ${car.model}? It will be hidden from inventory, but its chassis list and stock history stay in the database.`}
        confirmText="Delete Model"
        cancelText="Cancel"
        variant="danger"
        isLoading={isDeleting}
      />

      {/* Stock Adjust Modal */}
      {isStockModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <Card className="w-full max-w-md bg-card-bg border border-border-custom shadow-2xl overflow-hidden animate-scale-in">
            <CardHeader className="flex justify-between items-center border-b border-border-custom h-14 bg-secondary-bg/50">
              <CardTitle className="text-sm font-black text-text-primary flex items-center gap-2">
                {stockModalType === 'increase' ? (
                  <>
                    <PlusCircle className="h-5 w-5 text-emerald-400" />
                    Increase Stock Quantity
                  </>
                ) : (
                  <>
                    <Minus className="h-5 w-5 text-rose-400" />
                    Decrease Stock Quantity
                  </>
                )}
              </CardTitle>
              <button 
                onClick={() => setIsStockModalOpen(false)} 
                className="text-text-secondary hover:text-text-primary p-1 hover:bg-secondary-bg rounded-lg cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase text-text-secondary">Quantity</label>
                <input
                  type="number"
                  min={1}
                  value={stockQty}
                  onChange={e => setStockQty(Math.max(1, parseInt(e.target.value) || 1))}
                  className={`w-full bg-secondary-bg text-xs border rounded-xl p-3 text-text-primary outline-none transition-all ${
                    stockModalType === 'decrease' && stockQty > (car.available_stock || 0)
                      ? 'border-danger'
                      : 'border-border-custom focus:border-primary-accent/40'
                  }`}
                />
                {stockModalType === 'decrease' && (
                  <p className={`text-[11px] font-semibold ${
                    stockQty > (car.available_stock || 0) ? 'text-danger' : 'text-text-secondary'
                  }`}>
                    {stockQty > (car.available_stock || 0)
                      ? `⚠ Cannot decrease by ${stockQty}. Only ${car.available_stock || 0} unit(s) available.`
                      : `Available units: ${car.available_stock || 0}`
                    }
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase text-text-secondary">Reason for transaction</label>
                <select
                  value={stockReason}
                  onChange={e => setStockReason(e.target.value as any)}
                  className="w-full bg-secondary-bg text-xs border border-border-custom rounded-xl p-3 text-text-primary outline-none focus:border-primary-accent/40 cursor-pointer"
                >
                  {stockModalType === 'increase' ? (
                    <>
                      <option value="Purchase">Purchase — Manufacturer Delivery</option>
                      <option value="Return">Return to Inventory</option>
                      <option value="Adjustment">Audit Adjustment</option>
                      <option value="Other">Other</option>
                    </>
                  ) : (
                    <>
                      <option value="Damage">Damage / Scrap</option>
                      <option value="Adjustment">Audit Adjustment</option>
                      <option value="Other">Other</option>
                    </>
                  )}
                </select>
                {stockModalType === 'decrease' && (
                  <p className="text-[10px] text-text-secondary">
                    ℹ️ Customer deliveries are automatically recorded via the Client module.
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase text-text-secondary">Transaction comments</label>
                <textarea
                  placeholder="Explain why this inventory adjustment is being recorded..."
                  value={stockNotes}
                  onChange={e => setStockNotes(e.target.value)}
                  rows={3}
                  className="w-full bg-secondary-bg text-xs border border-border-custom rounded-xl p-3 text-text-primary outline-none focus:border-primary-accent/40 resize-none"
                />
              </div>
            </CardContent>
            <div className="p-4 bg-secondary-bg/50 border-t border-border-custom flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setIsStockModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant={stockModalType === 'increase' ? 'primary' : 'danger'}
                size="sm"
                isLoading={adjustStockMutation.isPending}
                disabled={stockModalType === 'decrease' && stockQty > (car.available_stock || 0)}
                onClick={() => adjustStockMutation.mutate({
                  qty: stockModalType === 'increase' ? stockQty : -stockQty,
                  reason: stockReason,
                  notes: stockNotes.trim() || null as any
                })}
              >
                Apply Adjustment
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Add / Edit Chassis Modal */}
      {isChassisModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <Card className="w-full max-w-md bg-card-bg border border-border-custom shadow-2xl overflow-hidden animate-scale-in">
            <CardHeader className="flex justify-between items-center border-b border-border-custom h-14 bg-secondary-bg/50">
              <CardTitle className="text-sm font-black text-text-primary">
                {chassisIdEditing ? 'Edit Chassis Record' : 'Add New Chassis'}
              </CardTitle>
              <button 
                onClick={() => setIsChassisModalOpen(false)} 
                className="text-text-secondary hover:text-text-primary p-1 hover:bg-secondary-bg rounded-lg cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase text-text-secondary">Chassis Number</label>
                <input
                  type="text"
                  placeholder="Enter unique chassis/VIN code..."
                  value={chassisNum}
                  onChange={e => setChassisNum(e.target.value.toUpperCase())}
                  className="w-full bg-secondary-bg text-xs border border-border-custom rounded-xl p-3 text-text-primary outline-none focus:border-primary-accent/40 font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase text-text-secondary">Inventory Status</label>
                <select
                  value={chassisStatus}
                  onChange={e => setChassisStatus(e.target.value as ChassisStatus)}
                  className="w-full bg-secondary-bg text-xs border border-border-custom rounded-xl p-3 text-text-primary outline-none focus:border-primary-accent/40 cursor-pointer"
                >
                  <option value="Available">Available (Unsold)</option>
                  <option value="Reserved">Reserved (Booked/CRM)</option>
                  <option value="Sold">Sold (Delivered)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase text-text-secondary">Assigned Customer (Optional)</label>
                <select
                  value={chassisClientId}
                  onChange={e => setChassisClientId(e.target.value)}
                  className="w-full bg-secondary-bg text-xs border border-border-custom rounded-xl p-3 text-text-primary outline-none focus:border-primary-accent/40 cursor-pointer"
                >
                  <option value="">No Customer Assigned</option>
                  {clients.map(cl => (
                    <option key={cl.id} value={cl.id}>
                      {cl.first_name} {cl.last_name || ''} ({cl.phone})
                    </option>
                  ))}
                </select>
              </div>
            </CardContent>
            <div className="p-4 bg-secondary-bg/50 border-t border-border-custom flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setIsChassisModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={saveChassisMutation.isPending}
                disabled={!chassisNum.trim()}
                onClick={() => saveChassisMutation.mutate()}
              >
                Save Chassis Details
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Delete Chassis Confirmation */}
      <ConfirmDialog
        isOpen={chassisToDelete !== null}
        onClose={() => setChassisToDelete(null)}
        onConfirm={() => {
          if (chassisToDelete) {
            deleteChassisMutation.mutate(chassisToDelete.id);
          }
        }}
        title="Delete Available Chassis Record"
        message={`Are you sure you want to delete available chassis number ${chassisToDelete?.chassis_number}? This will permanently remove 1 available unit and decrease the total stock quantity by 1.`}
        confirmText="Delete Available Chassis"
        cancelText="Cancel"
        variant="danger"
        isLoading={deleteChassisMutation.isPending}
      />
    </div>
  );
};

export default CarDetails;
