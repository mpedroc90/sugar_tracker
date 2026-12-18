import { readonly, ref } from 'vue';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

const session = ref<Session | null>(null);
const ready = ref(false);

void supabase.auth.getSession().then(({ data }) => {
  session.value = data.session;
  ready.value = true;
});

supabase.auth.onAuthStateChange((_event, next) => {
  session.value = next;
});

export function useAuth() {
  return {
    session: readonly(session),
    ready: readonly(ready),
    signIn: (email: string, password: string) =>
      supabase.auth.signInWithPassword({ email, password }),
    signUp: (email: string, password: string) =>
      supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin + window.location.pathname },
      }),
    signOut: () => supabase.auth.signOut(),
  };
}
