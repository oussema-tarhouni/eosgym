# EOS → Supabase (phase 1: database)

MySQL is replaced by Supabase Postgres. The Express API keeps the **same routes and JSON shapes**, so the
Angular app and the mobile app need no changes.

## Setup
1. Create a Supabase project. In the SQL editor run `supabase/migrations/20261208000000_init.sql`
   (or `supabase db push`). This creates all 25 tables, with Row Level Security enabled and **no policies**:
   the public Data API can't read or write anything (your `users.password_hash` stays private); only the
   backend's server-side connection can.
2. **Fresh install:** also run `supabase/seed.sql` (class categories, 80 exercises, 4 programs, 26 foods).
   **Existing data:** skip the seed and copy your MySQL data instead:
   `cd backend && MYSQL_URL=mysql://user:pass@host/eos DATABASE_URL=<supabase url> node scripts/migrate-mysql-to-supabase.js`
3. Copy `eos_env.example` to `eos_env.env`, set `DATABASE_URL` (Supabase → Connect → Transaction pooler) and the other values.
4. `cd backend && npm install && npm start`.

## What changed in the backend
- `mysql2` → `pg`. `src/config/database.js` exposes `query / rows / one / tx`; all 17 models, `controllers/content.js`
  and `controllers/admin.js` were ported (`?` → `$n`, `ON DUPLICATE KEY` → `ON CONFLICT`, `DATE_FORMAT` → `to_char`, `FIELD()` → `CASE`, MySQL error `ER_DUP_ENTRY` → Postgres `23505`).
- Types: `TINYINT(1)` flags (`is_active`, `auto_renew`, `is_read`) are now real booleans (`true/false` in JSON instead of `1/0`);
  `DATETIME` → `timestamptz` (old values were Tunis time, converted by the migration script); JSON text columns → `jsonb`;
  `DATE` values are returned as `"YYYY-MM-DD"` strings.
- "Today" uses `public.tunis_today()` (Supabase runs in UTC; the old pool used +01:00).
- Removed dead OTP files listed in `DELETE_THESE_FILES.txt` (they imported the old pool).

## Verified
Schema + seed applied on Postgres 16; `backend/test/smoke.js` (register/login/approval/booking/diet/training/store/admin CRUD…) passes;
the data-copy script was tested MySQL(MariaDB) → Postgres with sample data. Not yet tested against a hosted Supabase project.

## Not done yet (phase 2)
Custom JWT auth, the admin gate, and the Express server itself are still in place. Replacing them means Supabase Auth
(+ migrating password hashes), RLS policies, Postgres functions/Edge Functions for approvals/bookings/checkout, and
rewriting the Angular and React Native clients to call `supabase-js`.
