# Question bank (Phase 6)

## Generation (offline only)
`lib/generate.ts` is a **batch worker**, run from a CLI/cron — never during a
test. For each *published* indicator it asks the model for an **original**
multiple-choice question (never copied from past papers or textbooks —
saved memory b69c1e), validates the JSON with Zod, computes an embedding, skips
near-duplicates (cosine ≥ 0.92 against the same indicator), and stores the row
as `review_status = 'pending'`.

Run:
```bash
npx tsx tutorgate-stack/questionbank/lib/generate.ts <indicatorId> [<indicatorId>...]
```
Requires `OPENAI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
A `match_questions` pgvector RPC is expected for dedup (add in a later migration).

## Review pipeline
`POST /api/questionbank/review` `{questionId, action, note?}` — reviewer/admin
only. `action` is `approved` | `rejected` | `needs_edit`. The item only becomes
serveable by the Phase 5 runner once `approved`; every decision is written to
`question_reviews` for audit.

## What this phase guarantees
- Tests never call AI; generation is offline and human-gated.
- Draft indicators (`status = 'draft'`) are skipped by the generator.
- Questions are original by instruction and deduped by embedding before storage.
