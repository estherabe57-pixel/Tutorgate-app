import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Image } from '@/components/ui/image';
import { ArrowRight, BadgeCheck, BookOpen, ClipboardCheck, MessageCircle, Search, Sparkles } from 'lucide-react';

const PILLARS = [
  {
    title: 'Find a home tutor',
    body: 'Search by subject, level, town or tutor ID. Professional tutors upload their NTC licence for review before families see it.',
    to: '/tutors',
    cta: 'Browse tutors',
    icon: Search,
    image: 'https://media.base44.com/images/public/user_6af1fd6b29cfbec7ed829a49/782eef196_TutorG.jpg',
    tone: 'bg-primary text-primary-foreground',
  },
  {
    title: 'Test My Ward',
    body: 'Mid-term and end-of-term papers built from the exact curriculum indicators for your ward’s level and term.',
    to: '/test-my-ward',
    cta: 'Start an exam',
    icon: ClipboardCheck,
    image: 'https://media.base44.com/images/public/user_6af1fd6b29cfbec7ed829a49/d6fcb9950_new2.png',
    tone: 'bg-[#1D4892] text-white',
  },
  {
    title: 'Curriculum resources',
    body: 'NaCCA curriculum references, schemes of work and topic packs that line up with each term’s indicators.',
    to: '/resources',
    cta: 'Open the library',
    icon: BookOpen,
    image: 'https://media.base44.com/images/public/user_6af1fd6b29cfbec7ed829a49/29b638d6d_new7.png',
    tone: 'bg-accent text-accent-foreground',
  },
];

const STEPS = [
  { icon: BadgeCheck, title: 'Choose the level and term', body: 'Basic 1 to SHS 3 — the paper follows that term’s strand, sub-strand and indicators.' },
  { icon: ClipboardCheck, title: 'Subscribe for your ward', body: 'Name, guardian email and phone are captured so results and reminders reach you.' },
  { icon: Sparkles, title: 'Sit the paper, see the gaps', body: 'Instant scoring, a grade, and the indicators to revisit before the real exams.' },
];

