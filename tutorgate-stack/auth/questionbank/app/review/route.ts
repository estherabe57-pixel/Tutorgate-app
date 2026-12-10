import { NextResponse } from "next/server";
import { supabaseServer } from "@/tutorgate-stack/auth/lib/supabase";
import { requireRole } from "@/tutorgate-stack/auth/lib/session";

// POST /api/questionbank/review
// { questionId, action: 'approved'|'rejected'|'needs_edit', note? }
// Reviewer/admin only. A question only becomes serveable once action='approved'.
export async function POST(request: Request) {
  const session = await requireRole("reviewer", "admin");
  const { questionId, action, note } = await request.json() as { questionId: string; action: "approved" | "rejected" | "needs_edit"; note?: string };
  if (!questionId || !action) return NextResponse.json({ error: "questionId and action required" }, { status: 400 });

  const sb = supabaseServer();
  const { error } = await sb.from("question_bank_items").update({
    review_status: action, reviewer_id: session.userId, reviewed_at: new Date().toISOString(),
  }).eq("id", questionId);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await sb.from("question_reviews").insert({ question_id: questionId, reviewer_id: session.userId, action, note: note ?? null });
  return NextResponse.json({ ok: true, status: action });
}