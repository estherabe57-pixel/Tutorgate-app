import { supabaseServer } from "./supabase";
import { generateOtp, hashOtp, verifyOtp, expiry, OTP_MAX_ATTEMPTS } from "./otp";
import { getSmsProvider, sendEmailOtp } from "./providers";

// ---------------------------------------------------------------
// Phone OTP (verification level: phone)
// ---------------------------------------------------------------
export async function sendPhoneOtp(userId: string, phone: string) {
  const sb = supabaseServer();
  const code = generateOtp();
  const { salt, hash } = hashOtp(code);
  await sb.from("phone_verifications").insert({
    user_id: userId, phone, code_hash: `${salt}:${hash}`, expires_at: expiry(), consumed: false, attempts: 0,
  });
  await getSmsProvider().send(phone, `Your TutorGate code is ${code}. Expires in 10 minutes.`);
}

export async function verifyPhoneOtp(userId: string, phone: string, code: string): Promise<{ ok: boolean; reason?: string }> {
  const sb = supabaseServer();
  const { data: row } = await sb.from("phone_verifications")
    .select("id, code_hash, expires_at, consumed, attempts")
    .eq("user_id", userId).eq("phone", phone).order("created_at", { ascending: false }).limit(1).single();
  if (!row) return { ok: false, reason: "No code sent" };
  if (row.consumed) return { ok: false, reason: "Code already used" };
  if (new Date(row.expires_at) < new Date()) return { ok: false, reason: "Code expired" };
  if (row.attempts >= OTP_MAX_ATTEMPTS) return { ok: false, reason: "Too many attempts" };

  const [salt, hash] = String(row.code_hash).split(":");
  const valid = verifyOtp(code, salt, hash);
  if (!valid) {
    await sb.from("phone_verifications").update({ attempts: row.attempts + 1 }).eq("id", row.id);
    return { ok: false, reason: "Wrong code" };
  }
  await sb.from("phone_verifications").update({ consumed: true }).eq("id", row.id);
  await upsertVerificationBadge(userId, "phone");
  return { ok: true };
}

// ---------------------------------------------------------------
// School email OTP (verification level: school_email)
// Only addresses on an allowlisted institutional domain are accepted.
// ---------------------------------------------------------------
export async function sendSchoolEmailOtp(userId: string, email: string) {
  const sb = supabaseServer();
  const domain = email.split("@")[1]?.toLowerCase();
  if (!domain) throw new Response("Invalid email", { status: 400 });
  const { data: profile } = await sb.from("profiles").select("country_id").eq("id", userId).single();
  const { count } = await sb.from("institutional_domains")
    .select("id", { count: "exact", head: true })
    .eq("country_id", profile?.country_id).eq("domain", domain).eq("is_allowlisted", true);
  if (!count) throw new Response("Domain not allowlisted", { status: 403 });

  const code = generateOtp();
  const { salt, hash } = hashOtp(code);
  await sb.from("school_email_verifications").insert({
    user_id: userId, email, code_hash: `${salt}:${hash}`, expires_at: expiry(), consumed: false, attempts: 0,
  });
  await sendEmailOtp(email, code, "school_email");
}

export async function verifySchoolEmailOtp(userId: string, email: string, code: string): Promise<{ ok: boolean; reason?: string }> {
  const sb = supabaseServer();
  const { data: row } = await sb.from("school_email_verifications")
    .select("id, code_hash, expires_at, consumed, attempts")
    .eq("user_id", userId).eq("email", email).order("created_at", { ascending: false }).limit(1).single();
  if (!row) return { ok: false, reason: "No code sent" };
  if (row.consumed) return { ok: false, reason: "Code already used" };
  if (new Date(row.expires_at) < new Date()) return { ok: false, reason: "Code expired" };
  if (row.attempts >= OTP_MAX_ATTEMPTS) return { ok: false, reason: "Too many attempts" };

  const [salt, hash] = String(row.code_hash).split(":");
  const valid = verifyOtp(code, salt, hash);
  if (!valid) {
    await sb.from("school_email_verifications").update({ attempts: row.attempts + 1 }).eq("id", row.id);
    return { ok: false, reason: "Wrong code" };
  }
  await sb.from("school_email_verifications").update({ consumed: true }).eq("id", row.id);

  // store a masked email + hash for badge display, never the full address
  const masked = maskEmail(email);
  await upsertVerificationBadge(userId, "school_email", masked);
  return { ok: true };
}

function maskEmail(email: string): string {
  const [u, d] = email.split("@");
  return `${u[0]}***@${d}`;
}

async function upsertVerificationBadge(userId: string, level: "phone" | "school_email", maskedEmail?: string) {
  const sb = supabaseServer();
  await sb.from("teacher_verifications").upsert(
    {
      teacher_id: userId, level, verified: true, verified_at: new Date().toISOString(),
      email_masked: maskedEmail ?? null,
    },
    { onConflict: "teacher_id,level" },
  );
  // promote the teacher profile's verified_level (phone < school_email)
  const order: Record<string, number> = { none: 0, phone: 1, school_email: 2 };
  const { data: tv } = await sb.from("teacher_verifications").select("level").eq("teacher_id", userId).eq("verified", true);
  const best = (tv ?? []).map((t) => t.level).sort((a, b) => order[b] - order[a])[0] ?? "none";
  await sb.from("teacher_profiles").update({ verified_level: best }).eq("user_id", userId);
}