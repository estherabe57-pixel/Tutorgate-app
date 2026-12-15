import { supabaseServer } from "@/tutorgate-stack/auth/lib/supabase";

// Teacher activation (saved memory 77ce1a):
//  A teacher is activated ONLY after BOTH
//    (1) Stage 1 document approval (admin), AND
//    (2) a server-verified annual-fee payment.
//  Payment NEVER replaces verification — both must be true.
//  Annual fees (admin-approved type): GHC 20 licensed, GHC 40 specialist,
//  or both (60). Early renewal ADDS 12 months to the current expiry rather
//  than resetting the clock.

export type FeeType = "licensed" | "specialist" | "both";

export const FEE_AMOUNTS: Record<FeeType, number> = { licensed: 20, specialist: 40, both: 60 };

export async function stage1Approve(teacherId: string, adminId: string) {
  const sb = supabaseServer();
  const { error } = await sb.from("teacher_profiles").update({
    stage1_doc_approved: true,
    stage1_approved_at: new Date().toISOString(),
    stage1_approved_by: adminId,
  }).eq("user_id", teacherId);
  if (error) throw new Error(error.message);
}

export async function activate(teacherId: string, feeType: FeeType, paymentReference: string, adminId: string) {
  const sb = supabaseServer();

  // (1) Stage 1 document approval must already be recorded
  const { data: tp } = await sb.from("teacher_profiles")
    .select("stage1_doc_approved, subscription_ends_date").eq("user_id", teacherId).single();
  if (!tp?.stage1_doc_approved) throw new Error("Stage 1 documents not approved");

  // (2) Server-verified payment: the payment row must exist, be 'paid', and
  //     match the fee amount for the chosen type. Payment alone is NOT enough.
  const amount = FEE_AMOUNTS[feeType];
  const { data: payment } = await sb.from("payments")
    .select("id, status, amount, currency")
    .eq("reference", paymentReference)
    .eq("status", "paid").single();
  if (!payment) throw new Error("Payment not verified");
  if (Number(payment.amount) !== amount) throw new Error("Payment amount mismatch");

  // Early renewal: add 12 months to the existing expiry when it is still in
  // the future; otherwise start a fresh 12 months from today.
  const today = new Date();
  const base = tp.subscription_ends_date && new Date(tp.subscription_ends_date) > today
    ? new Date(tp.subscription_ends_date)
    : today;
  const newExpiry = new Date(base); newExpiry.setFullYear(newExpiry.getFullYear() + 1);

  const { error } = await sb.from("teacher_profiles").update({
    status: "active",
    annual_fee_type: feeType,
    annual_fee_amount: amount,
    subscription_ends_date: newExpiry.toISOString().slice(0, 10),
    activated_at: new Date().toISOString(),
  }).eq("user_id", teacherId);
  if (error) throw new Error(error.message);

  return { ok: true, expires: newExpiry.toISOString().slice(0, 10) };
}