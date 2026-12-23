import { createClientFromRequest, serve } from '../_shared/base44.ts';
import { normalizeGhanaPhone } from '../_shared/phone.ts';

async function handler(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { phone, code } = await req.json().catch(() => ({}));
    const normalized = normalizeGhanaPhone(phone);
    if (!normalized || !code) return Response.json({ error: 'Phone and code are required.' }, { status: 400 });

    const page = await base44.asServiceRole.entities.OtpCode.filter(
      { phone: normalized, consumed: false },
      { sort: '-created_date', limit: 1 }
    );
    const record = page.items?.[0];
    if (!record) return Response.json({ error: 'No code found. Request a new one.' }, { status: 404 });
    if (new Date(record.expires_at).getTime() < Date.now()) {
      return Response.json({ error: 'This code has expired. Request a new one.' }, { status: 410 });
    }
    if ((record.attempts || 0) >= 5) {
      return Response.json({ error: 'Too many attempts. Request a new code.' }, { status: 429 });
    }
    if (String(record.code) !== String(code)) {
      await base44.asServiceRole.entities.OtpCode.update(record.id, { attempts: (record.attempts || 0) + 1 });
      return Response.json({ error: 'Wrong code. Try again.' }, { status: 400 });
    }
    await base44.asServiceRole.entities.OtpCode.update(record.id, { consumed: true });
    return Response.json({ verified: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}

serve(handler);
