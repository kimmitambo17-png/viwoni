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
Run `supabase/migrations/002_career.sql` once. For the free Copilot, add `GEMINI_API_KEY` and `GEMINI_MODEL` (a free-tier model ID from Google AI Studio) to `.env.local`, then restart.

## Manual tests
1. Remove the Gemini key and ask Viwoni: you should see "Free AI is not set up" plus nudges.
2. On a unit, copy a brief, paste it into Claude, save the takeaways, reload: they remain.
3. Add an event within 3 days of a CAT: the dashboard warns you.
4. Go offline and press Sync: saved repositories stay with a warning.
5. Sign in as a second user: none of the first user's records appear.

## Health, money and daily update
Run `003_health.sql`, `004_finances.sql`, `005_daily.sql` and `006_ai_usage.sql` once each, in order, in the Supabase SQL Editor.

6. Privacy: add a health issue and an expense, ask Viwoni, and check in the browser's Network tab that neither appears in the request.
7. Edit, then delete, a skill and an expense. Delete must ask you to confirm.
8. Quota: set today's `ai_usage.calls` to 50 in Supabase, then ask Viwoni: "Daily free limit reached" and nudges appear.
