import { NextResponse } from "next/server";
import { supabaseServer } from "@/tutorgate-stack/auth/lib/supabase";
import { getSession } from "@/tutorgate-stack/auth/lib/session";
import { grade } from "@/tutorgate-stack/assessment/lib/grader";
import { buildRecommendations } from "@/tutorgate-stack/assessment/lib/recommend";

// POST /api/assessment/submit
// { attemptId, answers: [{ questionId, selected }] }
// Grades objective items, stores results, writes mastery + tutor matches.
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { attemptId, answers } = await request.json() as {
    attemptId: string;
    answers: { questionId: string; selected: unknown }[];
  };

  const sb = supabaseServer();

  // confirm the attempt belongs to a ward owned by this parent
  const { data: attempt } = await sb.from("test_attempts")
    .select("id, session_id, ward_id, status")
    .eq("id", attemptId).single();
  if (!attempt) return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
  const { data: ward } = await sb.from("wards").select("parent_id, grade_id")
    .eq("id", attempt.ward_id).single();
  if (!ward || ward.parent_id !== session.userId)
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (attempt.status !== "in_progress")
    return NextResponse.json({ error: "Already submitted" }, { status: 409 });

  let correctCount = 0;
  let needsHuman = 0;
  const updates: { id?: string; questionId: string; selected: unknown; is_correct: boolean | null; time_spent_sec?: number }[] = [];

  // fetch the pre-created attempt_answer rows for this attempt+question
  const { data: rows } = await sb.from("attempt_answers")
    .select("id, question_id").eq("attempt_id", attemptId);
  const rowOf = new Map((rows ?? []).map((r) => [r.question_id, r.id]));

  for (const a of answers) {
    const g = await grade(a.questionId, a.selected);
    if (g.is_correct === true) correctCount++;
    if (g.needsHumanGrading) needsHuman++;
    const id = rowOf.get(a.questionId);
    if (id) updates.push({ id, questionId: a.questionId, selected: a.selected, is_correct: g.is_correct });
  }

  // bulk-update the answer rows
  await sb.from("attempt_answers").upsert(
    updates.map((u) => ({ id: u.id, attempt_id: attemptId, question_id: u.questionId, selected: u.selected, is_correct: u.is_correct })),
    { onConflict: "id,created_at" },
  );

  const total = answers.length;
  const score = total ? Math.round((correctCount / total) * 100) : 0;

  // mastery + tutor matches
  const { data: sess } = await sb.from("test_sessions").select("subject_id, grade_id").eq("id", attempt.session_id).single();
  const gradeRow = await sb.from("grade_levels").select("code").eq("id", ward.grade_id).single();
  const rec = await buildRecommendations(attemptId, sess?.subject_id, gradeRow?.data?.code ?? "");

  const masterySummary: Record<string, "red" | "amber" | "green"> = {};
  for (const m of rec.mastery) masterySummary[m.indicator_id] = m.mastery;

  await sb.from("test_attempts").update({
    submitted_at: new Date().toISOString(), status: "submitted", score, mastery_summary: masterySummary,
  }).eq("id", attemptId);
  await sb.from("test_sessions").update({ submitted_at: new Date().toISOString(), status: "submitted" }).eq("id", attempt.session_id);

  if (rec.mastery.length) {
    await sb.from("test_recommendations").insert(
      rec.mastery.map((m) => ({ attempt_id: attemptId, indicator_id: m.indicator_id, mastery: m.mastery, recommended_tutor_ids: rec.tutorIds })),
    );
  }

  return NextResponse.json({
    score, correct: correctCount, total, needsHumanGrading: needsHuman, mastery: rec.mastery, recommendedTutors: rec.tutorIds,
  });
}