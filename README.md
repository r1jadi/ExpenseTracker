# Expense Tracker

A full-stack personal finance app: log expenses and income, set budgets that warn you before you overspend, track savings goals, and let recurring bills log themselves.

- **Backend:** ASP.NET Core 10 Web API, Entity Framework Core 10, PostgreSQL, ASP.NET Identity + JWT
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4, TanStack Query, Recharts
- **Hosting:** Vercel (frontend) · Render (API, Docker) · Supabase (Postgres)

## Features

- **Per-user data.** Every user sees only their own expenses, income, budgets, goals and so on. The user always comes from the login token, never from the request.
- **Dashboard.** Monthly income, expenses, net and savings rate; a six-month trend; spending by category; budgets; recent activity; upcoming payments.
- **Expenses** with categories, tags, payment methods, search and date filters.
- **Budgets** per category (weekly, monthly or yearly), with notifications at 80% and when you go over.
- **Savings goals** with progress and quick "add money".
- **Recurring expenses and subscriptions.** A background job adds due recurring expenses for you and reminds you 3 days before a subscription renews.
- **Multi-currency.** Amounts are never added across currencies; the dashboard shows one currency at a time.
- **Admin area** for managing users, roles, and the shared categories and currencies.
- Light and dark theme, responsive layout, keyboard and screen-reader friendly.

## Project layout

```
render.yaml                    Render Blueprint for the API
ExpenseTracker/
  ExpenseTracker.slnx
  docker-compose.yml           Local Postgres for development and tests
  ExpenseTracker.API/          ASP.NET Core API (+ Dockerfile)
    Controllers/               HTTP endpoints (most extend UserResourceController)
    Contracts/                 Request/response records
    Data/                      DbContext, seed data, migrations
    Domain/                    Entities
    Services/                  Budget alerts, recurring-expense job
  ExpenseTracker.API.Tests/    Integration tests (real API + Postgres)
  expense-tracker-frontend/    React app (+ vercel.json)
```

## Running locally

