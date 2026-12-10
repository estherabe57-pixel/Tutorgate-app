import { NextResponse } from "next/server";
import { supabaseServer } from "@/tutorgate-stack/auth/lib/supabase";

// POST /api/auth/logout
// Revokes the session server-side (clears cookies + invalidates refresh token).
export async function POST() {
  const sb = supabaseServer();
  await sb.auth.signOut();
  return NextResponse.json({ ok: true });
}