export default function Home() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-4 pt-10 sm:px-6 sm:pt-16">
      {/* Hero */}
      <section className="grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
        <div>
          <div className="flex items-center gap-4">
            <div>
              <p className="font-heading font-bold leading-none text-app-name">TutorGate <span className="text-primary">GH</span></p>
              <p className="mt-2 text-sm font-medium text-muted-foreground">Verified home tutors. Curriculum-true exams.</p>
            </div>
          </div>
          <span className="mt-5 inline-flex items-center gap-2 rounded-full border border-border/80 bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            NaCCA-aligned · Basic 1 – SHS 3
          </span>
          <h1 className="mt-5 font-heading font-semibold leading-[1.05] text-page-title">
            The right tutor.
            <br />
            <span className="italic text-primary">The right paper.</span>
            <br />
            Before the real exam.
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            TutorGate brings Ghanaian families three things in one place: verified home tutors,
            test wards before examinations from home, and study resources organised the way
            teachers actually plan — by level, term, strand and indicator.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="rounded-full px-6">
              <Link to="/test-my-ward">Test my ward <ArrowRight className="ml-2 h-4 w-4" /></Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="rounded-full px-6">
              <Link to="/tutors">Find a tutor</Link>
            </Button>
          </div>
          <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-border/70 pt-6">
            {[
              ['Basic 1–9', 'SBC 2019 indicators'],
              ['SHS 1–3', 'Core & elective strands'],
              ['Private chat', 'No phone numbers shared'],
            ].map(([term, detail]) => (
              <div key={term}>
                <dt className="font-heading text-sm font-semibold">{term}</dt>
                <dd className="mt-1 text-xs leading-relaxed text-muted-foreground">{detail}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative">
          <div className="paper-card overflow-hidden">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="https://media.base44.com/images/public/user_6af1fd6b29cfbec7ed829a49/782eef196_TutorG.jpg"
                alt="A tutor's desk with curriculum books, an open notebook and a fountain pen"
                className="h-full w-full"
                fittingType="fill"
              />
            </div>
          </div>
          <div className="paper-card absolute -bottom-6 -left-4 w-52 p-4 sm:-left-8">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent/20 text-accent-foreground">
                <ClipboardCheck className="h-5 w-5" />
              </span>
              <div>
                <p className="font-heading text-sm font-semibold">30-question paper</p>
                <p className="text-xs text-muted-foreground">Scored instantly</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pillars */}
      <section className="mt-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="max-w-lg font-heading font-semibold text-section-title">Three doors into the same curriculum</h2>
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
            Whether you need a teacher in the house, a mock paper tonight, or the scheme of work for the term — start here.
          </p>
        </div>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {PILLARS.map((p) => (
            <Link
              key={p.title}
              to={p.to}
              className="group paper-card flex flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1"
            >
              <div className="relative aspect-[16/10] overflow-hidden bg-secondary">
                <Image src={p.image} alt={p.title} className="h-full w-full transition-transform duration-500 group-hover:scale-[1.03]" />
                <span className={`absolute left-4 top-4 grid h-10 w-10 place-items-center rounded-xl ${p.tone}`}>
                  <p.icon className="h-5 w-5" />
                </span>
              </div>
              <div className="flex flex-1 flex-col p-5">
                <h3 className="font-heading font-semibold text-card-title">{p.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{p.body}</p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary">
                  {p.cta} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="mt-24 rounded-[2rem] border border-border/70 bg-card/70 p-6 sm:p-10">
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <h2 className="font-heading font-semibold text-section-title">How Test My Ward works</h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
              Papers are generated from the published indicators for the level and term you choose, then reviewed
              against the answer key before they are released to your ward.
            </p>
            <Button asChild className="mt-6 rounded-full">
              <Link to="/test-my-ward">Choose a paper <ArrowRight className="ml-2 h-4 w-4" /></Link>
            </Button>
          </div>
          <ol className="grid gap-4 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-border/70 bg-background/70 p-4">
                <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <s.icon className="h-4 w-4 text-primary" /> Step {i + 1}
                </span>
                <p className="mt-3 font-heading text-base font-semibold leading-snug">{s.title}</p>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Resource strip */}
      <section className="mt-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-heading font-semibold text-section-title">From the resource shelf</h2>
            <p className="mt-2 text-sm text-muted-foreground">Curriculum documents, subject packs and study avenues.</p>
          </div>
          <Link to="/resources" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            All resources <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { img: 'https://media.base44.com/images/public/user_6af1fd6b29cfbec7ed829a49/6dd882c00_new4.png', title: 'Computing: networks', tag: 'Avenue pack' },
            { img: 'https://media.base44.com/images/public/user_6af1fd6b29cfbec7ed829a49/fb1a2704c_new1.png', title: 'Geography: map reading', tag: 'Avenue pack' },
            { img: 'https://media.base44.com/images/public/user_6af1fd6b29cfbec7ed829a49/63a5a9315_new6.png', title: 'Science: forces & motion', tag: 'Curriculum' },
            { img: 'https://media.base44.com/images/public/user_6af1fd6b29cfbec7ed829a49/cc21cd142_new.png', title: 'English: communication', tag: 'NaCCA reference' },
          ].map((r) => (
            <Link key={r.title} to="/resources" className="group paper-card overflow-hidden">
              <div className="aspect-[4/3] bg-secondary">
                <Image src={r.img} alt={r.title} className="h-full w-full transition-transform duration-500 group-hover:scale-105" />
              </div>
              <div className="p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">{r.tag}</p>
                <p className="mt-1 font-heading text-sm font-semibold">{r.title}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Chat note */}
      <section className="mt-24 grid gap-6 rounded-[2rem] bg-primary p-8 text-primary-foreground sm:p-12 lg:grid-cols-2 lg:items-center">
        <div>
          <h2 className="font-heading font-semibold text-section-title">Privacy built into the first message</h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-primary-foreground/80">
            Families and tutors meet through a private TutorGate conversation. Public profiles show a tutor ID,
            never a phone number, and you can report any conversation to the review desk at any time.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 lg:justify-end">
          <Button asChild size="lg" variant="secondary" className="rounded-full">
            <Link to="/tutors">Find your tutor</Link>
          </Button>
          <Button asChild size="lg" variant="ghost" className="rounded-full text-primary-foreground hover:bg-white/10 hover:text-primary-foreground">
            <Link to="/messages"><MessageCircle className="mr-2 h-4 w-4" />Open messages</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}