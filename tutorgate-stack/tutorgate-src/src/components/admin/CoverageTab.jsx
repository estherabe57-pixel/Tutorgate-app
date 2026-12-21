import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Skeleton } from '@/components/ui/skeleton';
import { BookMarked, ClipboardCheck, Layers, TrendingUp } from 'lucide-react';
import SubjectMasterTable from './SubjectMasterTable';
import WardProgressTable from './WardProgressTable';

const BAND_LABELS = { primary: 'Primary', jhs: 'JHS', shs: 'SHS' };
const CURR_LABELS = { sbc: 'SBC', ccp: 'CCP', 'shs-core': 'SHS Core', 'shs-elective': 'SHS Elective' };

export default function CoverageTab() {
  const [loading, setLoading] = useState(true);
  const [subjects, setSubjects] = useState([]);
  const [indicatorBySubject, setIndicatorBySubject] = useState({});
  const [paperBySubject, setPaperBySubject] = useState({});
  const [wards, setWards] = useState([]);
  const [totalPapers, setTotalPapers] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        const [subjectPage, indicatorAgg, paperAgg, wardAgg, papersCount] = await Promise.all([
          base44.entities.GESSubjectMaster.filter({ status: 'active' }, { sort: 'subject_name', limit: 100 }),
          base44.entities.CurriculumNode.aggregate({ query: { status: 'published' }, groupBy: 'subject', count: true }),
          base44.entities.ExamPaper.aggregate({ query: { status: 'submitted' }, groupBy: 'subject', count: true, avg: ['score'] }),
          base44.entities.ExamPaper.aggregate({ query: { status: 'submitted' }, groupBy: 'ward_name', count: true, avg: ['score'] }),
          base44.entities.ExamPaper.count({ status: 'submitted' }),
        ]);
        setSubjects(subjectPage.items || []);
        const indMap = {};
        (indicatorAgg.rows || []).forEach((r) => { indMap[r.subject] = r.count; });
        setIndicatorBySubject(indMap);
        const paperMap = {};
        (paperAgg.rows || []).forEach((r) => { paperMap[r.subject] = { count: r.count, avg: Math.round(r.avg_score || 0) }; });
        setPaperBySubject(paperMap);
        setWards(wardAgg.rows || []);
        setTotalPapers(papersCount || 0);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const totalIndicators = Object.values(indicatorBySubject).reduce((a, b) => a + b, 0);
  const avgVals = Object.values(paperBySubject).map((p) => p.avg).filter(Boolean);
  const overallAvg = avgVals.length ? Math.round(avgVals.reduce((a, b) => a + b, 0) / avgVals.length) : null;
  const kpis = [
    { label: 'Subjects tracked', value: subjects.length, icon: BookMarked },
    { label: 'Curriculum indicators', value: totalIndicators, icon: Layers },
    { label: 'Papers submitted', value: totalPapers, icon: ClipboardCheck },
    { label: 'Average mastery', value: overallAvg === null ? '—' : `${overallAvg}%`, icon: TrendingUp },
  ];

  return (
    <div className="space-y-10">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="paper-card p-5">
            <k.icon className="h-4 w-4 text-primary" />
            <p className="mt-3 font-heading font-semibold text-stat">{loading ? '—' : k.value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{k.label}</p>
          </div>
        ))}
      </div>
      <section>
        <h2 className="font-heading font-semibold text-section-title">GES subject master table</h2>
        <p className="mt-1 text-xs text-muted-foreground">One row per GES subject — bands, curriculum, indicators and exam coverage.</p>
        {loading ? <Skeleton className="mt-4 h-64 rounded-2xl" /> : (
          <SubjectMasterTable subjects={subjects} indicatorBySubject={indicatorBySubject} paperBySubject={paperBySubject} bandLabels={BAND_LABELS} currLabels={CURR_LABELS} />
        )}
      </section>
      <section>
        <h2 className="font-heading font-semibold text-section-title">Ward progress</h2>
        <p className="mt-1 text-xs text-muted-foreground">Each ward's submitted papers and average mastery.</p>
        {loading ? <Skeleton className="mt-4 h-40 rounded-2xl" /> : <WardProgressTable wards={wards} />}
      </section>
    </div>
  );
}