import { supabase } from './supabase';
import { must } from './dbResult';

export interface BusinessSettings {
  id?: string;
  business_name: string;
  logo: string | null;
  phone: string;
  email: string;
  whatsapp: string | null;
  address: string | null;
  working_hours: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AdminAccountDetails {
  fullName: string;
  email: string;
  avatarUrl: string | null;
}

// Used only to create the first settings row on a new project; edit the real values in Settings.
const DEFAULT_BUSINESS_SETTINGS: BusinessSettings = {
  business_name: 'Inventory Pro',
  logo: null,
  phone: '',
  email: '',
  whatsapp: null,
  address: null,
  working_hours: null,
};

export const settingsService = {
  /** The single business settings row (the oldest one, if there are several). */
  getBusinessSettings: async (): Promise<BusinessSettings> => {
    const rows = await must(
      supabase.from('business_settings').select('*').order('created_at', { ascending: true }).limit(1)
    );
    if (rows && rows.length > 0) return rows[0];

    return must(supabase.from('business_settings').insert([DEFAULT_BUSINESS_SETTINGS]).select().single());
  },

  saveBusinessSettings: async (settings: BusinessSettings): Promise<BusinessSettings> => {
    const { id, created_at: _created, ...payload } = settings;
    const row = { ...payload, updated_at: new Date().toISOString() };

    if (id) {
      return must(supabase.from('business_settings').update(row).eq('id', id).select().single());
    }
    return must(supabase.from('business_settings').insert([row]).select().single());
  },

  getAccountDetails: async (): Promise<AdminAccountDetails> => {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) throw error;
    if (!user) throw new Error('Not signed in');

    return {
      fullName: user.user_metadata?.full_name || '',
      email: user.email || '',
      avatarUrl: user.user_metadata?.avatar_url || null,
    };
  },

  updateAccountDetails: async (details: AdminAccountDetails): Promise<AdminAccountDetails> => {
    const { data: { user }, error } = await supabase.auth.updateUser({
      email: details.email,
      data: {
        full_name: details.fullName,
        avatar_url: details.avatarUrl,
      },
    });
    if (error) throw error;

    return {
      fullName: user?.user_metadata?.full_name || details.fullName,
      email: user?.email || details.email,
      avatarUrl: user?.user_metadata?.avatar_url || details.avatarUrl,
    };
  },

  /** Changes the password only after confirming the current one, so an unattended session cannot change it. */
  updatePassword: async (currentPassword?: string, newPassword?: string): Promise<{ success: boolean; message: string }> => {
    if (!newPassword || newPassword.length < 8) {
      return { success: false, message: 'Password must be at least 8 characters long.' };
    }
    if (!currentPassword) {
      return { success: false, message: 'Enter your current password.' };
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user?.email) {
      return { success: false, message: 'You are not signed in.' };
    }

    const { error: checkError } = await supabase.auth.signInWithPassword({ email: user.email, password: currentPassword });
    if (checkError) {
      return { success: false, message: 'Current password is incorrect.' };
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
    return { success: true, message: 'Password changed successfully.' };
  },

  /** Upload Logo or Profile Picture */
  uploadLogoOrAvatar: async (file: File, bucketName: 'settings' | 'vehicles' = 'settings'): Promise<string> => {
    const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
    if (file.size > MAX_SIZE_BYTES) {
      throw new Error('File size exceeds the 5MB limit.');
    }

    const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!ALLOWED_TYPES.includes(file.type)) {
      throw new Error('Invalid file format. Supported formats: PNG, JPEG, WEBP.');
    }

    const fileExt = file.name.split('.').pop();
    const filePath = `${crypto.randomUUID()}.${fileExt}`;

    const { error: uploadErr } = await supabase.storage.from(bucketName).upload(filePath, file);
    if (uploadErr) throw uploadErr;

    const { data } = supabase.storage.from(bucketName).getPublicUrl(filePath);
    if (!data?.publicUrl) {
      throw new Error('Failed to retrieve file public URL.');
    }
    return data.publicUrl;
  },
};
