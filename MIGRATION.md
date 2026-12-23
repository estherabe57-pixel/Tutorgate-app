# Base44 Migration Inventory

This document records every Base44 surface found in the repository. It is an inventory only; no migration has been performed.

## Current architecture

The frontend has already been adapted to use Supabase through a compatibility object:

- `tutorgate-stack/src/api/base44Client.js` exports `base44` and preserves the old `base44.*` call shape.
- `tutorgate-stack/src/supabaseClient.js` creates the real Supabase client.
- `tutorgate-stack/supabase/functions/_shared/base44.ts` gives copied Edge Functions the old `base44.*` call shape backed by Supabase.
- Original Base44 backend function files remain under `base44/functions/`.
- The frontend still imports `base44` from `@/api/base44Client` in many files, so those calls are compatibility calls, not direct `@base44/sdk` calls.

The repository also contains a separate Supabase migration/SQL dump in `tutorgate-stack/all-backend.txt`. It documents a Base44-to-Supabase table mapping, but this inventory is based on the source files and entity JSON.

## Package and Vite plugin usage

### Installed Base44 packages

`tutorgate-stack/package.json` and `tutorgate-stack/package-lock.json` still declare:

- `@base44/sdk` (`^0.8.64`; lockfile resolves `0.8.67`)
- `@base44/vite-plugin` (`^1.0.56`)

`tutorgate-stack/SETUP.md` instructs the migration user to uninstall both packages.

### Vite plugin

There is **no active Vite-plugin invocation** in the current `tutorgate-stack/vite.config.js`. It only registers `@vitejs/plugin-react` and the `@` alias.

The `@base44/vite-plugin` dependency is present in the manifest and lockfile, but no source imports or calls it. The repository's Base44 app site configuration is instead in `base44/shared/config.jsonc`, with:

- `installCommand`: `npm install`
- `buildCommand`: `npm run build`
- `serveCommand`: `npm run dev`
- `outputDirectory`: `./dist`

The Base44 plugin is therefore a stale/unused dependency in the current Vite setup, while `base44/shared/config.jsonc` is still Base44-specific deployment configuration.

## Entity schemas

Base44 entity schemas live in `base44/entities/`. Entity names are case-sensitive in application calls. Base44 built-in fields used by the app include `id`, `created_by_id`, `created_date`, and `updated_date`; the compatibility adapter maps `created_date` to Supabase `created_at`.

### `User`

Schema file: `base44/entities/User.jsonc`

- `role` — string enum `admin`, `user`; required
- `phone` — string
- `account_type` — string enum `tutor`, `family`, `school`
- `display_name` — string

The frontend also reads/writes built-in auth fields `id`, `email`, `full_name`, `phone`, `account_type`, `display_name`, and `role`. There is no direct `base44.entities.User` call in the frontend; `base44.auth.me()` combines auth data with the `profiles` table in the compatibility adapter.

### `TutorProfile`

Schema file: `base44/entities/TutorProfile.jsonc`

- `public_id` — string; required
- `track` — enum `professional`, `non_professional`
- `major_subject`, `major_subject_name`
- `minor_subject`, `minor_subject_name`
- `subject_offers` — array of objects: `subject`, `subject_name`, `level`, `days_per_week`, `session_minutes`, `salary_min`, `salary_max`, `salary_unit`
- `levels` — string array
- `last_school`, `current_school`, `education_programme`
- `licence_number`
- `school_document_reference`
- `referees` — array of objects: `name`, `role`, `endorsement`, `signature_date`, `stamp`, `document`
- `ntc_document`
- `appointment_letter_document`
- `promotion_letter_document`
- `student_id_document`
- `school_certificate_document`
- `school_reference_document`
- `verification_status` — enum `pending`, `stage1_verified`, `fully_verified`, `rejected`, `expired`, `suspended`
- `verified_at`, `verified_by_id`, `verification_note`
- `years_experience`, `rate_per_hour`
- `salary_min`, `salary_max`
- `salary_unit` — enum `per_month`, `per_week`, `per_session`
- `session_minutes`, `days_per_week`
- `available_days` — string array
- `area`, `region`, `district`, `neighbourhood`, `area_label`
- `bio`, `learning_image`, `click_count`
- `display_name`, `contact_phone`, `contact_email`
- `notify_channel` — enum `email`, `sms`
- `consent_accepted`
- `subscription_status` — enum `trial`, `active`, `expired`
- `trial_ends_date`, `subscription_ends_date`
- `status` — enum `active`, `suspended`, `banned`

