import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AuthLayout } from './components/layouts/AuthLayout';
import { GuestLayout } from './components/layouts/GuestLayout';
import { Login } from './pages/Login';
import {
  Dashboard,
  Cars,
  CarForm,
  CarDetails,
  Clients,
  ClientForm,
  ClientDetails,
  Appointments,
  AppointmentForm,
  AppointmentDetails,
  Enquiries,
  EnquiryDetails,
  Settings,
  Profile,
  ClientWorkModule,
  Accounts,
  SaleDetails,
  PartsBillDetails,
  ResetPassword,
  StockCenter,
  SpareParts,
  Batteries,
  EmiPlans,
  Reports,
  PageLoader
} from './routes/lazyPages';

// Each page loads when first opened, so the login page does not download the whole app.

export const router = createBrowserRouter([
  {
    element: <GuestLayout />,
    children: [
      {
        path: '/login',
        element: <Login />,
      },
    ],
  },
  {
    element: <AuthLayout />,
    children: [
      {
        path: '/dashboard',
        element: <PageLoader><Dashboard /></PageLoader>,
      },
      {
        path: '/cars',
        element: <PageLoader><Cars /></PageLoader>,
      },
      {
        path: '/cars/add',
        element: <PageLoader><CarForm /></PageLoader>,
      },
      {
        path: '/cars/edit/:id',
        element: <PageLoader><CarForm /></PageLoader>,
      },
      {
        path: '/cars/view/:id',
        element: <PageLoader><CarDetails /></PageLoader>,
      },
      {
        path: '/clients',
        element: <PageLoader><Clients /></PageLoader>,
      },
      {
        path: '/clients/add',
        element: <PageLoader><ClientForm /></PageLoader>,
      },
      {
        path: '/clients/edit/:id',
        element: <PageLoader><ClientForm /></PageLoader>,
      },
      {
        path: '/clients/view/:id',
        element: <PageLoader><ClientDetails /></PageLoader>,
      },
      {
        path: '/appointments',
        element: <PageLoader><Appointments /></PageLoader>,
      },
      {
        path: '/appointments/add',
        element: <PageLoader><AppointmentForm /></PageLoader>,
      },
      {
        path: '/appointments/edit/:id',
        element: <PageLoader><AppointmentForm /></PageLoader>,
      },
      {
        path: '/appointments/view/:id',
        element: <PageLoader><AppointmentDetails /></PageLoader>,
      },
      {
        path: '/enquiries',
        element: <PageLoader><Enquiries /></PageLoader>,
      },
      {
        path: '/enquiries/:id',
        element: <PageLoader><EnquiryDetails /></PageLoader>,
      },
      {
        path: '/settings',
        element: <PageLoader><Settings /></PageLoader>,
      },
      {
        path: '/profile',
        element: <PageLoader><Profile /></PageLoader>,
      },
      {
        path: '/client-work',
        element: <PageLoader><ClientWorkModule /></PageLoader>,
      },
      {
        path: '/accounts',
        element: <PageLoader><Accounts /></PageLoader>,
      },
      {
        path: '/accounts/parts/:id',
        element: <PageLoader><PartsBillDetails /></PageLoader>,
      },
      {
        path: '/accounts/:id',
        element: <PageLoader><SaleDetails /></PageLoader>,
      },
      {
        path: '/stock',
        element: <PageLoader><StockCenter /></PageLoader>,
      },
      {
        path: '/parts',
        element: <PageLoader><SpareParts /></PageLoader>,
      },
      {
        path: '/batteries',
        element: <PageLoader><Batteries /></PageLoader>,
      },
      {
        path: '/emi',
        element: <PageLoader><EmiPlans /></PageLoader>,
      },
      {
        path: '/reports',
        element: <PageLoader><Reports /></PageLoader>,
      },
      {
        path: '/',
        element: <Navigate to="/dashboard" replace />,
      },
    ],
  },
  {
    path: '/reset-password',
    element: <PageLoader><ResetPassword /></PageLoader>,
  },
  {
    path: '*',
    element: <Navigate to="/dashboard" replace />,
  },
]);
export default router;
