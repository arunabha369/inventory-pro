import React, { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Building2,
  User,
  UploadCloud,
  Trash2,
  Lock,
  Check,
  Save,
  RefreshCw,
  AlertCircle,
  Phone,
  Mail,
  Clock,
  Smartphone,
  MapPin
} from 'lucide-react';
import { settingsService, type BusinessSettings, type AdminAccountDetails } from '../services/settingsService';
import { Button } from '../components/ui/Button';
import { Card, CardContent } from '../components/ui/Card';

export const Settings: React.FC = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'business' | 'account'>('business');

  // Business Tab Form State
  const [businessName, setBusinessName] = useState('');
  const [logo, setLogo] = useState<string | null>(null);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [address, setAddress] = useState('');
  const [workingHours, setWorkingHours] = useState('');
  
  // Account Tab Form State
  const [fullName, setFullName] = useState('');
  const [accountEmail, setAccountEmail] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  
  // Password Form State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswordSection, setShowPasswordSection] = useState(false);

  // File Inputs references
  const logoInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // Query: Get Business Settings
  const { data: businessData, isLoading: isBusinessLoading } = useQuery<BusinessSettings>({
    queryKey: ['business-settings'],
    queryFn: settingsService.getBusinessSettings,
  });

  // Query: Get Account details
  const { data: accountData, isLoading: isAccountLoading } = useQuery<AdminAccountDetails>({
    queryKey: ['admin-account'],
    queryFn: settingsService.getAccountDetails,
  });

  // Populate Business Form on load
  useEffect(() => {
    if (businessData) {
      setBusinessName(businessData.business_name || '');
      setLogo(businessData.logo || null);
      setPhone(businessData.phone || '');
      setEmail(businessData.email || '');
      setWhatsapp(businessData.whatsapp || '');
      setAddress(businessData.address || '');
      setWorkingHours(businessData.working_hours || '');
    }
  }, [businessData]);

  // Populate Account Form on load
  useEffect(() => {
    if (accountData) {
      setFullName(accountData.fullName || '');
      setAccountEmail(accountData.email || '');
      setAvatarUrl(accountData.avatarUrl || null);
    }
  }, [accountData]);

  // Reset Business Form
  const handleResetBusinessForm = () => {
    if (businessData) {
      setBusinessName(businessData.business_name || '');
      setLogo(businessData.logo || null);
      setPhone(businessData.phone || '');
      setEmail(businessData.email || '');
      setWhatsapp(businessData.whatsapp || '');
      setAddress(businessData.address || '');
      setWorkingHours(businessData.working_hours || '');
      toast.success('Form reset to saved settings');
    }
  };

  // Mutation: Save Business Settings
  const businessMutation = useMutation({
    mutationFn: (updated: BusinessSettings) => settingsService.saveBusinessSettings(updated),
    onSuccess: (data) => {
      toast.success('Business settings saved successfully');
      queryClient.setQueryData(['business-settings'], data);
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to save business settings');
    }
  });

  // Mutation: Save Account Details
  const accountMutation = useMutation({
    mutationFn: (updated: AdminAccountDetails) => settingsService.updateAccountDetails(updated),
    onSuccess: (data) => {
      toast.success('Account profile updated successfully');
      queryClient.setQueryData(['admin-account'], data);
      
      // Force refresh auth status so navbar avatar reflects name/email changes
      queryClient.invalidateQueries({ queryKey: ['admin-account'] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to update account details');
    }
  });

  // Mutation: Update Password
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword) return;

    if (newPassword.length < 8) {
      toast.error('New password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }

    setIsChangingPassword(true);
    try {
      const res = await settingsService.updatePassword(currentPassword, newPassword);
      if (res.success) {
        toast.success(res.message);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setShowPasswordSection(false);
      } else {
        toast.error(res.message);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to change password.');
    } finally {
      setIsChangingPassword(false);
    }
  };

  // Upload Logo
  const [isLogoUploading, setIsLogoUploading] = useState(false);
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsLogoUploading(true);
    try {
      const url = await settingsService.uploadLogoOrAvatar(file, 'settings');
      setLogo(url);
      toast.success('Logo uploaded successfully');
    } catch (err: any) {
      toast.error(err.message || 'Logo upload failed');
    } finally {
      setIsLogoUploading(false);
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  };

  // Upload Avatar
  const [isAvatarUploading, setIsAvatarUploading] = useState(false);
  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsAvatarUploading(true);
    try {
      const url = await settingsService.uploadLogoOrAvatar(file, 'settings');
      setAvatarUrl(url);
      toast.success('Profile picture uploaded successfully');
    } catch (err: any) {
      toast.error(err.message || 'Avatar upload failed');
    } finally {
      setIsAvatarUploading(false);
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  // Submit Business Form
  const handleSaveBusiness = (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName.trim()) {
      toast.error('Business Name is required');
      return;
    }
    if (!phone.trim()) {
      toast.error('Phone Number is required');
      return;
    }
    if (!email.trim() || !/\S+@\S+\.\S+/.test(email)) {
      toast.error('A valid email address is required');
      return;
    }

    businessMutation.mutate({
      id: businessData?.id,
      business_name: businessName.trim(),
      logo,
      phone: phone.trim(),
      email: email.trim(),
      whatsapp: whatsapp.trim() || null,
      address: address.trim() || null,
      working_hours: workingHours.trim() || null,
    });
  };

  // Submit Account Form
  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      toast.error('Full Name is required');
      return;
    }
    if (!accountEmail.trim() || !/\S+@\S+\.\S+/.test(accountEmail)) {
      toast.error('A valid email address is required');
      return;
    }

    accountMutation.mutate({
      fullName: fullName.trim(),
      email: accountEmail.trim(),
      avatarUrl,
    });
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Page Header */}
      <div className="border-b border-border-custom pb-5">
        <h1 className="text-2xl font-black text-text-primary tracking-tight">System Settings</h1>
        <p className="text-xs text-text-secondary mt-0.5">Manage dealership details, contact metadata, administrator profiles, and credentials.</p>
      </div>

      {/* Tabs Switcher */}
      <div className="flex gap-1.5 bg-card-bg border border-border-custom rounded-xl p-1 w-fit select-none">
        <button
          onClick={() => setActiveTab('business')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer
            ${activeTab === 'business'
              ? 'bg-primary-accent text-white shadow'
              : 'text-text-secondary hover:text-text-primary'
            }`}
        >
          <Building2 className="h-4 w-4" />
          Business Profile
        </button>
        <button
          onClick={() => setActiveTab('account')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer
            ${activeTab === 'account'
              ? 'bg-primary-accent text-white shadow'
              : 'text-text-secondary hover:text-text-primary'
            }`}
        >
          <User className="h-4 w-4" />
          Administrator Account
        </button>
      </div>

      {/* BUSINESS PROFILE TAB */}
      {activeTab === 'business' && (
        <Card className="bg-card-bg border-border-custom max-w-4xl">
          <CardContent className="p-6">
            {isBusinessLoading ? (
              <div className="py-20 flex flex-col items-center justify-center space-y-3">
                <RefreshCw className="h-8 w-8 text-primary-accent animate-spin" />
                <p className="text-xs text-text-secondary">Loading business settings...</p>
              </div>
            ) : (
              <form onSubmit={handleSaveBusiness} className="space-y-6">
                
                {/* Logo Uploader Dropzone */}
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-text-secondary uppercase tracking-wider block">Dealership Logo</label>
                  
                  <div className="flex flex-col sm:flex-row items-center gap-5">
                    {/* Logo Image Preview */}
                    <div className="relative h-28 w-44 rounded-xl border border-border-custom bg-secondary-bg overflow-hidden flex items-center justify-center group">
                      {logo ? (
                        <>
                          <img src={logo} alt="Dealership Logo" className="h-full w-full object-contain p-2" />
                          <div className="absolute inset-0 bg-slate-950/70 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2 transition-opacity">
                            <button
                              type="button"
                              onClick={() => logoInputRef.current?.click()}
                              className="p-1.5 bg-primary-accent text-white rounded-lg hover:scale-105 transition-transform text-[10px] font-bold"
                            >
                              Replace
                            </button>
                            <button
                              type="button"
                              onClick={() => setLogo(null)}
                              className="p-1.5 bg-danger text-white rounded-lg hover:scale-105 transition-transform"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="text-center p-3 select-none flex flex-col items-center">
                          <Building2 className="h-8 w-8 text-text-secondary opacity-30 mb-1" />
                          <span className="text-[10px] text-text-secondary font-semibold">No Logo Set</span>
                        </div>
                      )}
                    </div>

                    {/* Dropzone Drag/Click Field */}
                    <div 
                      onClick={() => logoInputRef.current?.click()}
                      className={`flex-1 h-28 border-2 border-dashed border-border-custom hover:border-primary-accent/40 rounded-xl flex flex-col items-center justify-center text-center p-4 cursor-pointer transition-colors bg-secondary-bg/20 hover:bg-secondary-bg/40 select-none
                        ${isLogoUploading ? 'opacity-60 cursor-wait' : ''}`}
                    >
                      {isLogoUploading ? (
                        <>
                          <RefreshCw className="h-6 w-6 text-primary-accent animate-spin mb-1.5" />
                          <p className="text-xs font-bold text-text-primary">Uploading logo asset…</p>
                        </>
                      ) : (
                        <>
                          <UploadCloud className="h-6 w-6 text-text-secondary opacity-60 mb-1.5" />
                          <p className="text-xs font-bold text-text-primary">Click to select dealership logo</p>
                          <p className="text-[10px] text-text-secondary mt-1 max-w-xs leading-normal">Formats: PNG, JPEG, WEBP · Max file size limit: 5MB</p>
                        </>
                      )}
                      <input
                        type="file"
                        ref={logoInputRef}
                        onChange={handleLogoUpload}
                        accept="image/png, image/jpeg, image/jpg, image/webp"
                        className="hidden"
                        disabled={isLogoUploading}
                      />
                    </div>
                  </div>
                </div>

                <hr className="border-border-custom border-dashed" />

                {/* Form fields Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Business Name */}
                  <div className="space-y-1 md:col-span-2">
                    <label className="text-[10px] font-bold text-text-secondary uppercase tracking-wider flex items-center gap-1">
                      Business Name <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. City E-Motors"
                      value={businessName}
                      onChange={e => setBusinessName(e.target.value)}
                      required
                      className="w-full h-10 px-3 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs text-text-primary outline-none transition-colors"
                    />
                  </div>

                  {/* Phone */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-text-secondary uppercase tracking-wider flex items-center gap-1.5">
                      <Phone className="h-3 w-3 text-text-secondary" /> Phone Number <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. +91 9876543210"
                      value={phone}
                      onChange={e => setPhone(e.target.value)}
                      required
                      className="w-full h-10 px-3 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs text-text-primary outline-none transition-colors"
                    />
                  </div>

                  {/* Email */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-text-secondary uppercase tracking-wider flex items-center gap-1.5">
                      <Mail className="h-3 w-3 text-text-secondary" /> Email Address <span className="text-danger">*</span>
                    </label>
                    <input
                      type="email"
                      placeholder="e.g. info@dealership.com"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      required
                      className="w-full h-10 px-3 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs text-text-primary outline-none transition-colors"
                    />
                  </div>

                  {/* WhatsApp */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-text-secondary uppercase tracking-wider flex items-center gap-1.5">
                      <Smartphone className="h-3 w-3 text-text-secondary" /> WhatsApp Number
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. +91 9876543210"
                      value={whatsapp}
                      onChange={e => setWhatsapp(e.target.value)}
                      className="w-full h-10 px-3 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs text-text-primary outline-none transition-colors"
                    />
                  </div>

                  {/* Working Hours */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-text-secondary uppercase tracking-wider flex items-center gap-1.5">
                      <Clock className="h-3 w-3 text-text-secondary" /> Working Hours
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 9:00 AM - 7:00 PM, Mon-Sat"
                      value={workingHours}
                      onChange={e => setWorkingHours(e.target.value)}
                      className="w-full h-10 px-3 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs text-text-primary outline-none transition-colors"
                    />
                  </div>

                  {/* Address */}
                  <div className="space-y-1 md:col-span-2">
                    <label className="text-[10px] font-bold text-text-secondary uppercase tracking-wider flex items-center gap-1.5">
                      <MapPin className="h-3 w-3 text-text-secondary" /> Dealership Physical Address
                    </label>
                    <textarea
                      rows={2}
                      placeholder="e.g. 12 Main St, New Delhi, Delhi, 110001"
                      value={address}
                      onChange={e => setAddress(e.target.value)}
                      className="w-full bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs p-3 text-text-primary outline-none transition-colors resize-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-border-custom border-dashed">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleResetBusinessForm}
                    disabled={businessMutation.isPending}
                    leftIcon={<RefreshCw className="h-4 w-4" />}
                  >
                    Reset
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    isLoading={businessMutation.isPending}
                    leftIcon={<Save className="h-4 w-4" />}
                  >
                    Save Changes
                  </Button>
                </div>

              </form>
            )}
          </CardContent>
        </Card>
      )}

      {/* ADMINISTRATOR ACCOUNT TAB */}
      {activeTab === 'account' && (
        <Card className="bg-card-bg border-border-custom max-w-2xl">
          <CardContent className="p-6">
            {isAccountLoading ? (
              <div className="py-20 flex flex-col items-center justify-center space-y-3">
                <RefreshCw className="h-8 w-8 text-primary-accent animate-spin" />
                <p className="text-xs text-text-secondary">Loading account details...</p>
              </div>
            ) : (
              <div className="space-y-6">
                
                {/* Profile form */}
                <form onSubmit={handleSaveAccount} className="space-y-5">
                  <div className="flex items-center gap-5">
                    {/* Avatar Circle upload */}
                    <div className="relative h-16 w-16 rounded-full border border-border-custom bg-secondary-bg overflow-hidden flex items-center justify-center shrink-0 group">
                      {avatarUrl ? (
                        <img src={avatarUrl} alt="Avatar" className="h-full w-full object-cover" />
                      ) : (
                        <div className="h-full w-full bg-gradient-to-tr from-primary-accent to-purple-500 flex items-center justify-center text-white font-black text-lg">
                          {fullName ? fullName[0].toUpperCase() : 'A'}
                        </div>
                      )}
                      
                      {/* Upload overlay */}
                      <div 
                        onClick={() => avatarInputRef.current?.click()}
                        className="absolute inset-0 bg-slate-950/80 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-[8px] font-black text-white cursor-pointer transition-opacity text-center p-1"
                      >
                        <UploadCloud className="h-4 w-4 mb-0.5" />
                        <span>Change</span>
                      </div>
                      
                      <input
                        type="file"
                        ref={avatarInputRef}
                        onChange={handleAvatarUpload}
                        accept="image/png, image/jpeg, image/jpg, image/webp"
                        className="hidden"
                        disabled={isAvatarUploading}
                      />
                    </div>

                    <div className="space-y-0.5">
                      <h4 className="text-sm font-bold text-text-primary">{fullName || 'Administrator'}</h4>
                      <p className="text-[10px] text-text-secondary font-mono">{accountEmail}</p>
                      
                      <div className="flex items-center gap-1.5 mt-1.5">
                        <button
                          type="button"
                          onClick={() => avatarInputRef.current?.click()}
                          disabled={isAvatarUploading}
                          className="text-[9px] font-black text-primary-accent hover:underline bg-transparent outline-none cursor-pointer"
                        >
                          {isAvatarUploading ? 'Uploading…' : 'Upload Image'}
                        </button>
                        {avatarUrl && (
                          <>
                            <span className="text-border-custom text-[8px] select-none">•</span>
                            <button
                              type="button"
                              onClick={() => setAvatarUrl(null)}
                              className="text-[9px] font-black text-danger hover:underline bg-transparent outline-none cursor-pointer"
                            >
                              Remove Image
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <hr className="border-border-custom border-dashed" />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Full Name */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-text-secondary uppercase tracking-wider">Full Name</label>
                      <input
                        type="text"
                        placeholder="Admin User"
                        value={fullName}
                        onChange={e => setFullName(e.target.value)}
                        required
                        className="w-full h-10 px-3 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs text-text-primary outline-none transition-colors"
                      />
                    </div>

                    {/* Email */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-text-secondary uppercase tracking-wider">Email Address</label>
                      <input
                        type="email"
                        placeholder="you@example.com"
                        value={accountEmail}
                        onChange={e => setAccountEmail(e.target.value)}
                        required
                        className="w-full h-10 px-3 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs text-text-primary outline-none transition-colors"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      isLoading={accountMutation.isPending}
                      leftIcon={<Save className="h-4 w-4" />}
                    >
                      Save Profile Changes
                    </Button>
                  </div>
                </form>

                {/* Password modification drawer/section */}
                <div className="border-t border-border-custom border-dashed pt-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <h4 className="text-xs uppercase font-extrabold tracking-wide text-text-primary flex items-center gap-1.5">
                        <Lock className="h-3.5 w-3.5 text-text-secondary" /> Change Credentials
                      </h4>
                      <p className="text-[10px] text-text-secondary">Update your admin login password securely.</p>
                    </div>
                    
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setShowPasswordSection(!showPasswordSection)}
                    >
                      {showPasswordSection ? 'Cancel' : 'Change Password'}
                    </Button>
                  </div>

                  {showPasswordSection && (
                    <form onSubmit={handleUpdatePassword} className="bg-secondary-bg/25 border border-border-custom rounded-xl p-4 space-y-4 animate-slide-down">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {/* Current Password */}
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-text-secondary uppercase tracking-wider">Current Password</label>
                          <input
                            type="password"
                            placeholder="••••••••"
                            value={currentPassword}
                            onChange={e => setCurrentPassword(e.target.value)}
                            required
                            className="w-full h-10 px-3 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs text-text-primary outline-none transition-colors"
                          />
                        </div>

                        {/* New Password */}
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-text-secondary uppercase tracking-wider">New Password</label>
                          <input
                            type="password"
                            placeholder="Min. 8 characters"
                            value={newPassword}
                            onChange={e => setNewPassword(e.target.value)}
                            required
                            className="w-full h-10 px-3 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs text-text-primary outline-none transition-colors"
                          />
                        </div>

                        {/* Confirm Password */}
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-text-secondary uppercase tracking-wider">Confirm Password</label>
                          <input
                            type="password"
                            placeholder="Re-enter password"
                            value={confirmPassword}
                            onChange={e => setConfirmPassword(e.target.value)}
                            required
                            className="w-full h-10 px-3 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs text-text-primary outline-none transition-colors"
                          />
                        </div>
                      </div>

                      {/* Password matching feedback */}
                      {newPassword && confirmPassword && (
                        <div className="flex items-center gap-1.5 text-[10px] font-semibold">
                          {newPassword === confirmPassword ? (
                            <span className="text-success flex items-center gap-1">
                              <Check className="h-3.5 w-3.5" /> Passwords match
                            </span>
                          ) : (
                            <span className="text-danger flex items-center gap-1">
                              <AlertCircle className="h-3.5 w-3.5" /> Passwords do not match
                            </span>
                          )}
                        </div>
                      )}

                      <div className="flex justify-end pt-1">
                        <Button
                          type="submit"
                          variant="primary"
                          size="sm"
                          isLoading={isChangingPassword}
                          disabled={!newPassword || newPassword !== confirmPassword || newPassword.length < 8}
                          leftIcon={<Lock className="h-4 w-4" />}
                        >
                          Update Password
                        </Button>
                      </div>
                    </form>
                  )}
                </div>

              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default Settings;
