import { createClientFromRequest, serve } from '../_shared/base44.ts';
import { secrets } from '../_shared/base44.ts';
import { normalizeGhanaPhone } from '../_shared/phone.ts';

async function handler(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { phone } = await req.json().catch(() => ({}));
    const normalized = normalizeGhanaPhone(phone);
    if (!normalized) return Response.json({ error: 'Enter a valid Ghana phone number.' }, { status: 400 });

    const since = new Date(Date.now() - 60000).toISOString();
    const recent = await base44.asServiceRole.entities.OtpCode.filter(
      { phone: normalized, created_date: { $gte: since } },
      { sort: '-created_date', limit: 1 }
    );
    if (recent.items && recent.items.length) {
      return Response.json({ error: 'A code was just sent. Wait a minute and try again.' }, { status: 429 });
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const expires_at = new Date(Date.now() + 5 * 60000).toISOString();
    await base44.asServiceRole.entities.OtpCode.create({
      phone: normalized,
      code,
      expires_at,
      consumed: false,
      attempts: 0,
    });

    const key = secrets.get('SMS_API_KEY');
    if (!key) return Response.json({ error: 'SMS is not configured yet.' }, { status: 500 });
    const sender = secrets.get('SMS_SENDER_ID') || 'TUTORGATE';
    const message = `Your TutorGate verification code is ${code}. It expires in 5 minutes.`;

    const res = await fetch('https://sms.arkesel.com/api/v2/sms/send', {
      method: 'POST',
      headers: { 'api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ sender, message, recipients: [normalized] }),
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => ({}));
    if (!data || data.status !== 'success') {
      return Response.json({ error: data?.message || 'Could not send the SMS code.' }, { status: 502 });
    }
    return Response.json({ sent: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}

serve(handler);