Required: `public_id`, `major_subject`, `contact_email`, `contact_phone`.

RLS: public read of `status=active`, owner read/update/delete, admin read/update/delete.

### `SchoolProfile`

Schema file: `base44/entities/SchoolProfile.jsonc`

- `public_id` — required
- `owner_user_id`
- `school_name` — required
- `school_type` — enum `basic`, `jhs`, `shs`, `technical`, `vocational`, `mixed`
- `levels_offered` — string array
- `programmes` — string array
- `region`, `district`, `neighbourhood`, `area_label`
- `contact_phone`, `contact_email` — required
- `consent_accepted`
- `status` — enum `active`, `suspended`

RLS: public read of active records, owner read/update/delete, admin read/update/delete.

### `FamilyProfile`

Schema file: `base44/entities/FamilyProfile.Jsonc`

- `public_id` — required
- `owner_user_id`
- `display_name`
- `wards` — array of objects: `name`, `level`, `subjects`, `days_per_week`, `preferred_days`
- `budget_min`, `budget_max`
- `budget_unit` — enum `per_month`, `per_week`, `per_session`
- `region`, `district`, `neighbourhood`, `area_label`
- `contact_phone`, `contact_email` — required
- `consent_accepted`
- `status` — enum `active`, `suspended`

RLS: public read of active records, owner read/update/delete, admin read/update/delete.

### `TermExamSession`

Schema file: `base44/entities/TermExamSession.jsonc`

- `academic_year` — required
- `term` — number; required
- `exam_type` — enum `midterm`, `end-of-term`; required
- `opens_date`, `closes_date` — required date fields
- `note`
- `published` — boolean, default `true`

RLS: published read or admin; admin create/update/delete.

### `Resource`

Schema file: `base44/entities/Resource.jsonc`

- `title` — required
- `kind` — enum `nacca`, `curriculum`, `avenue`; required
- `level_band` — enum `primary`, `jhs`, `shs`
- `levels` — string array
- `subject`, `subject_name`
- `term` — number
- `summary` — required
- `body`
- `key_points` — string array
- `indicator_codes` — string array
- `image_url`, `source_name`, `source_url`
- `tags` — string array
- `published` — boolean, default `true`
- `download_count` — number

RLS: published read or admin; admin create/update/delete.

### `Neighbourhood`

Schema file: `base44/entities/Neighbourhood.jsonc`

- `region` — required
- `district` — required
- `name` — required
- `slug`

RLS: public read; admin create/update/delete.

### `GESSubjectMaster`

Schema file: `base44/entities/GESSubjectMaster.jsonc`

- `subject_slug` — required
- `subject_name` — required
- `level_bands` — string array
- `levels` — string array
- `curricula` — string array
- `is_core` — boolean
- `exam_types_offered` — string array
- `notes`
- `status` — enum `active`, `retired`, default `active`

RLS: public read; admin create/update/delete.

### `ExamSubscription`

Schema file: `base44/entities/ExamSubscription.jsonc`

- `owner_user_id`
- `ward_name`, `guardian_name`, `guardian_phone`, `guardian_email`
- `level`
- `exam_type` — enum `midterm`, `end-of-term`, `bece-mock`, `wassce-mock`
- `subjects` — string array
- `price`
- `status` — enum `pending`, `active`, `expired`
- `consent_accepted`, `consent_at`
- `reference`
- `expires_date`

Required: `level`, `exam_type`, `subjects`, `guardian_email`, `guardian_phone`.

RLS: owner/admin read; owner/admin create; admin update/delete.

### `ExamBooking`

Schema file: `base44/entities/ExamBooking.Jsonc`

