import { createClientFromRequest, serve } from '../_shared/base44.ts';

async function handler(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const subscriptionId = String(body.subscription_id || '').trim();
    const subject = String(body.subject || '').trim();
    const difficulty = ['medium', 'standard', 'higher'].includes(body.difficulty) ? body.difficulty : 'standard';
    const duration = Math.min(120, Math.max(15, Number(body.duration_minutes) || 40));
    if (!subscriptionId || !subject || !body.scheduled_at) {
      return Response.json({ error: 'subscription_id, subject and scheduled_at are required' }, { status: 400 });
    }
    const ts = new Date(body.scheduled_at).getTime();
    if (isNaN(ts)) return Response.json({ error: 'Invalid scheduled_at' }, { status: 400 });
    if (ts < Date.now() - 60000) return Response.json({ error: 'Pick a future date and time' }, { status: 400 });

    const sub = await base44.entities.ExamSubscription.get(subscriptionId).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!sub) return Response.json({ error: 'Subscription not found' }, { status: 404 });
    if (sub.owner_user_id !== user.id) return Response.json({ error: 'Not your subscription' }, { status: 403 });
    if (sub.status !== 'active') return Response.json({ error: 'This exam plan is not active' }, { status: 400 });
    if (!Array.isArray(sub.subjects) || !sub.subjects.includes(subject)) {
      return Response.json({ error: 'That subject is not part of this plan' }, { status: 400 });
    }

    const ward = sub.ward_name || 'Ward';
    const start = ts;
    const end = ts + duration * 60000;
    const existing = await base44.entities.ExamBooking.filter(
      { created_by_id: user.id, ward_name: ward, status: { $in: ['scheduled', 'started'] } },
      { limit: 50 }
    );
    const clash = (existing.items || []).find((b) => {
      const es = new Date(b.scheduled_at).getTime();
      const ee = es + (b.duration_minutes || 40) * 60000;
      return start < ee && es < end;
    });
    if (clash) {
      return Response.json(
        { error: `Clash: ${ward} already has ${clash.subject_name || clash.subject} at ${new Date(clash.scheduled_at).toLocaleString()}` },
        { status: 409 }
      );
    }

    const booking = await base44.entities.ExamBooking.create({
      owner_user_id: user.id,
      subscription_id: subscriptionId,
      ward_name: ward,
      level: sub.level,
      subject,
      subject_name: subject.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      exam_type: sub.exam_type,
      difficulty,
      scheduled_at: new Date(ts).toISOString(),
      duration_minutes: duration,
      guardian_email: sub.guardian_email,
      guardian_phone: sub.guardian_phone,
      status: 'scheduled',
      reminder_sent: false,
    });

    return Response.json({ booking });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}

serve(handler);
