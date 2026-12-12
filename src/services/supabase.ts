import { createClient } from '@supabase/supabase-js';

const cleanEnv = (val: string): string => {
  return val.replace(/^["']|["']$/g, '').trim();
};

const supabaseUrl = cleanEnv(import.meta.env.VITE_SUPABASE_URL || '');
const supabaseAnonKey = cleanEnv(import.meta.env.VITE_SUPABASE_ANON_KEY || '');

// Determine if Supabase is properly configured
export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseUrl !== 'placeholder' &&
  supabaseUrl !== 'your_supabase_project_url' &&
  supabaseAnonKey &&
  supabaseAnonKey !== 'placeholder' &&
  supabaseAnonKey !== 'your_supabase_anon_key'
);

// "Remember this device" on the login page decides where the session is kept:
// localStorage survives closing the browser, sessionStorage ends with the tab.
const REMEMBER_KEY = 'invpro_remember_device';

export const setRememberDevice = (remember: boolean): void => {
  try {
    localStorage.setItem(REMEMBER_KEY, remember ? 'true' : 'false');
  } catch {
    // Storage unavailable (private mode); the session falls back to the default.
  }
};

const rememberDevice = (): boolean => {
  try {
    return localStorage.getItem(REMEMBER_KEY) !== 'false';
  } catch {
    return true;
  }
};

const sessionStore = {
  getItem: (key: string) => localStorage.getItem(key) ?? sessionStorage.getItem(key),
  setItem: (key: string, value: string) => {
    if (rememberDevice()) {
      localStorage.setItem(key, value);
      sessionStorage.removeItem(key);
    } else {
      sessionStorage.setItem(key, value);
      localStorage.removeItem(key);
    }
  },
  removeItem: (key: string) => {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  }
};

if (!isSupabaseConfigured) {
  console.error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (see .env.example).');
}

export const supabase = createClient(
  supabaseUrl || 'http://localhost:54321',
  supabaseAnonKey || 'missing-anon-key',
  { auth: { storage: sessionStore } }
);
