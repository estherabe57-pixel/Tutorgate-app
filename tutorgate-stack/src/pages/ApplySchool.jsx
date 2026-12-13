import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2 } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import { LEVELS } from '@/lib/catalog';
import NeighbourhoodPicker from '@/components/NeighbourhoodPicker';

const SCHOOL_TYPES = [
  ['basic', 'Basic school'],
  ['jhs', 'JHS'],
  ['shs', 'SHS'],
  ['technical', 'Technical'],
  ['vocational', 'Vocational'],
  ['mixed', 'Mixed'],
];

export default function ApplySchool() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ school_name: '', school_type: 'basic', programmes: '', contact_email: '', contact_phone: '', consent_accepted: false });
  const [levels, setLevels] = useState([]);
  const [area, setArea] = useState({ region: '', district: '', neighbourhood: '', area_label: '' });
  const [existing, setExisting] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const page = await base44.entities.SchoolProfile.filter({ created_by_id: user.id }, { limit: 1 });
      const p = page.items?.[0];
      if (p) {
        setExisting(p);
        setForm({ school_name: p.school_name || '', school_type: p.school_type || 'basic', programmes: (p.programmes || []).join(', '), contact_email: p.contact_email || '', contact_phone: p.contact_phone || '', consent_accepted: p.consent_accepted || false });
        setLevels(p.levels_offered || []);
        setArea({ region: p.region || '', district: p.district || '', neighbourhood: p.neighbourhood || '', area_label: p.area_label || '' });
      }
      setLoading(false);
    })();
  }, [user.id]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const toggleLevel = (l) => setLevels((ls) => (ls.includes(l) ? ls.filter((x) => x !== l) : [...ls, l]));

  const submit = async () => {
    setError('');
    if (!form.school_name.trim() || !form.contact_email.trim() || !form.contact_phone.trim()) { setError('School name, email and phone are required.'); return; }
    if (!area.region || !area.district || !area.neighbourhood) { setError('Choose your region, district and neighbourhood.'); return; }
    if (!form.consent_accepted) { setError('Please accept the terms.'); return; }
    setSubmitting(true);
    try {
      const payload = {
        school_name: form.school_name,
        school_type: form.school_type,
        programmes: form.programmes.split(',').map((s) => s.trim()).filter(Boolean),
        levels_offered: levels,
        region: area.region,
        district: area.district,
        neighbourhood: area.neighbourhood,
        area_label: area.area_label,
        contact_email: form.contact_email,
        contact_phone: form.contact_phone,
        consent_accepted: true,
        status: 'active',
      };
      await base44.auth.updateMe({ account_type: 'school', phone: form.contact_phone }).catch(() => {});
      if (existing) {
        await base44.entities.SchoolProfile.update(existing.id, payload);
        toast({ title: 'School profile updated' });
      } else {
        const res = await base44.functions.invoke('mintPublicId', { type: 'school' });
        const id_string = res.data.id_string;
        await base44.entities.SchoolProfile.create({ ...payload, public_id: id_string, owner_user_id: user.id });
        toast({ title: 'Your school ID is ready', description: id_string });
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
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">For schools</p>
      <h1 className="mt-2 font-heading font-semibold text-page-title">{existing ? 'Update your school profile' : 'Create your school profile'}</h1>
      <div className="paper-card mt-8 space-y-6 p-6 sm:p-8">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><Label>School name</Label><Input value={form.school_name} onChange={(e) => set('school_name', e.target.value)} className="mt-1.5 rounded-xl" /></div>
          <div><Label>School type</Label><Select value={form.school_type} onValueChange={(v) => set('school_type', v)}><SelectTrigger className="mt-1.5 rounded-xl"><SelectValue /></SelectTrigger><SelectContent>{SCHOOL_TYPES.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select></div>
          <div><Label>Email <span className="text-accent">*</span></Label><Input type="email" value={form.contact_email} onChange={(e) => set('contact_email', e.target.value)} className="mt-1.5 rounded-xl" /></div>
          <div><Label>Phone <span className="text-accent">*</span></Label><Input type="tel" value={form.contact_phone} onChange={(e) => set('contact_phone', e.target.value)} className="mt-1.5 rounded-xl" placeholder="+233 24 000 0000" /></div>
        </div>
        <div>
          <Label className="mb-2 block">Levels offered</Label>
          <div className="flex flex-wrap gap-2">{LEVELS.map((l) => (
            <button key={l} type="button" onClick={() => toggleLevel(l)} className={`rounded-full border px-3 py-1.5 text-xs font-medium ${levels.includes(l) ? 'border-primary bg-primary text-primary-foreground' : 'border-border'}`}>{l}</button>
          ))}</div>
        </div>
        <div><Label>Programmes / tracks (comma-separated)</Label><Input value={form.programmes} onChange={(e) => set('programmes', e.target.value)} className="mt-1.5 rounded-xl" placeholder="General Science, General Arts" /></div>
        <div><Label className="mb-1.5 block">Location</Label><NeighbourhoodPicker value={area} onChange={setArea} /></div>
        <label className="flex items-start gap-3 rounded-2xl bg-secondary/60 p-4"><Checkbox checked={form.consent_accepted} onCheckedChange={(v) => set('consent_accepted', Boolean(v))} className="mt-0.5" /><span className="text-xs leading-relaxed text-muted-foreground">I am authorised to list this school and agree to the terms and privacy notice.</span></label>
        {error && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        <div className="flex justify-end"><Button className="rounded-full px-6" onClick={submit} disabled={submitting}>{submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{existing ? 'Save profile' : 'Create school ID'}</Button></div>
      </div>
    </div>
  );
}