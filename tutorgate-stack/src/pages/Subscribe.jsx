import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { cedi } from '@/lib/catalog';
import { AlertCircle, CreditCard, Loader2, ShieldCheck, Sparkles } from 'lucide-react';

const TRACK_PRICE = { professional: 10, non_professional: 20 };
const TRACK_LABEL = { professional: 'Professional Tutor', non_professional: 'Specialist Tutor' };

export default function Subscribe() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const page = await base44.entities.TutorProfile.filter({ created_by_id: user.id }, { limit: 1 });
      setProfile(page.items?.[0] || null);
      setLoading(false);
    })();
  }, [user.id]);

  const start = async () => {
    setError('');
    setStarting(true);
    try {
      const callback_url = `${window.location.origin}/payment-return`;
      const res = await base44.functions.invoke('initiatePaystackPayment', { plan_type: 'tutor', callback_url });
      if (res.data?.error) throw new Error(res.data.error);
      window.location.href = res.data.authorization_url;
    } catch (err) {
      setError(err.message || 'Could not start payment');
      setStarting(false);
    }
  };

  const track = profile?.track || 'professional';
  const price = TRACK_PRICE[track] ?? 10;
  const label = TRACK_LABEL[track] || 'Professional Tutor';
  const isActive = profile?.subscription_status === 'active';

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Tutor subscription</p>
      <h1 className="mt-2 font-heading font-semibold text-page-title">Activate your annual listing</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Your TutorGate listing stays live for 12 months once your subscription is active. The tier is set by your
        track — professional tutors pay {cedi(10)}, specialist (non-professional) tutors pay {cedi(20)} per year.
      </p>

      {loading ? (
        <Skeleton className="mt-8 h-64 rounded-3xl" />
      ) : !profile ? (
        <div className="paper-card mt-8 flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 text-primary" />
            <div>
              <p className="font-heading text-base font-semibold">You don’t have a tutor profile yet</p>
              <p className="text-xs text-muted-foreground">Create your profile first, then subscribe to publish it.</p>
            </div>
          </div>
          <Button asChild className="rounded-full"><Link to="/tutor/apply">Become a tutor</Link></Button>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-[1.2fr_1fr]">
          <div className="paper-card p-6 sm:p-8">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
                <p className="mt-1 font-heading font-semibold text-price">{cedi(price)}<span className="text-base font-normal text-muted-foreground">/yr</span></p>
              </div>
              <Badge variant="secondary" className="rounded-full capitalize">{profile.subscription_status || 'trial'}</Badge>
            </div>
            <ul className="mt-6 space-y-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" />Public profile visible to families for 12 months</li>
              <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" />Unlimited family enquiries through TutorGate</li>
              <li className="flex items-center gap-2"><CreditCard className="h-4 w-4 text-primary" />Secure payment through Paystack</li>
            </ul>
            {profile.subscription_ends_date && (
              <p className="mt-5 text-xs text-muted-foreground">
                {isActive ? `Active until ${profile.subscription_ends_date}` : `Last ended ${profile.subscription_ends_date}`}
              </p>
            )}
            <Button className="mt-6 w-full rounded-full" onClick={start} disabled={starting}>
              {starting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CreditCard className="mr-2 h-4 w-4" />}
              {isActive ? `Renew for another year · ${cedi(price)}` : `Pay ${cedi(price)} with Paystack`}
            </Button>
            {error && <p className="mt-4 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
          </div>
          <aside className="rounded-2xl border border-border/70 bg-card p-5 text-xs leading-relaxed text-muted-foreground">
            <p className="font-heading text-sm font-semibold text-foreground">Why the tier differs</p>
            <p className="mt-2">Professional-track tutors (NTC-licensed, appointment letter) subscribe at {cedi(10)}/year.</p>
            <p className="mt-2">Specialist-track tutors (non-professional) subscribe at {cedi(20)}/year, reflecting extra verification steps.</p>
            <p className="mt-2">Your track is set when you create or edit your tutor profile.</p>
          </aside>
        </div>
      )}
    </div>
  );
}