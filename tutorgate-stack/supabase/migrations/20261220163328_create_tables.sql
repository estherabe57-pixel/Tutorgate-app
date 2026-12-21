-- =====================================================================
-- Tutorgate: Base44 entities -> Supabase
-- KEEPS: public.locations, public.plan_prices (never dropped here)
-- DROPS: the old empty tables listed in section 1
-- NOT INCLUDED YET: curriculum_nodes (its Base44 file was a copy of Conversation)
-- =====================================================================

-- ---------- 1. Remove old empty tables ----------
drop table if exists public.attempt_answers cascade;
drop table if exists public.attempt_questions cascade;
drop table if exists public.audit_log cascade;
drop table if exists public.consents cascade;
drop table if exists public.conversations cascade;
drop table if exists public.exam_attempts cascade;
drop table if exists public.exam_packages cascade;
drop table if exists public.messages cascade;
drop table if exists public.payments cascade;
drop table if exists public.profiles cascade;
drop table if exists public.question_keys cascade;
drop table if exists public.questions cascade;
drop table if exists public.temporary_contacts cascade;

-- Old signup triggers (from the previous design) would break new signups
do $$
declare t record;
begin
  for t in
    select tg.tgname
    from pg_trigger tg
    join pg_proc p on p.oid = tg.tgfoid
    join pg_namespace n on n.oid = p.pronamespace
    where tg.tgrelid = 'auth.users'::regclass
      and not tg.tgisinternal
      and n.nspname = 'public'
  loop
    execute format('drop trigger %I on auth.users', t.tgname);
  end loop;
end $$;

-- ---------- 2. Helpers ----------
-- Admin = app_metadata.role = 'admin' (users cannot edit app_metadata)
create or replace function public.is_admin()
returns boolean language sql stable as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin';
$$;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- 3. profiles (Base44 "User") ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  email text,
  phone text,
  display_name text,
  account_type text check (account_type in ('tutor','family','school'))
);
alter table public.profiles enable row level security;
create policy "profiles read own" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "profiles insert own" on public.profiles
  for insert to authenticated with check (id = auth.uid());
create policy "profiles update own" on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
create trigger profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare acct text := new.raw_user_meta_data ->> 'account_type';
begin
  insert into public.profiles (id, email, phone, display_name, account_type)
  values (
    new.id, new.email,
    coalesce(new.phone, new.raw_user_meta_data ->> 'phone'),
    new.raw_user_meta_data ->> 'display_name',
    case when acct in ('tutor','family','school') then acct end
  )
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- 4. tutor_profiles ----------
create table public.tutor_profiles (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by_id uuid default auth.uid() references auth.users(id) on delete set null,
  public_id text not null unique,
  track text check (track in ('professional','non_professional')),
  major_subject text not null,
  major_subject_name text,
  minor_subject text,
  minor_subject_name text,
  subject_offers jsonb not null default '[]',
  levels text[] not null default '{}',
  last_school text,
  current_school text,
  education_programme text,
  licence_number text,
  school_document_reference text,
  referees jsonb not null default '[]',
  ntc_document text,
  appointment_letter_document text,
  promotion_letter_document text,
  student_id_document text,
  school_certificate_document text,
  school_reference_document text,
  verification_status text not null default 'pending'
    check (verification_status in ('pending','stage1_verified','fully_verified','rejected','expired','suspended')),
  verified_at timestamptz,
  verified_by_id uuid,
  verification_note text,
  years_experience numeric,
  rate_per_hour numeric,
  salary_min numeric,
  salary_max numeric,
  salary_unit text check (salary_unit in ('per_month','per_week','per_session')),
  session_minutes integer,
  days_per_week integer,
  available_days text[] not null default '{}',
  area text,
  region text,
  district text,
  neighbourhood text,
  area_label text,
  bio text,
  learning_image text,
  click_count integer not null default 0,
  display_name text,
  contact_phone text not null,
  contact_email text not null,
  notify_channel text check (notify_channel in ('email','sms')),
  consent_accepted boolean not null default false,
  subscription_status text not null default 'trial' check (subscription_status in ('trial','active','expired')),
  trial_ends_date date,
  subscription_ends_date date,
  status text not null default 'active' check (status in ('active','suspended','banned'))
);
alter table public.tutor_profiles enable row level security;

