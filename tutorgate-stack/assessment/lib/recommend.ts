import { supabaseServer } from "@/tutorgate-stack/auth/lib/supabase";

// Mastery banding per indicator (red / amber / green) + tutor matching by
// subject and grade. Only active, verified teachers are recommended.

export type Mastery = "red" | "amber" | "green";

export interface IndicatorMastery {
  indicator_id: string;
  total: number;
  correct: number;
  mastery: Mastery;
}

export function band(correct: number, total: number): Mastery {
  if (!total) return "red";
  const r = correct / total;
  if (r >= 0.8) return "green";
  if (r >= 0.5) return "amber";
  return "red";
}

export async function buildRecommendations(
  attemptId: string,
  subjectId: string,
  gradeCode: string,
): Promise<{ mastery: IndicatorMastery[]; tutorIds: string[] }> {
  const sb = supabaseServer();

  const { data: answers } = await sb.from("attempt_answers")
    .select("question_id, is_correct")
    .eq("attempt_id", attemptId);
  if (!answers) return { mastery: [], tutorIds: [] };

  // group by indicator via the question_bank_items join
  const qIds = answers.map((a) => a.question_id);
  const { data: qs } = await sb.from("question_bank_items")
    .select("id, indicator_id").in("id", qIds);
  const indOf = new Map((qs ?? []).map((q) => [q.id, q.indicator_id]));

  const buckets = new Map<string, { total: number; correct: number }>();
  for (const a of answers) {
    const ind = indOf.get(a.question_id) ?? "unknown";
    const b = buckets.get(ind) ?? { total: 0, correct: 0 };
    b.total++;
    if (a.is_correct === true) b.correct++;
    buckets.set(ind, b);
  }
  const mastery: IndicatorMastery[] = [...buckets.entries()].map(([indicator_id, b]) => ({
    indicator_id, total: b.total, correct: b.correct, mastery: band(b.correct, b.total),
  }));

  // match active teachers offering this subject at this grade
  const { data: matches } = await sb.from("teacher_subjects")
    .select("teacher_id")
    .eq("subject_id", subjectId)
    .contains("grade_codes", [gradeCode]);
  const teacherIds: string[] = [];
  for (const m of matches ?? []) {
    const { data: tp } = await sb.from("teacher_profiles")
      .select("id, status").eq("id", m.teacher_id).eq("status", "active").single();
    if (tp) teacherIds.push(tp.id);
  }

  return { mastery, tutorIds: teacherIds.slice(0, 5) };
}