create table if not exists public.curriculum_nodes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  level text, level_band text, subject text, strand text, sub_strand text,
  indicator text, indicator_code text,
  status text not null default 'published'
);
alter table public.curriculum_nodes enable row level security;
create policy "curriculum read" on public.curriculum_nodes for select using (status = 'published' or public.is_admin());
create policy "curriculum admin" on public.curriculum_nodes for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Needed so people can message a tutor from the public listing
create or replace view public.tutor_public as
select id, public_id, track, major_subject, major_subject_name, minor_subject,
  minor_subject_name, subject_offers, levels, education_programme,
  verification_status, years_experience, rate_per_hour, salary_min, salary_max,
  salary_unit, session_minutes, days_per_week, available_days, area, region,
  district, neighbourhood, area_label, bio, learning_image, click_count,
  subscription_status, status, created_at, created_by_id
from public.tutor_profiles where status = 'active';

insert into storage.buckets (id, name, public) values ('private-uploads', 'private-uploads', false) on conflict do nothing;
create policy "upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'private-uploads' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "read own or admin" on storage.objects for select to authenticated
  using (bucket_id = 'private-uploads' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

alter publication supabase_realtime add table public.messages;
notify pgrst, 'reload schema';
