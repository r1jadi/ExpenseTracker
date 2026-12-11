# Expense Tracker

A full-stack personal finance app: log expenses and income, set budgets that warn you before you overspend, track savings goals, and let recurring bills log themselves.

- **Backend:** ASP.NET Core 10 Web API, Entity Framework Core 10, SQL Server, ASP.NET Identity + JWT
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4, TanStack Query, Recharts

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
ExpenseTracker/
  ExpenseTracker.slnx
  ExpenseTracker.API/          ASP.NET Core API
    Controllers/               HTTP endpoints (most extend UserResourceController)
    Contracts/                 Request/response records
    Data/                      DbContext, seed data, migrations
    Domain/                    Entities
    Services/                  Budget alerts, recurring-expense job
  ExpenseTracker.API.Tests/    Integration tests (real API + SQL Server)
  expense-tracker-frontend/    React app
```

## Getting started

### Prerequisites

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js 22+](https://nodejs.org/)
- SQL Server (Express, Developer, or LocalDB) running locally, or in Docker:
  `docker run -e ACCEPT_EULA=Y -e MSSQL_SA_PASSWORD='Your-Str0ng-Pass' -p 1433:1433 -d mcr.microsoft.com/mssql/server:2022-latest`

### 1. Configure the API

Secrets are kept out of the repo with [.NET user-secrets](https://learn.microsoft.com/aspnet/core/security/app-secrets). From `ExpenseTracker/ExpenseTracker.API`:

```bash
# Required: the key used to sign login tokens (any random string of 32+ characters)
dotnet user-secrets set "Jwt:Key" "$(openssl rand -base64 48)"

# Optional: create an admin account on first start
dotnet user-secrets set "Seed:AdminEmail" "admin@example.com"
dotnet user-secrets set "Seed:AdminPassword" "choose-a-long-password"
```

The default connection string in `appsettings.json` points at `Server=localhost;Database=ExpenseTracker` with Windows authentication. To use something else (for example the Docker container above):

```bash
dotnet user-secrets set "ConnectionStrings:Default" "Server=localhost,1433;Database=ExpenseTracker;User Id=sa;Password=Your-Str0ng-Pass;TrustServerCertificate=True;"
```

### 2. Run the API

```bash
cd ExpenseTracker/ExpenseTracker.API
dotnet run --launch-profile http
```

In development the database is created and migrated automatically on startup. Interactive API docs are at http://localhost:5286/docs.

### 3. Run the frontend

```bash
cd ExpenseTracker/expense-tracker-frontend
npm install
npm run dev
```

Open http://localhost:5173. The dev server forwards `/api` to the API, so no CORS setup is needed.

## Tests

```bash
# API integration tests: starts the real API against a throwaway ExpenseTracker_Tests database
cd ExpenseTracker
dotnet test

# Frontend
cd ExpenseTracker/expense-tracker-frontend
npm run typecheck && npm run lint && npm test
```

Set `TEST_SQL_CONNECTION` to point the API tests at a different SQL Server. GitHub Actions runs both suites on every push and pull request (see `.github/workflows/ci.yml`).

## Database migrations

```bash
cd ExpenseTracker
dotnet tool restore
dotnet ef migrations add <Name> --project ExpenseTracker.API -o Data/Migrations
dotnet ef database update --project ExpenseTracker.API
```

## Configuration reference

| Setting | Default | Purpose |
|---|---|---|
| `ConnectionStrings:Default` | local SQL Server | Database |
| `Jwt:Key` | *(none, required)* | Token signing key, 32+ characters |
| `Jwt:ExpiryMinutes` | `120` | How long a login lasts |
| `Cors:Origins` | `http://localhost:5173` | Allowed browser origins when the frontend is hosted separately |
| `Database:MigrateOnStartup` | `true` in Development | Apply migrations when the API starts |
| `Seed:AdminEmail` / `Seed:AdminPassword` | *(none)* | Create the first admin account |
| `RateLimiting:AuthRequestsPerMinute` | `10` | Login/register attempts per IP per minute |
| `Jobs:Enabled` | `true` | Run the hourly recurring-expense job |
| `VITE_API_URL` (frontend) | empty | API base URL when not using the dev proxy |
