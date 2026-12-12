import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Calendar,
  Clock,
  Settings,
  LogOut,
  Laptop,
  Smartphone,
  ArrowRight,
  ShieldCheck,
  CheckCircle
} from 'lucide-react';
import { authService } from '../services/authService';
import { Button } from '../components/ui/Button';
import { Card, CardContent } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

export const Profile: React.FC = () => {
  const navigate = useNavigate();
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Queries
  const { data: profile, isLoading: isProfileLoading } = useQuery({
    queryKey: ['admin-profile-details'],
    queryFn: authService.getAdminProfile
  });

  const { data: loginHistory, isLoading: isHistoryLoading } = useQuery({
    queryKey: ['admin-login-history'],
    queryFn: authService.getLoginHistory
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

  const getInitials = (name: string) => {
    if (!name) return 'A';
    return name
      .trim()
      .split(/\s+/)
      .map(n => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase();
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Loading Skeletons
  if (isProfileLoading || isHistoryLoading) {
    return (
      <div className="space-y-6 animate-pulse pb-12">
        {/* Header Skeleton */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border-custom pb-6">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 bg-secondary-bg rounded-full" />
            <div className="space-y-2">
              <div className="h-5 w-40 bg-secondary-bg rounded" />
              <div className="h-3 w-32 bg-secondary-bg rounded" />
            </div>
          </div>
          <div className="h-10 w-32 bg-secondary-bg rounded-xl" />
        </div>

        {/* Two Column Layout Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="h-64 bg-secondary-bg border border-border-custom rounded-2xl" />
            <div className="h-64 bg-secondary-bg border border-border-custom rounded-2xl" />
          </div>
          <div className="space-y-6">
            <div className="h-48 bg-secondary-bg border border-border-custom rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  const p = profile!;
  const history = loginHistory || [];

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Profile Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-border-custom pb-6">
        <div className="flex items-center gap-4.5">
          {p.avatarUrl ? (
            <img
              src={p.avatarUrl}
              alt={p.fullName}
              className="h-16 w-16 object-cover rounded-full border border-border-custom shadow-lg"
            />
          ) : (
            <div className="h-16 w-16 bg-primary-accent text-white flex items-center justify-center font-bold text-xl rounded-full shadow-md shadow-blue-500/25">
              {getInitials(p.fullName)}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-text-primary tracking-tight truncate">{p.fullName}</h1>
              <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 bg-primary-accent/15 text-primary-accent border border-primary-accent/20 rounded-full tracking-wider">
                {p.role}
              </span>
            </div>
            <p className="text-xs text-text-secondary truncate mt-0.5">{p.email}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-[10px] text-text-secondary font-medium">
              <span className="flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-slate-500" />
                Member Since: {new Date(p.createdAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-slate-500" />
                Last Login: {formatDate(p.lastLogin)}
              </span>
            </div>
          </div>
        </div>

        <Button
          variant="secondary"
          size="sm"
          leftIcon={<Settings className="h-4 w-4" />}
          onClick={() => navigate('/settings')}
          className="md:self-center"
        >
          Manage Account
        </Button>
      </div>

      {/* Grid Layout (2 columns: left, 1 column: right) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Side: Account Info & Login History */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Account Information Card */}
          <Card className="bg-card-bg border-border-custom shadow-sm">
            <div className="px-6 py-4.5 border-b border-border-custom flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4.5 w-4.5 text-primary-accent" />
                <h2 className="text-sm font-black text-text-primary tracking-tight">Account Information</h2>
              </div>
              <span className="flex items-center gap-1 text-[10px] font-bold text-success bg-success/10 px-2 py-0.5 rounded-full border border-success/20">
                <CheckCircle className="h-3 w-3" /> Active
              </span>
            </div>
            <CardContent className="p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-5 gap-x-6">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-text-secondary tracking-wider block">Full Name</span>
                  <span className="text-xs font-semibold text-text-primary block bg-primary-bg px-3.5 py-2.5 rounded-xl border border-border-custom">
                    {p.fullName}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-text-secondary tracking-wider block">Email Address</span>
                  <span className="text-xs font-semibold text-text-primary block bg-primary-bg px-3.5 py-2.5 rounded-xl border border-border-custom truncate">
                    {p.email}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-text-secondary tracking-wider block">Phone Number</span>
                  <span className="text-xs font-semibold text-text-primary block bg-primary-bg px-3.5 py-2.5 rounded-xl border border-border-custom">
                    {p.phone}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-text-secondary tracking-wider block">System Role</span>
                  <span className="text-xs font-semibold text-text-primary block bg-primary-bg px-3.5 py-2.5 rounded-xl border border-border-custom">
                    {p.role}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-text-secondary tracking-wider block">Account Created</span>
                  <span className="text-xs font-semibold text-text-primary block bg-primary-bg px-3.5 py-2.5 rounded-xl border border-border-custom">
                    {formatDate(p.createdAt)}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-text-secondary tracking-wider block">Last Login Registered</span>
                  <span className="text-xs font-semibold text-text-primary block bg-primary-bg px-3.5 py-2.5 rounded-xl border border-border-custom">
                    {formatDate(p.lastLogin)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Recent Login Activity */}
          <Card className="bg-card-bg border-border-custom shadow-sm">
            <div className="px-6 py-4.5 border-b border-border-custom">
              <h2 className="text-sm font-black text-text-primary tracking-tight">Recent Login Activity</h2>
            </div>
            <CardContent className="p-6">
              {history.length === 0 ? (
                <div className="py-12 text-center text-xs text-text-secondary">
                  No Recent Login Activity
                </div>
              ) : (
                <div className="divide-y divide-border-custom">
                  {history.slice(0, 5).map(session => (
                    <div key={session.id} className="py-3.5 flex items-center justify-between first:pt-0 last:pb-0 gap-4">
                      <div className="flex items-center gap-3.5">
                        <div className="h-9 w-9 bg-primary-bg border border-border-custom rounded-xl flex items-center justify-center text-text-secondary shrink-0">
                          {session.device === 'Mobile' ? (
                            <Smartphone className="h-4 w-4" />
                          ) : (
                            <Laptop className="h-4 w-4" />
                          )}
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-text-primary">
                            {session.browser} on {session.device}
                          </p>
                          <p className="text-[10px] text-text-secondary mt-0.5">
                            {formatDate(session.loginTime)}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Side: Quick Actions & Status */}
        <div className="space-y-6">
          <Card className="bg-card-bg border-border-custom shadow-sm">
            <div className="px-6 py-4.5 border-b border-border-custom">
              <h2 className="text-sm font-black text-text-primary tracking-tight">Quick Actions</h2>
            </div>
            <CardContent className="p-4.5 space-y-2">
              <button
                onClick={() => navigate('/settings')}
                className="w-full flex items-center justify-between p-3.5 bg-primary-bg/50 hover:bg-secondary-bg/60 border border-border-custom rounded-xl transition-all cursor-pointer group text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 bg-blue-500/10 text-primary-accent rounded-lg flex items-center justify-center">
                    <Settings className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-text-primary block">Manage Account</span>
                    <span className="text-[10px] text-text-secondary block mt-0.5">Update credentials & passwords</span>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-text-secondary group-hover:text-text-primary group-hover:translate-x-0.5 transition-all" />
              </button>

              <button
                onClick={() => navigate('/settings')}
                className="w-full flex items-center justify-between p-3.5 bg-primary-bg/50 hover:bg-secondary-bg/60 border border-border-custom rounded-xl transition-all cursor-pointer group text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 bg-purple-500/10 text-purple-400 rounded-lg flex items-center justify-center">
                    <Settings className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-text-primary block">Go To Settings</span>
                    <span className="text-[10px] text-text-secondary block mt-0.5">Edit system configuration profile</span>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-text-secondary group-hover:text-text-primary group-hover:translate-x-0.5 transition-all" />
              </button>

              <button
                onClick={() => setIsLogoutConfirmOpen(true)}
                className="w-full flex items-center justify-between p-3.5 bg-danger/5 hover:bg-danger/10 border border-danger/20 rounded-xl transition-all cursor-pointer group text-left text-danger"
              >
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 bg-danger/15 text-danger rounded-lg flex items-center justify-center">
                    <LogOut className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-danger block">Sign Out</span>
                    <span className="text-[10px] text-danger/70 block mt-0.5">End administrative session</span>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-danger/70 group-hover:text-danger group-hover:translate-x-0.5 transition-all" />
              </button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Logout confirm dialog */}
      <ConfirmDialog
        isOpen={isLogoutConfirmOpen}
        onClose={() => setIsLogoutConfirmOpen(false)}
        onConfirm={handleLogoutConfirm}
        title="Sign Out Confirmation"
        message="Are you sure you want to log out? Your admin session will end."
        confirmText="Logout"
        cancelText="Cancel"
        variant="danger"
        isLoading={isLoggingOut}
      />
    </div>
  );
};

export default Profile;
