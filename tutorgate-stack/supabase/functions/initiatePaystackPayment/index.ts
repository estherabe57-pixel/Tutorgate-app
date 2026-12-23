import { createClientFromRequest, serve } from '../_shared/base44.ts';
import { secrets } from '../_shared/base44.ts';
import { tutorPlanForTrack, examAmountPesewas } from '../_shared/paystackPricing.ts';

async function handler(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { plan_type, callback_url, subscription_id } = body;
    if (!plan_type) return Response.json({ error: 'plan_type is required' }, { status: 400 });
    if (!callback_url) return Response.json({ error: 'callback_url is required' }, { status: 400 });

    let amount; // pesewas
    let label;
    const metadata = { user_id: user.id, plan_type };

    if (plan_type === 'tutor') {
      const page = await base44.entities.TutorProfile.filter({ created_by_id: user.id }, { limit: 1 });
      const tutor = page.items?.[0];
      if (!tutor) return Response.json({ error: 'You do not have a tutor profile to subscribe.' }, { status: 400 });
      const plan = tutorPlanForTrack(tutor.track);
      amount = plan.amount;
      label = plan.label;
      metadata.track = tutor.track;
      metadata.tutor_profile_id = tutor.id;
    } else if (plan_type === 'exam') {
      if (!subscription_id) return Response.json({ error: 'subscription_id is required for exam plans' }, { status: 400 });
      const sub = await base44.entities.ExamSubscription.get(subscription_id).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!sub) return Response.json({ error: 'Exam plan not found' }, { status: 404 });
      if (sub.owner_user_id !== user.id) return Response.json({ error: 'This exam plan belongs to another account.' }, { status: 403 });
      const count = (sub.subjects || []).length;
      if (count < 2) return Response.json({ error: 'Pick at least 2 subjects for a paid plan.' }, { status: 400 });
      amount = examAmountPesewas(count);
      label = `Test My Ward — ${count} subject${count === 1 ? '' : 's'} (annual)`;
      metadata.subscription_id = sub.id;
      metadata.subject_count = count;
    } else {
      return Response.json({ error: 'Unknown plan_type' }, { status: 400 });
    }

    const reference = `TG-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`.toUpperCase();
    const key = secrets.get('PAYSTACK_SECRET_KEY');
    if (!key) return Response.json({ error: 'Paystack is not configured.' }, { status: 500 });

    const res = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        email: user.email,
        amount,
        currency: 'GHS',
        reference,
        callback_url,
        metadata,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!data.status || !data.data?.authorization_url) {
      return Response.json({ error: data.message || 'Paystack could not start the payment' }, { status: 502 });
    }
    return Response.json({ authorization_url: data.data.authorization_url, reference, amount, label });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}

serve(handler);
