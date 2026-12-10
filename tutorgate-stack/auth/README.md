# Auth & verification (Phase 4)

Sessions are owned by **Supabase Auth** (15-min access + 7-day refresh tokens,
httpOnly secure cookies, automatic rotation, revocation on sign-out). This
phase adds an app-role layer and a two-level verification flow (phone OTP +
school-email OTP) with 24h contact-retention cleanup.

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/auth/signup` | `{email,password,role}` → Supabase sends its own 6-digit email code; role stamped on `profiles` |
| POST | `/api/auth/login` | `{email,password}` → sets session cookies |
| POST | `/api/auth/refresh` | force-refresh + rotate refresh token |
| POST | `/api/auth/logout` | revoke session server-side |
| POST | `/api/verification/verify-phone` | `{phone}` sends OTP; `{phone,code}` verifies |
| POST | `/api/verification/school-email` | `{email}` sends OTP (domain must be allowlisted); `{email,code}` verifies |

## Roles
`parent` (default) · `student` · `teacher` · `admin` · `reviewer` — set at
signup, stored in `profiles.role`. Use `requireRole(...)` to guard handlers.

## Verification levels
- **phone** — any valid phone; OTP via SMS provider (Termii / Twilio).
- **school_email** — only addresses on an allowlisted `institutional_domains`
  row; OTP via Resend. A masked email + hash is stored as a badge, never the
  full address. The teacher profile's `verified_level` is promoted to the
  highest earned level.

## Data retention (saved memory 87589a)
- Verification code rows are **deleted within 24h** of consumption
  (`cleanup-contacts.ts`, run hourly).
- The phone on `profiles` is cleared unless `notify_channel = 'sms'`.
- Email is retained because Supabase Auth needs it for login; it is never
  surfaced in the marketplace. Shared contacts in flagged messages are
  redacted within 24h.
- **Disclose provider + backup retention to users before enabling this job.**
- Never claim complete deletion without verification — rows are hard-deleted
  only after `consumed = true` and 24h elapsed.

## Env vars
```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SMS_PROVIDER=termii|twilio
TERMII_API_KEY SMS_SENDER_ID
TWILIO_SID TWILIO_TOKEN TWILIO_FROM
RESEND_API_KEY MAIL_FROM
```

## Next
Phase 5: parent/ward onboarding + "Test My Ward" assessment runner against the
approved question bank.
