import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { LEVELS, REGIONS, SUBJECTS, cedi, subjectName } from '@/lib/catalog';
import { ArrowRight, MapPin, Search, Star } from 'lucide-react';

function TutorCard({ tutor }) {
  return (
    <Link to={`/tutors/${tutor.id}`} className="group paper-card flex flex-col overflow-hidden transition-transform duration-300 hover:-translate-y-1">
      <div className="flex items-start justify-between gap-3 p-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold tracking-wide text-primary">
              {tutor.public_id}
            </span>
            {tutor.track === 'professional' && tutor.licence_number && (
              <Badge variant="secondary" className="rounded-full bg-primary/10 text-primary hover:bg-primary/10">Licence on file</Badge>
            )}
          </div>
          <h3 className="mt-3 font-heading font-semibold leading-tight text-card-title">{tutor.display_name || 'Tutor'}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {tutor.major_subject_name || subjectName(tutor.major_subject)}
            {tutor.minor_subject_name ? ` · ${tutor.minor_subject_name}` : ''}
          </p>
        </div>
        <div className="text-right">
          <p className="font-heading text-lg font-semibold">{cedi(tutor.rate_per_hour)}</p>
          <p className="text-[11px] text-muted-foreground">per hour</p>
        </div>
      </div>
      <div className="mt-auto border-t border-border/70 px-5 py-4 text-sm">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-muted-foreground">
          <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{tutor.area || 'Ghana'}{tutor.region ? `, ${tutor.region}` : ''}</span>
          <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5" />{tutor.years_experience || 0} yrs</span>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <p className="text-xs text-muted-foreground">{(tutor.levels || []).slice(0, 3).join(' · ')}</p>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
            View <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export default function FindTutors() {
  const [tutors, setTutors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState('all');
  const [level, setLevel] = useState('all');
  const [region, setRegion] = useState('all');

  useEffect(() => {
    let active = true;
    setLoading(true);
    const query = { status: 'active' };
    if (subject !== 'all') query.major_subject = subject;
    if (region !== 'all') query.region = region;
    if (level !== 'all') query.levels = level;
    const timer = setTimeout(async () => {
      const q = { ...query };
      const term = search.trim();
      if (term) {
        q.$or = [
          { public_id: { $regex: term, $options: 'i' } },
          { display_name: { $regex: term, $options: 'i' } },
          { area: { $regex: term, $options: 'i' } },
          { major_subject_name: { $regex: term, $options: 'i' } },
        ];
      }
      const page = await base44.entities.TutorProfile.filter(q, { sort: '-created_date', limit: 60 });
      if (!active) return;
      setTutors(page.items || []);
      setLoading(false);
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [search, subject, level, region]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Home tutors</p>
          <h1 className="mt-2 font-heading font-semibold text-page-title">Find the right tutor</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Search by subject, level, town or tutor ID. Names and phone numbers stay private until you open a conversation.
          </p>
        </div>
        <Button asChild variant="outline" className="rounded-full">
          <Link to="/tutor/apply">Are you a tutor? Apply</Link>
        </Button>
      </div>

      <div className="mt-8 grid gap-3 rounded-3xl border border-border/70 bg-card p-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tutor name, town or TG ID"
            className="h-11 rounded-xl pl-9"
          />
        </div>
        <Select value={subject} onValueChange={setSubject}>
          <SelectTrigger className="h-11 rounded-xl"><SelectValue placeholder="Subject" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All subjects</SelectItem>
            {SUBJECTS.map((s) => <SelectItem key={s.slug} value={s.slug}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={level} onValueChange={setLevel}>
          <SelectTrigger className="h-11 rounded-xl"><SelectValue placeholder="Level" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All levels</SelectItem>
            {LEVELS.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={region} onValueChange={setRegion}>
          <SelectTrigger className="h-11 rounded-xl"><SelectValue placeholder="Region" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All regions</SelectItem>
            {REGIONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="mt-6 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{loading ? 'Searching…' : `${tutors.length} tutor${tutors.length === 1 ? '' : 's'} available`}</p>
      </div>

      {loading ? (
        <div className="mt-4 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-52 rounded-3xl" />)}
        </div>
      ) : tutors.length === 0 ? (
        <div className="mt-4 rounded-3xl border border-dashed border-border bg-card/60 p-10 text-center">
          <h2 className="font-heading font-semibold text-section-title">No tutor matches yet</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
            Try a wider search, or invite a tutor you trust to join TutorGate.
          </p>
          <Button asChild className="mt-5 rounded-full"><Link to="/tutor/apply">Apply as a tutor</Link></Button>
        </div>
      ) : (
        <div className="mt-4 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {tutors.map((t) => <TutorCard key={t.id} tutor={t} />)}
        </div>
      )}
    </div>
  );
}