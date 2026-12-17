import { NextResponse } from "next/server";
import { supabaseServer } from "@/tutorgate-stack/auth/lib/supabase";
import { requireRole } from "@/tutorgate-stack/auth/lib/session";
import { stage1Approve } from "@/tutorgate-stack/teacher/lib/activation";

// POST /api/teacher/stage1-docs  { teacherId }
// Admin records Stage 1 document approval. This is a prerequisite for
// activation but does NOT activate the teacher on its own.
export async function POST(request: Request) {
  const session = await requireRole("admin");
  const { teacherId } = await request.json() as { teacherId: string };
  if (!teacherId) return NextResponse.json({ error: "teacherId required" }, { status: 400 });

  const sb = supabaseServer();
  const { data: tp } = await sb.from("teacher_profiles").select("user_id").eq("user_id", teacherId).single();
  if (!tp) return NextResponse.json({ error: "Teacher not found" }, { status: 404 });

  await stage1Approve(teacherId, session.userId);
  return NextResponse.json({ ok: true, message: "Stage 1 documents approved. Activation requires verified payment." });
}