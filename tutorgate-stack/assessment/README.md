# Test My Ward (Phase 5)

Parent/ward onboarding + the assessment runner.

## Ward onboarding
- `POST /api/wards` `{nickname, gradeId?}` — creates a ward for the signed-in
  parent. Wards hold **minimal data only**: a nickname + grade. No photos, no
  full names, no public profile (COPPA / privacy posture).
- `GET /api/wards` — lists the parent's wards.

## First-meeting consent
`wards/lib/consent.ts` — `logFirstMeetingConsent(parentId, wardId)` stamps
`wards.consent_logged = true` (saved memory 77ce1a). This does **not** activate
any teacher; activation is a separate admin flow gated on Stage 1 document
approval + server-verified payment.

## Assessment runner
- `POST /api/assessment/start` `{wardId, subjectId, testType, indicatorIds?, count, difficulty?}`
  Creates a `test_session` + `test_attempt`, samples **only approved**
  question-bank items, and returns them **without answer keys**. Answer keys
  never leave the server. Pre-created `attempt_answers` rows fix the question
  set so it is auditable.
- `POST /api/assessment/submit` `{attemptId, answers:[{questionId, selected}]}`
  Auto-grades objective items (mcq, true_false, numeric, fill_blank), flags
  essay / short_answer for human grading, writes per-indicator mastery
  (red / amber / green) and recommends up to 5 active tutors by subject+grade.

## Hard rules enforced here
- **No AI during a test** (saved memory b69c1e): the runner only reads the
  approved question bank. There is no model call anywhere in this phase.
- Questions are pre-generated and human-approved; the sampler filters
  `review_status = 'approved'`.
- Answer keys are never sent to the client.
- A parent can only start/submit attempts for wards they own (checked
  against `wards.parent_id`).

## Next
Phase 6: question-bank generation + review pipeline (AI-generated drafts →
human reviewer → approved) and teacher verification / activation.
