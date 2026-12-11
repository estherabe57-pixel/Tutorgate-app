import { Badge } from '@/components/ui/badge';

const gradeFor = (avg) =>
  avg >= 80 ? 'A' : avg >= 70 ? 'B' : avg >= 60 ? 'C' : avg >= 50 ? 'D' : 'F';

export default function WardProgressTable({ wards }) {
  if (!wards.length) {
    return (
      <div className="mt-4 rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">
        No submitted papers yet. Once wards take exams, their progress appears here.
      </div>
    );
  }
  return (
    <div className="mt-4 overflow-x-auto rounded-2xl border border-border/70 bg-card">
      <table className="w-full text-left text-sm">
        <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-4 py-3">Ward</th>
            <th className="px-4 py-3 text-right">Papers</th>
            <th className="px-4 py-3 text-right">Average</th>
            <th className="px-4 py-3 text-right">Grade</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60">
          {wards.map((w) => {
            const avg = Math.round(w.avg_score || 0);
            return (
              <tr key={w.ward_name || 'unnamed'} className="hover:bg-muted/30">
                <td className="px-4 py-3 font-medium">{w.ward_name || 'Unnamed ward'}</td>
                <td className="px-4 py-3 text-right tabular-nums">{w.count}</td>
                <td className="px-4 py-3 text-right tabular-nums">{avg}%</td>
                <td className="px-4 py-3 text-right"><Badge variant="secondary" className="rounded-full">{gradeFor(avg)}</Badge></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}