- `owner_user_id`, `subscription_id`
- `ward_name` — required
- `level`
- `subject` — required
- `subject_name`
- `exam_type` — enum `midterm`, `end-of-term`, `bece-mock`, `wassce-mock`
- `difficulty` — enum `medium`, `standard`, `higher`
- `scheduled_at` — date-time; required
- `duration_minutes` — number; required
- `guardian_email`, `guardian_phone`
- `status` — enum `scheduled`, `started`, `completed`, `cancelled`, `missed`
- `paper_id`
- `reminder_sent`

RLS: owner/admin read/update/delete; owner create.

### `ExamPaper`

Schema file: `base44/entities/ExamPaper.jsonc`

- `subscription_id` — required
- `booking_id`
- `ward_user_id`
- `ward_name`
- `level`
- `subject` — required
- `subject_name`
- `exam_type` — enum `midterm`, `end-of-term`, `bece-mock`, `wassce-mock`
- `status` — enum `ready`, `submitted`
- `total_questions`, `duration_minutes`
- `opens_at`, `submitted_at`
- `answers` — number array
- `results` — boolean array
- `correct_count`, `score`, `grade`
- `indicator_codes` — string array

RLS: owner/admin read; admin create/update/delete.

### `ExamQuestion`

Schema file: `base44/entities/ExamQuestion.jsonc`

- `paper_id` — required
- `ward_user_id`
- `order` — number
- `prompt` — required
- `options` — string array
- `indicator_code`

RLS: owner/admin read; admin create/update/delete.

### `ExamAnswerKey`

Schema file: `base44/entities/ExamAnswerKey.jsonc`

- `paper_id` — required
- `ward_user_id`
- `answers` — number array

RLS: admin read/create/update/delete.

### `PublicIdRegistry`

Schema file: `base44/entities/PublicIdRegistry.jsonc`

- `id_string` — required
- `id_type` — enum `tutor`, `family`, `school`
- `owner_user_id`
- `status` — enum `active`, `retired`

RLS: admin read/create/update/delete.

### `OtpCode`

Schema file: `base44/entities/OtpCode.jsonc`

- `phone` — required
- `code` — required
- `expires_at` — required date-time
- `consumed` — boolean, default `false`
- `attempts` — number, default `0`

RLS: admin read/create/update/delete.

### `Conversation`

Schema file: `base44/entities/conversation.jsonc`

- `tutor_profile_id` — required
- `tutor_user_id`
- `tutor_public_id`
- `tutor_name`
- `subject`
- `hirer_type` — enum `parent`, `ward`, `school`
- `hirer_name`
- `participants` — string array; required
- `last_message`
- `last_message_at` — date-time

RLS: participant/admin read; owner create; participant update; admin delete.

### `Message`

Schema file: `base44/entities/Message.jsonc`

- `conversation_id` — required
- `sender_id`, `sender_name`
- `body` — required
- `participants` — string array

RLS: participant/admin read; owner create when participants includes owner; owner update; admin delete.

### `CurriculumNode` — schema mismatch

`base44/entities/CurriculumNode.jsonc` does **not** contain a curriculum-node schema. It contains the same `Conversation` schema as `base44/entities/conversation.jsonc`.

The application and server functions use the following curriculum-node fields, but no correct Base44 entity schema file exists for them:

- `level`
- `level_band`
- `subject`
- `status`
- `indicator_code`
- `indicator`
- `strand`
- `sub_strand`

The compatibility adapter maps `CurriculumNode` to the Supabase `curriculum_nodes` table.

### `Report` — schema file missing

`Report` is used by the app, but no `base44/entities/Report*.jsonc` file exists. Fields inferred from calls:

- `target_type`
- `target_public_id`
- `tutor_profile_id`
- `tutor_public_id`
- `reason`
- `details`
- `reporter_name`
- `status`

The compatibility adapter maps `Report` to the Supabase `reports` table.

## Entity operations and call sites

The frontend uses `base44.entities` through the Supabase compatibility adapter.