-- Private table: only the owner and admins read it (phones, emails, documents live here).
create policy "tutor read own" on public.tutor_profiles
  for select to authenticated using (created_by_id = auth.uid() or public.is_admin());
create policy "tutor insert own" on public.tutor_profiles
  for insert to authenticated with check (created_by_id = auth.uid());
create policy "tutor update own" on public.tutor_profiles
  for update to authenticated
  using (created_by_id = auth.uid() or public.is_admin())
  with check (created_by_id = auth.uid() or public.is_admin());
create policy "tutor delete own" on public.tutor_profiles
  for delete to authenticated using (created_by_id = auth.uid() or public.is_admin());

-- Stops tutors from verifying themselves or editing status/subscription fields.
-- Service role (Edge Functions) and admins are not restricted.
create or replace function public.guard_tutor_profile()
returns trigger language plpgsql as $$
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    new.verification_status := 'pending';
    new.verified_at := null;
    new.verified_by_id := null;
    new.verification_note := null;
    new.status := 'active';
    new.subscription_status := 'trial';
    new.subscription_ends_date := null;
    new.click_count := 0;
  else
    new.verification_status := old.verification_status;
    new.verified_at := old.verified_at;
    new.verified_by_id := old.verified_by_id;
    new.verification_note := old.verification_note;
    new.status := old.status;
    new.subscription_status := old.subscription_status;
    new.subscription_ends_date := old.subscription_ends_date;
    new.trial_ends_date := old.trial_ends_date;
    new.click_count := old.click_count;
    new.public_id := old.public_id;
    new.created_by_id := old.created_by_id;
  end if;
  return new;
end $$;
create trigger tutor_guard before insert or update on public.tutor_profiles
  for each row execute function public.guard_tutor_profile();
create trigger tutor_updated before update on public.tutor_profiles
  for each row execute function public.set_updated_at();

-- Public search view: active tutors, safe columns only (no phone, email, real name, documents)
create view public.tutor_public as
select id, public_id, track, major_subject, major_subject_name, minor_subject,
       minor_subject_name, subject_offers, levels, education_programme,
       verification_status, years_experience, rate_per_hour, salary_min, salary_max,
       salary_unit, session_minutes, days_per_week, available_days, area, region,
       district, neighbourhood, area_label, bio, learning_image, click_count,
       subscription_status, status, created_at
from public.tutor_profiles
where status = 'active';
grant select on public.tutor_public to anon, authenticated;

-- ---------- 5. family_profiles ----------
create table public.family_profiles (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by_id uuid default auth.uid() references auth.users(id) on delete set null,
  public_id text not null unique,
  owner_user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  display_name text,
  wards jsonb not null default '[]',
  budget_min numeric,
  budget_max numeric,
  budget_unit text check (budget_unit in ('per_month','per_week','per_session')),
  region text,
  district text,
  neighbourhood text,
  area_label text,
  contact_phone text not null,
  contact_email text not null,
  consent_accepted boolean not null default false,
  status text not null default 'active' check (status in ('active','suspended'))
);
alter table public.family_profiles enable row level security;
create policy "family read own" on public.family_profiles
  for select to authenticated using (created_by_id = auth.uid() or public.is_admin());
create policy "family insert own" on public.family_profiles
  for insert to authenticated with check (created_by_id = auth.uid());
create policy "family update own" on public.family_profiles
  for update to authenticated
  using (created_by_id = auth.uid() or public.is_admin())
  with check (created_by_id = auth.uid() or public.is_admin());
create policy "family delete own" on public.family_profiles
  for delete to authenticated using (created_by_id = auth.uid() or public.is_admin());

create or replace function public.guard_profile_status()
returns trigger language plpgsql as $$
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    new.status := 'active';
  else
    new.status := old.status;
    new.public_id := old.public_id;
    new.created_by_id := old.created_by_id;
  end if;
  return new;
