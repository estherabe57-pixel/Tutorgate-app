import { NextResponse } from "next/server";
import { supabaseServer } from "@/tutorgate-stack/auth/lib/supabase";
import { getSession } from "@/tutorgate-stack/auth/lib/session";
import { logFirstMeetingConsent } from "@/tutorgate-stack/wards/lib/consent";

// POST /api/wards   { nickname, gradeId? }
// GET  /api/wards
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role !== "parent") return NextResponse.json({ error: "Parents only" }, { status: 403 });

  const { nickname, gradeId } = await request.json() as { nickname: string; gradeId?: string };
  if (!nickname?.trim()) return NextResponse.json({ error: "Nickname required" }, { status: 400 });

  const sb = supabaseServer();
  const { data: profile } = await sb.from("profiles").select("country_id, curriculum_id").eq("id", session.userId).single();

  // Wards hold minimal data only: a nickname + grade. No photos, no full names,
  // no public profile (privacy / COPPA posture).
  const { data, error } = await sb.from("wards").insert({
    parent_id: session.userId, nickname: nickname.trim(), grade_id: gradeId ?? null,
    country_id: profile?.country_id ?? null, curriculum_id: profile?.curriculum_id ?? null,
  }).select("id, nickname, grade_id").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  return NextResponse.json(data);
}

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const sb = supabaseServer();
  const { data } = await sb.from("wards")
    .select("id, nickname, grade_id, consent_logged")
    .eq("parent_id", session.userId);
  return NextResponse.json({ wards: data ?? [] });
}