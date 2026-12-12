import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Car,
  Users,
  Calendar,
  Inbox,
  Settings,
  User,
  LogOut,
  X,
  Wrench,
  Receipt,
  BarChart3,
  Boxes,
  Cog,
  BatteryCharging,
  CalendarClock
} from 'lucide-react';

interface SidebarProps {
  isMobileOpen: boolean;
  onMobileClose: () => void;
  onLogoutClick: () => void;
  businessSettings?: {
    business_name: string;
    logo: string | null;
  };
}

export const Sidebar: React.FC<SidebarProps> = ({
  isMobileOpen,
  onMobileClose,
  onLogoutClick,
  businessSettings,
}) => {
  const navItems = [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { label: 'Reports', path: '/reports', icon: BarChart3 },
    { label: 'Auto Inventory', path: '/cars', icon: Car },
    { label: 'Stock Center', path: '/stock', icon: Boxes },
    { label: 'Spare Parts', path: '/parts', icon: Cog },
    { label: 'Batteries', path: '/batteries', icon: BatteryCharging },
    { label: 'Clients', path: '/clients', icon: Users },
    { label: 'Appointments', path: '/appointments', icon: Calendar },
    { label: 'Enquiries', path: '/enquiries', icon: Inbox },
    { label: 'Client Work', path: '/client-work', icon: Wrench },
    { label: 'Accounts', path: '/accounts', icon: Receipt },
    { label: 'EMI Plans', path: '/emi', icon: CalendarClock },
    { label: 'Settings', path: '/settings', icon: Settings },
    { label: 'Profile', path: '/profile', icon: User },
  ];

  const getInitials = (name: string) => {
    if (!name) return 'AD';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase().substring(0, 2);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-secondary-bg border-r border-border-custom text-text-primary">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-6 py-6 border-b border-border-custom">
        <div className="flex items-center gap-3">
          {businessSettings?.logo ? (
            <img
              src={businessSettings.logo}
              alt={businessSettings.business_name}
              className="h-10 w-10 object-contain rounded-xl"
            />
          ) : (
            <div className="flex items-center justify-center h-10 w-10 bg-primary-accent text-white rounded-xl shadow-md shadow-blue-500/20">
              <span className="font-extrabold text-lg tracking-wider">
                {getInitials(businessSettings?.business_name || '')}
              </span>
            </div>
          )}
          <div className="min-w-0">
            <h1 className="font-bold text-sm tracking-wide text-text-primary truncate max-w-[140px]" title={businessSettings?.business_name || 'Inventory Pro'}>
              {businessSettings?.business_name || 'Inventory Pro'}
            </h1>
            <span className="text-[10px] text-primary-accent font-semibold tracking-widest uppercase">Dealership OS</span>
          </div>
        </div>
        {/* Mobile close button */}
        <button
          onClick={onMobileClose}
          className="lg:hidden p-1.5 hover:bg-slate-800 text-text-secondary hover:text-text-primary rounded-lg transition-colors cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Nav Menu */}
      <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
        {navItems.map(item => (
          <NavLink
            key={item.path}
            to={item.path}
            onClick={onMobileClose}
            className={({ isActive }) => `
              flex items-center gap-3 px-4 h-11 rounded-xl text-sm font-medium transition-all duration-200 group
              ${isActive 
                ? 'bg-primary-accent text-white shadow-lg shadow-blue-500/10' 
                : 'text-text-secondary hover:text-text-primary hover:bg-slate-800/60'
              }
            `}
          >
            {({ isActive }) => (
              <>
                <item.icon className={`h-5 w-5 transition-transform duration-300 group-hover:scale-110 ${isActive ? 'text-white' : 'text-text-secondary group-hover:text-text-primary'}`} />
                <span>{item.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer / Logout */}
      <div className="p-4 border-t border-border-custom bg-slate-950/20">
        <button
          onClick={() => {
            onMobileClose();
            onLogoutClick();
          }}
          className="flex items-center gap-3 px-4 w-full h-12 rounded-xl text-sm font-medium text-danger hover:bg-red-500/10 transition-all duration-200 group cursor-pointer"
        >
          <LogOut className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-0.5" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar (Fixed) */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-64 z-20">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer (Slide-out) */}
      <div className={`lg:hidden fixed inset-0 z-40 transition-opacity duration-300 ${isMobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}>
        {/* Backdrop */}
        <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={onMobileClose} />
        
        {/* Drawer Container */}
        <div className={`absolute top-0 bottom-0 left-0 w-64 max-w-[calc(100vw-3rem)] transform transition-transform duration-300 ${isMobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
          {sidebarContent}
        </div>
      </div>
    </>
  );
};
