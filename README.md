# Viwoni: dashboard and academics

1. Install Node.js 22 or later.
2. Create a project at supabase.com. In its SQL Editor, run `supabase/migrations/001_academics.sql` once.
3. In this folder, in PowerShell:

       Copy-Item .env.example .env.local
       notepad .env.local    # paste the project URL and publishable key
       npm install
       npm run dev

4. Open http://localhost:3000 and create your account.
5. After creating it, turn off new sign-ups in Supabase Authentication settings.

## Career update
Run `supabase/migrations/002_career.sql` once. For the Copilot, add any provider keys from `.env.example` to `.env.local`, then restart. Auto tries Gemini, Groq, OpenRouter Free and NVIDIA NIM in order, skipping providers at their own daily limit and falling back after a rate limit; you can also select a provider in the Copilot header. Each provider defaults to 50 requests per user per day. Optionally override limits with `AI_DAILY_LIMITS`, a JSON object such as `{"gemini":50,"groq":50,"openrouter":50,"nvidia":50}`; omitted providers retain their defaults and zero disables that provider for daily usage.

## Manual tests
1. Remove all provider keys and ask Viwoni: the Copilot reports that no AI providers are available.
2. On a unit, copy a brief, paste it into Claude, save the takeaways, reload: they remain.
3. Add an event within 3 days of a CAT: the dashboard warns you.
4. Go offline and press Sync: saved repositories stay with a warning.
5. Sign in as a second user: none of the first user's records appear.

## Health, money, daily, preferences and academic grades
Run `003_health.sql`, `004_finances.sql`, `005_daily.sql`, `006_ai_usage.sql`, `007_copilot_actions.sql`, `008_copilot_commit_results.sql`, `009_copilot_finance_actions.sql`, `010_dynamic_unit_assessments.sql`, `011_user_preferences.sql`, `012_unit_assessment_notes.sql`, `013_notifications_and_timetable.sql`, `014_push_device_presence.sql`, and `015_ai_usage_per_provider.sql` once each, in order, in the Supabase SQL Editor. Migration 010 creates per-unit assessment structures and per-user scores, carries forward existing assessment data, and removes the old unit-level CAT/assignment/exam columns. Migration 011 creates the RLS-protected per-user JSON preferences row used to sync themes, widget layout, tab order and Viwoni companion settings. Migrations 013–014 add timetable/notification data and per-device presence used to route alerts. Migration 015 retains existing usage as legacy rows and adds independent provider counters.

## Web Push and timetable reminders
For the Group B Computer Science Year 1 Semester 1 timetable, first apply `supabase/migrations/013_notifications_and_timetable.sql` if it has not already been applied. Copy `supabase/seeds/group_b_computer_science_y1s1.sql` into the Supabase SQL Editor, replace `REPLACE_WITH_YOUR_AUTH_USER_UUID` with your own ID from Supabase Dashboard → Authentication → Users, then run it. It is safe to rerun and adds only missing slots for that user; RLS continues to scope the app's reads to the signed-in user. The online/SODEL note for SZL 2111 and HRD 2102 is retained in the seed, but no weekly slot is created for either because the timetable gives them no fixed day or time.

1. Generate VAPID keys with `npx web-push generate-vapid-keys`. Set `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` (a valid `mailto:` address or HTTPS contact URI) in `.env.local` and deployment environment variables. Keep the private key server-only.
2. Set `SUPABASE_SERVICE_ROLE_KEY` for the notification cron. It is server-only and must never use a `NEXT_PUBLIC_` prefix. Set a long random `CRON_SECRET`; the cron endpoint requires `Authorization: Bearer <CRON_SECRET>`.
3. `GEMINI_API_KEY` is required for timetable image/PDF parsing. Optionally set `GEMINI_TIMETABLE_MODEL` to choose its model.
4. `vercel.json` runs the unified cron daily at 18:00 UTC (21:00 EAT), suitable for Vercel Hobby and night-before check-ins. Hobby cron schedules are daily only; for accurate class reminders and timed exam/event milestones, configure a free external scheduler such as cron-job.org to request `/api/cron/notify` every 5–10 minutes with the same `Authorization: Bearer <CRON_SECRET>` header.
5. Apply `013_notifications_and_timetable.sql`, sign in, open Academics → Timetable, upload a schedule or enter classes manually, then enable notifications on the current browser/device. Browser permission is device-specific.

6. Privacy: leave Include Finances off and ask Viwoni; no finance summary is sent. Opt in and verify only monthly aggregates appear, never account IDs or transaction rows. Health notes stay excluded.
7. Edit, then delete, a skill and an expense. Delete must ask you to confirm.
8. Quota: check a provider's `ai_usage` row (`provider` and `day`); reaching that provider's limit should make Auto try another configured provider.
