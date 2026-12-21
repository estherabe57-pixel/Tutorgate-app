import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Loader2 } from 'lucide-react';

export default function ScheduleExamDialog({ open, wardName, subject, onClose, onConfirm }) {
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [difficulty, setDifficulty] = useState('standard');
  const [duration, setDuration] = useState('40');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setError('');
    if (!date || !time) { setError('Pick a date and a time.'); return; }
    const iso = new Date(`${date}T${time}`).toISOString();
    if (isNaN(new Date(iso).getTime())) { setError('Invalid date or time.'); return; }
    setBusy(true);
    try {
      await onConfirm({ difficulty, scheduled_at: iso, duration_minutes: Number(duration) });
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || 'Could not schedule');
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl">
        <DialogHeader>
          <DialogTitle>Schedule {(subject || '').replace(/-/g, ' ')} for {wardName}</DialogTitle>
          <DialogDescription>Pick a date, time, difficulty and timer. We prevent double-booking this ward.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2 sm:grid-cols-2">
          <div><Label>Date</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mt-1.5 rounded-xl" /></div>
          <div><Label>Time</Label><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="mt-1.5 rounded-xl" /></div>
          <div>
            <Label>Difficulty</Label>
            <Select value={difficulty} onValueChange={setDifficulty}>
              <SelectTrigger className="mt-1.5 rounded-xl"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="standard">Standard</SelectItem>
                <SelectItem value="higher">Higher</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Timer (minutes)</Label>
            <Select value={duration} onValueChange={setDuration}>
              <SelectTrigger className="mt-1.5 rounded-xl"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="20">20</SelectItem>
                <SelectItem value="30">30</SelectItem>
                <SelectItem value="40">40</SelectItem>
                <SelectItem value="60">60</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        {error && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={confirm} disabled={busy}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Schedule & generate</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
