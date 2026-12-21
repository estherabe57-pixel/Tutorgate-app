import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Flag, Loader2 } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';

const REASONS = [
  ['no_show', 'Did not show up'],
  ['wrong_details', 'Wrong details on the ID'],
  ['rude', 'Rude or unsafe behaviour'],
  ['asked_for_money', 'Asked for money outside the app'],
  ['other', 'Other'],
];

export default function ReportButton({ targetType, targetPublicId, targetProfileId }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!reason) return;
    setLoading(true);
    try {
      await base44.entities.Report.create({
        target_type: targetType,
        target_public_id: targetPublicId,
        tutor_profile_id: targetType === 'tutor' ? targetProfileId : undefined,
        reason,
        details,
        status: 'open',
      });
      toast({ title: 'Report sent', description: 'Our team will review it shortly.' });
      setOpen(false);
      setReason('');
      setDetails('');
    } catch (e) {
      toast({ title: 'Could not send', description: e.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="rounded-full"><Flag className="mr-2 h-4 w-4" />Report & Safety</Button>
      </DialogTrigger>
      <DialogContent className="rounded-2xl">
        <DialogHeader><DialogTitle>Report this ID</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <Select value={reason} onValueChange={setReason}>
            <SelectTrigger className="rounded-xl"><SelectValue placeholder="Choose a reason" /></SelectTrigger>
            <SelectContent>{REASONS.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
          </Select>
          <Textarea value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Add details (optional)" className="min-h-[90px] rounded-xl" />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={submit} disabled={loading || !reason}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Send report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
