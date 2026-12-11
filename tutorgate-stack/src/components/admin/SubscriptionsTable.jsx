import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/use-toast';
import { cedi, examLabel } from '@/lib/catalog';

const STATUS_TONE = {
  pending: 'bg-accent/15 text-accent-foreground',
  active: 'bg-green-100 text-green-700',
  expired: 'bg-red-100 text-red-700',
};

export default function SubscriptionsTable() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [subs, setSubs] = useState([]);

  const load = async () => {
    setLoading(true);
    const page = await base44.entities.ExamSubscription.filter({}, { sort: '-created_date', limit: 50 });
    setSubs(page.items || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const setStatus = async (s, status) => {
    try {
      await base44.entities.ExamSubscription.update(s.id, { status });
      toast({ title: `Subscription ${status}` });
      setSubs((prev) => prev.map((x) => (x.id === s.id ? { ...x, status } : x)));
    } catch {
      toast({ title: 'Could not update subscription', variant: 'destructive' });
    }
  };

  if (loading) return <Skeleton className="h-64 rounded-2xl" />;
  if (!subs.length) return <p className="text-sm text-muted-foreground">No exam subscriptions yet.</p>;

  return (
    <div className="overflow-x-auto rounded-2xl border border-border/70 bg-card">
      <table className="w-full text-left text-sm">
        <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-4 py-3">Ward</th>
            <th className="px-4 py-3">Level</th>
            <th className="px-4 py-3">Exam</th>
            <th className="px-4 py-3">Subjects</th>
            <th className="px-4 py-3">Price</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60">
          {subs.map((s) => (
            <tr key={s.id}>
              <td className="px-4 py-3 font-medium">{s.ward_name || '—'}</td>
              <td className="px-4 py-3">{s.level}</td>
              <td className="px-4 py-3">{examLabel(s.exam_type)}</td>
              <td className="px-4 py-3 tabular-nums">{(s.subjects || []).length}</td>
              <td className="px-4 py-3 tabular-nums">{cedi(s.price)}</td>
              <td className="px-4 py-3"><Badge variant="outline" className={`rounded-full ${STATUS_TONE[s.status] || ''}`}>{s.status}</Badge></td>
              <td className="px-4 py-3 text-right">
                <div className="flex justify-end gap-2">
                  {s.status !== 'active' && <Button size="sm" variant="outline" onClick={() => setStatus(s, 'active')}>Activate</Button>}
                  {s.status !== 'expired' && <Button size="sm" variant="ghost" onClick={() => setStatus(s, 'expired')}>Expire</Button>}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}