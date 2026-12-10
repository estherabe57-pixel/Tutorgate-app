# Teacher verification & activation (Phase 6)

A teacher is **activated only after BOTH** (saved memory 77ce1a):
1. **Stage 1 document approval** — an admin reviews the teacher's documents.
2. **Server-verified annual-fee payment** — a payment row with `status = 'paid'`
   and an amount matching the chosen fee type.

Payment never replaces verification; both must be true before `status = 'active'`.

## Annual fees
| Type | Amount | Meaning |
|---|---|---|
| `licensed` | GHC 20 | Licensed (NTC) teacher |
| `specialist` | GHC 40 | Specialist teacher |
| `both` | GHC 60 | Holds both licences |

**Early renewal adds 12 months to the current expiry** rather than resetting
the clock — handled in `activation.ts`.

## Endpoints
- `POST /api/teacher/stage1-docs` `{teacherId}` — admin records Stage 1 approval.
- `POST /api/teacher/activate` `{teacherId, feeType, paymentReference}` — admin
  activates after the Paystack webhook has written a verified `payments` row.
  The server re-checks the payment row before activating (never trusts the
  request alone).

## Migration
`db/migrations/phase6_teacher_fees.sql` adds `stage1_doc_approved`,
`stage1_approved_at/by`, `annual_fee_type/amount`, `subscription_ends_date` and
`activated_at` to `teacher_profiles`, plus a pending-review queue index.

## Next
Phase 7: tutor discovery/search, bookings, in-app messaging and Paystack escrow
release on lesson completion.
