import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Invoked by a scheduled workflow (dashboard -> Workflows -> New -> Scheduled, hourly).
// Finds exams happening within the next 24h whose reminder has not been sent and emails the guardian.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const now = Date.now();
    const horizon = now + 24 * 3600 * 1000;
    const page = await base44.asServiceRole.entities.ExamBooking.filter(
      { status: 'scheduled', reminder_sent: false, scheduled_at: { $gte: new Date(now).toISOString(), $lte: new Date(horizon).toISOString() } },
      { limit: 100 }
    );
    let sent = 0;
    for (const b of (page.items || [])) {
      try {
        if (!b.guardian_email) continue;
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: b.guardian_email,
          subject: `Reminder: ${b.ward_name}'s ${b.subject_name || b.subject} exam on TutorGate`,
          text: `Hello,\n\nThis is a reminder that ${b.ward_name}'s ${b.subject_name || b.subject} exam is scheduled for ${new Date(b.scheduled_at).toLocaleString()} and lasts ${b.duration_minutes} minutes.\n\nOpen Test My Ward to start when it's time.\n\nTutorGate GH`,
        });
        await base44.asServiceRole.entities.ExamBooking.update(b.id, { reminder_sent: true });
        sent++;
      } catch (e) {
        // skip this one, continue with the rest
      }
    }
    return Response.json({ sent, checked: (page.items || []).length });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}