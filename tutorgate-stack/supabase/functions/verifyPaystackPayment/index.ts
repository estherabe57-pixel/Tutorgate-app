import { createClientFromRequest, serve } from '../_shared/base44.ts';
import { secrets } from '../_shared/base44.ts';
import { tutorPlanForTrack, examAmountPesewas } from '../_shared/paystackPricing.ts';

function addYears(date, years) {
  const d = new Date(date);
  d.setFullYear(d.getFullYear() + years);
  return d.toISOString().slice(0, 10);
}

async function handler(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { reference } = body;
    if (!reference) return Response.json({ error: 'reference is required' }, { status: 400 });

    const key = secrets.get('PAYSTACK_SECRET_KEY');
    if (!key) return Response.json({ error: 'Paystack is not configured.' }, { status: 500 });

    const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => ({}));
    if (!data.status || data.data?.status !== 'success') {
      return Response.json({ error: 'Payment not successful', status: data.data?.status || 'unknown' }, { status: 402 });
    }

    const meta = data.data.metadata || {};
    if (meta.user_id && meta.user_id !== user.id) {
      return Response.json({ error: 'This payment belongs to a different account.' }, { status: 403 });
    }

    const paidAmount = Number(data.data.amount) || 0;
    if (data.data.currency !== 'GHS') {
      return Response.json({ error: 'Unexpected currency.' }, { status: 400 });
    }
    let expectedAmount;
    if (meta.plan_type === 'tutor') expectedAmount = tutorPlanForTrack(meta.track).amount;
    else if (meta.plan_type === 'exam') expectedAmount = examAmountPesewas(meta.subject_count);
    if (expectedAmount && paidAmount !== expectedAmount) {
      return Response.json({ error: 'Paid amount does not match the expected tier price.' }, { status: 400 });
    }

    const endDate = addYears(new Date(), 1);
    const planType = meta.plan_type;

    if (planType === 'tutor') {
      const tutorId = meta.tutor_profile_id;
      if (!tutorId) return Response.json({ error: 'Missing tutor profile in payment metadata' }, { status: 400 });
      await base44.asServiceRole.entities.TutorProfile.update(tutorId, {
        subscription_status: 'active',
        subscription_ends_date: endDate,
      });
      return Response.json({ activated: true, plan_type: 'tutor', subscription_ends_date: endDate });
    }

    if (planType === 'exam') {
      const subId = meta.subscription_id;
      if (!subId) return Response.json({ error: 'Missing subscription in payment metadata' }, { status: 400 });
      await base44.asServiceRole.entities.ExamSubscription.update(subId, {
        status: 'active',
        expires_date: endDate,
        reference,
      });
      return Response.json({ activated: true, plan_type: 'exam', subscription_id: subId, expires_date: endDate });
    }

    return Response.json({ error: 'Unknown plan type in payment metadata' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}

serve(handler);
