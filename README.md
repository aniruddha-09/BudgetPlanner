# BudgetPlanner

A personal budget planner for tracking income, expenses, category budgets, and monthly savings in Indian rupees.

![Sign in](docs/screenshots/login.png)

![Dashboard light](docs/screenshots/dashboard-light.png)

![Dashboard dark](docs/screenshots/dashboard-dark.png)

![Transactions](docs/screenshots/transactions.png)

![Budgets](docs/screenshots/budgets.png)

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
- Command palette, collapsible sidebar, and quick add transaction
- CSV export of the signed-in user's transactions
- Light and dark themes, empty states, skeleton loaders, and toast feedback

## Tech stack

- Next.js App Router, TypeScript, and Tailwind CSS
- PostgreSQL with Prisma ORM
- Auth.js credentials sessions and bcrypt password hashes
- Zod request validation
- Recharts for dashboard charts
- Vitest, Playwright, and GitHub Actions

## Architecture

The App Router serves authenticated pages and JSON route handlers. Route handlers call a small server layer that talks to Prisma. Proxy checks for a session cookie and redirects anonymous visitors to login; each handler still verifies the session and filters by `userId`.

| Model | Role |
| --- | --- |
| `User` | Account, bcrypt password hash |
| `Category` | Per-user income or expense label |
| `Transaction` | Dated amount linked to a category |
| `Budget` | Monthly spending limit for one expense category |
| `RecurringTransaction` | Weekly or monthly rule that creates transactions |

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

## Testing

Unit tests cover budget math, recurrence dates, validation, INR formatting, and CSV escaping.

```bash
npm run test -- tests/unit
```

API tests sign in as two users and confirm that one account cannot read or change the other account's records. Start the app first, then:

```bash
npm run test -- tests/api
```

Playwright covers sign-up and sign-in, transaction CRUD, the groceries overspend alert, CSV export, and dashboard totals against the seeded demo data. It expects PostgreSQL to be migrated and seeded.

```bash
npx playwright install chromium
npm run build
npm run test:e2e
```

Current counts: 31 unit tests, 3 API tests, 6 Playwright tests.

## Deployment

Vercel runs `npm run vercel-build`, which generates the Prisma client, applies migrations on the direct database URL, refreshes the demo account when its seed version is behind, and builds the Next.js app. If no database URL is present, migrate and seed are skipped so the build can still finish.

Set `AUTH_SECRET` and one of:

- `DATABASE_URL` for a standard Postgres URL
- `POSTGRES_PRISMA_URL` and `POSTGRES_URL_NON_POOLING` when using the Supabase integration

Live demo: [https://budgetplanner-bay.vercel.app](https://budgetplanner-bay.vercel.app)  
Demo credentials: `demo@budgetplanner.app` / `Demo@1234`
