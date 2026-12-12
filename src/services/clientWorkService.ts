import { supabase } from './supabase';
import type { ClientWork } from '../types';

export const clientWorkService = {
  list: async (clientId?: string): Promise<ClientWork[]> => {
    let query = supabase.from('client_work').select('*');
    if (clientId) {
      query = query.eq('client_id', clientId);
    }
    const { data, error } = await query.order('work_date', { ascending: false });
    if (error) throw error;
    return data || [];
  
  },

  get: async (id: string): Promise<ClientWork | undefined> => {
    const { data, error } = await supabase
      .from('client_work')
      .select('*')
      .eq('id', id)
      .single();
    if (error) throw error;
    return data || undefined;
  
  },

  create: async (payload: Omit<ClientWork, 'id' | 'created_at' | 'updated_at'>): Promise<ClientWork> => {
    const { data, error } = await supabase
      .from('client_work')
      .insert([payload])
      .select()
      .single();
    if (error) throw error;
    return data;
  
  },

  update: async (id: string, payload: Partial<Omit<ClientWork, 'id' | 'client_id' | 'created_at' | 'updated_at'>>): Promise<ClientWork> => {
    const { data, error } = await supabase
      .from('client_work')
      .update({
        ...payload,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data;
  
  },

  delete: async (id: string): Promise<boolean> => {
    const { error } = await supabase
      .from('client_work')
      .delete()
      .eq('id', id);
    if (error) throw error;
    return true;
  
  }
};
