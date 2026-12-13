import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import IdCard from '@/components/IdCard';
import { Loader2 } from 'lucide-react';

const PREFIX_TYPE = { 'TUG-': 'tutor', 'FAM-GH-': 'family', 'SCH-GH-': 'school' };
const TYPE_ENTITY = { tutor: 'TutorProfile', family: 'FamilyProfile', school: 'SchoolProfile' };

export default function PublicId() {
  const { publicId } = useParams();
  const [data, setData] = useState(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    (async () => {
      const prefix = Object.keys(PREFIX_TYPE).find((p) => publicId?.startsWith(p));
      if (!prefix) { setNotFound(true); return; }
      const type = PREFIX_TYPE[prefix];
      const page = await base44.entities[TYPE_ENTITY[type]].filter({ public_id: publicId }, { limit: 1 }).catch(() => ({ items: [] }));
      const profile = page.items?.[0];
      if (!profile) { setNotFound(true); return; }
      setData({ type, profile });
    })();
  }, [publicId]);

  if (notFound) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="font-heading text-page-title">ID not found</p>
        <p className="mt-2 text-sm text-muted-foreground">Check the ID and try again.</p>
      </div>
    );
  }
  if (!data) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <IdCard profile={data.profile} idType={data.type} isOwner={false} />
    </div>
  );
}