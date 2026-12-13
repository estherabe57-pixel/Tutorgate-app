import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';

export default function TopicsPopup({ open, level, nodes, onClose }) {
  const filtered = (nodes || []).filter((n) => n.level === level);
  const bySubject = filtered.reduce((acc, n) => {
    const k = n.subject_name || n.subject || 'General';
    (acc[k] = acc[k] || []).push(n);
    return acc;
  }, {});

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[80vh] overflow-y-auto rounded-2xl">
        <DialogHeader>
          <DialogTitle>Topics covered — {level}</DialogTitle>
          <DialogDescription>Curriculum indicators published for this level. The AI paper draws from these.</DialogDescription>
        </DialogHeader>
        {filtered.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No published indicators for this level yet. An admin can add them under Resources.</p>
        ) : (
          <div className="space-y-5">
            {Object.entries(bySubject).map(([subject, items]) => (
              <div key={subject}>
                <p className="font-heading text-sm font-semibold">{subject}</p>
                <ul className="mt-2 space-y-1.5">
                  {items.map((n) => (
                    <li key={n.id} className="rounded-xl border border-border/70 p-3">
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="rounded-full">{n.indicator_code || 'SBC'}</Badge>
                        {n.strand && <span className="text-xs text-muted-foreground">{n.strand}</span>}
                      </div>
                      <p className="mt-1.5 text-sm">{n.indicator}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
