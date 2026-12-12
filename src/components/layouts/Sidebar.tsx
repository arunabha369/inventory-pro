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
  Boxes,
  Cog,
  BatteryCharging,
  CalendarClock,
  BarChart3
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
  const navGroups = [
    {
      title: 'Overview',
      items: [
        { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
        { label: 'Reports', path: '/reports', icon: BarChart3 },
      ],
    },
    {
      title: 'Inventory',
      items: [
        { label: 'Vehicles', path: '/cars', icon: Car },
        { label: 'Stock Center', path: '/stock', icon: Boxes },
        { label: 'Spare Parts', path: '/parts', icon: Cog },
        { label: 'Batteries', path: '/batteries', icon: BatteryCharging },
      ],
    },
    {
      title: 'Sales',
      items: [
        { label: 'Clients', path: '/clients', icon: Users },
        { label: 'Enquiries', path: '/enquiries', icon: Inbox },
        { label: 'Appointments', path: '/appointments', icon: Calendar },
        { label: 'Accounts', path: '/accounts', icon: Receipt },
        { label: 'EMI Plans', path: '/emi', icon: CalendarClock },
      ],
    },
    {
      title: 'Service',
      items: [{ label: 'Client Work', path: '/client-work', icon: Wrench }],
    },
    {
      title: 'System',
      items: [
        { label: 'Settings', path: '/settings', icon: Settings },
        { label: 'Profile', path: '/profile', icon: User },
      ],
    },
  ];

  const getInitials = (name: string) => {
    if (!name) return 'AD';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase().substring(0, 2);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-secondary-bg/95 backdrop-blur-xl border-r border-border-custom text-text-primary">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-border-custom">
        <div className="flex items-center gap-3">
          {businessSettings?.logo ? (
            <img
              src={businessSettings.logo}
              alt={businessSettings.business_name}
              className="h-10 w-10 object-contain rounded-xl"
            />
          ) : (
            <div className="flex items-center justify-center h-10 w-10 brand-gradient text-white rounded-xl shadow-lg shadow-primary-accent/30">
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
          className="lg:hidden p-1.5 hover:bg-card-bg text-text-secondary hover:text-text-primary rounded-lg transition-colors cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Nav Menu */}
      <nav className="flex-1 px-3 py-4 overflow-y-auto space-y-5">
        {navGroups.map(group => (
          <div key={group.title}>
            <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-text-secondary/70">{group.title}</p>
            <div className="space-y-0.5">
              {group.items.map(item => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={onMobileClose}
                  className={({ isActive }) => `
                    relative flex items-center gap-3 px-3 h-10 rounded-xl text-[13px] font-semibold transition-all duration-200 group
                    ${isActive
                      ? 'bg-primary-soft text-primary-accent'
                      : 'text-text-secondary hover:text-text-primary hover:bg-card-bg'
                    }
                  `}
                >
                  {({ isActive }) => (
                    <>
                      {isActive && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full brand-gradient" />}
                      <span className={`flex h-7 w-7 items-center justify-center rounded-lg transition-all duration-200 ${isActive ? 'brand-gradient text-white shadow-md shadow-primary-accent/30' : 'text-text-secondary group-hover:text-text-primary'}`}>
                        <item.icon className="h-[15px] w-[15px]" />
                      </span>
                      <span>{item.label}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer / Logout */}
      <div className="p-3 border-t border-border-custom">
        <button
          onClick={() => {
            onMobileClose();
            onLogoutClick();
          }}
          className="flex items-center gap-3 px-3 w-full h-10 rounded-xl text-[13px] font-semibold text-danger hover:bg-danger/10 transition-all duration-200 group cursor-pointer"
        >
          <LogOut className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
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
