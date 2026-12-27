# Viwoni

### Your personal command center for study, focus, and everyday life.

[![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-149eca?logo=react)](https://react.dev/)
[![TypeScript 5](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-06b6d4?logo=tailwindcss)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Auth_%26_Postgres-3ecf8e?logo=supabase)](https://supabase.com/)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-black?logo=vercel)](https://vercel.com/)

Viwoni brings coursework, schedules, focus tools, and personal trackers into one adaptable workspace for university students. It is built around a Supabase account, with optional AI and Web Push integrations.

## Screenshots

Screenshots below use **synthetic demo data** from a temporary, isolated browser mock; they do not show a real account or live Supabase records.

### Sign in

| Desktop · 1440 × 900 | Mobile · 390 × 844 |
| --- | --- |
| ![Viwoni sign-in screen on desktop](public/screenshots/sign-in-desktop.png) | ![Viwoni sign-in screen on mobile](public/screenshots/sign-in-mobile.png) |

### Dashboard

| Desktop · 1440 × 900 | Mobile · 390 × 844 |
| --- | --- |
| ![Viwoni dashboard on desktop](public/screenshots/dashboard-desktop.png) | ![Viwoni dashboard on mobile](public/screenshots/dashboard-mobile.png) |

### Academics and assessments

| Desktop · 1440 × 900 | Mobile · 390 × 844 |
| --- | --- |
| ![Academic progress and assessments on desktop](public/screenshots/academics-desktop.png) | ![Academic progress and assessments on mobile](public/screenshots/academics-mobile.png) |

### Timetable

| Desktop · 1440 × 900 | Mobile · 390 × 844 |
| --- | --- |
| ![Viwoni timetable on desktop](public/screenshots/timetable-desktop.png) | ![Viwoni timetable on mobile](public/screenshots/timetable-mobile.png) |

### AI Copilot

| Desktop · 1440 × 900 | Mobile · 390 × 844 |
| --- | --- |
| ![Viwoni Copilot on desktop](public/screenshots/copilot-desktop.png) | ![Viwoni Copilot on mobile](public/screenshots/copilot-mobile.png) |

### Finances

| Desktop · 1440 × 900 | Mobile · 390 × 844 |
| --- | --- |
| ![Viwoni finance tracker on desktop](public/screenshots/finances-desktop.png) | ![Viwoni finance tracker on mobile](public/screenshots/finances-mobile.png) |

### Career

| Desktop · 1440 × 900 | Mobile · 390 × 844 |
| --- | --- |
| ![Viwoni career workspace on desktop](public/screenshots/career-desktop.png) | ![Viwoni career workspace on mobile](public/screenshots/career-mobile.png) |

### Health

| Desktop · 1440 × 900 | Mobile · 390 × 844 |
| --- | --- |
| ![Viwoni health tracker on desktop](public/screenshots/health-desktop.png) | ![Viwoni health tracker on mobile](public/screenshots/health-mobile.png) |

### Daily planner

| Desktop · 1440 × 900 | Mobile · 390 × 844 |
| --- | --- |
| ![Viwoni daily planner on desktop](public/screenshots/daily-desktop.png) | ![Viwoni daily planner on mobile](public/screenshots/daily-mobile.png) |

## Overview

Viwoni is a personal student workspace with a customizable dashboard and dedicated areas for academics, career planning, health, finances, and daily tasks. Its data is scoped to the signed-in Supabase user with row-level security (RLS). The AI Copilot can use academic, career, and schedule context; sending finance summaries is a separate opt-in. AI providers and push notifications are optional integrations that you configure with your own credentials.

## Key features

### Academics and timetable

- Organize course units by year and semester; track topics, notes, past papers, and assessment marks.
- Configure weighted assessments and record per-user scores.
- Upload a timetable image or PDF for Gemini-assisted parsing, or manage class slots manually.
- Confirm or cancel upcoming classes and configure browser notifications for classes, assessments, exams, and events.
- Use unit-specific quick-study prompts to open the Copilot with course context and save its response as a takeaway.

### Personal workspace and productivity

- Arrange, resize, and add dashboard widgets; reorder workspace tabs and sync preferences to your account.
- Use task and event capture, study blocks, a focus timer, a calendar, countdowns, quick notes, and a daily streak.
- Switch among the themes included in the app.
- Use the installable-app manifest and service worker for supported browser experiences.

### Career and wellbeing

- Track skills, milestones, hackathons, event preparation, and career takeaways.
- Sync the public repositories and push activity for `kimmitambo17-png`.
- Keep health measurements, hydration and sleep logs, wellness notes, and care contacts. Viwoni does not diagnose.

### Optional finance tracker

- Track accounts, spending, budgets, and savings goals in KES; supported Copilot actions can also record income.
- Review spending snapshots, recent transactions, and a 14-day trend.
- Finance context is off by default in Copilot. When enabled, only monthly aggregates are shared; account IDs, balances, transaction rows, and raw health notes are excluded.

### Multi-provider AI Copilot

- Choose Auto or a configured Gemini, Groq, OpenRouter, or NVIDIA provider.
- Auto tries configured providers in order and can fail over after a provider error or limit. Each provider defaults to 50 requests per user per day; `AI_DAILY_LIMITS` can override individual limits.
- Review proposed data changes before confirming them. The Copilot can assist with units, assessment structures, and supported finance actions.
- Gemini is also used to parse uploaded timetable images and PDFs.

### Web Push

- Subscribe the current browser/device to class, assessment, exam, and event reminders.
- Set class reminder lead times, evening check-in preferences, and notification categories.
- The scheduled endpoint deduplicates deliveries. Vercel's configured cron runs daily; use a more frequent external scheduler if you need timely class reminders.

## Tech stack

| Area | Technology |
| --- | --- |
| Web app and routing | Next.js 16 App Router, React 19 |
| Language | TypeScript 5 |
| Styling | Tailwind CSS 4 and application CSS |
| Authentication and database | Supabase Auth, Postgres, RLS, and Storage |
| Drag-and-drop | `@dnd-kit/core` and `@dnd-kit/sortable` |
| AI integrations | Gemini API; OpenAI-compatible Groq, OpenRouter, and NVIDIA endpoints |
| Push notifications | Browser Push API and `web-push` |
| Deployment and scheduled jobs | Vercel |

## Project structure

```text
app/
  api/                         Copilot, timetable parsing, push, and cron routes
  academics/                   Courses, unit details, and timetable pages
  career/                      Career workspace and data management
  daily/ health/ finances/     Personal trackers
  page.tsx                     Dashboard
components/
  widgets/                     Dashboard widgets
  ui/                          Shared panels, controls, and visualizations
  Copilot.tsx Gate.tsx         AI assistant and authenticated app shell
lib/                           Supabase, AI, finance, push, and app helpers
public/                        Service worker, icons, and README screenshots
supabase/
  migrations/                  Ordered database schema and RLS migrations
  seeds/                       Optional example timetable data
tests/                         Node.js tests for API and shared logic
vercel.json                    Scheduled notification job
```

## Getting started

### Prerequisites

- Node.js 22 or later and npm.
- A Supabase project. The core app requires its project URL and publishable key.
- Optional: API keys for AI providers, and VAPID keys plus server credentials for Web Push.

### 1. Clone and install

```bash
git clone https://github.com/kimmitambo17-png/viwoni.git
cd viwoni
npm ci
```

### 2. Configure Supabase

Create a Supabase project. In its **SQL Editor**, run every `supabase/migrations/NNN_*.sql` migration in numeric order, from `001_academics.sql` through `015_ai_usage_per_provider.sql`. These create the app tables, indexes, functions, and RLS policies used by the application.

Copy the example environment file and set the required Supabase values:

```bash
cp .env.example .env.local
```

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
```

Use your project's actual URL and publishable key in your local environment; the values above are placeholders. Create an account from the app's sign-in page. Configure email confirmation and sign-up availability in Supabase Authentication to suit your project.

### 3. Add optional integrations

Only configure the integrations you intend to use. Never commit `.env.local`; keep server secrets out of variables prefixed with `NEXT_PUBLIC_`.

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Gemini Copilot and timetable image/PDF parsing |
| `GEMINI_MODEL` | Optional shared Gemini model override |
| `GEMINI_COPILOT_MODEL` | Optional Copilot-specific Gemini model override |
| `GEMINI_TIMETABLE_MODEL` | Optional timetable parser model override |
| `GROQ_API_KEY` | Optional Groq Copilot provider |
| `OPENROUTER_API_KEY` | Optional OpenRouter Copilot provider |
| `NVIDIA_API_KEY` | Optional NVIDIA Copilot provider |
| `AI_DAILY_LIMITS` | Optional JSON overrides, e.g. `{"gemini":50,"groq":50,"openrouter":50,"nvidia":50}` |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Public VAPID key required by the browser for Web Push |
| `VAPID_PRIVATE_KEY` | Server-only VAPID private key |
| `VAPID_SUBJECT` | VAPID contact URI, such as `mailto:admin@example.com` |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key used by scheduled notifications |
| `CRON_SECRET` | Secret bearer token required by `/api/cron/notify` |

Generate a VAPID key pair with `npx web-push generate-vapid-keys`. Set both keys and a valid `VAPID_SUBJECT` in `.env.local` and in your deployment environment. Do not expose or commit the private key, service-role key, or cron secret.

To load the example Group B Computer Science Year 1 Semester 1 timetable, run `supabase/seeds/group_b_computer_science_y1s1.sql` in the Supabase SQL Editor after replacing `REPLACE_WITH_YOUR_AUTH_USER_UUID` with your Supabase Auth user ID. This seed is optional.

### 4. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The available scripts are `npm run dev`, `npm run build`, `npm run start`, and `npm run lint`.

## Deployment

1. Apply all Supabase migrations and configure the project URL and publishable key in your Vercel project's environment variables.
2. Add any optional AI and Web Push variables you use. Keep `VAPID_PRIVATE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `CRON_SECRET` server-side.
3. Import the repository into Vercel and deploy using the detected Next.js build settings.
4. `vercel.json` schedules `/api/cron/notify` daily at 18:00 UTC (21:00 East Africa Time). Vercel Hobby cron is daily-only; configure an external scheduler to call the endpoint every 5–10 minutes if you need more timely class and deadline reminders. Include `Authorization: Bearer <CRON_SECRET>` on those requests.
5. Once deployed over HTTPS, sign in and enable notifications on each browser/device that should receive push messages.

## Author and license

- **Author:** [@kimmitambo17-png](https://github.com/kimmitambo17-png)
- **License:** No license file is currently included. All rights are reserved unless the author adds a license.
