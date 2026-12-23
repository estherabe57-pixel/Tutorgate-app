import { createClientFromRequest, serve } from '../_shared/base44.ts';

function gradeFor(score) {
  if (score >= 80) return 'A1';
  if (score >= 75) return 'B2';
  if (score >= 70) return 'B3';
  if (score >= 65) return 'C4';
  if (score >= 60) return 'C5';
  if (score >= 55) return 'C6';
  if (score >= 50) return 'D7';
  if (score >= 45) return 'E8';
  return 'F9';
}

async function handler(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const paperId = String(body.paper_id || '').trim();
    const submitted = Array.isArray(body.answers) ? body.answers : null;
    if (!paperId || !submitted) {
      return Response.json({ error: 'paper_id and answers are required' }, { status: 400 });
    }

    const paper = await base44.entities.ExamPaper.get(paperId).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!paper) return Response.json({ error: 'Paper not found' }, { status: 404 });
    if (paper.status === 'submitted') {
      return Response.json({ error: 'This paper has already been submitted' }, { status: 400 });
    }

    const keys = await base44.asServiceRole.entities.ExamAnswerKey.filter({ paper_id: paperId }, { limit: 1 });
    const key = keys.items && keys.items[0];
    if (!key || !Array.isArray(key.answers) || key.answers.length === 0) {
      return Response.json({ error: 'Answer key missing for this paper' }, { status: 500 });
    }

    const answers = submitted.map((a) => (Number.isInteger(a) ? a : -1));
    const results = key.answers.map((correct, i) => answers[i] === correct);
    const correctCount = results.filter(Boolean).length;
    const total = key.answers.length;
    const score = Math.round((correctCount / total) * 100);
    const grade = gradeFor(score);

    const updated = await base44.asServiceRole.entities.ExamPaper.update(paperId, {
      status: 'submitted',
      submitted_at: new Date().toISOString(),
      answers,
      results,
      correct_count: correctCount,
      score,
      grade
    });

    let emailed = false;
    try {
      const subs = await base44.asServiceRole.entities.ExamSubscription.filter({ id: paper.subscription_id }, { limit: 1 });
      const subscription = subs.items && subs.items[0];
      if (subscription?.guardian_email) {
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: subscription.guardian_email,
          subject: `${paper.ward_name || 'Your ward'} — ${paper.subject_name || paper.subject} result: ${score}% (${grade})`,
          body: `Hello ${subscription.guardian_name || 'there'},

${paper.ward_name || 'Your ward'} has completed the ${paper.exam_type.replace('-', ' ')} ${paper.subject_name || paper.subject} paper for ${paper.level}.

Score: ${correctCount} of ${total} (${score}%) — grade ${grade}.

Indicators covered: ${(paper.indicator_codes || []).join(', ') || 'see paper'}.

Open TutorGate to review the paper and the questions to revisit.

— TutorGate GH`
        });
        emailed = true;
      }
    } catch (mailError) {
      emailed = false;
    }

    return Response.json({
      score,
      grade,
      correct_count: correctCount,
      total,
      answers,
      correct_answers: key.answers,
      results,
      emailed,
      paper: updated
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}

serve(handler);
