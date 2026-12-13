import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EXAM_TYPES, EXAM_LEVELS, SUBJECTS, cedi, examLabel, examPlanPrice, subjectName } from '@/lib/catalog';
import { CalendarDays, ClipboardCheck, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import ScheduleExamDialog from '@/components/ScheduleExamDialog';
import TopicsPopup from '@/components/TopicsPopup';

export default function TestMyWard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [subs, setSubs] = useState([]);
  const [papers, setPapers] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [availableLevels] = useState(EXAM_LEVELS);
  const [creating, setCreating] = useState(false);
  const [generating, setGenerating] = useState('');
  const [error, setError] = useState('');
  const [nodes, setNodes] = useState([]);
  const [topicsOpen, setTopicsOpen] = useState(false);
  const [schedule, setSchedule] = useState(null);
  const [form, setForm] = useState({
    level: '',
    exam_type: 'end-of-term',
    subjects: [],
    ward_name: '',
    guardian_name: '',
    guardian_email: user.email || '',
    guardian_phone: user.phone || '',
    consent: false,
  });

  const load = async () => {
    const [subPage, paperPage, sessionPage, nodePage] = await Promise.all([
      base44.entities.ExamSubscription.filter({ owner_user_id: user.id }, { sort: '-created_date', limit: 20 }),
      base44.entities.ExamPaper.filter({ ward_user_id: user.id }, { sort: '-created_date', limit: 40 }),
      base44.entities.TermExamSession.filter({ published: true }, { sort: 'opens_date', limit: 4 }),
      base44.entities.CurriculumNode.filter({ status: 'published' }, { limit: 200 }),
    ]);
    setSubs(subPage.items || []);
    setPapers(paperPage.items || []);
    setSessions(sessionPage.items || []);
    setNodes(nodePage.items || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [user.id]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const toggleSubject = (slug) =>
    setForm((f) => {
      if (f.subjects.includes(slug)) return { ...f, subjects: f.subjects.filter((s) => s !== slug) };
      if (f.subjects.length >= 9) return f;
      return { ...f, subjects: [...f.subjects, slug] };
    });

  const exam = EXAM_TYPES.find((e) => e.value === form.exam_type);

  const subscribe = async () => {
    setError('');
    if (!form.level) return setError('Choose the ward’s level.');
    if (form.subjects.length < 2) return setError('Pick at least 2 subjects for a paid plan.');
    if (!form.ward_name.trim()) return setError('Add the ward’s name for the paper.');
    if (!form.guardian_email.trim() || !form.guardian_phone.trim()) {
      return setError('Guardian email and phone number are both required.');
    }
    if (!form.consent) return setError('Please accept the exam terms and privacy notice.');
    setCreating(true);
    try {
      const created = await base44.entities.ExamSubscription.create({
        owner_user_id: user.id,
        ward_name: form.ward_name.trim(),
        guardian_name: form.guardian_name.trim() || user.full_name || '',
        guardian_phone: form.guardian_phone.trim(),
        guardian_email: form.guardian_email.trim(),
        level: form.level,
        exam_type: form.exam_type,
        subjects: form.subjects,
        price: examPlanPrice(form.subjects.length),
        status: 'pending',
        consent_accepted: true,
        consent_at: new Date().toISOString(),
      });
      if (!user.phone) await base44.auth.updateMe({ phone: form.guardian_phone.trim() });
      const callback_url = `${window.location.origin}/payment-return`;
      const res = await base44.functions.invoke('initiatePaystackPayment', {
        plan_type: 'exam',
        subscription_id: created.id,
        callback_url,
      });
      if (res.data?.error) throw new Error(res.data.error);
      window.location.href = res.data.authorization_url;
    } catch (err) {
      setError(err.message || 'Could not start the exam payment');
      setCreating(false);
    }
  };

  const payForSubscription = async (subId) => {
    try {
      const callback_url = `${window.location.origin}/payment-return`;
      const res = await base44.functions.invoke('initiatePaystackPayment', {
        plan_type: 'exam',
        subscription_id: subId,
        callback_url,
      });
      if (res.data?.error) throw new Error(res.data.error);
      window.location.href = res.data.authorization_url;
    } catch (err) {
      toast({ title: 'Could not start payment', description: err.message, variant: 'destructive' });
    }
  };

  const openSchedule = (subscriptionId, subject, wardName) =>
    setSchedule({ subscriptionId, subject, wardName });

  const runSchedule = async ({ difficulty, scheduled_at, duration_minutes }) => {
    if (!schedule) return;
    const book = await base44.functions.invoke('scheduleExam', {
      subscription_id: schedule.subscriptionId,
      subject: schedule.subject,
      difficulty,
      scheduled_at,
      duration_minutes,
    });
    if (book.data?.error) throw new Error(book.data.error);
    const gen = await base44.functions.invoke('generateExamPaper', {
      subscription_id: schedule.subscriptionId,
      subject: schedule.subject,
      difficulty,
      scheduled_at,
      duration_minutes,
      booking_id: book.data.booking.id,
    });
    if (gen.data?.error) throw new Error(gen.data.error);
    await base44.entities.ExamBooking.update(book.data.booking.id, { paper_id: gen.data.paper_id }).catch(() => {});
    navigate(`/test-my-ward/paper/${gen.data.paper_id}`);
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Test My Ward</p>
          <h1 className="mt-2 font-heading font-semibold text-page-title">Term exams, built from the indicators</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Choose the level, term exam and subjects. Papers are generated from the published curriculum indicators for
            that term, then scored instantly with the indicators to revisit.
          </p>
        </div>
        <Badge variant="secondary" className="rounded-full bg-primary/10 px-3 py-1.5 text-primary hover:bg-primary/10">
          From {cedi(5)}/yr · Pay with Paystack
        </Badge>
      </div>

      {sessions.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-2">
          {sessions.map((s) => (
            <div key={s.id} className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-card px-3 py-1.5 text-xs">
              <CalendarDays className="h-3.5 w-3.5 text-primary" />
              <span className="font-medium">Term {s.term} {s.exam_type.replace('-', ' ')}</span>
              <span className="text-muted-foreground">{s.opens_date} → {s.closes_date}</span>
            </div>
          ))}
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="paper-card p-6 sm:p-8">
          <h2 className="font-heading font-semibold text-section-title">Set up a ward exam</h2>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Ward’s level</Label>
              <Select value={form.level} onValueChange={(v) => set('level', v)}>
                <SelectTrigger className="mt-1.5 h-11 rounded-xl"><SelectValue placeholder="Choose level" /></SelectTrigger>
                <SelectContent>{availableLevels.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Exam type</Label>
              <Select value={form.exam_type} onValueChange={(v) => set('exam_type', v)}>
                <SelectTrigger className="mt-1.5 h-11 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>{EXAM_TYPES.map((e) => <SelectItem key={e.value} value={e.value}>{e.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>

          <div className="mt-3">
            <button type="button" onClick={() => setTopicsOpen(true)} disabled={!form.level} className="text-xs font-semibold text-primary hover:underline disabled:opacity-50">
              See topics covered for {form.level || 'this level'}
            </button>
          </div>

          <div className="mt-5">
            <div className="flex items-center justify-between">
              <Label>Subjects <span className="text-muted-foreground">(2–9)</span></Label>
              <span className="text-xs text-muted-foreground">{form.subjects.length}/9 selected</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {SUBJECTS.map((s) => {
                const on = form.subjects.includes(s.slug);
                return (
                  <button
                    key={s.slug}
                    type="button"
                    onClick={() => toggleSubject(s.slug)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-primary/40'}`}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Ward’s name</Label>
              <Input value={form.ward_name} onChange={(e) => set('ward_name', e.target.value)} className="mt-1.5 h-11 rounded-xl" placeholder="Ama Mensah" />
            </div>
            <div>
              <Label>Guardian name</Label>
              <Input value={form.guardian_name} onChange={(e) => set('guardian_name', e.target.value)} className="mt-1.5 h-11 rounded-xl" placeholder="Mr. Mensah" />
            </div>
            <div>
              <Label>Guardian email <span className="text-primary">*</span></Label>
              <Input type="email" value={form.guardian_email} onChange={(e) => set('guardian_email', e.target.value)} className="mt-1.5 h-11 rounded-xl" placeholder="parent@example.com" />
            </div>
            <div>
              <Label>Guardian phone <span className="text-primary">*</span></Label>
              <Input type="tel" value={form.guardian_phone} onChange={(e) => set('guardian_phone', e.target.value)} className="mt-1.5 h-11 rounded-xl" placeholder="+233 24 000 0000" />
            </div>
          </div>

          <label className="mt-5 flex items-start gap-3 rounded-2xl bg-secondary/60 p-4">
            <Checkbox checked={form.consent} onCheckedChange={(v) => set('consent', Boolean(v))} className="mt-0.5" />
            <span className="text-xs leading-relaxed text-muted-foreground">
              I confirm I am the parent or guardian of this ward. Exam results and the score summary may be emailed to
              the guardian address above, and the phone number is used for reminders and support.
            </span>
          </label>

          {error && <p className="mt-4 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}

          <Button className="mt-5 w-full rounded-full" onClick={subscribe} disabled={creating}>
            {creating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ClipboardCheck className="mr-2 h-4 w-4" />}
            Continue to payment · {cedi(examPlanPrice(form.subjects.length))}
          </Button>
        </div>

        <aside className="space-y-4">
          <div className="rounded-3xl bg-primary p-6 text-primary-foreground">
            <p className="text-xs uppercase tracking-[0.18em] text-primary-foreground/60">Annual plan</p>
            <p className="mt-3 font-heading font-semibold text-price">{cedi(examPlanPrice(form.subjects.length))}<span className="text-base font-normal text-primary-foreground/60">/yr</span></p>
            <p className="text-sm text-primary-foreground/70">{exam?.label} · {form.subjects.length || 0} subject{form.subjects.length === 1 ? '' : 's'}</p>
            <ul className="mt-5 space-y-2 text-sm text-primary-foreground/80">
              <li className="flex items-center gap-2"><Sparkles className="h-4 w-4" />20 curriculum-true questions per subject</li>
              <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" />Answer key held separately from the paper</li>
              <li className="flex items-center gap-2"><CalendarDays className="h-4 w-4" />Valid for 12 months</li>
            </ul>
            <p className="mt-5 text-[11px] leading-relaxed text-primary-foreground/60">
              Payment is taken securely through Paystack. Your plan is activated the moment payment is confirmed, then
              you can generate papers from the term’s indicators.
            </p>
          </div>
          <div className="rounded-2xl border border-border/70 bg-card p-4 text-xs leading-relaxed text-muted-foreground">
            Papers follow the level you choose. If no indicators are published for a level yet, the paper is still built
            from the official NaCCA/GES curriculum for that level.
          </div>
        </aside>
      </div>

      <section className="mt-12">
        <h2 className="font-heading font-semibold text-section-title">My exam plans</h2>
        {loading ? (
          <Skeleton className="mt-4 h-32 rounded-3xl" />
        ) : subs.length === 0 ? (
          <div className="mt-4 rounded-3xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            No plans yet. Create one above to generate your ward’s first paper.
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {subs.map((s) => (
              <div key={s.id} className="paper-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-heading text-base font-semibold">
                      {s.ward_name || 'Ward'} · {s.level}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {examLabel(s.exam_type)} · ref {s.reference} · guardian {s.guardian_email}
                    </p>
                  </div>
                  <Badge variant="secondary" className="rounded-full capitalize">{s.status}</Badge>
                </div>
                {s.status !== 'active' && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-primary/10 p-3">
                    <p className="text-xs text-primary">This plan is pending payment of {cedi(s.price || examPlanPrice((s.subjects || []).length))}.</p>
                    <Button size="sm" className="rounded-full" onClick={() => payForSubscription(s.id)}>Pay to activate</Button>
                  </div>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  {(s.subjects || []).map((subject) => {
                    const existing = papers.find((p) => p.subscription_id === s.id && p.subject === subject && p.status === 'ready');
                    const submitted = papers.find((p) => p.subscription_id === s.id && p.subject === subject && p.status === 'submitted');
                    return (
                      <div key={subject} className="flex items-center gap-2 rounded-full border border-border/70 px-3 py-1.5">
                        <span className="text-xs font-medium">{subjectName(subject)}</span>
                        {submitted ? (
                          <button onClick={() => navigate(`/test-my-ward/paper/${submitted.id}`)} className="text-xs font-semibold text-primary hover:underline">
                            {submitted.score}% · review
                          </button>
                        ) : existing ? (
                          <button onClick={() => navigate(`/test-my-ward/paper/${existing.id}`)} className="text-xs font-semibold text-primary hover:underline">
                            Continue
                          </button>
                        ) : (
                          <button onClick={() => openSchedule(s.id, subject, s.ward_name)} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                            <CalendarDays className="h-3 w-3" /> Schedule
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-12">
        <h2 className="font-heading font-semibold text-section-title">Papers</h2>
        {loading ? (
          <Skeleton className="mt-4 h-24 rounded-3xl" />
        ) : papers.length === 0 ? (
          <div className="mt-4 rounded-3xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            Generated papers will appear here with their scores.
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {papers.map((p) => (
              <button key={p.id} onClick={() => navigate(`/test-my-ward/paper/${p.id}`)} className="paper-card p-5 text-left transition-transform hover:-translate-y-0.5">
                <p className="text-xs text-muted-foreground">{p.level} · {examLabel(p.exam_type)}</p>
                <p className="mt-1 font-heading text-lg font-semibold">{p.subject_name || subjectName(p.subject)}</p>
                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{p.total_questions} questions · {p.duration_minutes} min</span>
                  {p.status === 'submitted' ? (
                    <Badge variant="secondary" className="rounded-full">{p.score}% · {p.grade}</Badge>
                  ) : (
                    <Badge className="rounded-full bg-primary/10 text-primary hover:bg-primary/10">Not started</Badge>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      <TopicsPopup open={topicsOpen} level={form.level} nodes={nodes} onClose={() => setTopicsOpen(false)} />
      {schedule && (
        <ScheduleExamDialog
          open
          wardName={schedule.wardName}
          subject={schedule.subject}
          onClose={() => setSchedule(null)}
          onConfirm={runSchedule}
        />
      )}
    </div>
  );
}