import { supabase } from './supabase';
import { must } from './dbResult';
import { quoteFilterValue } from '../utils/filters';
import type { Car, CarActivity, CarStatus, VehicleImage, VehicleChassis, VehicleStockHistory, ChassisStatus } from '../types';
import type { CarInput } from '../validation';

export interface CarFilters {
  search?: string;
  status?: string;
  brand?: string[];
  year?: number;
  transmission?: string;
  fuel_type?: string;
  minPrice?: number;
  maxPrice?: number;
  stockStatus?: 'Available' | 'Reserved' | 'Sold' | 'Low Stock' | 'Out of Stock' | '';
}

export type CarSortOption =
  | 'newest'
  | 'oldest'
  | 'price_asc'
  | 'price_desc'
  | 'brand_asc'
  | 'brand_desc'
  | 'mileage'
  | 'year';

export type StockReason = 'Purchase' | 'Return' | 'Damage' | 'Adjustment' | 'Other';

/** Units still for sale below this count as low stock. */
export const LOW_STOCK_THRESHOLD = 3;


const withStockCounts = (car: any): Car => {
  const chassis: { status: ChassisStatus }[] = car.vehicle_chassis || [];
  const { vehicle_chassis: _chassis, ...rest } = car;
  return {
    ...rest,
    available_stock: chassis.filter(c => c.status === 'Available').length,
    reserved_stock: chassis.filter(c => c.status === 'Reserved').length,
    sold_stock: chassis.filter(c => c.status === 'Sold').length,
    stock_quantity: chassis.length
  };
};

