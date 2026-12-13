import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { examLabel } from '@/lib/catalog';
import {
  AlertCircle, ArrowRight, BookOpen, ClipboardCheck, GraduationCap,
  MessageCircle, Phone, Search, Sparkles
} from 'lucide-react';

export default function Dashboard() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [papers, setPapers] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [tutorProfile, setTutorProfile] = useState(null);

  useEffect(() => {
    (async () => {
      const [paperPage, convPage, subPage, tutorPage] = await Promise.all([
        base44.entities.ExamPaper.filter({ ward_user_id: user.id }, { sort: '-created_date', limit: 20 }),
        base44.entities.Conversation.filter({ participants: user.id }, { sort: '-last_message_at', limit: 20 }),
        base44.entities.ExamSubscription.filter({ owner_user_id: user.id }, { sort: '-created_date', limit: 20 }),
        base44.entities.TutorProfile.filter({ created_by_id: user.id }, { limit: 1 }),
      ]);
      setPapers(paperPage.items || []);
      setConversations(convPage.items || []);
      setSubscriptions(subPage.items || []);
      setTutorProfile(tutorPage.items?.[0] || null);
      setLoading(false);
    })();
  }, [user.id]);

  const submitted = papers.filter((p) => p.status === 'submitted');
  const average = submitted.length
    ? Math.round(submitted.reduce((sum, p) => sum + (p.score || 0), 0) / submitted.length)
    : null;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Your workspace</p>
      <h1 className="mt-2 font-heading font-semibold text-page-title">
        Welcome back{user.full_name ? `, ${user.full_name.split(' ')[0]}` : ''}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">Everything you started — papers, tutors and resources — in one place.</p>

      {!user.phone && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/40 bg-accent/15 p-4">
          <div className="flex items-start gap-3">
            <Phone className="mt-0.5 h-4 w-4 text-accent" />
            <div>
              <p className="text-sm font-semibold">Add a phone number to finish your signup</p>
              <p className="text-xs text-muted-foreground">We use it for exam reminders and to reach you about a tutor.</p>
            </div>
          </div>
          <Button asChild size="sm" className="rounded-full"><Link to="/account">Add phone</Link></Button>
        </div>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Papers submitted', value: submitted.length, icon: ClipboardCheck },
          { label: 'Average score', value: average === null ? '—' : `${average}%`, icon: Sparkles },
          { label: 'Conversations', value: conversations.length, icon: MessageCircle },
          { label: 'Exam plans', value: subscriptions.filter((s) => s.status === 'active').length, icon: GraduationCap },
        ].map((s) => (
          <div key={s.label} className="paper-card p-5">
            <s.icon className="h-4 w-4 text-primary" />
            <p className="mt-3 font-heading font-semibold text-stat">{loading ? '—' : s.value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-5 sm:grid-cols-3">
        {[
          { to: '/test-my-ward', title: 'Test My Ward', body: 'Set up a paper for the term', icon: ClipboardCheck, tone: 'bg-[#1D4892] text-white' },
          { to: '/tutors', title: 'Find a tutor', body: 'Search by subject and town', icon: Search, tone: 'bg-primary text-primary-foreground' },
          { to: '/resources', title: 'Resources', body: 'NaCCA, curriculum and avenue packs', icon: BookOpen, tone: 'bg-accent text-accent-foreground' },
        ].map((c) => (
          <Link key={c.to} to={c.to} className="group paper-card flex items-center gap-4 p-5 transition-transform hover:-translate-y-0.5">
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${c.tone}`}><c.icon className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="font-heading text-base font-semibold">{c.title}</p>
              <p className="text-xs text-muted-foreground">{c.body}</p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1" />
          </Link>
        ))}
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <section>
          <div className="flex items-end justify-between">
            <h2 className="font-heading font-semibold text-section-title">Exam papers</h2>
            <Link to="/test-my-ward" className="text-xs font-medium text-primary hover:underline">Open Test My Ward</Link>
          </div>
          <div className="mt-3 space-y-2">
            {loading && <Skeleton className="h-20 rounded-2xl" />}
            {!loading && papers.length === 0 && (
              <div className="rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">
                No papers yet. Set up a ward exam and the first paper is generated from the term’s indicators.
              </div>
            )}
            {papers.slice(0, 4).map((p) => (
              <Link key={p.id} to={`/test-my-ward/paper/${p.id}`} className="flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card p-4 hover:border-primary/40">
                <div>
                  <p className="text-sm font-medium">{p.subject_name || p.subject} · {p.level}</p>
                  <p className="text-xs text-muted-foreground">{examLabel(p.exam_type)} · {p.total_questions} questions</p>
                </div>
                {p.status === 'submitted' ? (
                  <Badge variant="secondary" className="rounded-full">{p.score}% · {p.grade}</Badge>
                ) : (
                  <Badge className="rounded-full bg-primary/10 text-primary hover:bg-primary/10">Continue</Badge>
                )}
              </Link>
            ))}
          </div>
        </section>

        <section>
          <div className="flex items-end justify-between">
            <h2 className="font-heading font-semibold text-section-title">Conversations</h2>
            <Link to="/messages" className="text-xs font-medium text-primary hover:underline">Open messages</Link>
          </div>
          <div className="mt-3 space-y-2">
            {loading && <Skeleton className="h-20 rounded-2xl" />}
            {!loading && conversations.length === 0 && (
              <div className="rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">
                No conversations yet. Open a tutor profile and send a first message.
              </div>
            )}
            {conversations.slice(0, 4).map((c) => (
              <Link key={c.id} to={`/messages?c=${c.id}`} className="block rounded-2xl border border-border/70 bg-card p-4 hover:border-primary/40">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium">{c.tutor_public_id} · {c.subject}</p>
                  <span className="text-[11px] text-muted-foreground">{c.participants?.includes(user.id) ? '' : ''}</span>
                </div>
                <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{c.last_message || 'No messages yet'}</p>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <section className="mt-10">
        <h2 className="font-heading font-semibold text-section-title">Tutor listing</h2>
        {loading ? (
          <Skeleton className="mt-3 h-24 rounded-2xl" />
        ) : tutorProfile ? (
          <div className="paper-card mt-3 flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <p className="font-heading text-base font-semibold">{tutorProfile.public_id} · {tutorProfile.major_subject_name}</p>
              <p className="text-xs text-muted-foreground">
                {tutorProfile.subscription_status === 'trial'
                  ? `Free trial listing until ${tutorProfile.trial_ends_date}`
                  : `Subscription ${tutorProfile.subscription_status}`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm" className="rounded-full"><Link to={`/tutors/${tutorProfile.id}`}>View public profile</Link></Button>
              <Button asChild variant="outline" size="sm" className="rounded-full"><Link to="/tutor/apply">Edit profile</Link></Button>
              {tutorProfile.subscription_status !== 'active' && (
                <Button asChild size="sm" className="rounded-full"><Link to="/subscribe">{tutorProfile.subscription_status === 'trial' ? 'Subscribe' : 'Renew subscription'}</Link></Button>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border/70 bg-card p-5">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-4 w-4 text-primary" />
              <div>
                <p className="text-sm font-medium">You are not listed as a tutor yet</p>
                <p className="text-xs text-muted-foreground">Publish a profile and take your first family enquiry this week.</p>
              </div>
            </div>
            <Button asChild size="sm" className="rounded-full"><Link to="/tutor/apply">Become a tutor</Link></Button>
          </div>
        )}
      </section>
    </div>
  );
}