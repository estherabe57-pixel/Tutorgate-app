import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import IdCard from '@/components/IdCard';
import { Loader2 } from 'lucide-react';

const ENTITY_BY_TYPE = { tutor: 'TutorProfile', family: 'FamilyProfile', school: 'SchoolProfile' };
const APPLY_BY_TYPE = { tutor: '/tutor/apply', family: '/apply-family', school: '/apply-school' };

export default function MyId() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const type = user.account_type;
      if (!type) { navigate('/welcome'); return; }
      const entity = ENTITY_BY_TYPE[type];
      const page = await base44.entities[entity].filter({ created_by_id: user.id }, { limit: 1 });
      const profile = page.items?.[0];
      if (!profile) { navigate(APPLY_BY_TYPE[type]); return; }
      setData({ type, profile });
      setLoading(false);
    })();
  }, [user]);

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="font-heading font-semibold text-page-title">Your TutorGate ID</h1>
      <p className="mt-2 text-sm text-muted-foreground">Share this ID on WhatsApp or copy it. It shows no photo or real name.</p>
      <div className="mt-6"><IdCard profile={data.profile} idType={data.type} isOwner /></div>
    </div>
  );
}