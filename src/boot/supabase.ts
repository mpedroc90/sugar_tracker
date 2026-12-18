import { defineBoot } from '#q-app';
import { supabase } from '@/lib/supabase';

// Importing the client here makes sure missing env vars fail at startup.
export default defineBoot(() => {
  void supabase;
});
