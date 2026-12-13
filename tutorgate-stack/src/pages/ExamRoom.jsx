import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { examLabel } from '@/lib/catalog';
import { ArrowLeft, CheckCircle2, Clock, Loader2, XCircle } from 'lucide-react';

const LETTERS = ['A', 'B', 'C', 'D'];

export default function ExamRoom() {
  const { id } = useParams();
  const [paper, setPaper] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [remaining, setRemaining] = useState(null);
  const [locked, setLocked] = useState(false);
  const [opensIn, setOpensIn] = useState(null);
  const autoSubmitRef = useRef(false);

  useEffect(() => {
    (async () => {
      const record = await base44.entities.ExamPaper.get(id).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!record) { setMissing(true); setLoading(false); return; }
      const page = await base44.entities.ExamQuestion.filter({ paper_id: id }, { sort: 'order', limit: 100 });
      const items = page.items || [];
      setPaper(record);
      setQuestions(items);
      setAnswers(record.answers?.length ? record.answers : new Array(items.length).fill(-1));
      if (record.status === 'submitted') {
        setResult({
          score: record.score,
          grade: record.grade,
          correct_count: record.correct_count,
          total: record.total_questions,
          answers: record.answers || [],
          results: record.results || [],
        });
      }
      setLoading(false);
    })();
  }, [id]);

  useEffect(() => {
    if (!paper || paper.status === 'submitted') return;
    const opens = new Date(paper.opens_at || paper.created_date).getTime();
    const end = opens + (paper.duration_minutes || 40) * 60000;
    const tick = () => {
      const now = Date.now();
      if (now < opens) {
        setLocked(true);
        setOpensIn(Math.max(0, opens - now));
        setRemaining(null);
      } else {
        setLocked(false);
        setOpensIn(null);
        setRemaining(Math.max(0, end - now));
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [paper]);

  useEffect(() => {
    if (result || locked || remaining === null || autoSubmitRef.current) return;
    if (remaining <= 0) {
      autoSubmitRef.current = true;
      submit();
    }
  }, [remaining, locked, result]);

  const unanswered = useMemo(() => answers.filter((a) => a < 0).length, [answers]);

  const pick = (index, option) => {
    setAnswers((prev) => {
      const next = [...prev];
      next[index] = option;
      return next;
    });
  };

  const submit = async () => {
    setConfirmOpen(false);
    setSubmitting(true);
    try {
      const res = await base44.functions.invoke('submitExamPaper', { paper_id: id, answers });
      if (res.data?.error) throw new Error(res.data.error);
      setResult(res.data);
      setPaper((p) => ({ ...p, status: 'submitted', ...res.data.paper }));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6"><Skeleton className="h-72 rounded-3xl" /></div>;
  }

  if (missing || !paper) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16 text-center sm:px-6">
        <h1 className="font-heading font-semibold text-page-title">This paper is not available</h1>
        <Button asChild className="mt-6 rounded-full"><Link to="/test-my-ward">Back to Test My Ward</Link></Button>
      </div>
    );
  }

  if (locked && paper.status !== 'submitted') {
    const mins = opensIn === null ? 0 : Math.floor(opensIn / 60000);
    const secs = opensIn === null ? 0 : Math.floor((opensIn % 60000) / 1000);
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16 text-center sm:px-6">
        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{paper.level} · {examLabel(paper.exam_type)}</p>
        <h1 className="mt-2 font-heading font-semibold text-page-title">{paper.subject_name || paper.subject}</h1>
        <div className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">
          <Clock className="h-4 w-4" /> Opens in {mins}:{String(secs).padStart(2, '0')}
        </div>
        <p className="mt-4 text-sm text-muted-foreground">This paper is scheduled for {new Date(paper.opens_at).toLocaleString()}.</p>
        <Button asChild variant="outline" className="mt-6 rounded-full"><Link to="/test-my-ward">Back to Test My Ward</Link></Button>
      </div>
    );
  }

  if (result) {
    const submittedAnswers = result.answers || paper.answers || [];
    const outcomes = result.results || paper.results || [];
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
        <Link to="/test-my-ward" className="text-sm text-muted-foreground hover:text-foreground">← Test My Ward</Link>
        <div className="mt-4 grid gap-6 sm:grid-cols-[1fr_1.4fr]">
          <div className="paper-card p-6">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{paper.subject_name || paper.subject} · {paper.level}</p>
            <p className="mt-4 font-heading text-6xl font-semibold">{result.score}%</p>
            <p className="mt-1 text-sm text-muted-foreground">{result.correct_count} of {result.total} correct</p>
            <Badge className="mt-4 rounded-full bg-primary/10 text-primary hover:bg-primary/10">Grade {result.grade}</Badge>
            <p className="mt-5 text-xs leading-relaxed text-muted-foreground">
              {result.emailed
                ? 'A score summary has been sent to the guardian email on file.'
                : 'Score saved to this paper. Add a guardian email to receive the summary.'}
            </p>
            <Button asChild className="mt-5 w-full rounded-full">
              <Link to="/test-my-ward">Subscribe to a new exam</Link>
            </Button>
            <Button asChild variant="outline" className="mt-3 w-full rounded-full">
              <Link to="/test-my-ward">Back to my papers</Link>
            </Button>
          </div>

          <div className="space-y-3">
            <h2 className="font-heading font-semibold text-section-title">Question review</h2>
            {questions.map((q, i) => {
              const right = outcomes[i];
              const chosen = submittedAnswers[i];
              return (
                <div key={q.id} className="rounded-2xl border border-border/70 bg-card p-4">
                  <div className="flex items-start gap-2">
                    {right ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />}
                    <div>
                      <p className="text-sm font-medium">{i + 1}. {q.prompt}</p>
                      {right === false && chosen >= 0 && (
                        <p className="mt-1 text-xs text-muted-foreground">You chose: {LETTERS[chosen]}. {q.options[chosen]}</p>
                      )}
                      {right === false && chosen < 0 && <p className="mt-1 text-xs text-destructive">Not answered</p>}
                      {right && <p className="mt-1 text-xs text-muted-foreground">Correct</p>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  const minutes = remaining === null ? null : Math.floor(remaining / 60000);
  const seconds = remaining === null ? null : Math.floor((remaining % 60000) / 1000);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <Link to="/test-my-ward" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Test My Ward
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{paper.level} · {examLabel(paper.exam_type)}</p>
          <h1 className="mt-1 font-heading font-semibold text-page-title">{paper.subject_name || paper.subject}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{paper.total_questions} questions · paper for {paper.ward_name || 'your ward'}</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          <Clock className="h-4 w-4" />
          {minutes === null ? `${paper.duration_minutes} min` : `${minutes}:${String(seconds).padStart(2, '0')}`}
        </div>
      </div>

      <div className="mt-6 space-y-4">
        {questions.map((q, i) => (
          <div key={q.id} className="paper-card p-5">
            <p className="text-sm font-medium leading-relaxed">{i + 1}. {q.prompt}</p>
            <div className="mt-4 grid gap-2">
              {(q.options || []).map((option, oi) => {
                const on = answers[i] === oi;
                return (
                  <button
                    key={oi}
                    type="button"
                    onClick={() => pick(i, oi)}
                    className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${on ? 'border-primary bg-secondary' : 'border-border hover:border-primary/40'}`}
                  >
                    <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${on ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'}`}>
                      {LETTERS[oi]}
                    </span>
                    <span>{option}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="sticky bottom-4 mt-6 flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-background/95 p-3 backdrop-blur">
        <p className="text-xs text-muted-foreground">{answers.filter((a) => a >= 0).length} of {questions.length} answered</p>
        <Button className="rounded-full px-6" onClick={() => setConfirmOpen(true)} disabled={submitting}>
          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Submit paper
        </Button>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="rounded-3xl">
          <DialogHeader>
            <DialogTitle className="font-heading">Submit this paper?</DialogTitle>
            <DialogDescription>
              {unanswered > 0
                ? `${unanswered} question${unanswered === 1 ? '' : 's'} are unanswered and will be marked wrong.`
                : 'All questions are answered. Your paper will be scored immediately.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="rounded-full" onClick={() => setConfirmOpen(false)}>Keep working</Button>
            <Button className="rounded-full" onClick={submit}>Submit now</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}