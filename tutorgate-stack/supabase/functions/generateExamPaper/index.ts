import { createClientFromRequest, serve } from '../_shared/base44.ts';

const QUESTIONS = 20;

function levelBand(level) {
  if (/^Basic\s*[1-6]$/i.test(level)) return 'primary';
  if (/^Basic\s*[7-9]$/i.test(level)) return 'jhs';
  return 'shs';
}

async function handler(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const subscriptionId = String(body.subscription_id || '').trim();
    const subject = String(body.subject || '').trim();
    if (!subscriptionId || !subject) {
      return Response.json({ error: 'subscription_id and subject are required' }, { status: 400 });
    }
    const difficulty = ['medium', 'standard', 'higher'].includes(body.difficulty) ? body.difficulty : 'standard';
    const bookingId = String(body.booking_id || '').trim();
    const scheduledAt = body.scheduled_at ? new Date(body.scheduled_at) : null;
    const durationOverride = Number(body.duration_minutes) || 0;

    const subscription = await base44.entities.ExamSubscription.get(subscriptionId).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!subscription) return Response.json({ error: 'Subscription not found' }, { status: 404 });
    if (subscription.status !== 'active') {
      return Response.json({ error: 'This exam subscription is not active' }, { status: 400 });
    }
    if (!Array.isArray(subscription.subjects) || !subscription.subjects.includes(subject)) {
      return Response.json({ error: 'That subject is not part of this subscription' }, { status: 400 });
    }

    if (!bookingId) {
      const existing = await base44.entities.ExamPaper.filter(
        { subscription_id: subscriptionId, subject, status: 'ready' },
        { sort: '-created_date', limit: 1 }
      );
      if (existing.items && existing.items.length > 0) {
        return Response.json({ paper_id: existing.items[0].id, reused: true });
      }
    }

    const band = levelBand(subscription.level);
    let nodeRes = await base44.entities.CurriculumNode.filter(
      { level: subscription.level, subject, status: 'published' },
      { limit: 40 }
    );
    if (!nodeRes.items || nodeRes.items.length === 0) {
      nodeRes = await base44.entities.CurriculumNode.filter(
        { level_band: band, subject, status: 'published' },
        { limit: 40 }
      );
    }
    const nodes = nodeRes.items || [];
    const hasStored = nodes.length > 0;

    const bandGuide = {
      primary: 'PRIMARY (Basic 4-6): use simple, age-appropriate language; lean on recall and basic understanding; everyday Ghanaian contexts (markets, home, school, local places).',
      jhs: 'JHS (Basic 7-9 / JHS 1-3): balanced recall, understanding and application; some two-step reasoning; Ghanaian contexts.',
      shs: 'SHS (SHS 1-3): subject-specific terminology; emphasis on application and reasoning; senior high school contexts.',
    }[band];
    const typeGuide = {
      midterm: 'MID-TERM paper: cover the current strand/term indicators; shorter, formative.',
      'end-of-term': 'END-OF-TERM paper: cover the full term indicators; summative.',
      'bece-mock': 'BECE MOCK (JHS 3): follow BECE objective test style; Ghanaian basic school context.',
      'wassce-mock': 'WASSCE MOCK (SHS 3): follow WASSCE objective test style; senior high school context.',
    }[subscription.exam_type] || '';

    const difficultyGuide = {
      medium: 'MEDIUM difficulty: mostly recall and basic understanding; straightforward, single-step items.',
      standard: 'STANDARD difficulty: a balance of understanding and application; some two-step reasoning.',
      higher: 'HIGHER difficulty: emphasis on application and reasoning; multi-step problems and discriminating distractors.',
    }[difficulty];

    const baseRules = `Write exactly ${QUESTIONS} multiple-choice questions.
Rules:
- Every question must test a real NaCCA/GES curriculum indicator for ${subscription.level} ${subject} and stay strictly within ${subscription.level} level, calibrated to the difficulty above.
- Four options each, one unambiguously correct, three plausible distractors. No "all of the above".
- Use Ghanaian contexts (markets, schools, local places, cedis) where natural.
- No diagrams, images or tables — plain text only. Use simple fractions like 3/4.
- Mix recall, understanding, application and reasoning in proportion to the difficulty.
- Never repeat a question.
- For each question, set indicator_code to the official NaCCA indicator code it tests (e.g. B4.1.1.1.1), or an empty string if unsure.
Return JSON only.`;

    const questionSchema = {
      type: 'object',
      properties: {
        duration_minutes: { type: 'number' },
        questions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              prompt: { type: 'string' },
              options: { type: 'array', items: { type: 'string' } },
              correct_index: { type: 'number' },
              indicator_code: { type: 'string' }
            },
            required: ['prompt', 'options', 'correct_index']
          }
        }
      },
      required: ['questions']
    };

    let llm;
    if (hasStored) {
      const indicators = nodes
        .slice(0, 24)
        .map((n) => `- [${n.indicator_code || 'SBC'}] ${n.indicator} (strand: ${n.strand || 'general'}${n.sub_strand ? ', sub-strand: ' + n.sub_strand : ''})`)
        .join('\n');
      const prompt = `You are a Ghanaian exam writer preparing a ${subscription.exam_type.replace('-', ' ')} paper for ${subscription.level} pupils/students, subject: ${subject}. Difficulty: ${difficultyGuide}
${bandGuide}
${typeGuide}

Curriculum indicators available for this term (official NaCCA/GES):
${indicators}

${baseRules}`;
      llm = await base44.asServiceRole.integrations.Core.InvokeLLM({
        prompt,
        model: 'claude-sonnet-5',
        response_json_schema: questionSchema
      });
    } else {
      const webPrompt = `You are a Ghanaian exam writer preparing a ${subscription.exam_type.replace('-', ' ')} paper for ${subscription.level} pupils/students, subject: ${subject}.
${bandGuide}
${typeGuide}
Difficulty: ${difficultyGuide}

First, using official NaCCA / GES curriculum and syllabus documents, identify the real learning indicators (strands, sub-strands, content standards and indicator codes such as B4.1.1.1.1) for ${subscription.level} ${subject} for the current term. Use only official sources.

Then ${baseRules}`;
      console.warn(`[generateExamPaper] No published CurriculumNode for ${subscription.level} ${subject} — generating from web-sourced official NaCCA/GES indicators. Please review the paper for accuracy.`);
      llm = await base44.asServiceRole.integrations.Core.InvokeLLM({
        prompt: webPrompt,
        model: 'gemini_3_1_pro',
        add_context_from_internet: true,
        response_json_schema: questionSchema
      });
    }

    const raw = Array.isArray(llm?.questions) ? llm.questions : [];
    const questions = raw
      .filter((q) => q && typeof q.prompt === 'string' && Array.isArray(q.options) && q.options.length === 4)
      .map((q) => ({
        prompt: q.prompt.trim(),
        options: q.options.map((o) => String(o).trim()),
        correct: Math.min(3, Math.max(0, Number(q.correct_index) || 0)),
        indicator_code: q.indicator_code || ''
      }))
      .slice(0, QUESTIONS);

    if (questions.length < 10) {
      return Response.json({ error: 'The paper could not be generated. Please try again.' }, { status: 502 });
    }

    const duration = durationOverride
      ? Math.min(120, Math.max(15, durationOverride))
      : Math.min(75, Math.max(20, Math.round(Number(llm?.duration_minutes) || 40)));
    const codes = [...new Set(questions.map((q) => q.indicator_code).filter(Boolean))];
    const opensAt = (scheduledAt && !isNaN(scheduledAt.getTime())) ? scheduledAt.toISOString() : new Date().toISOString();

    const paper = await base44.asServiceRole.entities.ExamPaper.create({
      subscription_id: subscriptionId,
      booking_id: bookingId || undefined,
      ward_user_id: subscription.owner_user_id,
      ward_name: subscription.ward_name || '',
      level: subscription.level,
      subject,
      subject_name: subject.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      exam_type: subscription.exam_type,
      status: 'ready',
      total_questions: questions.length,
      duration_minutes: duration,
      opens_at: opensAt,
      answers: [],
      indicator_codes: codes
    });

    await base44.asServiceRole.entities.ExamQuestion.bulkCreate(
      questions.map((q, i) => ({
        paper_id: paper.id,
        ward_user_id: subscription.owner_user_id,
        order: i + 1,
        prompt: q.prompt,
        options: q.options,
        indicator_code: q.indicator_code
      }))
    );

    await base44.asServiceRole.entities.ExamAnswerKey.create({
      paper_id: paper.id,
      ward_user_id: subscription.owner_user_id,
      answers: questions.map((q) => q.correct)
    });

    return Response.json({ paper_id: paper.id, total_questions: questions.length, reused: false });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}

serve(handler);
