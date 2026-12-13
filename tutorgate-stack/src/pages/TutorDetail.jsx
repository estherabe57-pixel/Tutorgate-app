import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cedi, examLabel, subjectName } from '@/lib/catalog';
import { Loader2, MapPin, MessageCircle, ShieldCheck, Star, Flag, Clock } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';

export default function TutorDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tutor, setTutor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('wrong_details');
  const [reportDetails, setReportDetails] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      const record = await base44.entities.TutorProfile.get(id).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!active) return;
      setTutor(record);
      setMissing(!record);
      setLoading(false);
      if (record) {
        base44.entities.TutorProfile.update(record.id, { click_count: (record.click_count || 0) + 1 }).catch(() => {});
      }
    })();
    return () => { active = false; };
  }, [id]);

  const startConversation = async () => {
    if (!message.trim()) {
      toast({ title: 'Write a first message', description: 'Tell the tutor the level, subject and area you need.' });
      return;
    }
    setSending(true);
    const myName = user?.full_name || user?.email || 'Parent';
    const existing = await base44.entities.Conversation.filter({ tutor_profile_id: tutor.id, participants: user.id }, { limit: 1 });
    let conversation = existing.items?.[0];
    if (!conversation) {
      conversation = await base44.entities.Conversation.create({
        tutor_profile_id: tutor.id,
        tutor_user_id: tutor.created_by_id,
        tutor_public_id: tutor.public_id,
        tutor_name: tutor.display_name || 'Tutor',
        subject: tutor.major_subject_name || subjectName(tutor.major_subject),
        hirer_type: 'parent',
        hirer_name: myName,
        participants: [user.id, tutor.created_by_id],
        last_message: message.trim(),
        last_message_at: new Date().toISOString(),
      });
    }
    await base44.entities.Message.create({
      conversation_id: conversation.id,
      sender_id: user.id,
      sender_name: myName,
      body: message.trim(),
      participants: [user.id, tutor.created_by_id],
    });
    await base44.entities.Conversation.update(conversation.id, {
      last_message: message.trim(),
      last_message_at: new Date().toISOString(),
    });
    setSending(false);
    navigate(`/messages?c=${conversation.id}`);
  };

  const submitReport = async () => {
    await base44.entities.Report.create({
      tutor_profile_id: tutor.id,
      tutor_public_id: tutor.public_id,
      reason: reportReason,
      details: reportDetails,
      reporter_name: user?.full_name || user?.email || '',
      status: 'open',
    });
    setReportOpen(false);
    setReportDetails('');
    toast({ title: 'Report sent', description: 'Our review desk will look at this profile.' });
  };

  if (loading) {
    return <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6"><Skeleton className="h-72 rounded-3xl" /></div>;
  }

  if (missing || !tutor) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16 text-center sm:px-6">
        <h1 className="font-heading font-semibold text-page-title">This tutor profile is not available</h1>
        <p className="mt-2 text-sm text-muted-foreground">It may have been removed or is no longer listed.</p>
        <Button asChild className="mt-6 rounded-full"><Link to="/tutors">Back to tutors</Link></Button>
      </div>
    );
  }

  const isMine = tutor.created_by_id === user?.id;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <Link to="/tutors" className="text-sm text-muted-foreground hover:text-foreground">← All tutors</Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <div className="paper-card p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold tracking-wide text-primary">{tutor.public_id}</span>
              {tutor.track === 'professional' ? (
                <Badge className="rounded-full bg-primary/10 text-primary hover:bg-primary/10"><ShieldCheck className="mr-1 h-3.5 w-3.5" />Professional · licence on file</Badge>
              ) : (
                <Badge variant="secondary" className="rounded-full">Specialist tutor</Badge>
              )}
            </div>
            <h1 className="mt-4 font-heading font-semibold text-page-title">{tutor.display_name || 'Tutor'}</h1>
            <p className="mt-2 text-base text-muted-foreground">
              {tutor.major_subject_name || subjectName(tutor.major_subject)}
              {tutor.minor_subject_name ? ` and ${tutor.minor_subject_name}` : ''} · {tutor.area || 'Ghana'}{tutor.region ? `, ${tutor.region}` : ''}
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ['Rate', `${cedi(tutor.rate_per_hour)}/hr`],
                ['Experience', `${tutor.years_experience || 0} yrs`],
                ['Days a week', `${tutor.days_per_week || 1}`],
                ['Levels', `${(tutor.levels || []).length}`],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl bg-secondary/70 p-3">
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
                  <p className="mt-1 font-heading text-base font-semibold">{value}</p>
                </div>
              ))}
            </div>

            <div className="mt-6">
              <h2 className="font-heading text-lg font-semibold">About this tutor</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                {tutor.bio || 'This tutor has not written a bio yet. Send a message to ask about their approach.'}
              </p>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <h3 className="text-sm font-semibold">Levels covered</h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(tutor.levels || []).map((l) => <span key={l} className="rounded-full border border-border px-2.5 py-1 text-xs">{l}</span>)}
                </div>
              </div>
              <div>
                <h3 className="text-sm font-semibold">Available days</h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(tutor.available_days || []).map((d) => <span key={d} className="rounded-full border border-border px-2.5 py-1 text-xs">{d}</span>)}
                </div>
              </div>
            </div>

            {(tutor.current_school || tutor.education_programme) && (
              <div className="mt-6 soft-divide pt-4 text-sm text-muted-foreground">
                {tutor.current_school && <p>Currently teaching at <span className="text-foreground">{tutor.current_school}</span></p>}
                {tutor.education_programme && <p className="mt-1">Training: {tutor.education_programme}</p>}
              </div>
            )}
          </div>

          <button onClick={() => setReportOpen(true)} className="mt-4 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive">
            <Flag className="h-3.5 w-3.5" /> Report this profile
          </button>
        </div>

        <aside className="space-y-4">
          <div className="paper-card p-5">
            <h2 className="font-heading text-lg font-semibold">Start a private conversation</h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Your name and message go to the tutor. No phone numbers are shared on the profile.
            </p>
            {isMine ? (
              <p className="mt-4 rounded-xl bg-secondary p-3 text-sm">This is your own tutor profile.</p>
            ) : (
              <>
                <Textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={`Hello, I am looking for ${tutor.major_subject_name || 'a tutor'} help for my ward in ${tutor.area || 'my area'}.`}
                  className="mt-3 min-h-[110px] rounded-xl"
                />
                <Button className="mt-3 w-full rounded-full" onClick={startConversation} disabled={sending}>
                  {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <MessageCircle className="mr-2 h-4 w-4" />}
                  Send message
                </Button>
              </>
            )}
          </div>

          <div className="rounded-3xl border border-border/70 bg-primary p-5 text-primary-foreground">
            <Clock className="h-5 w-5" />
            <p className="mt-3 font-heading text-base font-semibold">Weekly rhythm</p>
            <p className="mt-1 text-sm text-primary-foreground/80">
              {tutor.days_per_week || 1} session{(tutor.days_per_week || 1) === 1 ? '' : 's'} a week
              {tutor.available_days?.length ? `, usually ${tutor.available_days.join(', ')}` : ''}.
            </p>
            <p className="mt-4 text-xs text-primary-foreground/60">Estimated weekly cost: {cedi((tutor.rate_per_hour || 0) * (tutor.days_per_week || 1))}</p>
          </div>

          <div className="rounded-2xl border border-border/70 bg-card p-4 text-xs leading-relaxed text-muted-foreground">
            <MapPin className="mb-1 h-3.5 w-3.5" />
            Based in {tutor.area || 'Ghana'}{tutor.region ? `, ${tutor.region} Region` : ''}. Confirm travel arrangements in chat before the first lesson.
          </div>
        </aside>
      </div>

      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent className="rounded-3xl">
          <DialogHeader>
            <DialogTitle className="font-heading">Report {tutor.public_id}</DialogTitle>
            <DialogDescription>Tell us what happened. Only the review desk sees this.</DialogDescription>
          </DialogHeader>
          <Select value={reportReason} onValueChange={setReportReason}>
            <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="no_show">Did not show up</SelectItem>
              <SelectItem value="wrong_details">Details do not match</SelectItem>
              <SelectItem value="rude">Rude or unsafe behaviour</SelectItem>
              <SelectItem value="asked_for_money">Asked for money outside the app</SelectItem>
              <SelectItem value="other">Something else</SelectItem>
            </SelectContent>
          </Select>
          <Textarea value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} placeholder="What happened?" className="rounded-xl" />
          <DialogFooter>
            <Button variant="outline" className="rounded-full" onClick={() => setReportOpen(false)}>Cancel</Button>
            <Button className="rounded-full" onClick={submitReport}>Send report</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}