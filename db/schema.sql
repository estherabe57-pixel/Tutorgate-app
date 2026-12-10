-- ============================================================
-- TUTORGATE — Supabase schema (Phase 2)
-- Run on a fresh Supabase Postgres project. Order:
--   schema.sql  ->  rls.sql  ->  seed.sql
-- ============================================================

-- ---------- Extensions ----------
create extension if not exists pgcrypto;       -- gen_random_uuid()
create extension if not exists "uuid-ossp";
create extension if not exists pg_trgm;         -- text search
create extension if not exists vector;          -- question dedup embeddings

-- ---------- Enums ----------
create type user_role            as enum ('parent','student','teacher','admin','reviewer');
create type verification_level    as enum ('none','phone','school_email');
create type curriculum_status    as enum ('draft','published','retired');
create type indicator_status      as enum ('draft','published','flagged');
create type cognitive_level       as enum ('remember','understand','apply','analyze','evaluate','create');
create type test_type             as enum ('diagnostic','topic','general','exam_practice','weekly');
create type attempt_status        as enum ('in_progress','submitted','abandoned');
create type question_type         as enum ('mcq','true_false','fill_blank','short_answer','essay','matching','numeric','image');
create type question_source      as enum ('ai_generated','teacher_authored');
create type review_status         as enum ('pending','approved','rejected','needs_edit');
create type booking_status        as enum ('pending','confirmed','completed','cancelled','disputed','refunded');
create type escrow_status         as enum ('held','released','refunded');
create type payment_status        as enum ('pending','paid','refunded','failed');
create type payout_status         as enum ('pending','paid','failed');
create type teacher_status        as enum ('draft','pending','active','suspended','banned');
create type referral_status        as enum ('pending','completed','fraud');
create type moderation_status     as enum ('open','reviewing','actioned','dismissed');
create type launch_status         as enum ('planned','beta','live');

-- ---------- shared trigger ----------
create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end; $$;

-- ============================================================
-- CORE: countries, curricula, grades, subjects, exam bodies
-- ============================================================
create table countries (
  id                uuid primary key default gen_random_uuid(),
  code              text not null unique,              -- ISO 3166-1 alpha-2, e.g. GH
  name              text not null,
  currency          text not null default 'GHS',
  default_curriculum_id uuid,
  sms_provider      text,                              -- termii | africastalking | twilio
  payment_provider  text,                              -- paystack | stripe | flutterwave
  launch_status     launch_status not null default 'planned',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table curricula (
  id          uuid primary key default gen_random_uuid(),
  country_id  uuid not null references countries(id) on delete cascade,
  name        text not null,                           -- "NaCCA SBC", "NERDC", "CBC", "CAPS", "IGCSE"
  code        text not null,                           -- "nacca-sbc"
  authority   text,                                    -- "NaCCA", "NERDC"
  band        text,                                    -- primary | jhs | shs | all
  version    text,
  status      curriculum_status not null default 'published',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (country_id, code)
);

alter table countries
  add constraint countries_default_curriculum_fk
  foreign key (default_curriculum_id) references curricula(id) on delete set null;

create table grade_levels (
  id          uuid primary key default gen_random_uuid(),
  country_id  uuid not null references countries(id) on delete cascade,
  code        text not null,                           -- "B4", "SHS1", "P5"
  name        text not null,                           -- "Basic 4"
  band        text not null,                           -- kg | primary | jhs | shs
  sort_order  int  not null default 0,
  unique (country_id, code)
);

create table subjects (
  id          uuid primary key default gen_random_uuid(),
  country_id  uuid not null references countries(id) on delete cascade,
  slug        text not null,                           -- mathematics
  name        text not null,
  is_core     boolean not null default true,
  unique (country_id, slug)
);

create table exam_bodies (
  id    uuid primary key default gen_random_uuid(),
  name  text not null,                                  -- BECE, WASSCE, WAEC, NECO, KCSE, IGCSE, SAT
  code  text not null unique
);
create table exam_syllabi (
  id            uuid primary key default gen_random_uuid(),
  exam_body_id  uuid not null references exam_bodies(id) on delete cascade,
  curriculum_id uuid references curricula(id) on delete cascade,
  subject_id    uuid references subjects(id) on delete cascade,
  grade_codes   text[] not null default '{}'
);

-- institutional / school email allowlist (verification Level 2)
create table institutional_domains (
  id          uuid primary key default gen_random_uuid(),
  country_id  uuid not null references countries(id) on delete cascade,
  domain      text not null,                           -- ges.gov.gh, edu.gh
  is_allowlisted boolean not null default true,
  added_by    uuid,                                    -- admin user
  created_at  timestamptz not null default now(),
  unique (country_id, domain)
);

-- ============================================================
-- USERS & PROFILES (auth.users is managed by Supabase Auth)
-- ============================================================
create table profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  role          user_role not null default 'parent',
  full_name     text,
  email         text,                                  -- mirror of auth.users.email (masked views optional)
  phone         text,                                  -- E.164
  country_id    uuid references countries(id),
  curriculum_id uuid references curricula(id),
  avatar_url    text,
  consent_accepted boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- auto-create a profile when a new auth user signs up
create or replace function handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into profiles (id, email, role)
  values (new.id, new.email, 'parent')
  on conflict (id) do nothing;
  return new;
end; $$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ============================================================
-- VERIFICATION (no document storage)
-- ============================================================
create table phone_verifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles(id) on delete cascade,
  phone       text not null,
  code_hash   text not null,
  expires_at  timestamptz not null,
  consumed    boolean not null default false,
  attempts    int not null default 0,
  created_at  timestamptz not null default now()
);

