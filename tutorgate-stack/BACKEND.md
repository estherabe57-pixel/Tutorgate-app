# Deploy (in the tutorgate-stack terminal)
1. Extract this zip into tutorgate-stack and replace files.
2. New-Item -ItemType Directory -Force supabase/functions/_shared
   Copy-Item base44/shared/*.ts supabase/functions/_shared/
3. npx supabase login
   npx supabase link --project-ref YOUR_REF
   npx supabase db push
4. npx supabase secrets set PAYSTACK_SECRET_KEY=... SMS_API_KEY=... SMS_SENDER_ID=TUTORGATE ANTHROPIC_API_KEY=... RESEND_API_KEY=... EMAIL_FROM=... CRON_SECRET=...
5. npx supabase functions deploy
   npx supabase functions deploy sendExamReminders --no-verify-jwt
6. Schedule sendExamReminders hourly (Supabase Cron, HTTP request with header x-cron-secret).

Make yourself admin (SQL editor), then sign out and in:
update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}' where email = 'YOUR_EMAIL';
