import { z } from 'zod';

export const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'Email is required')
    .email('Please enter a valid email address')
    .max(100, 'Email cannot exceed 100 characters')
    .trim()
    .toLowerCase(),
  password: z
    .string()
    .min(1, 'Password is required')
    .min(8, 'Password must be at least 8 characters')
    .max(100, 'Password cannot exceed 100 characters'),
  rememberMe: z.boolean().optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const carSchema = z.object({
  brand: z.string().min(1, 'Brand is required'),
  model: z.string().min(1, 'Model is required'),
  variant: z.string().optional().default(''),
  registration_number: z.string().optional().default(''),
  year: z.coerce
    .number()
    .min(1886, 'Year must be after 1886')
    .max(new Date().getFullYear() + 1, `Year cannot exceed ${new Date().getFullYear() + 1}`),
  description: z
    .string()
    .min(1, 'Description is required')
    .max(5000, 'Description cannot exceed 5000 characters'),
  fuel_type: z.string().min(1, 'Fuel type is required'),
  transmission: z.string().min(1, 'Transmission is required'),
  engine_capacity: z.string().optional().default(''),
  mileage: z.coerce.number().min(0, 'Mileage cannot be negative'),
  color: z.string().min(1, 'Color is required'),
  number_of_seats: z.coerce.number().min(1, 'Must have at least 1 seat'),
  vin: z.string().optional().default(''),
  price: z.coerce.number().gt(0, 'Selling price must be greater than zero'),
  market_price: z.coerce.number().optional().nullable(),
  status: z.enum(['available', 'upcoming', 'reserved', 'sold']),
});

export type CarInput = z.infer<typeof carSchema>;
