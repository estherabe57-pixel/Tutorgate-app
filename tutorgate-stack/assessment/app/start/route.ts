import { NextResponse } from "next/server";
import { supabaseServer } from "@/tutorgate-stack/auth/lib/supabase";
import { getSession } from "@/tutorgate-stack/auth/lib/session";
import { sampleQuestions } from "@/tutorgate-stack/assessment/lib/question-sampler";

// POST /api/assessment/start
// { wardId, subjectId, testType, indicatorIds?, count, difficulty? }
// Creates a test_session + test_attempt, samples approved questions, and
// returns them WITHOUT answer keys. Answer keys never leave the server.
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role !== "parent") return NextResponse.json({ error: "Parents only" }, { status: 403 });

  const body = await request.json() as {
    wardId: string; subjectId: string; testType: string;
    indicatorIds?: string[]; count?: number; difficulty?: number;
  };

  const sb = supabaseServer();
  const { data: ward } = await sb.from("wards")
    .select("id, grade_id, country_id, curriculum_id, parent_id")
    .eq("id", body.wardId).single();
  if (!ward || ward.parent_id !== session.userId)
    return NextResponse.json({ error: "Ward not found" }, { status: 404 });

  const count = body.count ?? 20;
  const seed = Date.now();

  const { data: sess } = await sb.from("test_sessions").insert({
    ward_id: ward.id, test_type: body.testType, subject_id: body.subjectId,
    grade_id: ward.grade_id, curriculum_id: ward.curriculum_id, country_id: ward.country_id,
    indicator_ids: body.indicatorIds ?? [], difficulty: body.difficulty ?? 3,
    duration_minutes: Math.max(10, count), status: "in_progress", randomized: true,
  }).select("id").single();

  const { data: attempt } = await sb.from("test_attempts").insert({
    session_id: sess.id, ward_id: ward.id, status: "in_progress", started_at: new Date().toISOString(),
  }).select("id").single();

  const served = await sampleQuestions({
    countryId: ward.country_id, gradeId: ward.grade_id, subjectId: body.subjectId,
    indicatorIds: body.indicatorIds ?? [], count, difficulty: body.difficulty, seed,
  });

  // pre-create answer rows (selected null) so the set is fixed and auditable
  await sb.from("attempt_answers").insert(
    served.map((q) => ({ attempt_id: attempt.id, question_id: q.id })),
  );

  return NextResponse.json({ attemptId: attempt.id, questions: served });
}