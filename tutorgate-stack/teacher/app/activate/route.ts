import { NextResponse } from "next/server";
import { requireRole } from "@/tutorgate-stack/auth/lib/session";
import { activate, FeeType } from "@/tutorgate-stack/teacher/lib/activation";

// POST /api/teacher/activate  { teacherId, feeType, paymentReference }
// Admin activates a teacher AFTER Stage 1 docs are approved and the annual-fee
// payment has been verified server-side (Paystack webhook → payments row).
export async function POST(request: Request) {
  const session = await requireRole("admin");
  const { teacherId, feeType, paymentReference } = await request.json() as {
    teacherId: string; feeType: FeeType; paymentReference: string;
  };
  if (!teacherId || !feeType || !paymentReference)
    return NextResponse.json({ error: "teacherId, feeType and paymentReference required" }, { status: 400 });

  try {
    const res = await activate(teacherId, feeType, paymentReference, session.userId);
    return NextResponse.json(res);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}