end $$;
create trigger family_guard before insert or update on public.family_profiles
  for each row execute function public.guard_profile_status();
create trigger family_updated before update on public.family_profiles
  for each row execute function public.set_updated_at();

-- Public view: no ward names, phone, email or real name
create view public.family_public as
select id, public_id, budget_min, budget_max, budget_unit, region, district,
       neighbourhood, area_label, status, created_at
from public.family_profiles
where status = 'active';
grant select on public.family_public to authenticated;

-- ---------- 6. school_profiles ----------
create table public.school_profiles (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by_id uuid default auth.uid() references auth.users(id) on delete set null,
  public_id text not null unique,
  owner_user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  school_name text not null,
  school_type text check (school_type in ('basic','jhs','shs','technical','vocational','mixed')),
  levels_offered text[] not null default '{}',
  programmes text[] not null default '{}',
  region text,
  district text,
  neighbourhood text,
  area_label text,
  contact_phone text not null,
  contact_email text not null,
  consent_accepted boolean not null default false,
  status text not null default 'active' check (status in ('active','suspended'))
);
alter table public.school_profiles enable row level security;
create policy "school read own" on public.school_profiles
  for select to authenticated using (created_by_id = auth.uid() or public.is_admin());
create policy "school insert own" on public.school_profiles
  for insert to authenticated with check (created_by_id = auth.uid());
create policy "school update own" on public.school_profiles
  for update to authenticated
  using (created_by_id = auth.uid() or public.is_admin())
  with check (created_by_id = auth.uid() or public.is_admin());
create policy "school delete own" on public.school_profiles
  for delete to authenticated using (created_by_id = auth.uid() or public.is_admin());
create trigger school_guard before insert or update on public.school_profiles
  for each row execute function public.guard_profile_status();
create trigger school_updated before update on public.school_profiles
  for each row execute function public.set_updated_at();

create view public.school_public as
select id, public_id, school_type, levels_offered, programmes, region, district,
       neighbourhood, area_label, status, created_at
from public.school_profiles
where status = 'active';
grant select on public.school_public to authenticated;

-- ---------- 7. public_id_registry (admin / service role only) ----------
create table public.public_id_registry (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  id_string text not null unique,
  id_type text not null check (id_type in ('tutor','family','school')),
  owner_user_id uuid references auth.users(id) on delete set null,
  status text not null default 'active' check (status in ('active','retired'))
);
alter table public.public_id_registry enable row level security;
create policy "registry admin" on public.public_id_registry
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- 8. conversations + messages ----------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by_id uuid default auth.uid() references auth.users(id) on delete set null,
  tutor_profile_id uuid not null references public.tutor_profiles(id) on delete cascade,
  tutor_user_id uuid,
  tutor_public_id text,
  tutor_name text,
  subject text,
  hirer_type text check (hirer_type in ('parent','ward','school')),
  hirer_name text,
  participants uuid[] not null,
  last_message text,
  last_message_at timestamptz
);
alter table public.conversations enable row level security;
create policy "conversations read" on public.conversations
  for select to authenticated using (auth.uid() = any(participants) or public.is_admin());
create policy "conversations create" on public.conversations
  for insert to authenticated
  with check (created_by_id = auth.uid() and auth.uid() = any(participants));
create policy "conversations update" on public.conversations
  for update to authenticated
  using (auth.uid() = any(participants))
  with check (auth.uid() = any(participants));
create policy "conversations delete" on public.conversations
  for delete to authenticated using (public.is_admin());
create trigger conversations_updated before update on public.conversations
  for each row execute function public.set_updated_at();

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by_id uuid default auth.uid() references auth.users(id) on delete set null,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid,
  sender_name text,
  body text not null,
  participants uuid[] not null default '{}'
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);
alter table public.messages enable row level security;
create policy "messages read" on public.messages
  for select to authenticated using (auth.uid() = any(participants) or public.is_admin());
-- A message may only be added to a conversation the sender belongs to
create policy "messages create" on public.messages
  for insert to authenticated
  with check (
    created_by_id = auth.uid()
    and exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id
        and auth.uid() = any(c.participants)
        and messages.participants <@ c.participants
    )
  );
