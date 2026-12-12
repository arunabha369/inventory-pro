import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useQuery } from '@tanstack/react-query';
import {
  Search,
  Bell,
  Sun,
  Moon,
  Menu,
  ChevronRight,
  User,
  LogOut,
  Car,
  Users,
  Calendar,
  Inbox,
  X
} from 'lucide-react';
import { carService } from '../../services/carService';
import { clientService } from '../../services/clientService';
import { appointmentService } from '../../services/appointmentService';
import { enquiryService } from '../../services/enquiryService';
import { notificationService } from '../../services/notificationService';
import { useSession } from '../../hooks/useSession';
import type { Car as CarType, Client, Appointment, Enquiry } from '../../types';

interface NavbarProps {
  onMobileMenuOpen: () => void;
  onLogoutClick: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onMobileMenuOpen,
  onLogoutClick,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { session } = useSession();
  const adminEmail = session?.user?.email || '';

  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<{
    cars: CarType[];
    clients: Client[];
    appointments: Appointment[];
    enquiries: Enquiry[];
  }>({ cars: [], clients: [], appointments: [], enquiries: [] });

  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn: notificationService.list,
    refetchInterval: 5 * 60 * 1000
  });
  const [readIds, setReadIds] = useState<Set<string>>(() => notificationService.readIds());

  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));

  // Refs
  const searchRef = useRef<HTMLDivElement>(null);
  const notificationRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (searchRef.current && !searchRef.current.contains(target)) {
        setIsSearching(false);
      }
      if (notificationRef.current && !notificationRef.current.contains(target)) {
        setIsNotificationOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Debounce search input
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // Execute Search
  useEffect(() => {
    if (!debouncedQuery.trim()) {
      setSearchResults({ cars: [], clients: [], appointments: [], enquiries: [] });
      return;
    }

    const performSearch = async () => {
      const q = debouncedQuery.toLowerCase();
      
      const [carsRes, clientsRes, appsRes, enquiriesRes] = await Promise.all([
        carService.list({ search: q }, 'newest', 1, 3),
        clientService.list({ search: q }, 'newest', 1, 3),
        appointmentService.list({ search: q }, 'upcoming_first', 1, 3),
        enquiryService.list({ search: q }, 'newest', 1, 3)
      ]);

      setSearchResults({
        cars: carsRes.cars,
        clients: clientsRes.clients,
        appointments: appsRes.appointments,
        enquiries: enquiriesRes.enquiries,
      });
      setIsSearching(true);
    };

    performSearch();
  }, [debouncedQuery]);

  // Page Title mapping
  const getPageTitleAndBreadcrumbs = () => {
    const path = location.pathname;
    const parts = path.split('/').filter(Boolean);
    if (parts.length === 0) return { title: 'Dashboard', crumbs: [] };
    
    const labels: Record<string, string> = {
      cars: 'Vehicles', stock: 'Stock Center', parts: 'Spare Parts', batteries: 'Batteries', emi: 'EMI Plans',
      reports: 'Reports', 'client-work': 'Client Work', accounts: 'Accounts', clients: 'Clients',
      enquiries: 'Enquiries', appointments: 'Appointments', settings: 'Settings', profile: 'Profile', dashboard: 'Dashboard'
    };
    const primary = labels[parts[0]] || parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
    return {
      title: primary,
      crumbs: [{ label: 'Console', path: '/dashboard' }, { label: primary, path: path }]
    };
  };

  const { title, crumbs } = getPageTitleAndBreadcrumbs();
  const unreadCount = notifications.filter(n => !readIds.has(n.id)).length;

  const handleSearchResultClick = (path: string) => {
    setSearchQuery('');
    setIsSearching(false);
    navigate(path);
  };

  const markAllNotificationsRead = () => {
    notificationService.markRead(notifications.map(n => n.id));
    setReadIds(notificationService.readIds());
  };

  const openNotification = (id: string, link: string) => {
    notificationService.markRead([id]);
    setReadIds(notificationService.readIds());
    setIsNotificationOpen(false);
    navigate(link);
  };

  const toggleTheme = () => {
    const root = document.documentElement;
    if (root.classList.contains('dark')) {
      root.classList.remove('dark');
      localStorage.setItem('theme', 'light');
      setIsDark(false);
      toast.success('Switched to Light Mode');
    } else {
      root.classList.add('dark');
      localStorage.setItem('theme', 'dark');
      setIsDark(true);
      toast.success('Switched to Dark Mode');
    }
  };

  const hasResults =
    searchResults.cars.length > 0 ||
    searchResults.clients.length > 0 ||
    searchResults.appointments.length > 0 ||
    searchResults.enquiries.length > 0;

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between h-16 px-6 bg-primary-bg/70 backdrop-blur-xl border-b border-border-custom text-text-primary">
      {/* Mobile Drawer Trigger & Breadcrumbs */}
      <div className="flex items-center gap-4">
        <button
          onClick={onMobileMenuOpen}
          className="lg:hidden p-1.5 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-lg transition-colors cursor-pointer"
          aria-label="Open navigation drawer"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Breadcrumbs */}
        <div className="hidden md:flex items-center gap-1.5 text-xs text-text-secondary font-medium">
          {crumbs.map((crumb, idx) => (
            <React.Fragment key={`${idx}-${crumb.label}`}>
              {idx > 0 && <ChevronRight className="h-3 w-3 text-text-secondary/60" />}
              {idx < crumbs.length - 1 ? (
                <Link to={crumb.path} className="hover:text-text-primary transition-colors">
                  {crumb.label}
                </Link>
              ) : (
                <span className="text-text-primary font-semibold">{crumb.label}</span>
              )}
            </React.Fragment>
          ))}
        </div>

        <h2 className="md:hidden font-bold text-base text-text-primary">{title}</h2>
      </div>

      {/* Center Search & Actions */}
      <div className="flex items-center gap-4 flex-1 justify-end max-w-2xl ml-4">
        {/* Search Input Box */}
        <div ref={searchRef} className="relative w-full max-w-sm hidden sm:block">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary pointer-events-none" />
            <input
              type="text"
              placeholder="Search vehicles, clients, bookings..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onFocus={() => {
                if (searchQuery) setIsSearching(true);
              }}
              className="w-full h-9 pl-10 pr-8 bg-secondary-bg border border-border-custom rounded-xl text-xs text-text-primary placeholder:text-text-secondary outline-none focus:border-primary-accent focus:ring-2 focus:ring-primary-accent/20 transition-all duration-200"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* Search Dropdown Results */}
          {isSearching && (
            <div className="absolute right-0 mt-2 w-80 bg-card-bg border border-border-custom rounded-2xl shadow-pop overflow-hidden z-50 animate-rise">
              <div className="px-4 py-2.5 bg-secondary-bg border-b border-border-custom flex items-center justify-between">
                <span className="text-[10px] font-bold text-text-secondary uppercase tracking-widest">OS Global Search</span>
                <span className="text-[9px] text-primary-accent bg-blue-500/10 px-1.5 py-0.5 rounded font-mono">Debounced</span>
              </div>
              <div className="max-h-80 overflow-y-auto p-2 space-y-3">
                {!hasResults && (
                  <div className="p-4 text-center text-xs text-text-secondary">
                    No matching records found for "{debouncedQuery}"
                  </div>
                )}

                {/* Cars Result */}
                {searchResults.cars.length > 0 && (
                  <div>
                    <h4 className="text-[10px] font-bold text-text-secondary uppercase px-2 mb-1 flex items-center gap-1.5">
                      <Car className="h-3 w-3" /> Cars
                    </h4>
                    {searchResults.cars.map(c => (
                      <button
                        key={c.id}
                        onClick={() => handleSearchResultClick(`/cars/view/${c.id}`)}
                         className="w-full text-left px-2 py-1.5 hover:bg-secondary-bg/60 rounded-lg text-xs transition-colors flex items-center justify-between cursor-pointer"
                      >
                        <span className="font-medium text-text-primary">{c.brand} {c.model}</span>
                        <span className="text-[10px] text-text-secondary">₹{c.price.toLocaleString('en-IN')}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Clients Result */}
                {searchResults.clients.length > 0 && (
                  <div>
                    <h4 className="text-[10px] font-bold text-text-secondary uppercase px-2 mb-1 flex items-center gap-1.5">
                      <Users className="h-3 w-3" /> Clients
                    </h4>
                    {searchResults.clients.map(cl => (
                      <button
                        key={cl.id}
                        onClick={() => handleSearchResultClick(`/clients/view/${cl.id}`)}
                        className="w-full text-left px-2 py-1.5 hover:bg-secondary-bg/60 rounded-lg text-xs transition-colors flex flex-col cursor-pointer"
                      >
                        <span className="font-medium text-text-primary">{cl.first_name} {cl.last_name || ''}</span>
                        <span className="text-[9px] text-text-secondary">{cl.email || cl.phone}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Appointments Result */}
                {searchResults.appointments.length > 0 && (
                  <div>
                    <h4 className="text-[10px] font-bold text-text-secondary uppercase px-2 mb-1 flex items-center gap-1.5">
                      <Calendar className="h-3 w-3" /> Appointments
                    </h4>
                    {searchResults.appointments.map(a => (
                      <button
                        key={a.id}
                        onClick={() => handleSearchResultClick(`/appointments/view/${a.id}`)}
                        className="w-full text-left px-2 py-1.5 hover:bg-secondary-bg/60 rounded-lg text-xs transition-colors flex flex-col cursor-pointer"
                      >
                        <span className="font-medium text-text-primary">{a.client_name}</span>
                        <span className="text-[9px] text-text-secondary">{a.car_name} — {a.time}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Enquiries Result */}
                {searchResults.enquiries.length > 0 && (
                  <div>
                    <h4 className="text-[10px] font-bold text-text-secondary uppercase px-2 mb-1 flex items-center gap-1.5">
                      <Inbox className="h-3 w-3" /> Enquiries
                    </h4>
                    {searchResults.enquiries.map(e => (
                      <button
                        key={e.id}
                        onClick={() => handleSearchResultClick(`/enquiries/${e.id}`)}
                        className="w-full text-left px-2 py-1.5 hover:bg-secondary-bg/60 rounded-lg text-xs transition-colors flex flex-col cursor-pointer"
                      >
                        <span className="font-medium text-text-primary">{e.name}</span>
                        <span className="text-[9px] text-text-secondary truncate w-full">{e.message}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Theme Toggle */}
        <button
          onClick={toggleTheme}
          className="p-2 hover:bg-slate-850 hover:text-text-primary text-text-secondary rounded-xl transition-colors cursor-pointer"
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {isDark ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
        </button>

        {/* Notifications Dropdown */}
        <div ref={notificationRef} className="relative">
          <button
            onClick={() => setIsNotificationOpen(prev => !prev)}
            className="p-2 hover:bg-slate-850 hover:text-text-primary text-text-secondary rounded-xl transition-colors relative cursor-pointer"
            aria-label="Open notifications"
          >
            <Bell className="h-4.5 w-4.5" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 h-2 w-2 bg-danger rounded-full pulse-indicator" />
            )}
          </button>

          {isNotificationOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-card-bg border border-border-custom rounded-2xl shadow-pop overflow-hidden z-50 animate-rise">
              <div className="px-4 py-3 bg-secondary-bg border-b border-border-custom flex items-center justify-between">
                <h3 className="text-xs font-bold text-text-primary">Notifications</h3>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllNotificationsRead}
                    className="text-[10px] text-primary-accent hover:underline cursor-pointer"
                  >
                    Mark read
                  </button>
                )}
              </div>
              <div className="divide-y divide-border-custom max-h-[26rem] overflow-y-auto">
                {notifications.length === 0 && (
                  <p className="p-4 text-xs text-text-secondary text-center">You're all caught up.</p>
                )}
                {notifications.map(n => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => openNotification(n.id, n.link)}
                    className={`w-full text-left p-3.5 hover:bg-secondary-bg/60 transition-colors flex flex-col gap-1 cursor-pointer ${!readIds.has(n.id) ? 'bg-secondary-bg/30' : ''}`}
                  >
                    <p className="text-xs text-text-primary leading-normal">{n.message}</p>
                    <span className="text-[9px] text-text-secondary">{n.date}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Profile Dropdown */}
        <div ref={profileRef} className="relative">
          <button
            onClick={() => setIsProfileOpen(prev => !prev)}
            className="flex items-center gap-2.5 p-1 pl-2.5 pr-2.5 bg-secondary-bg border border-border-custom hover:border-slate-650 rounded-full cursor-pointer transition-all duration-200"
          >
            <div className="h-6.5 w-6.5 bg-primary-accent text-white flex items-center justify-center font-bold text-xs rounded-full">
              {(adminEmail.charAt(0) || 'A').toUpperCase()}
            </div>
            <span className="hidden md:inline text-xs font-semibold text-text-secondary max-w-[120px] truncate">
              {adminEmail.split('@')[0] || 'Admin'}
            </span>
          </button>

          {isProfileOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-card-bg border border-border-custom rounded-2xl shadow-pop overflow-hidden z-50 animate-rise">
              <div className="p-4 border-b border-border-custom bg-secondary-bg/30">
                <p className="text-xs text-text-secondary uppercase tracking-wider font-bold">Authenticated User</p>
                <p className="text-xs font-medium text-text-primary truncate mt-0.5">{adminEmail}</p>
              </div>
              <div className="p-1.5">
                <Link
                  to="/profile"
                  onClick={() => setIsProfileOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-text-secondary hover:text-text-primary hover:bg-secondary-bg/60 rounded-xl transition-colors"
                >
                  <User className="h-4 w-4" />
                  My Profile
                </Link>
                <button
                  onClick={() => {
                    setIsProfileOpen(false);
                    onLogoutClick();
                  }}
                  className="flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-danger hover:bg-red-500/10 rounded-xl transition-colors w-full text-left cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
