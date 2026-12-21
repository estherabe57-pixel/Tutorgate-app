import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Check, Loader2, Upload } from 'lucide-react';

export default function RefereeInputs({ referees, onChange }) {
  const [uploading, setUploading] = useState('');
  const update = (i, key, value) => {
    const next = referees.slice();
    next[i] = { ...next[i], [key]: value };
    onChange(next);
  };
  const upload = async (i, file) => {
    if (!file) return;
    setUploading(`ref${i}`);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      update(i, 'document', file_uri);
    } catch (e) {
      // ignore: validation handles required state
    } finally {
      setUploading('');
    }
  };
  return (
    <div className="space-y-4">
      {[0, 1].map((i) => (
        <div key={i} className="rounded-2xl border border-border p-4">
          <p className="font-heading text-sm font-semibold">Referee {i + 1}</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Name</Label>
              <Input value={referees[i]?.name || ''} onChange={(e) => update(i, 'name', e.target.value)} className="mt-1.5 rounded-xl" />
            </div>
            <div>
              <Label>Role</Label>
              <Input value={referees[i]?.role || ''} onChange={(e) => update(i, 'role', e.target.value)} className="mt-1.5 rounded-xl" />
            </div>
          </div>
          <div className="mt-3">
            <Label>Endorsement</Label>
            <Textarea value={referees[i]?.endorsement || ''} onChange={(e) => update(i, 'endorsement', e.target.value)} className="mt-1.5 min-h-[70px] rounded-xl" />
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Signature date</Label>
              <Input type="date" value={referees[i]?.signature_date || ''} onChange={(e) => update(i, 'signature_date', e.target.value)} className="mt-1.5 rounded-xl" />
            </div>
            <label className="flex items-center gap-2 self-end pb-2">
              <Checkbox checked={!!referees[i]?.stamp} onCheckedChange={(v) => update(i, 'stamp', Boolean(v))} />
              <span className="text-xs text-muted-foreground">Official stamp present</span>
            </label>
          </div>
          <div className="mt-3 rounded-2xl border border-dashed border-border p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium">Referee document</p>
                <p className="text-xs text-muted-foreground">{referees[i]?.document ? 'Attached (stored privately)' : 'PDF or photo, stored privately'}</p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-border px-4 py-2 text-xs font-medium hover:bg-secondary">
                {uploading === `ref${i}` ? <Loader2 className="h-4 w-4 animate-spin" /> : referees[i]?.document ? <Check className="h-4 w-4 text-primary" /> : <Upload className="h-4 w-4" />}
                {referees[i]?.document ? 'Replace' : 'Upload'}
                <input type="file" accept="image/*,.pdf" className="hidden" onChange={(e) => upload(i, e.target.files?.[0])} />
              </label>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
