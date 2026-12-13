import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { GraduationCap, Users, School, Loader2 } from 'lucide-react';

const ROLES = [
  { type: 'tutor', title: 'I am a tutor', blurb: 'List your subjects, levels and salary range so families can find you.', icon: GraduationCap, to: '/tutor/apply' },
  { type: 'family', title: 'I am a parent / guardian', blurb: 'Tell us what your ward needs and the budget; tutors come to you.', icon: Users, to: '/apply-family' },
  { type: 'school', title: 'I represent a school', blurb: 'List your school, levels and programmes for verified tutors and placements.', icon: School, to: '/apply-school' },
];

export default function Welcome() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState('');

  const pick = async (role) => {
    setLoading(role);
    try {
      await base44.auth.updateMe({ account_type: role });
    } catch (e) {
      // best-effort; still proceed
    }
    navigate(ROLES.find((r) => r.type === role).to);
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Welcome to TutorGate</p>
      <h1 className="mt-2 font-heading font-semibold text-page-title">Choose how you use TutorGate</h1>
      <p className="mt-2 text-sm text-muted-foreground">You can change your details later. Your ID is created once you finish your profile.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {ROLES.map((r) => {
          const Icon = r.icon;
          return (
            <button
              key={r.type}
              onClick={() => pick(r.type)}
              disabled={!!loading}
              className="paper-card flex flex-col items-start gap-3 p-6 text-left transition hover:-translate-y-0.5 disabled:opacity-60"
            >
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-primary/10 text-primary"><Icon className="h-5 w-5" /></span>
              <p className="font-heading text-lg font-semibold">{r.title}</p>
              <p className="text-xs leading-relaxed text-muted-foreground">{r.blurb}</p>
              {loading === r.type && <Loader2 className="h-4 w-4 animate-spin" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}