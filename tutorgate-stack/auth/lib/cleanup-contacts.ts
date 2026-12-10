import { supabaseServer } from "./supabase";

// Data-retention policy (saved memory 87589a):
//  - Sign-up / referee emails and phone numbers are used ONLY for verification.
//  - Verification code rows are deleted within 24h of consumption.
//  - The contact itself is removed from the profiles row unless the user has
//    explicitly opted into that channel for notifications (notify_channel).
//  - Shared contacts (messages with contact_flag) are redacted within 24h.
//
// Run this as a scheduled job (Supabase scheduled function / Vercel cron) hourly.
// Before enabling, disclose provider + backup retention to users in the privacy policy.

const RETENTION_HOURS = 24;

export async function cleanupContacts() {
  const sb = supabaseServer();
  const cutoff = new Date(Date.now() - RETENTION_HOURS * 60 * 60 * 1000).toISOString();

  // 1. Delete consumed verification code rows older than 24h.
  await sb.from("phone_verifications").delete().eq("consumed", true).lt("created_at", cutoff);
  await sb.from("school_email_verifications").delete().eq("consumed", true).lt("created_at", cutoff);

  // 2. Redact shared contacts in flagged messages.
  const { data: flagged } = await sb.from("messages").select("id, body, created_at")
    .eq("contact_flag", true).lt("created_at", cutoff);
  for (const m of flagged ?? []) {
    await sb.from("messages").update({ body: redactContact(m.body) }).eq("id", m.id);
  }

  // 3. Clear sign-up contact from profiles unless the user opted into that channel.
  const { data: profiles } = await sb.from("profiles").select("id, phone, email, notify_channel");
  for (const p of profiles ?? []) {
    if (p.notify_channel !== "sms" && p.phone) {
      await sb.from("profiles").update({ phone: null }).eq("id", p.id);
    }
    // email is retained only because Supabase Auth needs it for login; it is
    // never surfaced in-marketplace. Disclose this in the privacy policy.
  }
}

function redactContact(body: string): string {
  // mask phone numbers and emails; keep surrounding text for context
  return body
    .replace(/\b\d[\d\s+()-]{7,}\d\b/g, "[phone removed]")
    .replace(/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, "[email removed]");
}