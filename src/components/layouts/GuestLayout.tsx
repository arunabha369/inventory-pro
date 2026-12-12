import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useSession } from '../../hooks/useSession';

export const GuestLayout: React.FC = () => {
  const { session, isLoading: isCheckingSession } = useSession();

  if (isCheckingSession) {
    return (
      <div className="min-h-screen bg-primary-bg flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 border-2 border-primary-accent border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-text-secondary font-semibold uppercase tracking-wider">Verifying session integrity...</p>
        </div>
      </div>
    );
  }

  // Redirect to dashboard if logged in
  if (session?.user) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
};
export default GuestLayout;
