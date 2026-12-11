import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/use-toast';

const REASON_LABEL = {
  no_show: 'No-show',
  wrong_details: 'Wrong details',
  rude: 'Rude',
  asked_for_money: 'Asked for money',
  other: 'Other',
};
const STATUS_TONE = {
  open: 'bg-accent/15 text-accent-foreground',
  reviewing: 'bg-blue-100 text-blue-700',
  actioned: 'bg-green-100 text-green-700',
  dismissed: 'bg-gray-100 text-gray-700',
};

export default function ReportsTable() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState([]);

  const load = async () => {
    setLoading(true);
    const page = await base44.entities.Report.filter({}, { sort: '-created_date', limit: 50 });
    setReports(page.items || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const setStatus = async (r, status) => {
    try {
      await base44.entities.Report.update(r.id, { status });
      toast({ title: `Report ${status}` });
      setReports((prev) => prev.map((x) => (x.id === r.id ? { ...x, status } : x)));
    } catch {
      toast({ title: 'Could not update report', variant: 'destructive' });
    }
  };

  if (loading) return <Skeleton className="h-64 rounded-2xl" />;
  if (!reports.length) return <p className="text-sm text-muted-foreground">No reports submitted.</p>;

  return (
    <div className="overflow-x-auto rounded-2xl border border-border/70 bg-card">
      <table className="w-full text-left text-sm">
        <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-4 py-3">Target</th>
            <th className="px-4 py-3">Reason</th>
            <th className="px-4 py-3">Details</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60">
          {reports.map((r) => (
            <tr key={r.id}>
              <td className="px-4 py-3 font-medium">{r.target_public_id || r.target_type}</td>
              <td className="px-4 py-3">{REASON_LABEL[r.reason] || r.reason}</td>
              <td className="px-4 py-3 max-w-xs"><span className="line-clamp-2 text-muted-foreground">{r.details || '—'}</span></td>
              <td className="px-4 py-3"><Badge variant="outline" className={`rounded-full ${STATUS_TONE[r.status] || ''}`}>{r.status}</Badge></td>
              <td className="px-4 py-3 text-right">
                <div className="flex justify-end gap-2">
                  {r.status !== 'actioned' && <Button size="sm" variant="outline" onClick={() => setStatus(r, 'actioned')}>Action</Button>}
                  {r.status !== 'reviewing' && <Button size="sm" variant="outline" onClick={() => setStatus(r, 'reviewing')}>Review</Button>}
                  {r.status !== 'dismissed' && <Button size="sm" variant="ghost" onClick={() => setStatus(r, 'dismissed')}>Dismiss</Button>}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}