create table school_email_verifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles(id) on delete cascade,
  email       text not null,
  code_hash   text not null,
  expires_at  timestamptz not null,
  consumed    boolean not null default false,
  attempts    int not null default 0,
  created_at  timestamptz not null default now()
);

-- badge record: stores verified flag, timestamp, masked email, hash for dedup
create table teacher_verifications (
  id            uuid primary key default gen_random_uuid(),
  teacher_id    uuid not null references profiles(id) on delete cascade,
  level         verification_level not null,            -- phone | school_email
  verified      boolean not null default false,
  verified_at   timestamptz,
  email_masked  text,                                  -- j***@school.edu.gh
  email_hash    text,                                  -- duplicate prevention
  created_at    timestamptz not null default now(),
  unique (teacher_id, level)
);

-- ============================================================
-- PARENTS / WARDS / STUDENTS
-- ============================================================
-- wards are minors: minimal data, no public profile, no photos
create table wards (
  id            uuid primary key default gen_random_uuid(),
  parent_id     uuid not null references profiles(id) on delete cascade,
  nickname      text not null,                         -- first name or nickname only
  grade_id      uuid references grade_levels(id),
  country_id    uuid references countries(id),
  curriculum_id uuid references curricula(id),
  consent_logged boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- students 13+ join via parent invite code
create table students (
  id           uuid primary key references profiles(id) on delete cascade,
  parent_id    uuid references profiles(id),
  invite_code  text unique,
  grade_id     uuid references grade_levels(id),
  created_at   timestamptz not null default now()
);

-- ============================================================
-- TEACHERS
-- ============================================================
create table teacher_profiles (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references profiles(id) on delete cascade,
  bio                 text,
  languages           text[] not null default '{}',
  online              boolean not null default true,
  in_person           boolean not null default false,
  hourly_rate         numeric(10,2),
  currency            text not null default 'GHS',
  teaching_style      text,
  profile_complete_pct int not null default 0,
  featured            boolean not null default false,
  verified_level      verification_level not null default 'none',
  status              teacher_status not null default 'draft',
  payout_recipient_ref text,                           -- Paystack subaccount / transfer recipient
  click_count         int not null default 0,
  rating_avg          numeric(3,2) default 0,
  rating_count        int not null default 0,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create table teacher_subjects (
  teacher_id    uuid references teacher_profiles(id) on delete cascade,
  subject_id    uuid references subjects(id) on delete cascade,
  grade_codes   text[] not null default '{}',
  curricula_ids uuid[] not null default '{}',
  primary key (teacher_id, subject_id)
);

create table teacher_availability (
  id          uuid primary key default gen_random_uuid(),
  teacher_id  uuid not null references teacher_profiles(id) on delete cascade,
  day_of_week int not null,                            -- 0=Sun .. 6=Sat
  start_time  time not null,
  end_time    time not null,
  timezone    text not null default 'Africa/Accra'
);

-- ============================================================
-- CURRICULUM HIERARCHY
-- Country > Curriculum > Grade > Subject > Strand > Sub-strand >
--   Topic > Content Standard > Learning Indicator
-- ============================================================
create table strands (
  id            uuid primary key default gen_random_uuid(),
  curriculum_id uuid not null references curricula(id) on delete cascade,
  subject_id    uuid not null references subjects(id) on delete cascade,
  code          text not null,
  name          text not null,
  sort_order    int not null default 0,
  unique (curriculum_id, subject_id, code)
);

create table sub_strands (
  id          uuid primary key default gen_random_uuid(),
  strand_id   uuid not null references strands(id) on delete cascade,
  code        text not null,
  name        text not null,
  sort_order  int not null default 0,
  unique (strand_id, code)
);

create table topics (
  id            uuid primary key default gen_random_uuid(),
  sub_strand_id uuid not null references sub_strands(id) on delete cascade,
  code          text not null,
  name          text not null,
  description   text,
  sort_order    int not null default 0
);

create table content_standards (
  id        uuid primary key default gen_random_uuid(),
  topic_id  uuid not null references topics(id) on delete cascade,
  code      text not null,
  description text not null
);

create table learning_indicators (
  id                uuid primary key default gen_random_uuid(),
  content_standard_id uuid not null references content_standards(id) on delete cascade,
  code              text not null,                      -- B4.1.1.1.1 (official) — or "draft-..." when not supplied
  description       text not null,
  cognitive_level   cognitive_level,
  difficulty        int  not null default 3,            -- 1-5
  prerequisites     uuid[] not null default '{}',       -- other indicator ids
  status            indicator_status not null default 'draft',
  source_document  text,                              -- official doc reference
  source_url        text,
  review_note       text,                              -- admin review note (for draft/flagged)
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (content_standard_id, code)
);

create table topic_resources (
  id        uuid primary key default gen_random_uuid(),
  topic_id  uuid not null references topics(id) on delete cascade,
  title     text not null,
  url       text,
  kind      text,                                      -- video | pdf | interactive
  created_at timestamptz not null default now()
);

-- ============================================================
-- QUESTION BANK (pre-generated, human-approved, never live AI)
-- ============================================================
create table question_bank_items (
  id                  uuid primary key default gen_random_uuid(),
  country_id          uuid not null references countries(id) on delete cascade,
  curriculum_id       uuid not null references curricula(id) on delete cascade,
  grade_id            uuid references grade_levels(id),
  subject_id          uuid not null references subjects(id) on delete cascade,
  strand_id           uuid references strands(id),
  sub_strand_id       uuid references sub_strands(id),
  topic_id            uuid references topics(id),
  indicator_id        uuid references learning_indicators(id),
  question_type       question_type not null,
  prompt              text not null,
  options             jsonb,                            -- array of option strings / matching pairs
  answer_key          jsonb not null,                   -- correct index / value / rubric
  worked_explanation  text,
  common_mistake_note text,
  difficulty          int not null default 3,           -- 1-5
  cognitive_level     cognitive_level,
  estimated_time_sec  int default 60,
  marks               numeric(5,2) default 1,
  source              question_source not null default 'ai_generated',
  review_status       review_status not null default 'pending',
  reviewer_id         uuid references profiles(id),
  reviewed_at         timestamptz,
  embedding           vector(1536),                    -- dedup / similarity
  created_by          uuid references profiles(id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create table question_reviews (
  id          uuid primary key default gen_random_uuid(),
  question_id uuid not null references question_bank_items(id) on delete cascade,
  reviewer_id uuid not null references profiles(id),
  action      review_status not null,                  -- approved | rejected | needs_edit
  note        text,
  created_at  timestamptz not null default now()
);

create table question_stats (
  question_id      uuid primary key references question_bank_items(id) on delete cascade,
  times_answered   int not null default 0,
  correct_count    int not null default 0,
  difficulty_index numeric(4,3),                       -- p-value
  discrimination    numeric(4,3),                       -- point-biserial
  flagged          boolean not null default false,
  updated_at       timestamptz not null default now()
);

-- ============================================================
-- ASSESSMENTS ("Test My Ward")
-- test_attempts + attempt_answers are partitioned by month (see 06)
-- ============================================================
create table test_sessions (
  id            uuid primary key default gen_random_uuid(),
  ward_id       uuid not null references wards(id) on delete cascade,
  test_type     test_type not null,
  subject_id    uuid references subjects(id),
  grade_id      uuid references grade_levels(id),
  curriculum_id uuid references curricula(id),
  country_id    uuid references countries(id),
  topic_ids     uuid[] not null default '{}',
  indicator_ids uuid[] not null default '{}',
  difficulty    int default 3,
  duration_minutes int not null default 30,
  scheduled_at  timestamptz,
  started_at     timestamptz,
  submitted_at   timestamptz,
  status        attempt_status not null default 'in_progress',
  randomized    boolean not null default true,
  tab_switch_count int not null default 0,
  created_at    timestamptz not null default now()
);

-- partitioned parent table
create table test_attempts (
  id               uuid not null default gen_random_uuid(),
  session_id       uuid not null references test_sessions(id) on delete cascade,
  ward_id          uuid not null,
  started_at       timestamptz not null default now(),
  submitted_at     timestamptz,
  score            numeric(5,2),
  status           attempt_status not null default 'in_progress',
  mastery_summary  jsonb,                               -- per-indicator red/amber/green
  created_at       timestamptz not null default now(),
  primary key (id, created_at)
) partition by range (created_at);

create table attempt_answers (
  id            uuid not null default gen_random_uuid(),
  attempt_id    uuid not null,
  question_id   uuid not null references question_bank_items(id) on delete cascade,
  selected      jsonb,
  is_correct    boolean,
  time_spent_sec int,
  created_at    timestamptz not null default now(),
  primary key (id, created_at)
) partition by range (created_at);

create table test_recommendations (
  id                uuid primary key default gen_random_uuid(),
  attempt_id        uuid not null,
  indicator_id      uuid references learning_indicators(id),
  mastery           text not null,                     -- red | amber | green
  recommended_tutor_ids uuid[] not null default '{}',
  created_at        timestamptz not null default now()
);

-- shareable result cards (marketing)
create table share_cards (
  id          uuid primary key default gen_random_uuid(),
  attempt_id  uuid not null,
  ward_id     uuid not null,
  image_url   text not null,
  created_at  timestamptz not null default now()
);

-- ============================================================
-- MARKETPLACE
-- ============================================================
create table bookings (
  id              uuid primary key default gen_random_uuid(),
  parent_id       uuid not null references profiles(id) on delete cascade,
  teacher_id      uuid not null references profiles(id) on delete cascade,
  subject_id      uuid references subjects(id),
  grade_id        uuid references grade_levels(id),
  scheduled_at    timestamptz not null,
  duration_minutes int not null default 60,
  price           numeric(10,2) not null,
  currency        text not null default 'GHS',
  commission_pct  numeric(5,2) not null default 10.00,
  status          booking_status not null default 'pending',
  escrow_status   escrow_status not null default 'held',
  lesson_link     text,                                -- Meet/Zoom link
  completed_at    timestamptz,
  cancelled_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table lesson_packages (
  id          uuid primary key default gen_random_uuid(),
  teacher_id  uuid not null references profiles(id) on delete cascade,
  title       text not null,
  sessions    int not null,
  price       numeric(10,2) not null,
  currency    text not null default 'GHS'
);

create table reviews (
  id          uuid primary key default gen_random_uuid(),
  booking_id  uuid not null references bookings(id) on delete cascade,
  reviewer_id uuid not null references profiles(id) on delete cascade,
  teacher_id  uuid not null references profiles(id) on delete cascade,
  rating      int not null check (rating between 1 and 5),
  body        text,
  created_at  timestamptz not null default now(),
  unique (booking_id)
);

create table payouts (
  id           uuid primary key default gen_random_uuid(),
  teacher_id   uuid not null references profiles(id) on delete cascade,
  booking_id   uuid references bookings(id),
  amount       numeric(10,2) not null,
  currency     text not null default 'GHS',
  status       payout_status not null default 'pending',
  provider_ref text,
  created_at   timestamptz not null default now()
);

create table payments (
  id              uuid primary key default gen_random_uuid(),
  booking_id      uuid references bookings(id),
  subscription_id uuid,
  provider        text not null,                       -- paystack | stripe | flutterwave
  amount          numeric(10,2) not null,
  currency        text not null default 'GHS',
  status          payment_status not null default 'pending',
  reference       text,
  idempotency_key text unique,
  created_at      timestamptz not null default now()
);

-- ============================================================
-- MESSAGING (in-app, contact masking)
-- ============================================================
create table conversations (
  id            uuid primary key default gen_random_uuid(),
  parent_id     uuid not null references profiles(id) on delete cascade,
  teacher_id    uuid not null references profiles(id) on delete cascade,
  subject_id    uuid references subjects(id),
  last_message  text,
  last_message_at timestamptz,
  created_at    timestamptz not null default now()
);

create table messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  sender_id       uuid not null references profiles(id) on delete cascade,
  body            text not null,
  contact_flag     boolean not null default false,     -- detected off-platform contact attempt
  created_at      timestamptz not null default now()
);

-- ============================================================
-- MARKETING
-- ============================================================
create table referrals (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique,
  referrer_id  uuid not null references profiles(id) on delete cascade,
  referee_id   uuid references profiles(id),
  status       referral_status not null default 'pending',
  reward       text,
  created_at   timestamptz not null default now()
);

create table ambassadors (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references profiles(id) on delete cascade,
  type          text not null,                          -- teacher | school | community
  tracked_link  text,
  signups       int not null default 0,
  created_at    timestamptz not null default now()
);

create table drip_campaigns (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  trigger     text not null,                             -- welcome | weak_topic | exam_season | win_back
  template_id text,                                      -- Resend template id
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ============================================================
-- MODERATION
-- ============================================================
create table reports (
  id           uuid primary key default gen_random_uuid(),
  reporter_id  uuid not null references profiles(id) on delete cascade,
  target_type  text not null,                            -- teacher | parent | message
  target_id    uuid not null,
  reason       text not null,
  details      text,
  status       moderation_status not null default 'open',
  created_at   timestamptz not null default now()
);

-- ============================================================
-- INDEXES
-- ============================================================
create index idx_curricula_country        on curricula(country_id);
create index idx_grades_country_band       on grade_levels(country_id, band, sort_order);
create index idx_subjects_country         on subjects(country_id);
create index idx_indicators_status         on learning_indicators(status);
create index idx_indicators_subject_grade on learning_indicators(content_standard_id);
create index idx_strands_curriculum_subj  on strands(curriculum_id, subject_id);

-- question bank search (the hot path for serving tests)
create index idx_qb_country_grade_subj on question_bank_items(country_id, grade_id, subject_id);
create index idx_qb_indicator          on question_bank_items(indicator_id);
create index index_qb_review_status     on question_bank_items(review_status);
create index idx_qb_prompt_trgm         on question_bank_items using gin (prompt gin_trgm_ops);
create index idx_qb_embedding          on question_bank_items using ivfflat (embedding vector_cosine_ops) with (lists = 100);

-- tutor search
create index idx_teacher_status_featured on teacher_profiles(status, featured);
create index idx_teacher_bio_trgm        on teacher_profiles using gin (bio gin_trgm_ops);
create index idx_teacher_subjects         on teacher_subjects(subject_id);

-- assessments
create index idx_sessions_ward          on test_sessions(ward_id, created_at desc);
create index idx_sessions_status        on test_sessions(status);
create index idx_attempt_answers_attempt on attempt_answers(attempt_id, created_at);

-- marketplace
create index idx_bookings_teacher_status on bookings(teacher_id, status);
create index idx_bookings_parent         on bookings(parent_id, created_at desc);
create index idx_reviews_teacher         on reviews(teacher_id);
create index idx_messages_conversation   on messages(conversation_id, created_at);

-- ============================================================
-- PARTITIONING (monthly) for test_attempts + attempt_answers
-- ============================================================
create or replace function create_monthly_partition(tbl text, dt date)
returns void language plpgsql as $$
declare
  part text;
  start_ts text;
  end_ts text;
begin
  part    := tbl || '_' || to_char(dt, 'YYYYMM');
  start_ts:= to_char(date_trunc('month', dt), 'YYYY-MM-DD');
  end_ts  := to_char(date_trunc('month', dt) + interval '1 month', 'YYYY-MM-DD');
  execute format('create table if not exists %I partition of %I for values from (%L) to (%L)',
                 part, tbl, start_ts, end_ts);
end; $$;

-- seed partitions for the next 12 months from run date
do $$
declare d date := date_trunc('month', now())::date;
begin
  for i in 0..11 loop
    perform create_monthly_partition('test_attempts',   d + (i * interval '1 month'));
    perform create_monthly_partition('attempt_answers', d + (i * interval '1 month'));
  end loop;
end $$;

-- updated_at triggers
create trigger trg_countries_upd before update on countries      for each row execute function set_updated_at();
create trigger trg_curricula_upd  before update on curricula      for each row execute function set_updated_at();
create trigger trg_profiles_upd   before update on profiles       for each row execute function set_updated_at();
create trigger trg_wards_upd       before update on wards          for each row execute function set_updated_at();
create trigger trg_teacher_upd     before update on teacher_profiles for each row execute function set_updated_at();
create trigger trg_indicators_upd  before update on learning_indicators for each row execute function set_updated_at();
create trigger trg_qb_upd           before update on question_bank_items for each row execute function set_updated_at();
create trigger trg_bookings_upd    before update on bookings      for each row execute function set_updated_at();