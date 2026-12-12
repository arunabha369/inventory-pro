import React, { useState } from 'react';
import { Navigate, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Sidebar } from './Sidebar';
import { Navbar } from './Navbar';
import { authService } from '../../services/authService';
import { settingsService } from '../../services/settingsService';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { useSession } from '../../hooks/useSession';

export const AuthLayout: React.FC = () => {
  const navigate = useNavigate();
  const { session, isLoading: isCheckingSession } = useSession();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Fetch business settings dynamically from DB
  const { data: businessSettings } = useQuery({
    queryKey: ['business-settings'],
    queryFn: settingsService.getBusinessSettings,
  });

  const handleLogoutConfirm = async () => {
    setIsLoggingOut(true);
    try {
      const { error } = await authService.logout();
      if (error) {
        toast.error('Logout failed. Please try again.');
      } else {
        toast.success('Successfully Logged Out');
        navigate('/login');
      }
    } catch {
      toast.error('Logout error occurred');
    } finally {
      setIsLoggingOut(false);
      setIsLogoutConfirmOpen(false);
    }
  };

  if (isCheckingSession) {
    return (
      <div className="min-h-screen bg-primary-bg flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 border-2 border-primary-accent border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-text-secondary font-semibold uppercase tracking-wider">Loading your console...</p>
        </div>
      </div>
    );
  }

  // Redirect if unauthorized
  if (!session?.user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen bg-primary-bg flex overflow-hidden">
      {/* Sidebar navigation */}
      <Sidebar
        isMobileOpen={isMobileSidebarOpen}
        onMobileClose={() => setIsMobileSidebarOpen(false)}
        onLogoutClick={() => setIsLogoutConfirmOpen(true)}
        businessSettings={businessSettings}
      />

      {/* Main workspace */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Top Navbar */}
        <Navbar
          onMobileMenuOpen={() => setIsMobileSidebarOpen(true)}
          onLogoutClick={() => setIsLogoutConfirmOpen(true)}
        />

        {/* Content body */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-[1500px] animate-fade-in">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Logout confirmation dialog */}
      <ConfirmDialog
        isOpen={isLogoutConfirmOpen}
        onClose={() => setIsLogoutConfirmOpen(false)}
        onConfirm={handleLogoutConfirm}
        title="Sign Out Confirmation"
        message="Are you sure you want to log out? Your admin session will end."
        confirmText="Logout"
        cancelText="Stay logged in"
        variant="danger"
        isLoading={isLoggingOut}
      />
    </div>
  );
};
export default AuthLayout;
