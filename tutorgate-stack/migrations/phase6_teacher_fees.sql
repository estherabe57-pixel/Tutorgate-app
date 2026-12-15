-- Phase 6 migration — teacher activation & annual fees.
-- Adds the columns needed for Stage 1 document approval + server-verified
-- annual-fee payment before a teacher is activated. Run after schema.sql.

create type teacher_fee_type as enum ('licensed','specialist','both');

alter table teacher_profiles
  add column if not exists stage1_doc_approved   boolean not null default false,
  add column if not exists stage1_approved_at     timestamptz,
  add column if not exists stage1_approved_by     uuid references profiles(id),
  add column if not exists annual_fee_type         teacher_fee_type,
  add column if not exists annual_fee_amount      numeric(10,2),
  add column if not exists subscription_ends_date date,
  add column if not exists activated_at           timestamptz;

-- index for the review queue
create index if not exists idx_qb_pending on question_bank_items(review_status)
  where review_status = 'pending';