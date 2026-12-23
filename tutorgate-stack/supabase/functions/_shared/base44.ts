// Gives the old function code the same calls, backed by Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
const env = (k: string) => Deno.env.get(k)!;
export const secrets = { get: (k: string) => Deno.env.get(k) };
const TABLES: Record<string, string> = {
  CurriculumNode: 'curriculum_nodes', ExamAnswerKey: 'exam_answer_keys', ExamBooking: 'exam_bookings',
  ExamPaper: 'exam_papers', ExamQuestion: 'exam_questions', ExamSubscription: 'exam_subscriptions',
  OtpCode: 'otp_codes', PublicIdRegistry: 'public_id_registry', TutorProfile: 'tutor_profiles',
};
const col = (k: string) => (k === 'created_date' ? 'created_at' : k === 'order' ? 'question_order' : k);
const OPS: any = { $in: 'in', $gte: 'gte', $lte: 'lte' };
const fail = (e: any) => { if (e) throw new Error(e.message); };
const toRow = (o: any) => Object.fromEntries(Object.entries(o).map(([k, v]) => [col(k), v]));
function where(q: any, query: any) {
  for (const [k, v] of Object.entries<any>(query)) {
    if (v && typeof v === 'object') for (const [op, x] of Object.entries(v)) q = q[OPS[op]](col(k), x);
    else q = q.eq(col(k), v);
  }
  return q;
}
const entities = (db: any) => new Proxy({}, { get: (_, name: string) => {
  const t = () => db.from(TABLES[name]);
  return {
    async filter(query: any, { sort, limit = 50 }: any = {}) {
      let q = where(t().select('*'), query).limit(limit);
      if (sort) q = q.order(col(sort.replace(/^-/, '')), { ascending: !sort.startsWith('-') });
      const { data, error } = await q; fail(error);
      return { items: data };
    },
    async get(id: string) {
      const { data, error } = await t().select('*').eq('id', id).maybeSingle(); fail(error);
      if (!data) throw Object.assign(new Error('Not found'), { status: 404 });
      return data;
    },
    async create(row: any) { const { data, error } = await t().insert(toRow(row)).select().single(); fail(error); return data; },
    async update(id: string, row: any) { const { data, error } = await t().update(toRow(row)).eq('id', id).select().single(); fail(error); return data; },
    async bulkCreate(rows: any[]) { fail((await t().insert(rows.map(toRow))).error); },
  };
} }) as any;

async function InvokeLLM({ prompt, response_json_schema, add_context_from_internet }: any) {
  const tools: any[] = [{ name: 'answer', description: 'Return the result', input_schema: response_json_schema }];
  if (add_context_from_internet) tools.push({ type: 'web_search_20250305', name: 'web_search', max_uses: 3 });
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': env('ANTHROPIC_API_KEY'), 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: secrets.get('ANTHROPIC_MODEL') || 'claude-sonnet-5-5', max_tokens: 12000, tools,
      tool_choice: add_context_from_internet ? { type: 'auto' } : { type: 'tool', name: 'answer' },
      messages: [{ role: 'user', content: `${prompt}\nReturn the result with the answer tool.` }],
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || 'AI request failed');
  return data.content.find((c: any) => c.type === 'tool_use' && c.name === 'answer')?.input;
}
async function SendEmail({ to, subject, body, text }: any) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env('EMAIL_FROM'), to, subject, text: text || body }),
  });
  if (!res.ok) throw new Error('Email failed');
}

export function createClientFromRequest(req: Request) {
  const token = (req.headers.get('Authorization') || '').replace('Bearer ', '');
  const user = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: `Bearer ${token}` } } });
  const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'));
  return {
    auth: { async me() {
      const { data } = await user.auth.getUser(token);
      if (!data.user) throw Object.assign(new Error('Unauthorized'), { status: 401 });
      return data.user;
    } },
    entities: entities(user),
    asServiceRole: { entities: entities(admin), integrations: { Core: { InvokeLLM, SendEmail } } },
  };
}

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret' };
export const serve = (handler: (r: Request) => Promise<Response>) => Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const res = await handler(req);
  for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
  return res;
});
