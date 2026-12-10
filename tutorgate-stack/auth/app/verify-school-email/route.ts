import { NextResponse } from "next/server";
import { supabaseServer } from "@/tutorgate-stack/auth/lib/supabase";
import { getSession } from "@/tutorgate-stack/auth/lib/session";
import { sendSchoolEmailOtp, verifySchoolEmailOtp } from "@/tutorgate-stack/auth/lib/verification";

// POST /api/verification/school-email  { email }            -> sends code
// POST /api/verification/school-email  { email, code }      -> verifies
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role !== "teacher") return NextResponse.json({ error: "Only teachers verify school email" }, { status: 403 });

  const body = await request.json() as { email?: string; code?: string };
  if (!body.email) return NextResponse.json({ error: "Email required" }, { status: 400 });

  const sb = supabaseServer();
  if (body.code) {
    const res = await verifySchoolEmailOtp(session.userId, body.email, body.code);
    if (!res.ok) return NextResponse.json({ error: res.reason }, { status: 400 });
    return NextResponse.json({ ok: true, message: "School email verified" });
  }

  await sb.from("school_email_verifications").delete().eq("user_id", session.userId).eq("email", body.email).eq("consumed", false);
  try {
    await sendSchoolEmailOtp(session.userId, body.email);
  } catch (e) {
    const status = e instanceof Response ? e.status : 500;
    return NextResponse.json({ error: (e as Error).message }, { status });
  }
  return NextResponse.json({ ok: true, message: "Code sent" });
}