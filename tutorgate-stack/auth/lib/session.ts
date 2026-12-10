import { supabaseServer } from "./supabase";
import type { UserRole } from "./roles";

export interface AppSession {
  userId: string;
  email: string;
  role: UserRole;
}

// Supabase Auth owns the JWT (15-min access / 7-day refresh, httpOnly secure
// cookies, automatic rotation + revocation on sign-out). We only read the
// session here and attach the app role from the profiles table.
export async function getSession(): Promise<AppSession | null> {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const { data: profile } = await sb.from("profiles").select("role").eq("id", user.id).single();
  return {
    userId: user.id,
    email: user.email ?? "",
    role: (profile?.role as UserRole) ?? "parent",
  };
}

export async function requireRole(...allowed: UserRole[]): Promise<AppSession> {
  const session = await getSession();
  if (!session) throw new Response("Unauthorized", { status: 401 });
  if (!allowed.includes(session.role)) throw new Response("Forbidden", { status: 403 });
  return session;
}