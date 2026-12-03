// Yapılandırmaya göre veri katmanını seçer
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const useSupabase = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
const mod = useSupabase ? await import('./api-supabase.js') : await import('./api-demo.js');

export const api = mod.api;
