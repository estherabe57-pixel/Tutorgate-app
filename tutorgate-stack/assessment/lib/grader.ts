import { supabaseServer } from "@/tutorgate-stack/auth/lib/supabase";

// Auto-grader for objective question types. Essay / short_answer return
// is_correct = null and are flagged for human (admin) grading — never AI.

export interface GradeResult {
  is_correct: boolean | null;
  needsHumanGrading: boolean;
}

export async function grade(questionId: string, selected: unknown): Promise<GradeResult> {
  const sb = supabaseServer();
  const { data: q } = await sb.from("question_bank_items")
    .select("question_type, answer_key")
    .eq("id", questionId).single();
  if (!q) return { is_correct: null, needsHumanGrading: true };

  const key = q.answer_key as Record<string, unknown> | unknown[] | string | number | boolean;
  switch (q.question_type) {
    case "mcq":
      return { is_correct: Number(selected) === Number((key as { index: number }).index ?? key), needsHumanGrading: false };
    case "true_false":
      return { is_correct: Boolean(selected) === Boolean(key), needsHumanGrading: false };
    case "numeric": {
      const tol = (key as { tolerance?: number }).tolerance ?? 0.001;
      return { is_correct: Math.abs(Number(selected) - Number((key as { value: number }).value)) <= tol, needsHumanGrading: false };
    }
    case "fill_blank":
      return { is_correct: norm(String(selected)) === norm(String(key)), needsHumanGrading: false };
    case "short_answer":
    case "essay":
      return { is_correct: null, needsHumanGrading: true };
    default:
      return { is_correct: null, needsHumanGrading: true };
  }
}

function norm(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}