import { Badge } from '@/components/ui/badge';

const gradeFor = (avg) =>
  avg >= 80 ? 'A' : avg >= 70 ? 'B' : avg >= 60 ? 'C' : avg >= 50 ? 'D' : 'F';

export default function SubjectMasterTable({ subjects, indicatorBySubject, paperBySubject, bandLabels, currLabels }) {
  if (!subjects.length) {
    return (
      <div className="mt-4 rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">
        No subjects in the GES master table yet.
      </div>
    );
  }
  return (
    <div className="mt-4 overflow-x-auto rounded-2xl border border-border/70 bg-card">
      <table className="w-full text-left text-sm">
        <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-4 py-3">Subject</th>
            <th className="px-4 py-3">Bands</th>
            <th className="px-4 py-3">Curriculum</th>
            <th className="px-4 py-3">Type</th>
            <th className="px-4 py-3 text-right">Indicators</th>
            <th className="px-4 py-3 text-right">Papers</th>
            <th className="px-4 py-3 text-right">Mastery</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60">
          {subjects.map((s) => {
            const ind = indicatorBySubject[s.subject_slug] || 0;
            const paper = paperBySubject[s.subject_slug] || { count: 0, avg: 0 };
            return (
              <tr key={s.id} className="hover:bg-muted/30">
                <td className="px-4 py-3 font-medium">{s.subject_name}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {(s.level_bands || []).map((b) => (
                      <Badge key={b} variant="outline" className="rounded-full text-[11px]">{bandLabels[b] || b}</Badge>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {(s.curricula || []).map((c) => (
                      <Badge key={c} variant="secondary" className="rounded-full text-[11px]">{currLabels[c] || c}</Badge>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3 text-xs">{s.is_core ? 'Core' : 'Elective'}</td>
                <td className="px-4 py-3 text-right tabular-nums">{ind}</td>
                <td className="px-4 py-3 text-right tabular-nums">{paper.count}</td>
                <td className="px-4 py-3 text-right">
                  {paper.count ? (
                    <span className="font-medium">{paper.avg}% · {gradeFor(paper.avg)}</span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}