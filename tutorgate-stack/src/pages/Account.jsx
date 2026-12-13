import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle2, Loader2, Mail, Phone } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';

export default function Account() {
  const { user } = useAuth();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [channel, setChannel] = useState('email');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    setFullName(user.full_name || '');
    setPhone(user.phone || '');
    (async () => {
      const page = await base44.entities.TutorProfile.filter({ created_by_id: user.id }, { limit: 1 });
      const tutor = page.items?.[0] || null;
      setProfile(tutor);
      if (tutor?.notify_channel) setChannel(tutor.notify_channel);
      if (!phone && tutor?.contact_phone) setPhone(tutor.contact_phone);
    })();
  }, [user.id]);

  const save = async () => {
    if (!phone.trim()) {
      toast({ title: 'Phone number required', description: 'Add a mobile number so we can reach you.', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      await base44.auth.updateMe({ full_name: fullName.trim(), phone: phone.trim() });
      if (profile) {
        await base44.entities.TutorProfile.update(profile.id, {
          contact_phone: phone.trim(),
          contact_email: user.email,
          notify_channel: channel,
          display_name: fullName.trim() || profile.display_name,
        });
      }
      setSaved(true);
      toast({ title: 'Contact details saved' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Account</p>
      <h1 className="mt-2 font-heading font-semibold text-page-title">Contact details</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Every TutorGate account keeps an email and a phone number on file, so exam results and tutor replies never go missing.
      </p>

      <div className="paper-card mt-8 space-y-5 p-6 sm:p-8">
        <div>
          <Label>Email address</Label>
          <div className="relative mt-1.5">
            <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={user.email} readOnly className="h-11 rounded-xl bg-secondary/60 pl-10" />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Your email is used to sign in and cannot be changed here.</p>
        </div>

        <div>
          <Label htmlFor="phone">Phone number <span className="text-accent">*</span></Label>
          <div className="relative mt-1.5">
            <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="phone" type="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setSaved(false); }} className="h-11 rounded-xl pl-10" placeholder="+233 24 000 0000" />
          </div>
          {user.phone ? (
            <p className="mt-1 inline-flex items-center gap-1 text-xs text-primary"><CheckCircle2 className="h-3.5 w-3.5" />Phone on file</p>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">Add a number to complete your signup.</p>
          )}
        </div>

        <div>
          <Label htmlFor="name">Full name</Label>
          <Input id="name" value={fullName} onChange={(e) => { setFullName(e.target.value); setSaved(false); }} className="mt-1.5 h-11 rounded-xl" placeholder="Your name" />
        </div>

        {profile && (
          <div>
            <Label>How should we reach you?</Label>
            <Select value={channel} onValueChange={(v) => { setChannel(v); setSaved(false); }}>
              <SelectTrigger className="mt-1.5 h-11 rounded-xl"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="email">Email</SelectItem>
                <SelectItem value="sms">SMS to my phone</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-2">
          {saved ? <span className="text-xs text-primary">Saved</span> : <span />}
          <Button onClick={save} disabled={saving} className="rounded-full px-6">
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save changes
          </Button>
        </div>
      </div>
    </div>
  );
}