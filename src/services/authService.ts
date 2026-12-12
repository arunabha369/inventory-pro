import { supabase, isSupabaseConfigured, setRememberDevice } from './supabase';
import type { LoginInput } from '../validation';
import type { UserSession, LoginSession, AdminProfileDetails } from '../types';

type AuthListener = (session: UserSession | null) => void;

const LOGIN_HISTORY_KEY = 'invpro_login_history';

const toUserSession = (user: { id: string; email?: string } | null | undefined): UserSession | null =>
  user ? { user: { id: user.id, email: user.email || '' } } : null;

export const authService = {
  login: async (input: LoginInput): Promise<{ error: string | null; session: UserSession | null }> => {
    const { email, password, rememberMe } = input;

    if (!isSupabaseConfigured) {
      return { error: 'Supabase connection credentials are not configured in .env file.', session: null };
    }

    setRememberDevice(rememberMe !== false);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        return { error: error.message || 'Invalid Email or Password', session: null };
      }
      if (data.user) {
        authService.recordLoginHistory();
        return { error: null, session: toUserSession(data.user) };
      }
    } catch (err: any) {
      return { error: err?.message || 'Authentication error occurred', session: null };
    }

    return { error: 'Invalid Email or Password', session: null };
  },

  logout: async (): Promise<{ error: string | null }> => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) return { error: error.message };
    } catch (err: any) {
      return { error: err?.message || 'Logout failed' };
    }
    return { error: null };
  },

  /** Sends a password reset link that opens the Reset Password page. */
  sendPasswordReset: async (email: string): Promise<void> => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`
    });
    if (error) throw error;
  },

  /** Resolves once the stored session has been read (and refreshed if it had expired). */
  getSession: async (): Promise<UserSession | null> => {
    const { data } = await supabase.auth.getSession();
    return toUserSession(data.session?.user);
  },

  onAuthStateChange: (callback: AuthListener) => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      callback(toUserSession(session?.user));
    });
    return () => subscription.unsubscribe();
  },

  /** Keeps the last 5 logins on this device. The browser cannot see its own public IP, so none is shown. */
  recordLoginHistory: () => {
    try {
      const stored = localStorage.getItem(LOGIN_HISTORY_KEY);
      const history: LoginSession[] = stored ? JSON.parse(stored) : [];

      const ua = navigator.userAgent;
      let browser = 'Other';
      if (ua.includes('Edg/')) browser = 'Edge';
      else if (ua.includes('Firefox')) browser = 'Firefox';
      else if (ua.includes('Chrome')) browser = 'Chrome';
      else if (ua.includes('Safari')) browser = 'Safari';

      let device = 'Desktop';
      if (/iPad|Tablet/i.test(ua)) device = 'Tablet';
      else if (/Mobi|Android|iPhone/i.test(ua)) device = 'Mobile';

      const entry: LoginSession = {
        id: `sess-${Date.now()}`,
        loginTime: new Date().toISOString(),
        device,
        browser
      };
      localStorage.setItem(LOGIN_HISTORY_KEY, JSON.stringify([entry, ...history].slice(0, 5)));
    } catch {
      // Login history is a convenience; storage may be unavailable.
    }
  },

  getLoginHistory: async (): Promise<LoginSession[]> => {
    try {
      const stored = localStorage.getItem(LOGIN_HISTORY_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  },

  getAdminProfile: async (): Promise<AdminProfileDetails> => {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) throw error;
    if (!user) throw new Error('No authenticated user profile found');

    return {
      fullName: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Administrator',
      email: user.email || '',
      phone: user.phone || '',
      avatarUrl: user.user_metadata?.avatar_url || null,
      role: 'Administrator',
      status: 'Active',
      createdAt: user.created_at || '',
      lastLogin: user.last_sign_in_at || ''
    };
  }
};
