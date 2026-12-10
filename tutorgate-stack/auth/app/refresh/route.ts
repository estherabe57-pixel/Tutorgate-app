import { NextResponse } from "next/server";
import { supabaseServer } from "@/tutorgate-stack/auth/lib/supabase";

// POST /api/auth/refresh
// The Supabase SSR client silently refreshes the access token (15-min) using
// the 7-day refresh token on every request; this endpoint forces a refresh on
// demand (e.g. after a role change) and revokes the old refresh token.
export async function POST() {
  const sb = supabaseServer();
  const { data, error } = await sb.auth.refreshSession();
  if (error) return NextResponse.json({ error: error.message }, { status: 401 });
  return NextResponse.json({ ok: true, userId: data.session?.user.id });
}