import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { DAYS, LEVELS, SUBJECTS } from '@/lib/catalog';
import NeighbourhoodPicker from '@/components/NeighbourhoodPicker';
import RefereeInputs from "@/components/admin/tutor/RefereeInputs";import { Check, Loader2, Upload } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';

const emptyForm = {
  track: 'professional',
  major_subject: '',
  minor_subject: '',
  levels: [],
  years_experience: '',
  rate_per_hour: '',
  days_per_week: '2',
  available_days: [],
  display_name: '',
  area: '',
  region: '',
  district: '',
  neighbourhood: '',
  area_label: '',
  salary_min: '',
  salary_max: '',
  salary_unit: 'per_month',
  session_minutes: '60',
  current_school: '',
  last_school: '',
  education_programme: '',
  licence_number: '',
  school_document_reference: '',
  referees: [
    { name: '', role: '', endorsement: '', signature_date: '', stamp: false, document: '' },
    { name: '', role: '', endorsement: '', signature_date: '', stamp: false, document: '' },
  ],
  bio: '',
  contact_email: '',
  contact_phone: '',
  notify_channel: 'email',
  consent_accepted: false,
  verification_consent: false,
};

export default function ApplyTutor() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(emptyForm);
  const [existing, setExisting] = useState(null);
  const [docs, setDocs] = useState({ ntc_document: '', appointment_letter_document: '', promotion_letter_document: '', student_id_document: '', school_certificate_document: '', school_reference_document: '' });
  const [uploading, setUploading] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const page = await base44.entities.TutorProfile.filter({ created_by_id: user.id }, { limit: 1 });
      const profile = page.items?.[0];
      if (!profile) return;
      setExisting(profile);
      setForm({
        ...emptyForm,
        ...Object.fromEntries(Object.keys(emptyForm).map((k) => [k, profile[k] ?? emptyForm[k]])),
        years_experience: String(profile.years_experience ?? ''),
        rate_per_hour: String(profile.rate_per_hour ?? ''),
        days_per_week: String(profile.days_per_week ?? '2'),
      });
      setDocs({
        ntc_document: profile.ntc_document || '',
        appointment_letter_document: profile.appointment_letter_document || '',
        promotion_letter_document: profile.promotion_letter_document || '',
        student_id_document: profile.student_id_document || '',
        school_certificate_document: profile.school_certificate_document || '',
      });
    })();
  }, [user.id]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const toggleArray = (key, value) =>
    setForm((f) => ({ ...f, [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value] }));

  const upload = async (key, file) => {
    if (!file) return;
    setUploading(key);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      setDocs((d) => ({ ...d, [key]: file_uri }));
      toast({ title: 'Document attached', description: 'Stored privately — only the review desk can open it.' });
    } catch (err) {
      toast({ title: 'Upload failed', description: err.message, variant: 'destructive' });
    } finally {
      setUploading('');
    }
  };

  const validateStep = () => {
    if (step === 1) {
      if (!form.major_subject || !form.rate_per_hour || form.levels.length === 0) {
        setError('Choose your main subject, hourly rate and at least one level.');
        return false;
      }
    }
    if (step === 2 && form.track === 'professional' && !form.licence_number) {
      setError('Add your NTC licence number, or switch to the specialist track.');
      return false;
    }
    return true;
  };

  const next = () => {
    setError('');
    if (validateStep()) setStep((s) => Math.min(3, s + 1));
  };

  const submit = async () => {
    setError('');
    if (!form.contact_email.trim() || !form.contact_phone.trim()) {
      setError('Email and phone number are both required so families and TutorGate can reach you.');
      return;
    }
    if (!form.verification_consent) {
      setError('Please confirm the two-stage verification agreement before continuing.');
      return;
    }
    if (!form.consent_accepted) {
      setError('Please accept the tutor terms and privacy notice.');
      return;
    }
    setSubmitting(true);
    try {
      const { verification_consent, ...formFields } = form;
      const payload = {
        ...formFields,
        major_subject_name: SUBJECTS.find((s) => s.slug === form.major_subject)?.name || form.major_subject,
        minor_subject_name: SUBJECTS.find((s) => s.slug === form.minor_subject)?.name || form.minor_subject,
        years_experience: Number(form.years_experience) || 0,
        rate_per_hour: Number(form.rate_per_hour) || 0,
        days_per_week: Number(form.days_per_week) || 1,
        salary_min: Number(form.salary_min) || 0,
        salary_max: Number(form.salary_max) || 0,
        session_minutes: Number(form.session_minutes) || 60,
        display_name: form.display_name || user.full_name || 'Tutor',
        status: 'active',
        ...docs,
      };

      if (existing) {
        await base44.entities.TutorProfile.update(existing.id, payload);
        toast({ title: 'Profile updated', description: 'Your listing is live.' });
      } else {
        const res = await base44.functions.invoke('mintPublicId', { type: 'tutor' });
        const publicId = res.data.id_string;
        await base44.entities.TutorProfile.create({
          ...payload,
          public_id: publicId,
          status: 'suspended',
          verification_status: 'pending',
          subscription_status: 'expired',
          click_count: 0,
        });
        toast({ title: 'Application received', description: `Your tutor ID ${publicId} is pending verification. We will activate it once your details are checked.` });
      }
      await base44.auth.updateMe({ account_type: 'tutor', phone: form.contact_phone, full_name: form.display_name || user.full_name });
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Could not save your profile');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">For tutors</p>
      <h1 className="mt-2 font-heading font-semibold text-page-title">{existing ? 'Update your tutor profile' : 'List yourself on TutorGate'}</h1>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
        Families search by subject, level and area. Your profile shows a TUG ID and your subjects — your real name and phone stay private until you reply in chat.
      </p>

      <div className="mt-8">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Step {step} of 3</span>
          <span>{['Subjects & rate', 'Credentials', 'Contact & bio'][step - 1]}</span>
        </div>
        <Progress value={(step / 3) * 100} className="mt-2 h-1.5" />
      </div>

      <div className="paper-card mt-6 p-6 sm:p-8">
        {step === 1 && (
          <div className="space-y-5">
            <div>
              <Label className="mb-2 block">Tutor track</Label>
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  ['professional', 'Professional teacher', 'Licensed teacher with NTC credentials'],
                  ['non_professional', 'Specialist tutor', 'University student or subject specialist'],
                ].map(([value, title, blurb]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => set('track', value)}
                    className={`rounded-2xl border p-4 text-left transition ${form.track === value ? 'border-primary bg-secondary' : 'border-border hover:border-primary/40'}`}
                  >
                    <p className="font-heading text-sm font-semibold">{title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{blurb}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Main subject</Label>
                <Select value={form.major_subject} onValueChange={(v) => set('major_subject', v)}>
                  <SelectTrigger className="mt-1.5 rounded-xl"><SelectValue placeholder="Choose a subject" /></SelectTrigger>
                  <SelectContent>{SUBJECTS.map((s) => <SelectItem key={s.slug} value={s.slug}>{s.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Second subject (optional)</Label>
                <Select value={form.minor_subject} onValueChange={(v) => set('minor_subject', v)}>
                  <SelectTrigger className="mt-1.5 rounded-xl"><SelectValue placeholder="None" /></SelectTrigger>
                  <SelectContent>{SUBJECTS.map((s) => <SelectItem key={s.slug} value={s.slug}>{s.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Hourly rate (GHS)</Label>
                <Input type="number" min="0" value={form.rate_per_hour} onChange={(e) => set('rate_per_hour', e.target.value)} className="mt-1.5 rounded-xl" placeholder="60" />
              </div>
              <div>
                <Label>Years of experience</Label>
                <Input type="number" min="0" value={form.years_experience} onChange={(e) => set('years_experience', e.target.value)} className="mt-1.5 rounded-xl" placeholder="3" />
              </div>
            </div>

            <div>
              <Label className="mb-2 block">Levels you teach</Label>
              <div className="flex flex-wrap gap-2">
                {LEVELS.map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => toggleArray('levels', l)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${form.levels.includes(l) ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-primary/40'}`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Days per week</Label>
                <Input type="number" min="1" max="7" value={form.days_per_week} onChange={(e) => set('days_per_week', e.target.value)} className="mt-1.5 rounded-xl" />
              </div>
              <div>
                <Label className="mb-2 block">Available days</Label>
                <div className="flex flex-wrap gap-1.5">
                  {DAYS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleArray('available_days', d)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${form.available_days.includes(d) ? 'border-primary bg-primary text-primary-foreground' : 'border-border'}`}
                    >
                      {d.slice(0, 3)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Salary min (GHS)</Label>
                <Input type="number" min="0" value={form.salary_min} onChange={(e) => set('salary_min', e.target.value)} className="mt-1.5 rounded-xl" placeholder="500" />
              </div>
              <div>
                <Label>Salary max (GHS)</Label>
                <Input type="number" min="0" value={form.salary_max} onChange={(e) => set('salary_max', e.target.value)} className="mt-1.5 rounded-xl" placeholder="600" />
              </div>
              <div>
                <Label>Salary unit</Label>
                <Select value={form.salary_unit} onValueChange={(v) => set('salary_unit', v)}>
                  <SelectTrigger className="mt-1.5 rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="per_month">Per month</SelectItem>
                    <SelectItem value="per_week">Per week</SelectItem>
                    <SelectItem value="per_session">Per session</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Session length (minutes)</Label>
                <Input type="number" min="15" max="240" value={form.session_minutes} onChange={(e) => set('session_minutes', e.target.value)} className="mt-1.5 rounded-xl" />
              </div>
            </div>
            </div>
            )}

        {step === 2 && (
          <div className="space-y-5">
            {form.track === 'professional' ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label>NTC licence number</Label>
                    <Input value={form.licence_number} onChange={(e) => set('licence_number', e.target.value)} className="mt-1.5 rounded-xl" placeholder="NTC/2019/10234" />
                  </div>
                  <div>
                    <Label>Programme studied</Label>
                    <Input value={form.education_programme} onChange={(e) => set('education_programme', e.target.value)} className="mt-1.5 rounded-xl" placeholder="B.Ed Basic Education" />
                  </div>
                  <div>
                    <Label>Current school</Label>
                    <Input value={form.current_school} onChange={(e) => set('current_school', e.target.value)} className="mt-1.5 rounded-xl" placeholder="Achimota Basic School" />
                  </div>
                  <div>
                    <Label>Previous school</Label>
                    <Input value={form.last_school} onChange={(e) => set('last_school', e.target.value)} className="mt-1.5 rounded-xl" />
                  </div>
                </div>

              </>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label>Programme studied</Label>
                    <Input value={form.education_programme} onChange={(e) => set('education_programme', e.target.value)} className="mt-1.5 rounded-xl" placeholder="BSc Mathematics" />
                  </div>
                  <div>
                    <Label>Current institution</Label>
                    <Input value={form.current_school} onChange={(e) => set('current_school', e.target.value)} className="mt-1.5 rounded-xl" placeholder="University of Ghana" />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label>School document number / reference</Label>
                    <Input value={form.school_document_reference} onChange={(e) => set('school_document_reference', e.target.value)} className="mt-1.5 rounded-xl" placeholder="Current school letter ref" />
                  </div>
                </div>

                <div className="rounded-2xl border border-dashed border-border p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">Current school document / reference letter</p>
                      <p className="text-xs text-muted-foreground">{docs.school_reference_document ? 'Attached (stored privately)' : 'PDF or photo, stored privately'}</p>
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-border px-4 py-2 text-xs font-medium hover:bg-secondary">
                      {uploading === 'school_reference_document' ? <Loader2 className="h-4 w-4 animate-spin" /> : docs.school_reference_document ? <Check className="h-4 w-4 text-primary" /> : <Upload className="h-4 w-4" />}
                      {docs.school_reference_document ? 'Replace' : 'Upload'}
                      <input type="file" accept="image/*,.pdf" className="hidden" onChange={(e) => upload('school_reference_document', e.target.files?.[0])} />
                    </label>
                  </div>
                </div>

                <div>
                  <Label className="mb-2 block">Two referees</Label>
                  <RefereeInputs referees={form.referees} onChange={(v) => set('referees', v)} />
                </div>
              </>
            )}
            <p className="text-xs leading-relaxed text-muted-foreground">
              Your documents are never shown on your public profile. They are used only to confirm your credentials.
            </p>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Full name</Label>
                <Input value={form.display_name} onChange={(e) => set('display_name', e.target.value)} className="mt-1.5 rounded-xl" placeholder={user.full_name || 'Your name'} />
              </div>
              <div>
                <Label>Email <span className="text-accent">*</span></Label>
                <Input type="email" value={form.contact_email} onChange={(e) => set('contact_email', e.target.value)} className="mt-1.5 rounded-xl" placeholder="you@example.com" />
              </div>
              <div>
                <Label>Phone number <span className="text-accent">*</span></Label>
                <Input type="tel" value={form.contact_phone} onChange={(e) => set('contact_phone', e.target.value)} className="mt-1.5 rounded-xl" placeholder="+233 24 000 0000" />
              </div>
              <div>
                <Label>Preferred updates</Label>
                <Select value={form.notify_channel} onValueChange={(v) => set('notify_channel', v)}>
                  <SelectTrigger className="mt-1.5 rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="email">Email</SelectItem>
                    <SelectItem value="sms">SMS</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="mt-4">
              <Label className="mb-1.5 block">Where you teach (region → district → neighbourhood)</Label>
              <NeighbourhoodPicker
                value={{ region: form.region, district: form.district, neighbourhood: form.neighbourhood }}
                onChange={(v) => { set('region', v.region); set('district', v.district); set('neighbourhood', v.neighbourhood); set('area_label', v.area_label); set('area', v.neighbourhood); }}
              />
            </div>

            <div>
              <Label>Short bio</Label>
              <Textarea value={form.bio} onChange={(e) => set('bio', e.target.value)} className="mt-1.5 min-h-[110px] rounded-xl" placeholder="How you teach, what results families can expect, and the kind of learner you work best with." />
            </div>

            <label className="flex items-start gap-3 rounded-2xl bg-secondary/60 p-4">
              <Checkbox checked={form.verification_consent} onCheckedChange={(v) => set('verification_consent', Boolean(v))} className="mt-0.5" />
              <span className="text-xs leading-relaxed text-muted-foreground">
                I understand and agree that first verification is completed before my sign-up is approved, and second verification takes place when meeting parents.
              </span>
            </label>

            <label className="flex items-start gap-3 rounded-2xl bg-secondary/60 p-4">
              <Checkbox checked={form.consent_accepted} onCheckedChange={(v) => set('consent_accepted', Boolean(v))} className="mt-0.5" />
              <span className="text-xs leading-relaxed text-muted-foreground">
                I agree to the tutor terms and privacy notice. TutorGate may contact me by email or phone about my listing,
                and my contact details are shared with a family only after I reply to their conversation.
              </span>
            </label>

            <div className="rounded-2xl border border-border/70 p-4 text-sm">
              <p className="font-heading font-semibold">14-day free listing trial</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Your profile goes live immediately and stays free for 14 days. No card is taken now; you will be asked before any paid renewal.
              </p>
            </div>
          </div>
        )}

        {error && <p className="mt-4 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}

        <div className="mt-6 flex items-center justify-between gap-3">
          <Button variant="ghost" className="rounded-full" onClick={() => setStep((s) => Math.max(1, s - 1))} disabled={step === 1}>
            Back
          </Button>
          {step < 3 ? (
            <Button className="rounded-full px-6" onClick={next}>Continue</Button>
          ) : (
            <Button className="rounded-full px-6" onClick={submit} disabled={submitting}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {existing ? 'Save profile' : 'Publish my profile'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}