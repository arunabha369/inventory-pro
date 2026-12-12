import { lazy, Suspense, type ReactNode } from 'react';

// Each page loads when first opened, so the login page does not download the whole app.
export const Dashboard = lazy(() => import('../pages/Dashboard').then(m => ({ default: m.Dashboard })));
export const Cars = lazy(() => import('../pages/Cars').then(m => ({ default: m.Cars })));
export const CarForm = lazy(() => import('../pages/CarForm').then(m => ({ default: m.CarForm })));
export const CarDetails = lazy(() => import('../pages/CarDetails').then(m => ({ default: m.CarDetails })));
export const Clients = lazy(() => import('../pages/Clients').then(m => ({ default: m.Clients })));
export const ClientForm = lazy(() => import('../pages/ClientForm').then(m => ({ default: m.ClientForm })));
export const ClientDetails = lazy(() => import('../pages/ClientDetails').then(m => ({ default: m.ClientDetails })));
export const Appointments = lazy(() => import('../pages/Appointments').then(m => ({ default: m.Appointments })));
export const AppointmentForm = lazy(() => import('../pages/AppointmentForm').then(m => ({ default: m.AppointmentForm })));
export const AppointmentDetails = lazy(() => import('../pages/AppointmentDetails').then(m => ({ default: m.AppointmentDetails })));
export const Enquiries = lazy(() => import('../pages/Enquiries').then(m => ({ default: m.Enquiries })));
export const EnquiryDetails = lazy(() => import('../pages/EnquiryDetails').then(m => ({ default: m.EnquiryDetails })));
export const Settings = lazy(() => import('../pages/Settings').then(m => ({ default: m.Settings })));
export const Profile = lazy(() => import('../pages/Profile').then(m => ({ default: m.Profile })));
export const ClientWorkModule = lazy(() => import('../pages/ClientWork').then(m => ({ default: m.ClientWorkModule })));
export const Accounts = lazy(() => import('../pages/Accounts').then(m => ({ default: m.Accounts })));
export const SaleDetails = lazy(() => import('../pages/SaleDetails').then(m => ({ default: m.SaleDetails })));
export const PartsBillDetails = lazy(() => import('../pages/PartsBillDetails').then(m => ({ default: m.PartsBillDetails })));
export const StockCenter = lazy(() => import('../pages/StockCenter').then(m => ({ default: m.StockCenter })));
export const SpareParts = lazy(() => import('../pages/SpareParts').then(m => ({ default: m.SpareParts })));
export const Batteries = lazy(() => import('../pages/Batteries').then(m => ({ default: m.Batteries })));
export const EmiPlans = lazy(() => import('../pages/EmiPlans').then(m => ({ default: m.EmiPlans })));
export const Reports = lazy(() => import('../pages/Reports').then(m => ({ default: m.Reports })));
export const ResetPassword = lazy(() => import('../pages/ResetPassword').then(m => ({ default: m.ResetPassword })));

export const PageLoader = ({ children }: { children: ReactNode }) => (
  <Suspense fallback={<div className="py-20 text-center text-xs text-text-secondary">Loading...</div>}>{children}</Suspense>
);