| Entity | Operations and call sites |
| --- | --- |
| `TutorProfile` | `filter`, `get`, `create`, `update`; `ApplyTutor.jsx`, `Account.jsx`, `Dashboard.jsx`, `FindTutors.jsx`, `Subscribe.jsx`, `PublicId.jsx`, `MyId.jsx`, `TutorDetail.jsx`, `components/admin/TutorActivationTable.jsx`, `initiatePaystackPayment`, `verifyPaystackPayment` |
| `SchoolProfile` | `filter`, `create`, `update`; `ApplySchool.jsx`, `PublicId.jsx`, `MyId.jsx` |
| `FamilyProfile` | `filter`, `create`, `update`; `ApplyFamily.jsx`, `PublicId.jsx`, `MyId.jsx` |
| `ExamSubscription` | `filter`, `get`, `create`, `update`; `TestMyWard.jsx`, `Dashboard.jsx`, `components/admin/SubscriptionsTable.jsx`, `initiatePaystackPayment`, `verifyPaystackPayment`, `submitExamPaper`, `generateExamPaper`, `scheduleExam` |
| `TermExamSession` | `filter`; `TestMyWard.jsx` |
| `ExamPaper` | `filter`, `get`, `update`, `aggregate`, `count`; `TestMyWard.jsx`, `ExamRoom.jsx`, `Dashboard.jsx`, `components/admin/CoverageTab.jsx`, `generateExamPaper`, `submitExamPaper` |
| `ExamQuestion` | `filter`; `ExamRoom.jsx`, `generateExamPaper` |
| `ExamBooking` | `filter`, `create`, `update`; `TestMyWard.jsx`, `scheduleExam`, `sendExamReminders` |
| `ExamAnswerKey` | `filter`, `create`; `submitExamPaper`, `generateExamPaper` |
| `CurriculumNode` | `filter`, `aggregate`; `TestMyWard.jsx`, `components/admin/CoverageTab.jsx`, `generateExamPaper` |
| `GESSubjectMaster` | `filter`; `components/admin/CoverageTab.jsx` |
| `Neighbourhood` | `filter`; `components/NeighbourhoodPicker.jsx` |
| `Resource` | `filter`; `pages/Resources.jsx` |
| `Conversation` | `filter`, `create`, `update`; `lib/chat.js`, `pages/TutorDetail.jsx`, `pages/Messages.jsx`, `pages/Dashboard.jsx` |
| `Message` | `filter`, `create`, `subscribe`; `lib/chat.js`, `pages/TutorDetail.jsx`, `pages/Messages.jsx` |
| `Report` | `filter`, `create`, `update`; `components/ReportButton.jsx`, `pages/TutorDetail.jsx`, `components/admin/ReportsTable.jsx` |
| `PublicIdRegistry` | `filter`, `create`; `mintPublicId` |
| `OtpCode` | `filter`, `create`, `update`; `sendPhoneOtp`, `verifyPhoneOtp` |

Dynamic entity access also exists:

- `PublicId.jsx` maps `tutor`/`family`/`school` to `TutorProfile`/`FamilyProfile`/`SchoolProfile`.
- `MyId.jsx` uses the current user's `account_type` to select the same three entities.

The compatibility adapter also exposes `entity(name)` through a Proxy, so any unknown entity name can be requested, but only the names above are used in repository source.

## Frontend auth usage

All frontend auth calls go through `base44.auth` in `tutorgate-stack/src/api/base44Client.js`, which is a Supabase adapter.

Methods used:

- `me()` — `AuthContext.jsx`, `PageNotFound.jsx`
- `updateMe()` — `Account.jsx`, `Welcome.jsx`, `ApplyTutor.jsx`, `ApplySchool.jsx`, `ApplyFamily.jsx`, `TestMyWard.jsx`, `Register.jsx`
- `register()` — `Register.jsx`
- `verifyOtp()` — `Register.jsx`
- `setToken()` — `Register.jsx`, `authMfaFlow.js`
- `resendOtp()` — `Register.jsx`
- `resetPasswordRequest()` — `ForgotPassword.jsx`
- `resetPassword()` — `ResetPassword.jsx`
- `loginWithProvider()` — `authMfa.js`, `authMfaFlow.js`
- `logout()` — `AuthContext.jsx`, `Layout.jsx`
- `redirectToLogin()` — `AuthContext.jsx`
- `isAuthenticated()` — implemented by the adapter, but no repository call was found

