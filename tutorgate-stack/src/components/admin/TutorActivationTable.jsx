import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/use-toast';

const STATUS_TONE = {
  active: 'bg-green-100 text-green-700',
  suspended: 'bg-accent/15 text-accent-foreground',
  banned: 'bg-red-100 text-red-700',
};

const V_TONE = {
  pending: 'bg-accent/15 text-accent-foreground',
  stage1_verified: 'bg-blue-100 text-blue-700',
  fully_verified: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
  expired: 'bg-gray-100 text-gray-600',
  suspended: 'bg-accent/15 text-accent-foreground',
};

const V_LABEL = {
  pending: 'Pending',
  stage1_verified: 'Stage 1 verified',
  fully_verified: 'Fully verified',
  rejected: 'Rejected',
  expired: 'Expired',
  suspended: 'Suspended',
};

export default function TutorActivationTable() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [tutors, setTutors] = useState([]);

  const load = async () => {
    setLoading(true);
    const page = await base44.entities.TutorProfile.filter({}, { sort: '-created_date', limit: 50 });
    setTutors(page.items || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const setStatus = async (t, status) => {
    try {
      await base44.entities.TutorProfile.update(t.id, { status });
      toast({ title: `Tutor ${status}` });
      setTutors((prev) => prev.map((x) => (x.id === t.id ? { ...x, status } : x)));
    } catch {
      toast({ title: 'Could not update tutor', variant: 'destructive' });
    }
  };

  const verify = async (t, verification_status) => {
    const patch = { verification_status };
    if (verification_status === 'stage1_verified' || verification_status === 'fully_verified') {
      patch.verified_at = new Date().toISOString();
      patch.verified_by_id = user?.id || '';
      if (verification_status === 'stage1_verified') patch.status = 'active';
    } else if (verification_status === 'rejected') {
      patch.status = 'suspended';
    }
    try {
      await base44.entities.TutorProfile.update(t.id, patch);
      toast({ title: V_LABEL[verification_status] });
      setTutors((prev) => prev.map((x) => (x.id === t.id ? { ...x, ...patch } : x)));
    } catch {
      toast({ title: 'Could not update verification', variant: 'destructive' });
    }
  };

  if (loading) return <Skeleton className="h-64 rounded-2xl" />;
  if (!tutors.length) return <p className="text-sm text-muted-foreground">No tutor profiles yet.</p>;

  return (
    <div className="overflow-x-auto rounded-2xl border border-border/70 bg-card">
      <table className="w-full text-left text-sm">
        <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-4 py-3">Tutor ID</th>
            <th className="px-4 py-3">Track</th>
            <th className="px-4 py-3">Verification</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60">
          {tutors.map((t) => (
            <tr key={t.id}>
              <td className="px-4 py-3 font-medium">{t.public_id}</td>
              <td className="px-4 py-3 capitalize">{t.track?.replace('_', ' ')}</td>
              <td className="px-4 py-3"><Badge variant="outline" className={`rounded-full ${V_TONE[t.verification_status] || ''}`}>{V_LABEL[t.verification_status] || 'Pending'}</Badge></td>
              <td className="px-4 py-3"><Badge variant="outline" className={`rounded-full ${STATUS_TONE[t.status] || ''}`}>{t.status}</Badge></td>
              <td className="px-4 py-3 text-right">
                <div className="flex flex-wrap justify-end gap-2">
                  {t.verification_status !== 'stage1_verified' && t.verification_status !== 'fully_verified' && (
                    <Button size="sm" onClick={() => verify(t, 'stage1_verified')}>Approve Stage 1</Button>
                  )}
                  {t.verification_status === 'stage1_verified' && (
                    <Button size="sm" variant="outline" onClick={() => verify(t, 'fully_verified')}>Fully verify</Button>
                  )}
                  {t.verification_status !== 'rejected' && (
                    <Button size="sm" variant="destructive" onClick={() => verify(t, 'rejected')}>Reject</Button>
                  )}
                  {t.status === 'active' && <Button size="sm" variant="outline" onClick={() => setStatus(t, 'suspended')}>Suspend</Button>}
                  {t.status !== 'active' && t.verification_status !== 'rejected' && <Button size="sm" variant="outline" onClick={() => setStatus(t, 'active')}>Activate</Button>}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}