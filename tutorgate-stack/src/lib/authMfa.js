import { supabase } from '@/supabaseClient';
import { base44 } from '@/api/base44Client';

export async function loginWithMfa(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return { access_token: data.session.access_token };
}
export const loginWithSocial = (provider, returnTo) => base44.auth.loginWithProvider(provider, returnTo);
export const loginWithGoogle = (returnTo) => loginWithSocial('google', returnTo);
export async function continueMfa() {}
