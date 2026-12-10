import { NextResponse } from "next/server";
import { supabaseServer } from "@/tutorgate-stack/auth/lib/supabase";
import { isRole } from "@/tutorgate-stack/auth/lib/roles";

// POST /api/auth/signup
// Body: { email, password, role }
// Supabase Auth creates an unverified user and emails its own 6-digit code.
// We also stamp the chosen role on the profiles row created by the trigger.
export async function POST(request: Request) {
  const { email, password, role } = await request.json() as Record<string, string>;
  if (!email || !password) return NextResponse.json({ error: "Email and password required" }, { status: 400 });
  if (!role || !isRole(role)) return NextResponse.json({ error: "Invalid role" }, { status: 400 });

  const sb = supabaseServer();
  const { data, error } = await sb.auth.signUp({ email, password });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const userId = data.user?.id;
  if (userId) {
    await sb.from("profiles").update({ role }).eq("id", userId);
  }
  return NextResponse.json({ message: "Check your email for the verification code." });
}