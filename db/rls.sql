-- ============================================================
-- TUTORGATE — Row Level Security (Phase 2)
-- Enable RLS everywhere; default deny; explicit allow.
-- Run AFTER schema.sql.
-- ============================================================

alter table profiles                   enable row level security;
alter table wards                      enable row level security;
alter table students                   enable row level security;
alter table teacher_profiles           enable row level security;
alter table teacher_subjects           enable row level security;
alter table teacher_availability       enable row level security;
alter table phone_verifications        enable row level security;
alter table school_email_verifications enable row level security;
alter table teacher_verifications      enable row level security;
alter table learning_indicators        enable row level security;
alter table strands                    enable row level security;
alter table sub_strands                enable row level security;
alter table topics                     enable row level security;
alter table content_standards          enable row level security;
alter table topic_resources            enable row level security;
alter table question_bank_items        enable row level security;
alter table question_reviews           enable row level security;
alter table question_stats             enable row level security;
alter table test_sessions              enable row level security;
alter table test_attempts              enable row level security;
alter table attempt_answers            enable row level security;
alter table test_recommendations       enable row level security;
alter table share_cards                enable row level security;
alter table bookings                   enable row level security;
alter table lesson_packages            enable row level security;
alter table reviews                    enable row level security;
alter table payouts                    enable row level security;
alter table payments                   enable row level security;
alter table conversations              enable row level security;
alter table messages                    enable row level security;
alter table referrals                  enable row level security;
alter table ambassadors                 enable row level security;
alter table reports                     enable row level security;

-- helper: admin / reviewer checks
create or replace function is_admin()   returns boolean language sql stable as $$ select coalesce((select role from profiles where id = auth.uid()), 'parent') = 'admin' $$;
create or replace function is_reviewer() returns boolean language sql stable as $$ select coalesce((select role from profiles where id = auth.uid()), 'parent') in ('reviewer','admin') $$;

-- ---------- profiles ----------
create policy profiles_self_read  on profiles for select using (auth.uid() = id or is_admin());
create policy profiles_self_update on profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy profiles_admin_all   on profiles for all    using (is_admin());

-- ---------- wards ----------
create policy wards_owner_read   on wards for select using (auth.uid() = parent_id or is_admin());
create policy wards_owner_insert on wards for insert with check (auth.uid() = parent_id);
create policy wards_owner_update on wards for update using (auth.uid() = parent_id);

-- ---------- teacher profiles ----------
create policy teacher_public_read on teacher_profiles for select
  using (status = 'active' or auth.uid() = user_id or is_admin());
create policy teacher_owner_update on teacher_profiles for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy teacher_owner_insert on teacher_profiles for insert
  with check (auth.uid() = user_id);
create policy teacher_owner_delete on teacher_profiles for delete
  using (auth.uid() = user_id or is_admin());
create policy teacher_admin_all    on teacher_profiles for all using (is_admin());

-- ---------- verification ----------
create policy verf_self   on phone_verifications        for all using (auth.uid() = user_id);
create policy everf_self  on school_email_verifications for all using (auth.uid() = user_id);
create policy tverf_read   on teacher_verifications      for select using (auth.uid() = teacher_id or is_admin());
create policy tverf_write  on teacher_verifications      for all    using (is_admin());

-- ---------- curriculum (public read published, admin write) ----------
create policy curric_public_read on strands  for select using (true);
create policy curric_admin_write on strands  for all    using (is_admin()) with check (is_admin());
create policy ss_public_read      on sub_strands for select using (true);
create policy ss_admin_write      on sub_strands for all    using (is_admin()) with check (is_admin());
create policy topics_public_read  on topics for select using (true);
create policy topics_admin_write  on topics for all    using (is_admin()) with check (is_admin());
create policy cs_public_read       on content_standards for select using (true);
create policy cs_admin_write       on content_standards for all    using (is_admin()) with check (is_admin());
create policy indicators_public_read on learning_indicators for select using (status = 'published' or is_admin() or is_reviewer());
create policy indicators_admin_write  on learning_indicators for all    using (is_admin()) with check (is_admin());

