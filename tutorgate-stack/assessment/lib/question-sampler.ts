import { supabaseServer } from "@/tutorgate-stack/auth/lib/supabase";

// Samples ONLY approved question-bank items. No AI is ever called during a test
// (saved memory b69c1e). Questions are pre-generated, human-approved and original.
//
// For a small bank we fetch the approved pool for the grade/subject/indicators
// and shuffle in code with a seeded RNG (reproducible per attempt). For a large
// bank, replace this with a Postgres `tablesample` / `order by random() limit`
// RPC — the contract here stays the same.

export interface ServedQuestion {
  id: string;
  order: number;
  question_type: string;
  prompt: string;
  options: unknown;
  indicator_id: string | null;
  marks: number;
}

export async function sampleQuestions(opts: {
  countryId: string;
  gradeId: string;
  subjectId: string;
  indicatorIds: string[];
  count: number;
  difficulty?: number;
  seed: number;
}): Promise<ServedQuestion[]> {
  const sb = supabaseServer();
  let q = sb.from("question_bank_items")
    .select("id, question_type, prompt, options, indicator_id, marks")
    .eq("country_id", opts.countryId)
    .eq("grade_id", opts.gradeId)
    .eq("subject_id", opts.subjectId)
    .eq("review_status", "approved");
  if (opts.difficulty) q = q.eq("difficulty", opts.difficulty);
  if (opts.indicatorIds.length) q = q.in("indicator_id", opts.indicatorIds);

  const { data, error } = await q.limit(500);
  if (error) throw new Error(`sample failed: ${error.message}`);

  const shuffled = seededShuffle(data ?? [], opts.seed).slice(0, opts.count);
  return shuffled.map((r, i) => ({
    id: r.id, order: i + 1, question_type: r.question_type, prompt: r.prompt,
    options: r.options, indicator_id: r.indicator_id, marks: r.marks,
  }));
}

// Mulberry32 — tiny deterministic PRNG so a given attempt always draws the same
// question order (useful for audit / re-grading).
function seededShuffle<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  let s = seed >>> 0;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}