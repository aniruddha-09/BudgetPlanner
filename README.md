# BudgetPlanner

A personal budget planner for tracking income, expenses, category budgets, and monthly savings in Indian rupees.

![Sign in](docs/screenshots/login.png)

![Dashboard light](docs/screenshots/dashboard-light.png)

![Dashboard dark](docs/screenshots/dashboard-dark.png)

![Assistant](docs/screenshots/assistant.png)

![Quick add](docs/screenshots/quick-add.png)

![Transactions](docs/screenshots/transactions.png)

![Budgets](docs/screenshots/budgets.png)

![Mobile](docs/screenshots/mobile.png)

![Categories](docs/screenshots/categories.png)

![Recurring](docs/screenshots/recurring.png)

## Features

- Email and password accounts, with every record scoped to the signed-in user
- Default and custom categories with colour and icon
- Income and expense transactions with month, category, type, and search filters
- Monthly category budgets with progress bars, 80% warnings, and overspend alerts
- Weekly and monthly recurring transactions that materialize for the current period
- Dashboard KPIs with month-over-month deltas, cash-flow chart, category donut, budget bars, daily heatmap, burn-down, merchants, and recent activity
- Computed insights such as category drift versus the three-month average and projected budget overshoot
- Command palette, collapsible sidebar, mobile bottom navigation, and quick add transaction
- CSV export of the signed-in user's transactions
- Light and dark themes, empty states, skeleton loaders, and toast feedback

## AI features

- Slide-over money assistant with streaming answers, suggested prompts, and read-only tools for spending, budgets, transactions, and monthly trend
- Natural-language quick add, such as `450 on swiggy yesterday`, with an editable preview before save
- Debounced category suggestion while typing a transaction note, including a confidence score
- Monthly briefing card with three or four insights and one tip, cached per user and month, with regenerate
- Per-user rate limits and timeouts on AI routes
- Deterministic fallbacks for every AI feature when the model gateway is unavailable, marked with an Offline insights badge

On Vercel, model calls go through the AI Gateway with OIDC. Set `AI_MODEL` to override the default `openai/gpt-4o-mini`. Set `AI_FORCE_FALLBACK=1` to keep the app on the rule-based path.

## Tech stack

- Next.js App Router, TypeScript, and Tailwind CSS
- PostgreSQL with Prisma ORM
- Auth.js credentials sessions and bcrypt password hashes
- Vercel AI SDK with Zod-validated tool inputs
- Recharts for dashboard charts
- Vitest, Playwright, and GitHub Actions

## Architecture

The App Router serves authenticated pages and JSON route handlers. Route handlers call a small server layer that talks to Prisma. Proxy checks for a session cookie and redirects anonymous visitors to login; each handler still verifies the session and filters by `userId`.

AI routes never accept a user id from the client. Chat tools close over the session user, validate inputs with Zod, and only read that user's rows. Briefings are stored in `MonthlyBriefing` so a month is not regenerated on every dashboard visit. If the gateway errors or is unset, the same routes return parser, keyword, and computed-insight results instead of failing the demo.

| Model | Role |
| --- | --- |
| `User` | Account, bcrypt password hash |
| `Category` | Per-user income or expense label |
| `Transaction` | Dated amount linked to a category |
| `Budget` | Monthly spending limit for one expense category |
| `RecurringTransaction` | Weekly or monthly rule that creates transactions |
| `MonthlyBriefing` | Cached monthly insights and tip for one user |

Amounts use `Decimal(12, 2)`. The UI formats values with `en-IN` and `INR`.

## Local setup

PostgreSQL 16 is provided by Docker Compose.

```bash
docker compose up -d
cp .env.example .env
npm i
npx prisma migrate deploy
npm run seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Demo account:

- Email: `demo@budgetplanner.app`
- Password: `Demo@1234`

Set `AUTH_SECRET` to a long random string before running the app. The app reads `DATABASE_URL`, or `POSTGRES_PRISMA_URL` when the pooled Supabase URL is injected instead. Migrations use `DIRECT_URL`, then `POSTGRES_URL_NON_POOLING`, then `DATABASE_URL`.

Without a gateway credential, local AI routes use the offline fallbacks. That is enough to exercise quick add, category suggestion, the assistant, and the monthly briefing.

## Testing

Unit tests cover budget math, recurrence dates, validation, INR formatting, CSV escaping, the fallback parser, category keywords, and AI schemas.

```bash
npm run test -- tests/unit
```

API tests sign in as two users and confirm that one account cannot read or change the other account's records. They also check AI route authentication and rate limiting. Start the app first, then:

```bash
npm run test -- tests/api
```

Playwright covers sign-up and sign-in, transaction CRUD, the groceries overspend alert, CSV export, dashboard totals, opening the assistant, and saving a quick-add preview. It expects PostgreSQL to be migrated and seeded. CI sets `AI_FORCE_FALLBACK=1`.

```bash
npx playwright install chromium
npm run build
npm run test:e2e
```

Current counts: 41 unit tests, 5 API tests, 7 Playwright tests.

## Deployment

Vercel runs `npm run vercel-build`, which generates the Prisma client, applies migrations on the direct database URL, refreshes the demo account when its seed version is behind, and builds the Next.js app. If no database URL is present, migrate and seed are skipped so the build can still finish.

Set `AUTH_SECRET` and one of:

- `DATABASE_URL` for a standard Postgres URL
- `POSTGRES_PRISMA_URL` and `POSTGRES_URL_NON_POOLING` when using the Supabase integration

Live demo: [https://budgetplanner-bay.vercel.app](https://budgetplanner-bay.vercel.app)  
Demo credentials: `demo@budgetplanner.app` / `Demo@1234`
