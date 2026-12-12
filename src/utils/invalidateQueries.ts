import type { QueryClient } from '@tanstack/react-query';

const SALES_AND_STOCK_KEYS = [
  'sales-list',
  'sale-details',
  'account-summary',
  'outstanding-sales',
  'monthly-summary',
  'yearly-summary',
  'all-payments-ledger',
  'financial-breakdowns',
  'client-detail',
  'client-sales-all',
  'client-sale',
  'clients-list',
  'cars-list',
  'car-details',
  'all-cars-stock-stats',
  'dashboard-stats',
  'dashboard-status-chart',
  'vehicle-chassis',
  'vehicle-stock-history',
  'client-work-list',
  'notifications',
  'stock-models',
  'stock-units',
  'stock-movements',
  'business-report',
  'emi-plans',
  'emi-eligible',
];

/** Refreshes everything a sale, payment or client purchase can change. */
export const invalidateSalesAndStock = (queryClient: QueryClient): void => {
  SALES_AND_STOCK_KEYS.forEach(key => queryClient.invalidateQueries({ queryKey: [key] }));
};

/** Refreshes everything a parts or repair bill can change. */
export const invalidatePartsBills = (queryClient: QueryClient): void => {
  ['parts-bills', 'parts-bill', 'notifications'].forEach(key => queryClient.invalidateQueries({ queryKey: [key] }));
};