-- ---------- question bank (public read approved, reviewer/admin write) ----------
create policy qb_public_read   on question_bank_items for select
  using (review_status = 'approved' or is_admin() or is_reviewer());
create policy qb_reviewer_write on question_bank_items for insert
  with check (is_admin() or is_reviewer());
create policy qb_reviewer_update on question_bank_items for update
  using (is_admin() or is_reviewer());
create policy qb_admin_delete     on question_bank_items for delete using (is_admin());

create policy qreviews_reviewer on question_reviews for all
  using (is_admin() or is_reviewer()) with check (is_admin() or is_reviewer());
create policy qstats_read        on question_stats for select using (true);

-- ---------- assessments (ward owner / parent) ----------
create policy sessions_owner on test_sessions for all
  using (exists (select 1 from wards w where w.id = test_sessions.ward_id and w.parent_id = auth.uid()) or is_admin())
  with check (exists (select 1 from wards w where w.id = test_sessions.ward_id and w.parent_id = auth.uid()) or is_admin());

create policy attempts_owner on test_attempts for select
  using (exists (select 1 from test_sessions s where s.id = test_attempts.session_id
                 and exists (select 1 from wards w where w.id = s.ward_id and w.parent_id = auth.uid())) or is_admin();
create policy attempts_owner_ins on test_attempts for insert
  with check (exists (select 1 from test_sessions s where s.id = test_attempts.session_id
                 and exists (select 1 from wards w where w.id = s.ward_id and w.parent_id = auth.uid())) or is_admin());

create policy answers_owner on attempt_answers for select
  using (exists (select 1 from test_attempts a where a.id = attempt_answers.attempt_id and
                 exists (select 1 from test_sessions s where s.id = a.session_id and
                         exists (select 1 from wards w where w.id = s.ward_id and w.parent_id = auth.uid())) or is_admin());
create policy answers_owner_ins on attempt_answers for insert with check (true);

create policy recs_owner    on test_recommendations for select using (is_admin());
create policy sharecards_owner on share_cards for select using (is_admin());

-- ---------- marketplace ----------
create policy bookings_parties on bookings for select
  using (auth.uid() = parent_id or auth.uid() = teacher_id or is_admin());
create policy bookings_parent_create on bookings for insert with check (auth.uid() = parent_id);
create policy bookings_parties_update on bookings for update
  using (auth.uid() = parent_id or auth.uid() = teacher_id or is_admin());

create policy packages_public_read on lesson_packages for select using (true);
create policy packages_teacher_write on lesson_packages for all
  using (auth.uid() = teacher_id or is_admin()) with check (auth.uid() = teacher_id or is_admin());

create policy reviews_public_read on reviews for select using (true);
create policy reviews_verified_create on reviews for insert
  with check (auth.uid() = reviewer_id and exists (
    select 1 from bookings b where b.id = booking_id and b.reviewer_id = auth.uid() and b.status = 'completed'));

create policy payouts_teacher_read on payouts for select using (auth.uid() = teacher_id or is_admin());
create policy payments_parties_read on payments for select using (is_admin());
create policy payments_admin_write   on payments for all    using (is_admin()) with check (is_admin());

-- ---------- messaging ----------
create policy convs_participants on conversations for select
  using (auth.uid() = parent_id or auth.uid() = teacher_id or is_admin());
create policy convs_create on conversations for insert with check (auth.uid() = parent_id);
create policy msgs_participants on messages for select
  using (exists (select 1 from conversations c where c.id = conversation_id
                 and (c.parent_id = auth.uid() or c.teacher_id = auth.uid())) or is_admin());
create policy msgs_send on messages for insert with check (auth.uid() = sender_id);

-- ---------- marketing ----------
create policy referrals_owner on referrals for select using (auth.uid() = referrer_id or auth.uid() = referee_id or is_admin());
create policy referrals_create on referrals for insert with check (auth.uid() = referrer_id);
create policy ambassadors_owner on ambassadors for select using (auth.uid() = user_id or is_admin());

-- ---------- moderation ----------
create policy reports_creator on reports for insert with check (auth.uid() = reporter_id);
create policy reports_owner   on reports for select using (auth.uid() = reporter_id or is_admin());
create policy reports_admin   on reports for update using (is_admin());