create policy "messages update own" on public.messages
  for update to authenticated
  using (created_by_id = auth.uid()) with check (created_by_id = auth.uid());
create policy "messages delete admin" on public.messages
  for delete to authenticated using (public.is_admin());
create trigger messages_updated before update on public.messages
  for each row execute function public.set_updated_at();

-- ---------- 9. Exams ----------
create table public.exam_subscriptions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by_id uuid default auth.uid() references auth.users(id) on delete set null,
  owner_user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  ward_name text,
  guardian_name text,
  guardian_phone text not null,
  guardian_email text not null,
  level text not null,
  exam_type text not null check (exam_type in ('midterm','end-of-term','bece-mock','wassce-mock')),
  subjects text[] not null,
  price numeric,
  status text not null default 'pending' check (status in ('pending','active','expired')),
  consent_accepted boolean not null default false,
  consent_at timestamptz,
  reference text unique,
  expires_date date
);
alter table public.exam_subscriptions enable row level security;
create policy "subs read own" on public.exam_subscriptions
  for select to authenticated using (owner_user_id = auth.uid() or public.is_admin());
-- Users can only create PENDING subscriptions. Activation happens after Paystack verification (service role).
create policy "subs create own pending" on public.exam_subscriptions
  for insert to authenticated
  with check (owner_user_id = auth.uid() and status = 'pending');
create policy "subs admin write" on public.exam_subscriptions
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "subs admin delete" on public.exam_subscriptions
  for delete to authenticated using (public.is_admin());
create trigger subs_updated before update on public.exam_subscriptions
  for each row execute function public.set_updated_at();

create table public.exam_bookings (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by_id uuid default auth.uid() references auth.users(id) on delete set null,
  owner_user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  subscription_id uuid references public.exam_subscriptions(id) on delete cascade,
  ward_name text not null,
  level text,
  subject text not null,
  subject_name text,
  exam_type text check (exam_type in ('midterm','end-of-term','bece-mock','wassce-mock')),
  difficulty text check (difficulty in ('medium','standard','higher')),
  scheduled_at timestamptz not null,
  duration_minutes integer not null,
  guardian_email text,
  guardian_phone text,
  status text not null default 'scheduled'
    check (status in ('scheduled','started','completed','cancelled','missed')),
  paper_id uuid,
  reminder_sent boolean not null default false
);
alter table public.exam_bookings enable row level security;
create policy "bookings read" on public.exam_bookings
  for select to authenticated using (created_by_id = auth.uid() or public.is_admin());
create policy "bookings create" on public.exam_bookings
  for insert to authenticated with check (created_by_id = auth.uid());
create policy "bookings update" on public.exam_bookings
  for update to authenticated
  using (created_by_id = auth.uid() or public.is_admin())
  with check (created_by_id = auth.uid() or public.is_admin());
create policy "bookings delete" on public.exam_bookings
  for delete to authenticated using (created_by_id = auth.uid() or public.is_admin());
create trigger bookings_updated before update on public.exam_bookings
  for each row execute function public.set_updated_at();

create table public.exam_papers (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  subscription_id uuid not null references public.exam_subscriptions(id) on delete cascade,
  booking_id uuid references public.exam_bookings(id) on delete set null,
  ward_user_id uuid references auth.users(id) on delete cascade,
  ward_name text,
  level text,
  subject text not null,
  subject_name text,
  exam_type text check (exam_type in ('midterm','end-of-term','bece-mock','wassce-mock')),
  status text not null default 'ready' check (status in ('ready','submitted')),
  total_questions integer,
  duration_minutes integer,
  opens_at timestamptz,
  submitted_at timestamptz,
  answers integer[],
  results boolean[],
  correct_count integer,
  score numeric,
  grade text,
  indicator_codes text[]
);
alter table public.exam_papers enable row level security;
-- Students read their own papers. Creating/grading is done by Edge Functions (service role) or admins.
create policy "papers read own" on public.exam_papers
  for select to authenticated using (ward_user_id = auth.uid() or public.is_admin());