Auth fields used by the frontend:

- `id`, `email`, `full_name`, `phone`, `account_type`, `display_name`, `role`
- `access_token` is accepted by the old flow, but the adapter's `setToken()` is a no-op because Supabase stores sessions itself.

### Direct Base44 MFA/auth routes

`tutorgate-stack/src/lib/authMfaFlow.js` contains Base44-specific direct HTTP routes:

- `/api/apps/<appId>/auth/mfa/<suffix>` for sign-in challenge, status, enrollment, SMS, disable, and trusted-device management
- `/api/apps/<appId>/auth/login` for MFA management sign-in
- `/api/apps/public/login-info/by-id/<appId>` for auth configuration
- `/api/apps/auth/login` for Google
- `/api/apps/auth/<provider>/login` for non-Google providers
- `/api/apps/<organizationId>/<appId>/auth/sso/login` for workspace SSO
- `/api/apps/<appId>/auth/sso/login` for normal SSO
- `/auth/mfa` for the platform MFA page

The flow uses `appParams.appId`, but `tutorgate-stack/src/lib/app-params.js` currently exports an empty object. It also uses PKCE values in `sessionStorage`, MFA session/grant tokens in memory, `mfa_code` exchange, and `base44.auth.setToken()` after access-token responses.

The Base44-specific MFA route implementation is not the same as the Supabase compatibility adapter; it is a separate direct integration that will require replacement or removal.

## File uploads

The frontend uses `base44.integrations.Core.UploadPrivateFile({ file })` in:

- `tutorgate-stack/src/pages/ApplyTutor.jsx`
- `tutorgate-stack/src/components/tutor/RefereeInputs.jsx`

The compatibility adapter maps this to Supabase Storage:

- bucket: `private-uploads`
- path: `<current-user-id>/<uuid>-<sanitized-file-name>`
- return value: `{ file_uri: path }`

Tutor-profile fields receiving uploaded paths:

- `ntc_document`
- `appointment_letter_document`
- `promotion_letter_document`
- `student_id_document`
- `school_certificate_document`
- `school_reference_document`
- `referees[].document`

`tutorgate-stack/SETUP.md` requires a private `private-uploads` bucket and upload policies.

## Integrations

### Frontend integration

- `Core.UploadPrivateFile` — described above.

### Server integrations

Original Base44 server functions use `base44.asServiceRole.integrations.Core`:

- `Core.InvokeLLM` — `generateExamPaper`
- `Core.SendEmail` — `sendExamReminders`, `submitExamPaper`

The Supabase compatibility adapter in `tutorgate-stack/supabase/functions/_shared/base44.ts` replaces these with:

- Anthropic Messages API for `InvokeLLM`
- Resend API for `SendEmail`

The Base44 original function files still import `createClientFromRequest` from `npm:@base44/sdk@0.8.54`.

## Server functions

Original Base44 server functions are under `base44/functions/<name>/fx entry.ts`. Copied Supabase Edge Function implementations are under `tutorgate-stack/supabase/functions/<name>/index.ts`, using the compatibility adapter.

### `generateExamPaper`

Frontend call: `TestMyWard.jsx`

Input:

- `subscription_id`
- `subject`
- `difficulty`
- `booking_id`
- `scheduled_at`
- `duration_minutes`

Auth: `base44.auth.me()`.

Entities:

- `ExamSubscription.get`
- `ExamPaper.filter`
- `CurriculumNode.filter`
- `ExamPaper.create`
- `ExamQuestion.bulkCreate`
- `ExamAnswerKey.create`

Integration:

- `Core.InvokeLLM`
- stored-curriculum path uses `claude-sonnet-5`
- no-stored-curriculum path uses `gemini_3_1_pro` with internet context

### `initiatePaystackPayment`

Frontend calls: `TestMyWard.jsx`, `Subscribe.jsx`

Input:

