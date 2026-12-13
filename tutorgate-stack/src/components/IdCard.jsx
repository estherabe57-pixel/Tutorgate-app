import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Copy, Share2, Pencil, MessageCircle, Loader2 } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import ReportButton from '@/components/ReportButton';
import { cedi } from '@/lib/catalog';
import { useAuth } from '@/lib/AuthContext';
import { openConversationWithTutor } from '@/lib/chat';

const TYPE_LABEL = { tutor: 'Tutor', family: 'Family', school: 'School' };

function unitWord(u) {
  return u === 'per_month' ? 'a month' : u === 'per_week' ? 'a week' : u === 'per_session' ? 'per session' : '';
}
function editLink(t) {
  return t === 'tutor' ? '/tutor/apply' : t === 'family' ? '/apply-family' : '/apply-school';
}

function Field({ label, children }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <div className="mt-1">{children}</div>
    </div>
  );
}

export default function IdCard({ profile, idType, isOwner }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [starting, setStarting] = useState(false);
  if (!profile) return null;
  const publicUrl = `${window.location.origin}/id/${profile.public_id}`;

  const startChat = async () => {
    setStarting(true);
    try {
      const conv = await openConversationWithTutor(profile, user);
      navigate(`/messages?c=${conv.id}`);
    } catch (e) {
      toast({ title: 'Could not open chat', description: e.message, variant: 'destructive' });
    } finally {
      setStarting(false);
    }
  };
  const qr = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(publicUrl)}`;

  const copy = () => {
    navigator.clipboard?.writeText(profile.public_id);
    toast({ title: 'ID copied' });
  };
  const share = () => {
    const text = `Find me as ${profile.public_id} on TutorGate GH${profile.area_label ? ` — ${profile.area_label}` : ''}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div className="paper-card overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/70 p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">{TYPE_LABEL[idType]} ID</p>
          <p className="mt-1 font-heading text-3xl font-semibold tracking-tight">{profile.public_id}</p>
          <p className="mt-1 text-sm text-muted-foreground">{profile.area_label || 'Area not set'}</p>
        </div>
        <img src={qr} alt={`QR code for ${profile.public_id}`} className="h-24 w-24 rounded-xl border border-border/70 bg-white p-1" />
      </div>

      <div className="grid gap-6 p-6 sm:grid-cols-2">
        {idType === 'tutor' && (
          <>
            <Field label="Subjects">
              <p className="text-sm">{[profile.major_subject_name, profile.minor_subject_name].filter(Boolean).join(', ') || '—'}</p>
            </Field>
            <Field label="Levels">
              <div className="flex flex-wrap gap-1.5">{(profile.levels || []).map((l) => <Badge key={l} variant="secondary">{l}</Badge>)}</div>
            </Field>
            <Field label="Days per week">{profile.days_per_week || '—'}</Field>
            <Field label="Salary range">
              <p className="text-sm">
                {profile.salary_min && profile.salary_max
                  ? `${cedi(profile.salary_min)} – ${cedi(profile.salary_max)} ${unitWord(profile.salary_unit)}`
                  : profile.rate_per_hour ? `${cedi(profile.rate_per_hour)} / hour` : '—'}
              </p>
            </Field>
            <Field label="Experience">{profile.years_experience ? `${profile.years_experience} yrs` : '—'}</Field>
            <Field label="Track">{profile.track === 'professional' ? 'Professional teacher' : profile.track === 'non_professional' ? 'Specialist tutor' : '—'}</Field>
          </>
        )}
        {idType === 'family' && (
          <>
            <Field label="Wards">
              <ul className="space-y-1 text-sm">
                {(profile.wards || []).map((w, i) => (
                  <li key={i}>{w.name || 'Ward'} — {w.level}; {(w.subjects || []).join(', ') || 'subjects'}; {w.days_per_week || 0} days/wk</li>
                ))}
              </ul>
            </Field>
            <Field label="Budget range">
              <p className="text-sm">{profile.budget_min && profile.budget_max ? `${cedi(profile.budget_min)} – ${cedi(profile.budget_max)} ${unitWord(profile.budget_unit)}` : '—'}</p>
            </Field>
          </>
        )}
        {idType === 'school' && (
          <>
            <Field label="School name (private chat only)"><p className="text-sm">{isOwner ? (profile.school_name || '—') : 'Shared after contact'}</p></Field>
            <Field label="Type">{profile.school_type || '—'}</Field>
            <Field label="Levels"><div className="flex flex-wrap gap-1.5">{(profile.levels_offered || []).map((l) => <Badge key={l} variant="secondary">{l}</Badge>)}</div></Field>
            <Field label="Programmes"><p className="text-sm">{(profile.programmes || []).join(', ') || '—'}</p></Field>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border/70 p-6">
        <Button variant="outline" className="rounded-full" onClick={copy}><Copy className="mr-2 h-4 w-4" />Copy ID</Button>
        <Button variant="outline" className="rounded-full" onClick={share}><Share2 className="mr-2 h-4 w-4" />Share on WhatsApp</Button>
        {isOwner ? (
          <Button asChild className="ml-auto rounded-full"><Link to={editLink(idType)}><Pencil className="mr-2 h-4 w-4" />Edit profile</Link></Button>
        ) : (
          <>
            {idType === 'tutor' && (
              <>
                <Button variant="outline" className="rounded-full" onClick={() => navigate(`/tutors/${profile.id}`)}>View profile</Button>
                <Button className="ml-auto rounded-full" onClick={startChat} disabled={starting}>
                  {starting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <MessageCircle className="mr-2 h-4 w-4" />}
                  Message
                </Button>
              </>
            )}
            <ReportButton targetType={idType} targetPublicId={profile.public_id} targetProfileId={profile.id} />
          </>
        )}
      </div>
    </div>
  );
}
