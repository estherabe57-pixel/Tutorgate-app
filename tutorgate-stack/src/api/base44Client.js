// Supabase adapter. Keeps the old `base44.*` calls working, so pages need no edits.
import { supabase } from '@/supabaseClient';

// Check these against your SQL migration.
const TABLES = {
  Conversation: 'conversations', CurriculumNode: 'curriculum_nodes', ExamBooking: 'exam_bookings',
  ExamPaper: 'exam_papers', ExamQuestion: 'exam_questions', ExamSubscription: 'exam_subscriptions',
  FamilyProfile: 'family_profiles', GESSubjectMaster: 'ges_subject_masters', Message: 'messages',
  Neighbourhood: 'neighbourhoods', Report: 'reports', Resource: 'resources',
  SchoolProfile: 'school_profiles', TermExamSession: 'term_exam_sessions', TutorProfile: 'tutor_profiles',
};
const CREATED = 'created_at';
const PROFILES = 'profiles';
const BUCKET = 'private-uploads';

const unwrap = ({ data, error }) => { if (error) throw error; return data; };
const out = (r) => r && { ...r, created_date: r[CREATED], order: r.question_order };
const isAdmin = async () => (await supabase.auth.getSession()).data.session?.user.app_metadata?.role === 'admin';
const col = (k) => (k === 'created_date' ? CREATED : k === 'order' ? 'question_order' : k);
const OPS = { $gt: 'gt', $gte: 'gte', $lt: 'lt', $lte: 'lte', $ne: 'neq' };
const clean = (s) => String(s).replace(/[,()"\\%*]/g, ' ');

function where(q, query = {}) {
  for (const [k, v] of Object.entries(query)) {
    if (k === '$or') {
      q = q.or(v.map((c) => {
        const [f, x] = Object.entries(c)[0];
        return x?.$regex !== undefined ? `${col(f)}.ilike.*${clean(x.$regex)}*` : `${col(f)}.eq.${clean(x)}`;
      }).join(','));
    } else if (Array.isArray(v)) q = q.in(col(k), v);
    else if (v === null) q = q.is(col(k), null);
    else if (typeof v === 'object') {
      for (const [op, x] of Object.entries(v)) {
        if (op === '$in') q = q.in(col(k), x);
        else if (op === '$regex') q = q.ilike(col(k), `%${x}%`);
        else if (OPS[op]) q = q[OPS[op]](col(k), x);
      }
    } else q = q.eq(col(k), v);
  }
  return q;
}

function entity(name) {
  const t = () => supabase.from(TABLES[name]);
  return {
    async filter(query, { sort, limit = 50 } = {}) {
      let source = t();
      // Other people's tutor profiles are only visible through the safe public view.
      if (name === 'TutorProfile' && !query?.created_by_id && !(await isAdmin())) {
        source = supabase.from('tutor_public');
        if (query?.$or) query = { ...query, $or: query.$or.filter((c) => !c.display_name) };
      }
      let q = where(source.select('*'), query).limit(limit);
      if (sort) q = q.order(col(sort.replace(/^-/, '')), { ascending: !sort.startsWith('-') });
      return { items: unwrap(await q).map(out) };
    },
    async get(id) {
      const row = unwrap(await t().select('*').eq('id', id).maybeSingle());
      if (row || name !== 'TutorProfile') return out(row);
      return out(unwrap(await supabase.from('tutor_public').select('*').eq('id', id).maybeSingle()));
    },
    create: async (row) => out(unwrap(await t().insert(row).select().single())),
    update: async (id, row) => out(unwrap(await t().update(row).eq('id', id).select().single())),
    async count(query) {
      const { count, error } = await where(t().select('*', { count: 'exact', head: true }), query);
      if (error) throw error;
      return count;
    },
    // Groups in the browser; only as complete as the rows your RLS policies allow.
    async aggregate({ query, groupBy, avg = [] }) {
      const groups = {};
      for (let from = 0; ; from += 1000) {
        const rows = unwrap(await where(t().select('*'), query).order('id').range(from, from + 999));
        for (const r of rows) (groups[r[groupBy]] ||= []).push(r);
        if (rows.length < 1000) break;
      }
      return { rows: Object.values(groups).map((g) => ({
        [groupBy]: g[0][groupBy], count: g.length,
        ...Object.fromEntries(avg.map((f) => [`avg_${f}`, g.reduce((s, r) => s + Number(r[f] || 0), 0) / g.length])),
      })) };
    },
    subscribe(callback) {
      const channel = supabase.channel(`${TABLES[name]}-${crypto.randomUUID()}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: TABLES[name] }, (p) =>
          callback({ type: p.eventType === 'INSERT' ? 'create' : p.eventType.toLowerCase(), data: out(p.new) }))
        .subscribe();
      return () => supabase.removeChannel(channel);
    },
  };
}

const currentUser = async () => {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw Object.assign(new Error('Not signed in'), { status: 401 });
  return data.user;
};

const auth = {
  async me() {
    const u = await currentUser();
    const profile = unwrap(await supabase.from(PROFILES).select('*').eq('id', u.id).maybeSingle());
    return { ...u.user_metadata, ...profile, id: u.id, email: u.email, full_name: u.user_metadata?.full_name || profile?.display_name, role: u.app_metadata?.role || 'user' };
  },
  async updateMe({ full_name, phone, display_name, account_type }) {
    const u = await currentUser();
    if (full_name) unwrap(await supabase.auth.updateUser({ data: { full_name } }));
    const row = JSON.parse(JSON.stringify({ phone, display_name: display_name || full_name, account_type }));
    if (Object.keys(row).length) unwrap(await supabase.from(PROFILES).update(row).eq('id', u.id));
  },
  isAuthenticated: async () => !!(await supabase.auth.getSession()).data.session,
  register: async (creds) => unwrap(await supabase.auth.signUp(creds)),
  async verifyOtp({ email, otpCode }) {
    const data = unwrap(await supabase.auth.verifyOtp({ email, token: otpCode, type: 'signup' }));
    return { access_token: data.session?.access_token };
  },
  resendOtp: async (email) => unwrap(await supabase.auth.resend({ type: 'signup', email })),
  setToken() {}, // supabase-js stores the session itself
  loginWithProvider: async (provider, returnTo = '/') => unwrap(await supabase.auth.signInWithOAuth({
    provider: provider === 'microsoft' ? 'azure' : provider,
    options: { redirectTo: new URL(returnTo, window.location.origin).href },
  })),
  resetPasswordRequest: async (email) => unwrap(await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password?token=supabase`,
  })),
  resetPassword: async ({ newPassword }) => unwrap(await supabase.auth.updateUser({ password: newPassword })),
  async logout(url) {
    await supabase.auth.signOut();
    if (url) window.location.href = url;
  },
  redirectToLogin(returnTo = '/') {
    const u = new URL(returnTo, window.location.origin);
    window.location.href = `/login?returnTo=${encodeURIComponent(u.pathname + u.search)}`;
  },
};

export const base44 = {
  auth,
  entities: new Proxy({}, { get: (_, name) => entity(name) }),
  functions: {
    async invoke(name, body) {
      const { data, error } = await supabase.functions.invoke(name, { body });
      if (error) {
        const detail = await error.context?.json?.().catch(() => null);
        throw new Error(detail?.error || error.message);
      }
      return { data };
    },
  },
  integrations: { Core: {
    async UploadPrivateFile({ file }) {
      const u = await currentUser();
      const path = `${u.id}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]/g, '_')}`;
      unwrap(await supabase.storage.from(BUCKET).upload(path, file));
      return { file_uri: path };
    },
  } },
};
