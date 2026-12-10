import { NextResponse } from "next/server";
import { supabaseServer } from "@/tutorgate-stack/auth/lib/supabase";
import { getSession } from "@/tutorgate-stack/auth/lib/session";
import { sendPhoneOtp, verifyPhoneOtp } from "@/tutorgate-stack/auth/lib/verification";

// POST /api/verification/send-phone  { phone }   — body controls send vs verify
// POST /api/verification/verify-phone { phone, code }
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json() as { phone?: string; code?: string };
  if (!body.phone) return NextResponse.json({ error: "Phone required" }, { status: 400 });

  const sb = supabaseServer();
  if (body.code) {
    const res = await verifyPhoneOtp(session.userId, body.phone, body.code);
    if (!res.ok) return NextResponse.json({ error: res.reason }, { status: 400 });
    return NextResponse.json({ ok: true, message: "Phone verified" });
  }

  // rate limit: max 1 outstanding unused code per phone
  await sb.from("phone_verifications").delete().eq("user_id", session.userId).eq("phone", body.phone).eq("consumed", false);
  await sendPhoneOtp(session.userId, body.phone);
  return NextResponse.json({ ok: true, message: "Code sent" });
}