create policy "papers admin write" on public.exam_papers
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create trigger papers_updated before update on public.exam_papers
  for each row execute function public.set_updated_at();

create table public.exam_questions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  paper_id uuid not null references public.exam_papers(id) on delete cascade,
  ward_user_id uuid references auth.users(id) on delete cascade,
  question_order integer,  -- Base44 field was named "order"
  prompt text not null,
  options text[],
  indicator_code text
);
create index exam_questions_paper_idx on public.exam_questions (paper_id, question_order);
alter table public.exam_questions enable row level security;
create policy "questions read own" on public.exam_questions
  for select to authenticated using (ward_user_id = auth.uid() or public.is_admin());
create policy "questions admin write" on public.exam_questions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create table public.exam_answer_keys (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  paper_id uuid not null references public.exam_papers(id) on delete cascade,
  ward_user_id uuid,
  answers integer[]
);
alter table public.exam_answer_keys enable row level security;
create policy "answer keys admin" on public.exam_answer_keys
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- 10. Reference data ----------
create table public.ges_subject_masters (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  subject_slug text not null unique,
  subject_name text not null,
  level_bands text[] not null default '{}',
  levels text[] not null default '{}',
  curricula text[] not null default '{}',
  is_core boolean not null default false,
  exam_types_offered text[] not null default '{}',
  notes text,
  status text not null default 'active' check (status in ('active','retired'))
);
alter table public.ges_subject_masters enable row level security;
create policy "subjects read" on public.ges_subject_masters
  for select to anon, authenticated using (true);
create policy "subjects admin write" on public.ges_subject_masters
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create table public.neighbourhoods (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  region text not null,
  district text not null,
  name text not null,
  slug text unique
);
alter table public.neighbourhoods enable row level security;
create policy "neighbourhoods read" on public.neighbourhoods
  for select to anon, authenticated using (true);
create policy "neighbourhoods admin write" on public.neighbourhoods
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create table public.resources (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  title text not null,
  kind text not null check (kind in ('nacca','curriculum','avenue')),
  level_band text check (level_band in ('primary','jhs','shs')),
  levels text[] not null default '{}',
  subject text,
  subject_name text,
  term integer,
  summary text not null,
  body text,
  key_points text[] not null default '{}',
  indicator_codes text[] not null default '{}',
  image_url text,
  source_name text,
  source_url text,
  tags text[] not null default '{}',
  published boolean not null default true,
  download_count integer not null default 0
);
alter table public.resources enable row level security;
create policy "resources read published" on public.resources
  for select to anon, authenticated using (published = true or public.is_admin());
create policy "resources admin write" on public.resources
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create trigger resources_updated before update on public.resources
  for each row execute function public.set_updated_at();

create table public.term_exam_sessions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  academic_year text not null,
  term integer not null,
  exam_type text not null check (exam_type in ('midterm','end-of-term')),
  opens_date date not null,
  closes_date date not null,
  note text,
  published boolean not null default true
);
alter table public.term_exam_sessions enable row level security;
create policy "sessions read published" on public.term_exam_sessions
  for select to anon, authenticated using (published = true or public.is_admin());
create policy "sessions admin write" on public.term_exam_sessions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- 11. OTP codes (service role / admin only, never readable by users) ----------
create table public.otp_codes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  phone text not null,
  code text not null,
  expires_at timestamptz not null,
  consumed boolean not null default false,
  attempts integer not null default 0
);
create index otp_codes_phone_idx on public.otp_codes (phone, created_at desc);
alter table public.otp_codes enable row level security;
create policy "otp admin" on public.otp_codes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- 12. Existing tables you are keeping: make them public read-only ----------
alter table public.locations enable row level security;
drop policy if exists "locations read" on public.locations;
create policy "locations read" on public.locations
  for select to anon, authenticated using (true);

alter table public.plan_prices enable row level security;
drop policy if exists "plan_prices read" on public.plan_prices;
create policy "plan_prices read" on public.plan_prices
  for select to anon, authenticated using (true);

grant select on public.locations, public.plan_prices to anon, authenticated;

-- ---------- 13. Refresh the API cache ----------
notify pgrst, 'reload schema';

