import { createClientFromRequest, serve } from '../_shared/base44.ts';
import { ID_PREFIXES, generateCandidateId } from '../_shared/publicId.ts';

async function handler(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const { type } = await req.json().catch(() => ({}));
    if (!ID_PREFIXES[type]) return Response.json({ error: 'Invalid id type' }, { status: 400 });

    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = generateCandidateId(type);
      const existing = await base44.asServiceRole.entities.PublicIdRegistry.filter(
        { id_string: candidate },
        { limit: 1 }
      );
      if (existing.items?.length) continue;
      await base44.asServiceRole.entities.PublicIdRegistry.create({
        id_string: candidate,
        id_type: type,
        owner_user_id: user.id,
        status: 'active',
      });
      return Response.json({ id_string: candidate });
    }
    return Response.json({ error: 'Could not generate a unique id' }, { status: 500 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}

serve(handler);