export const carService = {
  // 1. List Cars with filters, search, sorting, pagination
  list: async (
    filters: CarFilters,
    sortBy: CarSortOption = 'newest',
    page = 1,
    pageSize = 10
  ): Promise<{ cars: Car[]; totalCount: number }> => {
    let query = supabase
      .from('cars')
      .select('*, vehicle_chassis(status)')
      .is('deleted_at', null);

    if (filters.status) query = query.eq('status', filters.status);
    if (filters.brand && filters.brand.length > 0) query = query.in('brand', filters.brand);
    if (filters.year) query = query.eq('year', filters.year);
    if (filters.transmission) query = query.eq('transmission', filters.transmission);
    if (filters.fuel_type) query = query.eq('fuel_type', filters.fuel_type);
    if (filters.minPrice !== undefined) query = query.gte('price', filters.minPrice);
    if (filters.maxPrice !== undefined) query = query.lte('price', filters.maxPrice);

    if (filters.search?.trim()) {
      const term = filters.search.trim();
      const pattern = quoteFilterValue(`%${term}%`);
      const matchedChassis = await must(
        supabase.from('vehicle_chassis').select('vehicle_id').ilike('chassis_number', `%${term}%`)
      );
      const matchedVehicleIds: string[] = (matchedChassis || []).map((c: any) => c.vehicle_id);

      let orClause = ['brand', 'model', 'variant', 'description'].map(col => `${col}.ilike.${pattern}`).join(',');
      if (matchedVehicleIds.length > 0) {
        orClause += `,id.in.(${matchedVehicleIds.map(id => `"${id}"`).join(',')})`;
      }
      query = query.or(orClause);
    }

    switch (sortBy) {
      case 'oldest': query = query.order('created_at', { ascending: true }); break;
      case 'price_asc': query = query.order('price', { ascending: true }); break;
      case 'price_desc': query = query.order('price', { ascending: false }); break;
      case 'brand_asc': query = query.order('brand', { ascending: true }); break;
      case 'brand_desc': query = query.order('brand', { ascending: false }); break;
      case 'mileage': query = query.order('mileage', { ascending: true }); break;
      case 'year': query = query.order('year', { ascending: false }); break;
      default: query = query.order('created_at', { ascending: false }); break;
    }

    let cars: Car[] = ((await must(query)) || []).map(withStockCounts);

    // Stock filters look at units still for sale, so a sold-out model counts as out of stock
    const forSale = (c: Car) => c.available_stock || 0;
    if (filters.stockStatus === 'Available') cars = cars.filter(c => forSale(c) > 0);
    else if (filters.stockStatus === 'Reserved') cars = cars.filter(c => (c.reserved_stock || 0) > 0);
    else if (filters.stockStatus === 'Sold') cars = cars.filter(c => (c.sold_stock || 0) > 0);
    else if (filters.stockStatus === 'Low Stock') cars = cars.filter(c => forSale(c) > 0 && forSale(c) < LOW_STOCK_THRESHOLD);
    else if (filters.stockStatus === 'Out of Stock') cars = cars.filter(c => forSale(c) === 0);

    const from = (page - 1) * pageSize;
    return { cars: cars.slice(from, from + pageSize), totalCount: cars.length };
  },

  // 2. Fetch Single Car Details + Gallery Images + Chassis List + Stock History + Activity Timeline
  get: async (id: string): Promise<{
    car: Car;
    images: VehicleImage[];
    chassis: VehicleChassis[];
    stockHistory: VehicleStockHistory[];
    timeline: CarActivity[];
  } | null> => {
    const car = await must(supabase.from('cars').select('*').eq('id', id).is('deleted_at', null).maybeSingle());
    if (!car) return null;

    const [imagesData, chassisData, historyData, timelineData] = await Promise.all([
      must(supabase.from('vehicle_images').select('*').eq('vehicle_id', id).order('sort_order', { ascending: true })),
      must(supabase.from('vehicle_chassis').select('*, clients(first_name, last_name, phone)').eq('vehicle_id', id).order('created_at', { ascending: false })),
      must(supabase.from('vehicle_stock_history').select('*').eq('vehicle_id', id).order('created_at', { ascending: false })),
      must(supabase.from('car_activities').select('*').eq('car_id', id).order('timestamp', { ascending: false }))
    ]);

    // Older vehicles only have the image list on the car itself
    const images: VehicleImage[] = imagesData && imagesData.length > 0
      ? imagesData
      : (car.images || []).map((url: string, index: number) => ({
          id: `img-${index}`,
          vehicle_id: car.id,
          image_url: url,
          sort_order: index,
          created_at: car.created_at
        }));

    const chassis: VehicleChassis[] = (chassisData || []).map((ch: any) => {
      const { clients, ...rest } = ch;
      return {
        ...rest,
        client_name: clients ? `${clients.first_name} ${clients.last_name || ''}`.trim() : undefined,
        client_phone: clients?.phone || undefined
      };
    });

    return {
      car: withStockCounts({ ...car, vehicle_chassis: chassis }),
      images,
      chassis,
      stockHistory: historyData || [],
      timeline: timelineData || []
    };
  },

  // 3. Create Car Record
  create: async (input: CarInput, imageUrls: string[]): Promise<Car> => {
    const car = await must(supabase.from('cars').insert({ ...input, images: imageUrls }).select().single());
    await carService.setPhotos(car.id, imageUrls);

    supabase.from('activities').insert({ type: 'car', message: `New Car added: ${car.brand} ${car.model} (${car.year})` }).then();
    supabase.from('car_activities').insert({ car_id: car.id, type: 'created', message: 'Vehicle entry initialized in database' }).then();
    return car;
  },

  // 4. Update Car Record
  update: async (id: string, input: Partial<CarInput>, imageUrls?: string[]): Promise<Car> => {
    const patch: any = { ...input };
    if (imageUrls) patch.images = imageUrls;

    const car = await must(supabase.from('cars').update(patch).eq('id', id).select().single());
    if (imageUrls) await carService.setPhotos(id, imageUrls);

    const isStatusOnly = Object.keys(patch).length === 1 && patch.status !== undefined;
    if (!isStatusOnly) {
      supabase.from('car_activities').insert({ car_id: id, type: 'edited', message: 'Vehicle details updated' }).then();
    }
    return car;
  },

  // 5. Archive Car (soft delete: chassis, stock history and appointments stay in the database)
  delete: async (id: string): Promise<boolean> => {
    const sales = await must(
      supabase.from('sales').select('status').eq('car_id', id).order('created_at', { ascending: false }).limit(1)
    );
    if (sales && sales.length > 0) {
      throw new Error(`Cannot archive this vehicle because it has a sale record with status: ${sales[0].status}.`);
    }

    const heldUnits = await must(
      supabase.from('vehicle_chassis').select('chassis_number, status').eq('vehicle_id', id).in('status', ['Sold', 'Reserved'])
    );
    if (heldUnits && heldUnits.length > 0) {
      throw new Error(`Cannot archive this vehicle because chassis ${heldUnits[0].chassis_number} is ${heldUnits[0].status.toLowerCase()}.`);
    }

    await must(supabase.from('cars').update({ deleted_at: new Date().toISOString() }).eq('id', id));
    supabase.from('activities').insert({ type: 'car', message: 'Car archived' }).then();
    return true;
  },

  // 6. Duplicate Car (clears VIN, registration number, photos and stock)
  duplicate: async (id: string): Promise<Car | null> => {
    const data = await carService.get(id);
    if (!data) return null;

    const { car } = data;
    return carService.create({
      brand: car.brand,
      model: car.model,
      variant: car.variant || '',
      registration_number: '',
      year: car.year,
      description: car.description,
      fuel_type: car.fuel_type,
      transmission: car.transmission,
      engine_capacity: car.engine_capacity || '',
      mileage: car.mileage,
      color: car.color,
      number_of_seats: car.number_of_seats || 5,
      vin: '',
      price: car.price,
      market_price: car.market_price || null,
      status: 'available'
    }, []);
  },

  // 7. Update Single Field Status (with validation checks)
  changeStatus: async (id: string, newStatus: CarStatus): Promise<Car> => {
    const details = await carService.get(id);
    if (!details) throw new Error('Car not found');

    const currentStatus = details.car.status;
    if (currentStatus === 'upcoming' && newStatus !== 'available' && newStatus !== 'upcoming') {
      throw new Error(`Invalid status transition from ${currentStatus} to ${newStatus}`);
    }

    const updated = await carService.update(id, { status: newStatus } as any);
    supabase.from('car_activities').insert({
      car_id: id,
      type: 'status_changed',
      message: `Status updated from ${currentStatus} to ${newStatus}`
    }).then();
    return updated;
  },

  // 8. Image Upload to Supabase Storage
  uploadImage: async (carId: string, file: File): Promise<string> => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${carId}/${crypto.randomUUID()}.${fileExt}`;

    const { error } = await supabase.storage.from('vehicles').upload(fileName, file, { cacheControl: '3600', upsert: false });
    if (error) throw error;

    return supabase.storage.from('vehicles').getPublicUrl(fileName).data.publicUrl;
  },

  // 9. Adjust Stock Quantity (all in one database transaction)
  adjustStock: async (vehicleId: string, quantityChange: number, reason: StockReason, notes?: string | null): Promise<boolean> => {
    await must(supabase.rpc('adjust_stock', {
      p_vehicle_id: vehicleId,
      p_quantity: quantityChange,
      p_reason: reason,
      p_notes: notes || null
    }));
    return true;
  },

  // Available chassis for a vehicle, plus any chassis already assigned to the given client
  getAvailableChassisForVehicle: async (vehicleId: string, currentClientId?: string | null): Promise<VehicleChassis[]> => {
    const data = await must(supabase.from('vehicle_chassis').select('*').eq('vehicle_id', vehicleId));
    return (data || [])
      .filter((ch: any) => ch.status === 'Available' || (currentClientId && ch.assigned_client_id === currentClientId))
      .sort((a: any, b: any) => a.chassis_number.localeCompare(b.chassis_number));
  },

  // 10. Chassis Management
  addChassis: async (vehicleId: string, chassisNumber: string, status: ChassisStatus, assignedClientId?: string | null): Promise<VehicleChassis> =>
    must(supabase.rpc('add_chassis', {
      p_vehicle_id: vehicleId,
      p_chassis_number: chassisNumber,
      p_status: status,
      p_client_id: assignedClientId || null
    })),

  updateChassis: async (chassisId: string, data: Partial<VehicleChassis>): Promise<VehicleChassis> =>
    must(supabase.rpc('update_chassis', {
      p_chassis_id: chassisId,
      p_chassis_number: data.chassis_number,
      p_status: data.status,
      p_client_id: data.assigned_client_id || null
    })),

  deleteChassis: async (chassisId: string): Promise<boolean> => {
    await must(supabase.rpc('delete_chassis', { p_chassis_id: chassisId }));
    return true;
  },

  // 11. Photos. The list order is the display order; the first photo is the featured one.
  setPhotos: async (vehicleId: string, imageUrls: string[], activity?: string): Promise<void> => {
    await must(supabase.rpc('set_vehicle_photos', {
      p_vehicle_id: vehicleId,
      p_urls: imageUrls,
      p_activity: activity || null
    }));
  },

  currentPhotoUrls: async (vehicleId: string): Promise<string[]> => {
    const details = await carService.get(vehicleId);
    return (details?.images || []).map(img => img.image_url);
  },

  uploadPhotos: async (vehicleId: string, imageUrls: string[]): Promise<void> => {
    const current = await carService.currentPhotoUrls(vehicleId);
    await carService.setPhotos(vehicleId, [...current, ...imageUrls], `Uploaded ${imageUrls.length} new photos`);
  },

  deletePhoto: async (vehicleId: string, _imageId: string, imageUrl: string): Promise<boolean> => {
    const current = await carService.currentPhotoUrls(vehicleId);
    await carService.setPhotos(vehicleId, current.filter(url => url !== imageUrl));
    return true;
  },

  reorderPhotos: async (vehicleId: string, orderedImageIds: string[]): Promise<boolean> => {
    const details = await carService.get(vehicleId);
    const byId = new Map((details?.images || []).map(img => [img.id, img.image_url]));
    const ordered = orderedImageIds.map(id => byId.get(id)).filter((url): url is string => !!url);
    await carService.setPhotos(vehicleId, ordered);
    return true;
  }
};
