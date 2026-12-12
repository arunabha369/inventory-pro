import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Car as CarIcon,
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
  Link,
  X,
  Boxes,
  PlusCircle,
  Minus
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { carService, type CarFilters, type CarSortOption } from '../services/carService';
import type { Car, CarStatus } from '../types';

const BRANDS = ['Mahindra', 'Piaggio', 'Bajaj', 'Kinetic Green', 'Mayuri', 'Atul Auto', 'Yatri', 'Lohia', 'Terra Motors'];
const FUEL_TYPES = ['Electric', 'CNG', 'LPG', 'Diesel', 'Petrol'];

export const Cars: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  // View States
  const [viewMode, setViewMode] = useState<'table' | 'grid'>(
    (localStorage.getItem('cars_view_preference') as 'table' | 'grid') || 'table'
  );
  
  // Filter States
  const [searchVal, setSearchVal] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [selectedYear, setSelectedYear] = useState<number | ''>('');
  const [selectedTransmission, setSelectedTransmission] = useState<string>('');
  const [selectedFuelType, setSelectedFuelType] = useState<string>('');
  const [minPrice, setMinPrice] = useState<number | ''>('');
  const [maxPrice, setMaxPrice] = useState<number | ''>('');
  const [selectedStockStatus, setSelectedStockStatus] = useState<'Available' | 'Reserved' | 'Sold' | 'Low Stock' | 'Out of Stock' | ''>('');

  // Sort & Pagination
  const [sortBy, setSortBy] = useState<CarSortOption>('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<10 | 25 | 50 | 100>(10);

  // Selection / Dialogs
  const [selectedRowIds, setSelectedRowIds] = useState<string[]>([]);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [carToDelete, setCarToDelete] = useState<Car | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  
  // Bulk actions states
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  // Quick Stock Adjustment Modal states
  const [selectedCarForStock, setSelectedCarForStock] = useState<Car | null>(null);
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

  // Computed validation for decrease modal
  const availableForStock = selectedCarForStock?.available_stock ?? 0;
  const stockDecreaseInvalid = stockModalType === 'decrease' && stockQty > availableForStock;

  const adjustStockMutation = useMutation({
    mutationFn: ({ vehicleId, qty, reason, notes }: { vehicleId: string; qty: number; reason: any; notes: string }) =>
      carService.adjustStock(vehicleId, qty, reason, notes),
    onSuccess: () => {
      toast.success('Stock quantity updated successfully');
      setSelectedCarForStock(null);
      setStockQty(1);
      setStockNotes('');
      queryClient.invalidateQueries({ queryKey: ['cars-list'] });
      queryClient.invalidateQueries({ queryKey: ['all-cars-stock-stats'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-status-chart'] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to update stock');
    }
  });

  // Check URL triggers (such as action=add from dashboard)
  useEffect(() => {
    const action = searchParams.get('action');
    if (action === 'add') {
      navigate('/cars/add');
    }
  }, [searchParams, navigate]);

  // Sync Debounced Search
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchVal);
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchVal]);

  // Persist View Mode Preference
  const handleToggleView = (mode: 'table' | 'grid') => {
    setViewMode(mode);
    localStorage.setItem('cars_view_preference', mode);
  };

  // Build filters payload
  const filters: CarFilters = {
    search: debouncedSearch,
    status: selectedStatus || undefined,
    brand: selectedBrands.length > 0 ? selectedBrands : undefined,
    year: selectedYear ? Number(selectedYear) : undefined,
    transmission: selectedTransmission || undefined,
    fuel_type: selectedFuelType || undefined,
    minPrice: minPrice !== '' ? Number(minPrice) : undefined,
    maxPrice: maxPrice !== '' ? Number(maxPrice) : undefined,
    stockStatus: selectedStockStatus || undefined
  };

  // Queries
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['cars-list', filters, sortBy, currentPage, pageSize],
    queryFn: () => carService.list(filters, sortBy, currentPage, pageSize)
  });

  const { data: allCarsRes } = useQuery({
    queryKey: ['all-cars-stock-stats'],
    queryFn: () => carService.list({}, 'newest', 1, 1000)
  });

  const cars = data?.cars || [];
  const totalCount = data?.totalCount || 0;
  const totalPages = Math.ceil(totalCount / pageSize);

  // Memoized Stock Dashboard Statistics
  const dashboardStats = useMemo(() => {
    const list = allCarsRes?.cars || [];
    const totalModels = list.length;
    const totalQty = list.reduce((sum, c) => sum + (c.stock_quantity || 0), 0);
    const available = list.reduce((sum, c) => sum + (c.available_stock || 0), 0);
    const reserved = list.reduce((sum, c) => sum + (c.reserved_stock || 0), 0);
    const sold = list.reduce((sum, c) => sum + (c.sold_stock || 0), 0);
    const lowStock = list.filter(c => (c.stock_quantity || 0) > 0 && (c.stock_quantity || 0) < 3).length;
    const outOfStock = list.filter(c => (c.stock_quantity || 0) === 0).length;

    return {
      totalModels,
      totalQty,
      available,
      reserved,
      sold,
      lowStock,
      outOfStock
    };
  }, [allCarsRes]);

  // Mutations
  const deleteMutation = useMutation({
    mutationFn: (id: string) => carService.delete(id),
    onSuccess: () => {
      toast.success('Vehicle archived');
      queryClient.invalidateQueries({ queryKey: ['cars-list'] });
      queryClient.invalidateQueries({ queryKey: ['all-cars-stock-stats'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    }
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: CarStatus }) => carService.changeStatus(id, status),
    onSuccess: () => {
      toast.success('Status updated');
      queryClient.invalidateQueries({ queryKey: ['cars-list'] });
      queryClient.invalidateQueries({ queryKey: ['all-cars-stock-stats'] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Status transition blocked');
    }
  });

  // Reset Filters
  const handleResetFilters = () => {
    setSelectedStatus('');
    setSelectedBrands([]);
    setSelectedYear('');
    setSelectedTransmission('');
    setSelectedFuelType('');
    setMinPrice('');
    setMaxPrice('');
    setSelectedStockStatus('');
    setSearchVal('');
    setCurrentPage(1);
    toast.success('Filters cleared');
  };

  // Row Selection Helpers
  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedRowIds(cars.map(c => c.id));
    } else {
      setSelectedRowIds([]);
    }
  };

  const handleSelectRow = (id: string) => {
    setSelectedRowIds(prev =>
      prev.includes(id) ? prev.filter(rowId => rowId !== id) : [...prev, id]
    );
  };

  // Row Deletion
  const handleDeleteTrigger = (car: Car) => {
    setCarToDelete(car);
  };

  const handleDeleteConfirm = async () => {
    if (!carToDelete) return;
    setIsDeleting(true);
    try {
      await deleteMutation.mutateAsync(carToDelete.id);
      setCarToDelete(null);
    } catch (err: any) {
      toast.error(err?.message || 'Deletion failed');
    } finally {
      setIsDeleting(false);
    }
  };

  // Bulk Actions
  const handleBulkDeleteConfirm = async () => {
    setIsBulkDeleting(true);
    try {
      for (const id of selectedRowIds) {
        await carService.delete(id);
      }
      toast.success(`Successfully archived ${selectedRowIds.length} cars`);
      setSelectedRowIds([]);
      queryClient.invalidateQueries({ queryKey: ['cars-list'] });
    } catch (err: any) {
      toast.error(err?.message || 'Bulk deletion failed');
    } finally {
      setIsBulkDeleting(false);
      setIsBulkDeleteOpen(false);
    }
  };

  const handleBulkStatusChange = async (status: CarStatus) => {
    let successCount = 0;
    let failCount = 0;
    
    for (const id of selectedRowIds) {
      try {
        await carService.changeStatus(id, status);
        successCount++;
      } catch {
        failCount++;
      }
    }
    
    if (successCount > 0) toast.success(`Updated status of ${successCount} cars`);
    if (failCount > 0) toast.error(`Failed to update status for ${failCount} cars (invalid transitions)`);
    
    setSelectedRowIds([]);
    queryClient.invalidateQueries({ queryKey: ['cars-list'] });
  };

  // CSV Exporter
  const exportToCSV = (items: Car[]) => {
    const headers = 'Brand,Model,Variant,Year,Price,Mileage,Transmission,Fuel Type,Status,Created At\n';
    const rows = items.map(c => 
      `"${c.brand}","${c.model}","${c.variant || ''}",${c.year},${c.price},${c.mileage},"${c.transmission}","${c.fuel_type}","${c.status}","${c.created_at}"`
    ).join('\n');
    
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `inventory_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('CSV Exported Successfully');
  };

  const handleRowActionCopyLink = (id: string) => {
    const url = `${window.location.origin}/cars/view/${id}`;
    navigator.clipboard.writeText(url);
    toast.success('Vehicle link copied');
    setActiveMenuId(null);
  };

  const getStatusBadge = (status: string) => {
    const base = 'text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full select-none border tracking-wide shrink-0';
    switch (status) {
      case 'available': return <span className={`${base} bg-green-500/10 text-success border-green-500/20`}>Available</span>;
      case 'upcoming': return <span className={`${base} bg-blue-500/10 text-blue-400 border-blue-500/20`}>Upcoming</span>;
      case 'reserved': return <span className={`${base} bg-warning/10 text-warning border-warning/20`}>Reserved</span>;
      case 'sold': return <span className={`${base} bg-slate-500/10 text-text-secondary border-border-custom`}>Sold</span>;
      default: return <span className={`${base} bg-secondary-bg border-border-custom text-text-primary`}>{status}</span>;
    }
  };

  // Mock Brands filter selection
  const toggleBrandFilter = (brand: string) => {
    setSelectedBrands(prev => 
      prev.includes(brand) ? prev.filter(b => b !== brand) : [...prev, brand]
    );
  };

  return (
    <div className="space-y-6 animate-fade-in relative pb-12">
      
      {/* 1. Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border-custom pb-5">
        <div>
          <h1 className="text-2xl font-black text-text-primary tracking-tight">Auto Inventory</h1>
          <p className="text-xs text-text-secondary mt-1">Manage and inspect all electric autos and E-Rickshaws from one console.</p>
        </div>
        <div className="flex items-center gap-2.5 overflow-x-auto pb-1 md:pb-0">
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => navigate('/cars/add')}
          >
            Add New Auto
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={() => exportToCSV(cars)}
          >
            Export
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="p-2 h-9 w-9 hover:bg-secondary-bg text-text-secondary hover:text-text-primary"
            onClick={() => refetch()}
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* 1.5 Inventory Dashboard Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4 bg-card-bg/40 border border-border-custom p-4 rounded-2xl">
        <div className="flex flex-col justify-between h-14 p-1">
          <span className="text-[9px] font-bold uppercase text-text-secondary tracking-wider">Models</span>
          <span className="text-lg font-black text-text-primary">{dashboardStats.totalModels} models</span>
        </div>
        <div className="flex flex-col justify-between h-14 p-1">
          <span className="text-[9px] font-bold uppercase text-text-secondary tracking-wider">Total Quantity</span>
          <span className="text-lg font-black text-text-primary">{dashboardStats.totalQty} units</span>
        </div>
        <div className="flex flex-col justify-between h-14 p-1">
          <span className="text-[9px] font-bold uppercase text-success tracking-wider">Available Stock</span>
          <span className="text-lg font-black text-success">{dashboardStats.available} units</span>
        </div>
        <div className="flex flex-col justify-between h-14 p-1">
          <span className="text-[9px] font-bold uppercase text-warning tracking-wider">Reserved Stock</span>
          <span className="text-lg font-black text-warning">{dashboardStats.reserved} units</span>
        </div>
        <div className="flex flex-col justify-between h-14 p-1">
          <span className="text-[9px] font-bold uppercase text-purple-400 tracking-wider">Sold Stock</span>
          <span className="text-lg font-black text-purple-400">{dashboardStats.sold} units</span>
        </div>
        <div className="flex flex-col justify-between h-14 p-1 border-l border-border-custom pl-3">
          <span className="text-[9px] font-bold uppercase text-amber-500 tracking-wider">Low Stock</span>
          <span className="text-lg font-black text-amber-500">{dashboardStats.lowStock} models</span>
        </div>
        <div className="flex flex-col justify-between h-14 p-1">
          <span className="text-[9px] font-bold uppercase text-danger tracking-wider">Out of Stock</span>
          <span className="text-lg font-black text-danger">{dashboardStats.outOfStock} models</span>
        </div>
      </div>

      {/* 2. Action Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        
        {/* Search & Filter Trigger */}
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary pointer-events-none" />
            <input
              type="text"
              placeholder="Search by brand, model, spec..."
              value={searchVal}
              onChange={e => setSearchVal(e.target.value)}
              className="w-full h-11 pl-10 pr-4 bg-secondary-bg border border-border-custom rounded-xl text-sm text-text-primary placeholder:text-text-secondary outline-none focus:border-primary-accent focus:ring-1 focus:ring-primary-accent transition-all duration-200"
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
            leftIcon={<SlidersHorizontal className="h-4.5 w-4.5" />}
            className="h-11"
          >
            Filters
            {(selectedStatus || selectedBrands.length > 0 || selectedYear || selectedTransmission || selectedFuelType || minPrice || maxPrice || selectedStockStatus) && (
              <span className="h-2 w-2 rounded-full bg-primary-accent ml-1 pulse-indicator" />
            )}
          </Button>
        </div>

        {/* View Toggle & Sorting */}
        <div className="flex items-center gap-3 justify-end shrink-0">
          <select
            value={selectedStockStatus}
            onChange={e => {
              setSelectedStockStatus(e.target.value as any);
              setCurrentPage(1);
            }}
            className="h-11 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs px-3 text-text-secondary font-semibold transition-all duration-200 outline-none cursor-pointer"
          >
            <option value="">Filter: All Stock Levels</option>
            <option value="Available">Available Stock</option>
            <option value="Reserved">Reserved Stock</option>
            <option value="Sold">Sold Stock</option>
            <option value="Low Stock">Low Stock Models</option>
            <option value="Out of Stock">Out of Stock Models</option>
          </select>

          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as CarSortOption)}
            className="h-11 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs px-3 text-text-secondary font-semibold transition-all duration-200 outline-none cursor-pointer"
          >
            <option value="newest">Sort: Newest</option>
            <option value="oldest">Sort: Oldest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="brand_asc">Brand: A-Z</option>
            <option value="brand_desc">Brand: Z-A</option>
            <option value="mileage">Sort: Mileage</option>
            <option value="year">Sort: Year</option>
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
              title="Grid View"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>
        </div>

      </div>

      {/* 3. Bulk Action Alert Bar */}
      {selectedRowIds.length > 0 && (
        <div className="bg-secondary-bg border border-border-custom rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 animate-scale-in">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-blue-500 pulse-indicator" />
            <span className="text-xs font-bold text-text-primary">{selectedRowIds.length} rows selected</span>
          </div>
          
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 bg-primary-bg border border-border-custom p-0.5 rounded-lg">
              <span className="text-[10px] text-text-secondary font-bold px-2 uppercase">Bulk Status:</span>
              {(['available', 'upcoming', 'reserved', 'sold'] as CarStatus[]).map(st => (
                <button
                  key={st}
                  onClick={() => handleBulkStatusChange(st)}
                  className="px-2 py-1 text-[9px] font-extrabold uppercase rounded hover:bg-secondary-bg text-text-primary cursor-pointer"
                >
                  {st}
                </button>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              className="h-8 text-[10px]"
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={() => exportToCSV(cars.filter(c => selectedRowIds.includes(c.id)))}
            >
              Bulk Export
            </Button>
            
            <Button
              variant="danger"
              size="sm"
              className="h-8 text-[10px]"
              leftIcon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={() => setIsBulkDeleteOpen(true)}
            >
              Bulk Delete
            </Button>

            <button
              onClick={() => setSelectedRowIds([])}
              className="text-xs text-text-secondary hover:text-text-primary font-semibold pl-2 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* 4. Filter Drawer Backdrop & Box */}
      {isFilterDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setIsFilterDrawerOpen(false)} />
          <div className="relative w-80 max-w-full h-full bg-secondary-bg border-l border-border-custom p-6 flex flex-col justify-between overflow-y-auto animate-slide-in">
            
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-border-custom pb-4">
                <h3 className="text-sm font-bold text-text-primary uppercase tracking-wider">Catalog Filters</h3>
                <button onClick={() => setIsFilterDrawerOpen(false)} className="text-text-secondary hover:text-text-primary cursor-pointer">
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>

              {/* Status Section */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-text-secondary uppercase tracking-widest block">Availability Status</label>
                <select
                  value={selectedStatus}
                  onChange={e => setSelectedStatus(e.target.value)}
                  className="w-full h-10 bg-primary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs px-3 text-text-primary outline-none cursor-pointer"
                >
                  <option value="">All Statuses</option>
                  <option value="available">Available</option>
                  <option value="upcoming">Upcoming</option>
                  <option value="reserved">Reserved</option>
                  <option value="sold">Sold</option>
                </select>
              </div>

              {/* Brand Section */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-text-secondary uppercase tracking-widest block">Brands (Multi-Select)</label>
                <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto pr-1">
                  {BRANDS.map(b => {
                    const isSelected = selectedBrands.includes(b);
                    return (
                      <button
                        key={b}
                        type="button"
                        onClick={() => toggleBrandFilter(b)}
                        className={`px-2 py-1.5 rounded-lg text-left text-[10px] font-bold border transition-colors cursor-pointer
                          ${isSelected ? 'bg-primary-accent text-white border-none' : 'bg-primary-bg border-border-custom text-text-secondary hover:bg-secondary-bg/60'}
                        `}
                      >
                        {b}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Transmission & Fuel */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-text-secondary uppercase tracking-widest block">Gearbox</label>
                  <select
                    value={selectedTransmission}
                    onChange={e => setSelectedTransmission(e.target.value)}
                    className="w-full h-10 bg-primary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs px-3 text-text-primary outline-none cursor-pointer"
                  >
                    <option value="">All</option>
                    <option value="Automatic">Automatic</option>
                    <option value="Manual">Manual</option>
                  </select>
                </div>
                
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-text-secondary uppercase tracking-widest block">Fuel Type</label>
                  <select
                    value={selectedFuelType}
                    onChange={e => setSelectedFuelType(e.target.value)}
                    className="w-full h-10 bg-primary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs px-3 text-text-primary outline-none cursor-pointer"
                  >
                    <option value="">All</option>
                    {FUEL_TYPES.map(ft => (
                      <option key={ft} value={ft}>{ft}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Year Select */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-text-secondary uppercase tracking-widest block">Year</label>
                <select
                  value={selectedYear}
                  onChange={e => setSelectedYear(e.target.value ? Number(e.target.value) : '')}
                  className="w-full h-10 bg-primary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs px-3 text-text-primary outline-none cursor-pointer"
                >
                  <option value="">All Years</option>
                  {Array.from({ length: 20 }, (_, i) => new Date().getFullYear() - i).map(yr => (
                    <option key={yr} value={yr}>{yr}</option>
                  ))}
                </select>
              </div>

              {/* Price Range */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-text-secondary uppercase tracking-widest block">Price Range ($)</label>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    placeholder="Min Price"
                    value={minPrice}
                    onChange={e => setMinPrice(e.target.value ? Number(e.target.value) : '')}
                    className="w-full h-10 bg-primary-bg border border-border-custom rounded-xl text-xs px-3 text-text-primary placeholder:text-text-secondary outline-none focus:border-primary-accent"
                  />
                  <input
                    type="number"
                    placeholder="Max Price"
                    value={maxPrice}
                    onChange={e => setMaxPrice(e.target.value ? Number(e.target.value) : '')}
                    className="w-full h-10 bg-primary-bg border border-border-custom rounded-xl text-xs px-3 text-text-primary placeholder:text-text-secondary outline-none focus:border-primary-accent"
                  />
                </div>
              </div>

            </div>

            <div className="border-t border-border-custom pt-4 mt-6 grid grid-cols-2 gap-3">
              <Button variant="ghost" size="sm" onClick={handleResetFilters}>
                Clear
              </Button>
              <Button variant="primary" size="sm" onClick={() => setIsFilterDrawerOpen(false)}>
                Apply Filters
              </Button>
            </div>

          </div>
        </div>
      )}

      {/* 5. Inventory Display (Table vs Grid vs Empty vs Loading) */}
      {isLoading ? (
        // Loading skeletons
        viewMode === 'table' ? (
          <div className="border border-border-custom bg-card-bg rounded-2xl overflow-hidden p-6 space-y-4 animate-pulse">
            <div className="h-6 bg-secondary-bg rounded w-1/4 mb-4" />
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-12 bg-secondary-bg rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-[280px] bg-card-bg border border-border-custom rounded-2xl animate-pulse p-5 space-y-4">
                <div className="h-32 bg-secondary-bg rounded-xl" />
                <div className="h-4 bg-secondary-bg rounded w-3/4" />
                <div className="h-4 bg-secondary-bg rounded w-1/2" />
              </div>
            ))}
          </div>
        )
      ) : isError ? (
        <div className="h-[50vh] flex flex-col items-center justify-center text-center p-6 bg-card-bg/40 border border-border-custom rounded-2xl">
          <p className="text-sm text-text-secondary">Failed to retrieve car catalog from server.</p>
          <Button variant="secondary" size="sm" onClick={() => refetch()} className="mt-4">
            Retry Connection
          </Button>
        </div>
      ) : cars.length === 0 ? (
        /* Empty State */
        <div className="h-[50vh] flex flex-col items-center justify-center text-center p-8 bg-card-bg/20 border-dashed border-2 border-border-custom rounded-2xl">
          <div className="h-16 w-16 bg-secondary-bg border border-border-custom text-text-secondary rounded-2xl flex items-center justify-center mb-4">
            <CarIcon className="h-8 w-8 opacity-40" />
          </div>
          <h3 className="text-base font-bold text-text-primary">No Vehicles Found</h3>
          <p className="text-xs text-text-secondary max-w-sm mt-1.5 leading-relaxed">
            There are no cars matching your filter parameters, or you have not registered any vehicles yet.
          </p>
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/cars/add')}
            className="mt-6"
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Add First Vehicle
          </Button>
        </div>
      ) : viewMode === 'table' ? (
        /* Data Table View (Desktop) */
        <div className="hidden lg:block border border-border-custom bg-card-bg rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto max-h-[60vh] scrollbar-thin">
            <table className="w-full text-left border-collapse text-xs">
              
              {/* Sticky Header */}
              <thead className="sticky top-0 bg-[color:var(--card)] border-b border-border-custom text-text-secondary uppercase text-[10px] font-black z-10 select-none">
                <tr>
                  <th className="py-4 px-4 w-12 text-center">
                    <input
                      type="checkbox"
                      checked={selectedRowIds.length === cars.length && cars.length > 0}
                      onChange={handleSelectAll}
                      className="h-4 w-4 bg-secondary-bg border-border-custom text-primary-accent rounded-md cursor-pointer accent-violet-600"
                    />
                  </th>
                  <th className="py-4 px-4">Image</th>
                  <th className="py-4 px-4">Brand</th>
                  <th className="py-4 px-4">Model</th>
                  <th className="py-4 px-4">Variant</th>
                  <th className="py-4 px-4 text-center">Year</th>
                  <th className="hidden 2xl:table-cell py-4 px-4">Transmission</th>
                  <th className="hidden 2xl:table-cell py-4 px-4">Fuel Type</th>
                  <th className="hidden 2xl:table-cell py-4 px-4 text-right">Range</th>
                  <th className="py-4 px-4 text-right">Price</th>
                  <th className="py-4 px-4 text-center">Stock (Avail/Total)</th>
                  <th className="py-4 px-4 text-center">Status</th>
                  <th className="py-4 px-4 text-center">Actions</th>
                </tr>
              </thead>

              {/* Table Rows */}
              <tbody className="divide-y divide-border-custom bg-secondary-bg/50">
                {cars.map(c => {
                  const isSelected = selectedRowIds.includes(c.id);
                  const isMenuOpen = activeMenuId === c.id;
                  
                  return (
                    <tr
                      key={c.id}
                      className={`hover:bg-secondary-bg/70 transition-colors ${isSelected ? 'bg-primary-soft' : ''}`}
                    >
                      {/* Checkbox */}
                      <td className="py-3 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleSelectRow(c.id)}
                          className="h-4 w-4 bg-secondary-bg border-border-custom text-primary-accent rounded-md cursor-pointer accent-violet-600"
                        />
                      </td>

                      {/* Image Thumbnail */}
                      <td className="py-3 px-4 shrink-0">
                        <div className="h-10 w-16 bg-secondary-bg rounded-lg border border-border-custom overflow-hidden">
                          {c.images && c.images.length > 0 ? (
                            <img src={c.images[0]} alt="featured" className="h-full w-full object-cover" />
                          ) : (
                            <div className="h-full w-full flex items-center justify-center"><CarIcon className="h-5 w-5 text-text-secondary/50" /></div>
                          )}
                        </div>
                      </td>

                      {/* Details */}
                      <td className="py-3 px-4 font-bold text-text-primary capitalize">{c.brand}</td>
                      <td className="py-3 px-4 font-semibold text-text-primary">{c.model}</td>
                      <td className="py-3 px-4 text-text-secondary truncate max-w-[120px]">{c.variant || '—'}</td>
                      <td className="py-3 px-4 text-center font-semibold text-text-primary">{c.year}</td>
                      <td className="hidden 2xl:table-cell py-3 px-4 text-text-secondary">{c.transmission}</td>
                      <td className="hidden 2xl:table-cell py-3 px-4 text-text-secondary">{c.fuel_type}</td>
                      <td className="hidden 2xl:table-cell py-3 px-4 text-right font-medium text-text-primary">{c.mileage.toLocaleString()} km</td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-600 dark:text-emerald-400">₹{c.price.toLocaleString()}</td>
                      <td className="py-3 px-4 text-center font-bold text-text-primary">{c.available_stock || 0} / {c.stock_quantity || 0}</td>
                      
                      {/* Status select dropdown */}
                      <td className="py-3 px-4 text-center">
                        <div className="relative inline-block text-left">
                          <select
                            value={c.status}
                            onChange={e => statusMutation.mutate({ id: c.id, status: e.target.value as CarStatus })}
                            className="bg-primary-bg border border-border-custom rounded-lg px-2 py-1 text-[10px] font-bold text-text-primary capitalize outline-none cursor-pointer focus:border-primary-accent"
                          >
                            <option value="available">Available</option>
                            <option value="upcoming">Upcoming</option>
                            <option value="reserved">Reserved</option>
                            <option value="sold">Sold</option>
                          </select>
                        </div>
                      </td>

                      {/* Row Actions Menu */}
                      <td className="py-3 px-4 text-center relative">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => {
                              setSelectedCarForStock(c);
                              setStockModalType('increase');
                              setStockQty(1);
                              setStockReason('Purchase');
                            }}
                            className="p-1 hover:bg-purple-500/10 text-primary-accent rounded-lg transition-colors cursor-pointer"
                            title="Manage Stock"
                          >
                            <Boxes className="h-4 w-4" />
                          </button>

                          <button
                            onClick={() => navigate(`/cars/view/${c.id}`)}
                            className="p-1 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-lg transition-colors cursor-pointer"
                            title="Inspect Vehicle"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          
                          <button
                            onClick={() => navigate(`/cars/edit/${c.id}`)}
                            className="p-1 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-lg transition-colors cursor-pointer"
                            title="Edit Vehicle"
                          >
                            <Edit className="h-4 w-4" />
                          </button>

                          {/* Trigger dropdown actions */}
                          <div className="relative">
                            <button
                              onClick={() => setActiveMenuId(isMenuOpen ? null : c.id)}
                              className="p-1 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-lg transition-colors cursor-pointer"
                            >
                              <MoreVertical className="h-4 w-4" />
                            </button>

                            {isMenuOpen && (
                              <div className="absolute right-0 mt-1 w-36 bg-card-bg border border-border-custom rounded-xl shadow-lg z-20 py-1 text-left animate-scale-in">
                                <button
                                  onClick={() => {
                                    setSelectedCarForStock(c);
                                    setActiveMenuId(null);
                                  }}
                                  className="flex items-center gap-2 px-3 py-1.5 w-full hover:bg-secondary-bg text-[11px] font-semibold text-primary-accent"
                                >
                                  <Boxes className="h-3.5 w-3.5" /> Manage Stock
                                </button>
                                <button
                                  onClick={() => handleRowActionCopyLink(c.id)}
                                  className="flex items-center gap-2 px-3 py-1.5 w-full hover:bg-secondary-bg text-[11px] font-semibold text-text-secondary hover:text-text-primary"
                                >
                                  <Link className="h-3.5 w-3.5" /> Copy Link
                                </button>
                                <button
                                  onClick={() => {
                                    handleDeleteTrigger(c);
                                    setActiveMenuId(null);
                                  }}
                                  className="flex items-center gap-2 px-3 py-1.5 w-full hover:bg-red-500/10 text-[11px] font-semibold text-danger"
                                >
                                  <Trash2 className="h-3.5 w-3.5" /> Delete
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
      ) : null}

      {/* Grid View & Mobile view (Renders cards instead of tables) */}
      {(viewMode === 'grid' || viewMode === 'table') && (
        <div className={`${viewMode === 'grid' ? 'grid' : 'lg:hidden grid'} grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6`}>
          {cars.map(c => {
            const isSelected = selectedRowIds.includes(c.id);
            return (
              <Card
                key={c.id}
                className={`group flex flex-col h-[340px] overflow-hidden hover:shadow-lg transition-all duration-300 relative
                  ${isSelected ? 'border-primary-accent ring-1 ring-primary-accent bg-secondary-bg/50' : 'bg-card-bg border-border-custom hover:border-slate-650'}
                `}
              >
                
                {/* Image wrapper */}
                <div className="relative h-44 bg-secondary-bg w-full overflow-hidden shrink-0">
                  {c.images && c.images.length > 0 ? (
                    <img src={c.images[0]} alt={c.model} className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center"><CarIcon className="h-10 w-10 text-text-secondary/50" /></div>
                  )}

                  {/* Status tag */}
                  <div className="absolute top-3 left-3">{getStatusBadge(c.status)}</div>
                  
                  {/* Select Checkbox */}
                  <div className="absolute top-3 right-3">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => handleSelectRow(c.id)}
                      className="h-4 w-4 bg-slate-950/80 border-border-custom text-primary-accent rounded-md cursor-pointer accent-violet-600"
                    />
                  </div>
                </div>

                {/* Details */}
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs text-text-secondary uppercase font-bold tracking-wider">{c.brand}</h3>
                      <span className="text-xs font-bold text-text-primary">{c.year}</span>
                    </div>
                    <h2 className="text-sm font-extrabold text-text-primary truncate">{c.model} {c.variant && <span className="text-xs text-text-secondary">({c.variant})</span>}</h2>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[10px] text-text-secondary font-semibold border-t border-border-custom pt-3 mt-1">
                    <span>{c.transmission}</span>
                    <span className="text-right">{c.mileage.toLocaleString()} km</span>
                    <span>{c.fuel_type} • <span className="text-success font-bold">{c.available_stock || 0}/{c.stock_quantity || 0} Stock</span></span>
                    <span className="text-right font-extrabold text-green-500">₹{c.price.toLocaleString()}</span>
                  </div>

                  {/* Action buttons */}
                  <div className="flex items-center justify-between border-t border-border-custom pt-3 mt-2.5">
                    <button
                      onClick={() => {
                        setSelectedCarForStock(c);
                        setStockModalType('increase');
                        setStockQty(1);
                        setStockReason('Purchase');
                      }}
                      className="px-2 py-1 bg-primary-accent/10 border border-primary-accent/30 text-primary-accent hover:bg-primary-accent hover:text-white rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer"
                      title="Manage Stock"
                    >
                      <Boxes className="h-3 w-3" /> Manage Stock
                    </button>
                    
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => navigate(`/cars/view/${c.id}`)}
                        className="p-1 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-lg transition-colors cursor-pointer"
                        title="Inspect Vehicle"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => navigate(`/cars/edit/${c.id}`)}
                        className="p-1 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-lg transition-colors cursor-pointer"
                        title="Edit"
                      >
                        <Edit className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteTrigger(c)}
                        className="p-1 hover:bg-red-500/10 text-danger rounded-lg transition-colors cursor-pointer"
                        title="Delete"
                      >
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

      {/* 6. Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-border-custom pt-6 select-none text-xs">
          
          <div className="flex items-center gap-2 text-text-secondary font-semibold">
            <span>Show:</span>
            <select
              value={pageSize}
              onChange={e => {
                setPageSize(Number(e.target.value) as any);
                setCurrentPage(1);
              }}
              className="bg-secondary-bg border border-border-custom rounded-lg px-2.5 py-1 text-text-primary outline-none focus:border-primary-accent cursor-pointer"
            >
              {[10, 25, 50, 100].map(sz => (
                <option key={sz} value={sz}>{sz}</option>
              ))}
            </select>
            <span>of <span className="text-text-primary font-bold">{totalCount}</span> records</span>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              leftIcon={<ChevronLeft className="h-4 w-4" />}
              className="h-8 px-2.5"
            >
              Prev
            </Button>
            
            <div className="flex items-center gap-1.5 font-bold text-text-secondary">
              <span className="text-text-primary font-black bg-secondary-bg border border-border-custom px-2.5 py-1 rounded-lg">
                {currentPage}
              </span>
              <span>/</span>
              <span>{totalPages}</span>
            </div>

            <Button
              variant="outline"
              size="sm"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              rightIcon={<ChevronRight className="h-4 w-4" />}
              className="h-8 px-2.5"
            >
              Next
            </Button>
          </div>

        </div>
      )}

      {/* Single Soft Delete Confirm Dialog */}
      <ConfirmDialog
        isOpen={!!carToDelete}
        onClose={() => setCarToDelete(null)}
        onConfirm={handleDeleteConfirm}
        title="Archive Vehicle"
        message={`Are you sure you want to delete the ${carToDelete?.brand} ${carToDelete?.model}? The vehicle will be hidden from inventory catalogs, but its record will remain archived in the database.`}
        confirmText="Delete Vehicle"
        cancelText="Cancel"
        variant="danger"
        isLoading={isDeleting}
      />

      {/* Bulk Delete Confirm Dialog */}
      <ConfirmDialog
        isOpen={isBulkDeleteOpen}
        onClose={() => setIsBulkDeleteOpen(false)}
        onConfirm={handleBulkDeleteConfirm}
        title="Archive Selected Vehicles"
        message={`Are you sure you want to delete the ${selectedRowIds.length} selected vehicles? These entries will be hidden from all inventory catalogs.`}
        confirmText="Delete Vehicles"
        cancelText="Cancel"
        variant="danger"
        isLoading={isBulkDeleting}
      />

      {/* Quick Stock Adjustment Modal */}
      {selectedCarForStock && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-fade-in select-none">
          <Card className="w-full max-w-md bg-card-bg border-border-custom shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-border-custom/50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Boxes className="h-5 w-5 text-primary-accent" />
                <div>
                  <h3 className="text-sm font-extrabold text-text-primary">Manage Vehicle Stock</h3>
                  <p className="text-[11px] text-text-secondary font-medium">
                    {selectedCarForStock.brand} {selectedCarForStock.model}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedCarForStock(null)}
                className="p-1 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-lg transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Type selector: Increase / Decrease */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-secondary-bg/60 border border-border-custom rounded-xl">
                <button
                  type="button"
                  onClick={() => { setStockModalType('increase'); setStockReason('Purchase'); }}
                  className={`py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    stockModalType === 'increase'
                      ? 'bg-success/20 text-success border border-success/40'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <PlusCircle className="h-4 w-4" /> Increase Stock
                </button>
                <button
                  type="button"
                  onClick={() => { setStockModalType('decrease'); setStockReason('Damage'); }}
                  className={`py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    stockModalType === 'decrease'
                      ? 'bg-danger/20 text-danger border border-danger/40'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <Minus className="h-4 w-4" /> Decrease Stock
                </button>
              </div>

              {/* Quantity */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider block">
                  Quantity
                </label>
                <input
                  type="number"
                  min={1}
                  value={stockQty}
                  onChange={e => setStockQty(Math.max(1, parseInt(e.target.value) || 1))}
                  className={`w-full h-11 bg-secondary-bg border focus:border-primary-accent rounded-xl text-sm px-4 text-text-primary outline-none transition-all ${
                    stockDecreaseInvalid ? 'border-danger' : 'border-border-custom'
                  }`}
                />
                {stockModalType === 'decrease' && (
                  <p className={`text-[11px] font-semibold ${
                    stockDecreaseInvalid ? 'text-danger' : 'text-text-secondary'
                  }`}>
                    {stockDecreaseInvalid
                      ? `⚠ Cannot decrease by ${stockQty}. Only ${availableForStock} unit(s) available.`
                      : `Available units: ${availableForStock}`
                    }
                  </p>
                )}
              </div>

              {/* Reason */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider block">
                  Transaction Reason
                </label>
                <select
                  value={stockReason}
                  onChange={e => setStockReason(e.target.value as any)}
                  className="w-full h-11 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm px-4 text-text-primary outline-none transition-all cursor-pointer"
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

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider block">
                  Optional Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="Invoice number, batch detail, or comments..."
                  value={stockNotes}
                  onChange={e => setStockNotes(e.target.value)}
                  className="w-full bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-sm p-3 text-text-primary outline-none transition-all resize-none"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-3 pt-3 border-t border-border-custom/50">
                <Button
                  variant="ghost"
                  onClick={() => setSelectedCarForStock(null)}
                  className="font-bold text-xs cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  isLoading={adjustStockMutation.isPending}
                  disabled={stockDecreaseInvalid}
                  onClick={() => {
                    const change = stockModalType === 'increase' ? stockQty : -stockQty;
                    adjustStockMutation.mutate({
                      vehicleId: selectedCarForStock.id,
                      qty: change,
                      reason: stockReason,
                      notes: stockNotes.trim()
                    });
                  }}
                  className="font-bold text-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Confirm Adjustment
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}

    </div>
  );
};
export default Cars;
