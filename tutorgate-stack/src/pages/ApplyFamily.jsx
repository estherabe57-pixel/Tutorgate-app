import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import { SUBJECTS, LEVELS, DAYS } from '@/lib/catalog';
import NeighbourhoodPicker from '@/components/NeighbourhoodPicker';

const emptyWard = { name: '', level: '', subjects: [], days_per_week: 1, preferred_days: [] };

export default function ApplyFamily() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ display_name: '', contact_email: '', contact_phone: '', budget_min: '', budget_max: '', budget_unit: 'per_month', consent_accepted: false });
  const [wards, setWards] = useState([{ ...emptyWard }]);
  const [area, setArea] = useState({ region: '', district: '', neighbourhood: '', area_label: '' });
  const [existing, setExisting] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const page = await base44.entities.FamilyProfile.filter({ created_by_id: user.id }, { limit: 1 });
      const p = page.items?.[0];
      if (p) {
        setExisting(p);
        setForm({
          display_name: p.display_name || '',
          contact_email: p.contact_email || '',
          contact_phone: p.contact_phone || '',
          budget_min: String(p.budget_min ?? ''),
          budget_max: String(p.budget_max ?? ''),
          budget_unit: p.budget_unit || 'per_month',
          consent_accepted: p.consent_accepted || false,
        });
        setWards(p.wards && p.wards.length ? p.wards : [{ ...emptyWard }]);
        setArea({ region: p.region || '', district: p.district || '', neighbourhood: p.neighbourhood || '', area_label: p.area_label || '' });
      }
      setLoading(false);
    })();
  }, [user.id]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setWard = (i, k, v) => setWards((ws) => ws.map((w, idx) => (idx === i ? { ...w, [k]: v } : w)));
  const toggleSubject = (i, s) => setWards((ws) => ws.map((w, idx) => (idx === i ? { ...w, subjects: w.subjects.includes(s) ? w.subjects.filter((x) => x !== s) : [...w.subjects, s] } : w)));
  const toggleDay = (i, d) => setWards((ws) => ws.map((w, idx) => (idx === i ? { ...w, preferred_days: w.preferred_days.includes(d) ? w.preferred_days.filter((x) => x !== d) : [...w.preferred_days, d] } : w)));

  const submit = async () => {
    setError('');
    if (!form.contact_email.trim() || !form.contact_phone.trim()) { setError('Email and phone are both required.'); return; }
    if (!area.region || !area.district || !area.neighbourhood) { setError('Choose your region, district and neighbourhood.'); return; }
    const bmin = Number(form.budget_min) || 0;
    const bmax = Number(form.budget_max) || 0;
    if (bmin && bmax && bmin > bmax) { setError('Minimum budget cannot be above maximum.'); return; }
    if (!form.consent_accepted) { setError('Please accept the terms to continue.'); return; }
    setSubmitting(true);
    try {
      const payload = {
        display_name: form.display_name || user.full_name || 'Family',
        contact_email: form.contact_email,
        contact_phone: form.contact_phone,
        budget_min: bmin,
        budget_max: bmax,
        budget_unit: form.budget_unit,
        wards: wards.map((w) => ({ ...w, days_per_week: Number(w.days_per_week) || 1 })),
        region: area.region,
        district: area.district,
        neighbourhood: area.neighbourhood,
        area_label: area.area_label,
        consent_accepted: true,
        status: 'active',
      };
      await base44.auth.updateMe({ account_type: 'family', phone: form.contact_phone, display_name: payload.display_name }).catch(() => {});
      if (existing) {
        await base44.entities.FamilyProfile.update(existing.id, payload);
        toast({ title: 'Family profile updated' });
      } else {
        const res = await base44.functions.invoke('mintPublicId', { type: 'family' });
        const id_string = res.data.id_string;
        await base44.entities.FamilyProfile.create({ ...payload, public_id: id_string, owner_user_id: user.id });
        toast({ title: 'Your family ID is ready', description: id_string });
      }
      navigate('/my-id');
    } catch (e) {
      setError(e.message || 'Could not save');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">For families</p>
      <h1 className="mt-2 font-heading font-semibold text-page-title">{existing ? 'Update your family profile' : 'Create your family profile'}</h1>
      <p className="mt-2 text-sm text-muted-foreground">Tell tutors what your ward needs and your budget. Your real name and phone stay private until you reply in chat.</p>

      <div className="paper-card mt-8 space-y-6 p-6 sm:p-8">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><Label>Your name (private)</Label><Input value={form.display_name} onChange={(e) => set('display_name', e.target.value)} className="mt-1.5 rounded-xl" placeholder={user.full_name || 'Your name'} /></div>
          <div><Label>Email <span className="text-accent">*</span></Label><Input type="email" value={form.contact_email} onChange={(e) => set('contact_email', e.target.value)} className="mt-1.5 rounded-xl" /></div>
          <div><Label>Phone <span className="text-accent">*</span></Label><Input type="tel" value={form.contact_phone} onChange={(e) => set('contact_phone', e.target.value)} className="mt-1.5 rounded-xl" placeholder="+233 24 000 0000" /></div>
          <div><Label>Budget unit</Label><Select value={form.budget_unit} onValueChange={(v) => set('budget_unit', v)}><SelectTrigger className="mt-1.5 rounded-xl"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="per_month">Per month</SelectItem><SelectItem value="per_week">Per week</SelectItem><SelectItem value="per_session">Per session</SelectItem></SelectContent></Select></div>
          <div><Label>Budget min (GHS)</Label><Input type="number" min="0" value={form.budget_min} onChange={(e) => set('budget_min', e.target.value)} className="mt-1.5 rounded-xl" placeholder="400" /></div>
          <div><Label>Budget max (GHS)</Label><Input type="number" min="0" value={form.budget_max} onChange={(e) => set('budget_max', e.target.value)} className="mt-1.5 rounded-xl" placeholder="600" /></div>
        </div>

        <div>
          <Label className="mb-1.5 block">Where lessons should happen</Label>
          <NeighbourhoodPicker value={area} onChange={setArea} />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <Label>Wards</Label>
            <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => setWards((ws) => [...ws, { ...emptyWard }])}><Plus className="mr-1 h-4 w-4" />Add ward</Button>
          </div>
          <div className="mt-3 space-y-4">
            {wards.map((w, i) => (
              <div key={i} className="rounded-2xl border border-border/70 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">Ward {i + 1}</p>
                  {wards.length > 1 && <button type="button" onClick={() => setWards((ws) => ws.filter((_, idx) => idx !== i))}><Trash2 className="h-4 w-4 text-muted-foreground" /></button>}
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div><Label>Ward's name (only you see it)</Label><Input value={w.name} onChange={(e) => setWard(i, 'name', e.target.value)} className="mt-1.5 rounded-xl" placeholder="Ama" /></div>
                  <div><Label>Level</Label><Select value={w.level} onValueChange={(v) => setWard(i, 'level', v)}><SelectTrigger className="mt-1.5 rounded-xl"><SelectValue placeholder="Choose level" /></SelectTrigger><SelectContent>{LEVELS.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent></Select></div>
                </div>
                <Label className="mt-3 block">Subjects needed</Label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">{SUBJECTS.map((s) => (
                  <button key={s.slug} type="button" onClick={() => toggleSubject(i, s.slug)} className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${w.subjects.includes(s.slug) ? 'border-primary bg-primary text-primary-foreground' : 'border-border'}`}>{s.name}</button>
                ))}</div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div><Label>Days per week</Label><Input type="number" min="1" max="7" value={w.days_per_week} onChange={(e) => setWard(i, 'days_per_week', e.target.value)} className="mt-1.5 rounded-xl" /></div>
                  <div><Label>Preferred days</Label><div className="mt-1.5 flex flex-wrap gap-1.5">{DAYS.map((d) => (
                    <button key={d} type="button" onClick={() => toggleDay(i, d)} className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${w.preferred_days.includes(d) ? 'border-primary bg-primary text-primary-foreground' : 'border-border'}`}>{d.slice(0, 3)}</button>
                  ))}</div></div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <label className="flex items-start gap-3 rounded-2xl bg-secondary/60 p-4">
          <Checkbox checked={form.consent_accepted} onCheckedChange={(v) => set('consent_accepted', Boolean(v))} className="mt-0.5" />
          <span className="text-xs leading-relaxed text-muted-foreground">I agree to the terms and privacy notice. My ward is under 18 and has no separate account; I give consent and will monitor their trial exams.</span>
        </label>

        {error && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        <div className="flex justify-end">
          <Button className="rounded-full px-6" onClick={submit} disabled={submitting}>
            {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{existing ? 'Save profile' : 'Create my family ID'}
          </Button>
        </div>
      </div>
    </div>
  );
}