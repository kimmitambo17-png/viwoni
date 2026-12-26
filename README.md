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
Run `supabase/migrations/002_career.sql` once. For the Copilot, add any provider keys from `.env.example` to `.env.local`, then restart. Auto tries Gemini, Groq, OpenRouter Free and NVIDIA NIM in order; you can also select a provider in the Copilot header.

## Manual tests
1. Remove all provider keys and ask Viwoni: the Copilot reports that no AI providers are available.
2. On a unit, copy a brief, paste it into Claude, save the takeaways, reload: they remain.
3. Add an event within 3 days of a CAT: the dashboard warns you.
4. Go offline and press Sync: saved repositories stay with a warning.
5. Sign in as a second user: none of the first user's records appear.

## Health, money, daily, preferences and academic grades
Run `003_health.sql`, `004_finances.sql`, `005_daily.sql`, `006_ai_usage.sql`, `007_copilot_actions.sql`, `008_copilot_commit_results.sql`, `009_copilot_finance_actions.sql`, `010_dynamic_unit_assessments.sql` and `011_user_preferences.sql` once each, in order, in the Supabase SQL Editor. Migration 010 creates per-unit assessment structures and per-user scores, carries forward existing assessment data, and removes the old unit-level CAT/assignment/exam columns. Migration 011 creates the RLS-protected per-user JSON preferences row used to sync themes, widget layout, tab order and Viwoni companion settings; apply it to enable account sync.

6. Privacy: leave Include Finances off and ask Viwoni; no finance summary is sent. Opt in and verify only monthly aggregates appear, never account IDs or transaction rows. Health notes stay excluded.
7. Edit, then delete, a skill and an expense. Delete must ask you to confirm.
8. Quota: set today's `ai_usage.calls` to 50 in Supabase, then ask Viwoni: "Daily free limit reached" and nudges appear.
