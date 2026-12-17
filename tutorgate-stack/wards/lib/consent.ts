import { supabaseServer } from "@/tutorgate-stack/auth/lib/supabase";

// First-meeting document check + consent (saved memory 77ce1a):
// every new parent must confirm the document check and consent before the
// first tutor meeting. This logs that confirmation on the ward and stamps a
// timestamp so it is auditable. It does NOT activate any teacher — activation
// is a separate admin flow gated on document approval + verified payment.
export async function logFirstMeetingConsent(parentId: string, wardId: string) {
  const sb = supabaseServer();
  const { data: ward } = await sb.from("wards").select("id, parent_id").eq("id", wardId).single();
  if (!ward || ward.parent_id !== parentId) throw new Response("Forbidden", { status: 403 });
  await sb.from("wards").update({ consent_logged: true, updated_at: new Date().toISOString() }).eq("id", wardId);
  return { ok: true };
}