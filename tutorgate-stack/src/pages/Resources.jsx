import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Image } from '@/components/ui/image';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { LEVELS, SUBJECTS } from '@/lib/catalog';
import { Search, ExternalLink, Layers } from 'lucide-react';

const KIND_LABEL = { nacca: 'NaCCA reference', curriculum: 'Curriculum', avenue: 'Avenue pack' };
const KIND_TONE = {
  nacca: 'bg-primary/10 text-primary',
  curriculum: 'bg-[#1D4892]/10 text-[#1D4892]',
  avenue: 'bg-accent/15 text-accent',
};

export default function Resources() {
  const [kind, setKind] = useState('all');
  const [subject, setSubject] = useState('all');
  const [level, setLevel] = useState('all');
  const [search, setSearch] = useState('');
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    const timer = setTimeout(async () => {
      const query = { published: true };
      if (kind !== 'all') query.kind = kind;
      if (subject !== 'all') query.subject = subject;
      if (level !== 'all') query.levels = level;
      const term = search.trim();
      if (term) {
        query.$or = [
          { title: { $regex: term, $options: 'i' } },
          { summary: { $regex: term, $options: 'i' } },
          { subject_name: { $regex: term, $options: 'i' } },
        ];
      }
      const page = await base44.entities.Resource.filter(query, { sort: '-created_date', limit: 60 });
      if (!mounted) return;
      setResources(page.items || []);
      setLoading(false);
    }, 250);
    return () => { mounted = false; clearTimeout(timer); };
  }, [kind, subject, level, search]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Resource library</p>
          <h1 className="mt-2 font-heading font-semibold text-page-title">Curriculum, NaCCA & avenue resources</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Everything lines up with the strand, sub-strand and indicator your ward is being taught this term — the
            NaCCA reference itself, the term’s teaching pack, and an avenue pack for focused practice.
          </p>
        </div>
      </div>

      <Tabs value={kind} onValueChange={setKind} className="mt-8">
        <TabsList className="h-auto flex-wrap justify-start gap-1 rounded-full bg-secondary p-1">
          {[['all', 'All resources'], ['nacca', 'NaCCA'], ['curriculum', 'Curriculum'], ['avenue', 'Avenue packs']].map(([value, label]) => (
            <TabsTrigger key={value} value={value} className="rounded-full px-4 py-2 text-sm data-[state=active]:bg-card data-[state=active]:text-primary">
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="relative sm:col-span-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search resources" className="h-11 rounded-xl pl-9" />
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
      </div>

      {loading ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-64 rounded-3xl" />)}
        </div>
      ) : resources.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-dashed border-border p-10 text-center">
          <Layers className="mx-auto h-8 w-8 text-primary" />
          <h2 className="mt-3 font-heading font-semibold text-section-title">No resources match this filter</h2>
          <p className="mt-2 text-sm text-muted-foreground">Try another subject or level — new packs are added each term.</p>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {resources.map((r) => (
            <button key={r.id} onClick={() => setActive(r)} className="group paper-card overflow-hidden text-left transition-transform hover:-translate-y-1">
              <div className="aspect-[16/10] bg-secondary">
                {r.image_url ? (
                  <Image src={r.image_url} alt={r.title} className="h-full w-full transition-transform duration-500 group-hover:scale-[1.03]" />
                ) : (
                  <div className="grid h-full place-items-center bg-primary/5"><Layers className="h-8 w-8 text-primary/50" /></div>
                )}
              </div>
              <div className="p-5">
                <span className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-semibold ${KIND_TONE[r.kind]}`}>{KIND_LABEL[r.kind]}</span>
                <h3 className="mt-3 font-heading text-lg font-semibold leading-snug">{r.title}</h3>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{r.summary}</p>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
                  {r.subject_name && <span className="rounded-full border border-border px-2 py-0.5">{r.subject_name}</span>}
                  {(r.levels || []).slice(0, 2).map((l) => <span key={l} className="rounded-full border border-border px-2 py-0.5">{l}</span>)}
                  {r.term ? <span className="rounded-full border border-border px-2 py-0.5">Term {r.term}</span> : null}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      <Dialog open={Boolean(active)} onOpenChange={(open) => !open && setActive(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto rounded-3xl sm:max-w-2xl">
          {active && (
            <>
              <DialogHeader>
                <span className={`mb-2 inline-block w-fit rounded-full px-2.5 py-1 text-[11px] font-semibold ${KIND_TONE[active.kind]}`}>{KIND_LABEL[active.kind]}</span>
                <DialogTitle className="font-heading text-section-title leading-snug">{active.title}</DialogTitle>
                <DialogDescription>{active.summary}</DialogDescription>
              </DialogHeader>

              {active.body && <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/85">{active.body}</p>}

              {active.key_points?.length > 0 && (
                <div>
                  <h3 className="font-heading text-sm font-semibold uppercase tracking-wider text-muted-foreground">Key points</h3>
                  <ul className="mt-2 space-y-2 text-sm">
                    {active.key_points.map((p) => (
                      <li key={p} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />{p}</li>
                    ))}
                  </ul>
                </div>
              )}

              {active.indicator_codes?.length > 0 && (
                <div>
                  <h3 className="font-heading text-sm font-semibold uppercase tracking-wider text-muted-foreground">Indicators covered</h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {active.indicator_codes.map((code) => <Badge key={code} variant="secondary" className="rounded-full font-mono text-[11px]">{code}</Badge>)}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-4 text-xs text-muted-foreground">
                {active.source_name && <span>{active.source_name}</span>}
                {active.source_url && (
                  <a href={active.source_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                    Open source <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}