- `plan_type`
- `callback_url`
- `subscription_id` for exam plans

Auth: `base44.auth.me()`.

Entities:

- `TutorProfile.filter` for tutor plans
- `ExamSubscription.get` for exam plans

Secret:

- `PAYSTACK_SECRET_KEY`

External API:

- `POST https://api.paystack.co/transaction/initialize`

### `mintPublicId`

Frontend calls: `ApplyTutor.jsx`, `ApplyFamily.jsx`, `ApplySchool.jsx`

Input:

- `type`: `tutor`, `family`, or `school`

Auth: `base44.auth.me()`.

Entity:

- `PublicIdRegistry.filter`
- `PublicIdRegistry.create`

### `scheduleExam`

Frontend call: `TestMyWard.jsx`

Input:

- `subscription_id`
- `subject`
- `difficulty`
- `scheduled_at`
- `duration_minutes`

Auth: `base44.auth.me()`.

Entities:

- `ExamSubscription.get`
- `ExamBooking.filter`
- `ExamBooking.create`

### `sendExamReminders`

Invocation: scheduled workflow / hourly cron.

Auth: none in the function.

Entities:

- `ExamBooking.filter`
- `ExamBooking.update`

Integration:

- `Core.SendEmail`

### `sendPhoneOtp`

Frontend calls: `Register.jsx`

Input:

- `phone`

Auth: `base44.auth.me()`.

Entity:

- `OtpCode.filter`
- `OtpCode.create`

Secrets:

- `SMS_API_KEY`
- `SMS_SENDER_ID`

External API:

- `POST https://sms.arkesel.com/api/v2/sms/send`

### `submitExamPaper`

Frontend call: `ExamRoom.jsx`

Input:

- `paper_id`
- `answers`

Auth: `base44.auth.me()`.

Entities:

- `ExamPaper.get`
- `ExamAnswerKey.filter`
- `ExamPaper.update`
- `ExamSubscription.filter`

Integration:

- `Core.SendEmail`

### `verifyPaystackPayment`

Frontend call: `PaymentReturn.jsx`

Input:

- `reference`

Auth: `base44.auth.me()`.

Secret:

- `PAYSTACK_SECRET_KEY`

External API:

- `GET https://api.paystack.co/transaction/verify/<reference>`

Entities:

- `TutorProfile.update`
- `ExamSubscription.update`

### `verifyPhoneOtp`

Frontend call: `Register.jsx`

Input:

- `phone`
- `code`

Auth: `base44.auth.me()`.

Entity:

- `OtpCode.filter`
- `OtpCode.update`

## Secrets and runtime dependencies

Original Base44 server functions use `base44:runtime` secrets:

- `PAYSTACK_SECRET_KEY`
- `SMS_API_KEY`
- `SMS_SENDER_ID`

The Supabase compatibility adapter/Edge Functions additionally use:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `ANTHROPIC_API_KEY`
- `ANTHROPIC_MODEL`
- `RESEND_API_KEY`
- `EMAIL_FROM`
- `CRON_SECRET`

The current `tutorgate-stack/BACKEND.md` deployment instructions mention these Supabase secrets and cron setup.

## Base44-specific references outside application code

- `tutorgate-stack/AGENTS.md` describes this as a Base44 app and recommends Base44 CLI/skills.
- `tutorgate-stack/CLAUDE.md` contains Base44 project instructions.
- `tutorgate-stack/index.html`, `AuthLayout.jsx`, `Layout.jsx`, and `Home.jsx` contain Base44-hosted image/logo URLs.
- `tutorgate-stack/src/components/ui/image-helpers.js` recognizes `media.base44.com`.
- `tutorgate-stack/src/components/ui/image.jsx` contains Base44 image URL resizing logic.
- `tutorgate-stack/.gitignore` ignores `base44/.app.jsonc`, the local Base44 app link file.
- `base44/shared/config.jsonc` contains Base44 site configuration.
- `tutorgate-stack/all-backend.txt` is a generated dump containing original Base44 function code and migration SQL.

These URL/configuration references are separate from the SDK/entity/auth surfaces and should be reviewed during a complete removal.
