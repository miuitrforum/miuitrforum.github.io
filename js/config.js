// Supabase panelinde: Project Settings > API
// Bu iki değer herkese açık olacak şekilde tasarlanmıştır (anon key gizli değildir; güvenliği RLS sağlar).
// Boş bırakılırsa site DEMO modda (tarayıcıda yerel verilerle) çalışır.
export const SUPABASE_URL = 'https://zhqihvzixdkvnhpcfgtb.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpocWlodnppeGRrdm5ocGNmZ3RiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzMzM2NTUsImV4cCI6MjExMTkwOTY1NX0.S3PLlU4h_5QHlBbpe-CmzyqdEnx3ul35QnpCnW5NSLE';

export const SITE = {
  name: 'MIUITR Forum',
  tagline: 'Xiaomi • HyperOS • Custom ROM topluluğu',
  pageSize: 20,
  prefixes: ['ROM', 'Global', 'Çin', 'Beta', 'Rehber', 'Soru', 'Çözüldü', 'Uygulama', 'Tema', 'Modül', 'Haber', 'Sohbet'],
};