### Prerequisites

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js 22+](https://nodejs.org/)
- [Docker](https://www.docker.com/products/docker-desktop/) (for the local Postgres database)

### 1. Start Postgres

```bash
cd ExpenseTracker
docker compose up -d
```

This runs Postgres 17 on port **5433** (so it doesn't clash with a Postgres you may already have on 5432). The API's development settings already point at it.

### 2. Configure and run the API

Secrets are kept out of the repo with [.NET user-secrets](https://learn.microsoft.com/aspnet/core/security/app-secrets). From `ExpenseTracker/ExpenseTracker.API`:

```bash
# Required: the key used to sign login tokens (any random string of 32+ characters)
dotnet user-secrets set "Jwt:Key" "$(openssl rand -base64 48)"

# Optional: create an admin account on first start
dotnet user-secrets set "Seed:AdminEmail" "admin@example.com"
dotnet user-secrets set "Seed:AdminPassword" "choose-a-long-password"

dotnet run --launch-profile http
```

In development the tables are created and migrated automatically on startup. Interactive API docs are at http://localhost:5286/docs.

### 3. Run the frontend

```bash
cd ExpenseTracker/expense-tracker-frontend
npm install
npm run dev
```

Open http://localhost:5173. The dev server forwards `/api` to the API, so no CORS setup is needed.

## Deploying (Supabase + Render + Vercel)

All three have free plans. Do the steps in this order, because each one needs a value from the previous one.

### 1. Supabase: the database

1. Create a project at [supabase.com](https://supabase.com). Pick a region close to Render's (the Blueprint uses Frankfurt, so choose **Central EU (Frankfurt)**), and save the database password.
2. Click **Connect** at the top of the project and copy the **Session pooler** connection string. Use the session pooler, not the direct connection: Render doesn't support IPv6, which the direct connection needs. The string looks like this:
   `postgresql://postgres.abcdefghijklmnop:[YOUR-PASSWORD]@aws-0-eu-central-1.pooler.supabase.com:5432/postgres`
3. Rewrite it in this format for the API (same host, user and password):
   ```
   Host=aws-0-eu-central-1.pooler.supabase.com;Port=5432;Database=postgres;Username=postgres.abcdefghijklmnop;Password=YOUR-PASSWORD;SSL Mode=Require;Maximum Pool Size=10
   ```

You don't need to create any tables: the API creates them in an `app` schema on first start. They're deliberately kept out of `public`, which Supabase exposes through its auto-generated REST API, so the data is only reachable through your own API.

### 2. Render: the API

1. At [render.com](https://render.com), choose **New → Blueprint** and connect this GitHub repository. Render reads `render.yaml` and proposes a web service called `expense-tracker-api`.
2. Fill in the values it asks for:
   - `ConnectionStrings__Default`: the connection string from step 1.3.
   - `Cors__Origins__0`: put `http://localhost:5173` for now; you'll change it after step 3.
   - `Seed__AdminEmail` / `Seed__AdminPassword`: the admin account to create.

   `Jwt__Key` is generated for you.
3. Deploy. When it's live, open `https://<your-service>.onrender.com/health`; it should say `Healthy`. Copy that base URL.

On the free plan the service sleeps after 15 minutes without traffic, and the first request then takes up to a minute. The app shows a "Waking up the server…" message while that happens.

### 3. Vercel: the frontend

1. At [vercel.com](https://vercel.com), choose **Add New → Project** and import this repository.
2. Set **Root Directory** to `ExpenseTracker/expense-tracker-frontend`. Vercel detects Vite and uses `vercel.json`.
3. Under **Environment Variables**, add `VITE_API_URL` = your Render URL from step 2.3 (no trailing slash, no `/api`). The build stops with a clear error if it's missing.
4. Deploy and copy your Vercel URL, e.g. `https://expense-tracker.vercel.app`.

### 4. Connect them

Back in Render, open the service's **Environment** tab and set `Cors__Origins__0` to your Vercel URL (no trailing slash). Save, and Render redeploys. Sign in on the Vercel URL with the admin account from step 2.

From then on, pushing to `main` redeploys the API on Render (when API files change) and the frontend on Vercel.

## Tests

```bash
# API integration tests: needs the Postgres from `docker compose up -d`.
# They start the real API against a throwaway expense_tracker_tests database.
cd ExpenseTracker
dotnet test

# Frontend
cd ExpenseTracker/expense-tracker-frontend
npm run typecheck && npm run lint && npm test
```

Set `TEST_SQL_CONNECTION` to point the API tests at a different Postgres. GitHub Actions runs both suites, and checks that the Docker image builds, on every push and pull request (see `.github/workflows/ci.yml`).

## Database migrations

```bash
cd ExpenseTracker
dotnet tool restore
dotnet ef migrations add <Name> --project ExpenseTracker.API -o Data/Migrations
dotnet ef database update --project ExpenseTracker.API
```

In production, migrations are applied when the API starts (`Database__MigrateOnStartup=true` in `render.yaml`).

## Configuration reference

On Render, use environment variables with `__` for each level, e.g. `Jwt__Key` or `Cors__Origins__0`.

| Setting | Default | Purpose |
|---|---|---|
| `ConnectionStrings:Default` | local Docker Postgres in Development; **required** in production | Database |
| `Jwt:Key` | *(none, required)* | Token signing key, 32+ characters |
| `Jwt:ExpiryMinutes` | `120` | How long a login lasts |
| `Cors:Origins` | `http://localhost:5173` | Browser origins allowed to call the API (your Vercel URL) |
| `Database:MigrateOnStartup` | `true` in Development | Apply migrations when the API starts |
| `Seed:AdminEmail` / `Seed:AdminPassword` | *(none)* | Create the first admin account |
| `RateLimiting:AuthRequestsPerMinute` | `10` | Login/register attempts per IP per minute |
| `Jobs:Enabled` | `true` | Run the hourly recurring-expense job |
| `VITE_API_URL` (frontend) | empty | API base URL; required on Vercel |
