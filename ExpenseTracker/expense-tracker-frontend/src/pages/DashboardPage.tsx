import { useQuery } from '@tanstack/react-query'
import clsx from 'clsx'
import { ArrowDownRight, ArrowUpRight, CalendarClock, ChevronLeft, ChevronRight, Plus, Receipt, Repeat } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { EmptyState, ErrorState, PageHeader, ProgressBar, Spinner } from '../components/ui'
import { api, errorMessage } from '../lib/api'
import { currentMonth, formatDate, formatMoney, formatMonth, shiftMonth } from '../lib/format'
import type { Budget, Dashboard } from '../lib/types'

export function DashboardPage() {
  const [month, setMonth] = useState(currentMonth)
  const [currencyId, setCurrencyId] = useState<number | null>(null)

  const query = new URLSearchParams({ month })
  if (currencyId) query.set('currencyId', String(currencyId))

  const dashboard = useQuery({
    queryKey: ['/dashboard', month, currencyId],
    queryFn: () => api.get<Dashboard>(`/dashboard?${query}`),
    placeholderData: (prev) => prev,
  })
  const budgets = useQuery({ queryKey: ['/budgets', ''], queryFn: () => api.get<Budget[]>('/budgets') })

  const data = dashboard.data
  const isCurrentMonth = month === currentMonth()

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Your money at a glance."
        actions={
          <>
            {data && data.availableCurrencies.length > 1 && (
              <select
                aria-label="Currency"
                className="input w-auto py-1.5"
                value={data.currency.id}
                onChange={(e) => setCurrencyId(Number(e.target.value))}
              >
                {data.availableCurrencies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code}
                  </option>
                ))}
              </select>
            )}
            <div className="flex items-center rounded-lg border border-zinc-300 bg-white shadow-xs dark:border-zinc-700 dark:bg-zinc-900">
              <button type="button" aria-label="Previous month" className="p-2 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100" onClick={() => setMonth((m) => shiftMonth(m, -1))}>
                <ChevronLeft className="size-4" />
              </button>
              <span className="min-w-32 text-center text-sm font-medium" aria-live="polite">
                {formatMonth(month)}
              </span>
              <button
                type="button"
                aria-label="Next month"
                disabled={isCurrentMonth}
                className="p-2 text-zinc-500 hover:text-zinc-900 disabled:opacity-30 dark:hover:text-zinc-100"
                onClick={() => setMonth((m) => shiftMonth(m, 1))}
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
            <Link
              to="/expenses?new=1"
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-medium whitespace-nowrap text-white shadow-xs hover:bg-brand-700"
            >
              <Plus className="size-4" /> Add expense
            </Link>
          </>
        }
      />

      {dashboard.isPending ? (
        <Spinner />
      ) : dashboard.isError ? (
        <div className="card">
          <ErrorState message={errorMessage(dashboard.error)} onRetry={() => dashboard.refetch()} />
        </div>
      ) : data ? (
        <div className={clsx('space-y-6 transition-opacity', dashboard.isFetching && 'opacity-70')}>
          <StatTiles data={data} />

          <div className="grid gap-6 lg:grid-cols-5">
            <TrendCard data={data} />
            <CategoryCard data={data} />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <BudgetsCard budgets={(budgets.data ?? []).filter((b) => b.currencyId === data.currency.id)} />
            <RecentCard data={data} />
            <UpcomingCard data={data} />
          </div>
        </div>
      ) : null}
    </div>
  )
}

function StatTiles({ data }: { data: Dashboard }) {
  const code = data.currency.code
  const net = data.totalIncome - data.totalExpenses
  const savingsRate = data.totalIncome > 0 ? (net / data.totalIncome) * 100 : null
  const change = data.previousMonthExpenses > 0 ? ((data.totalExpenses - data.previousMonthExpenses) / data.previousMonthExpenses) * 100 : null

  const tiles = [
    { label: 'Income', value: formatMoney(data.totalIncome, code), swatch: 'var(--series-income)' },
    {
      label: 'Expenses',
      value: formatMoney(data.totalExpenses, code),
      swatch: 'var(--series-expense)',
      note:
        change === null ? null : (
          <span className={clsx('inline-flex items-center gap-0.5', change > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400')}>
            {change > 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
            {Math.abs(change).toFixed(0)}% vs last month
          </span>
        ),
    },
    { label: 'Net', value: formatMoney(net, code), valueClass: net < 0 ? 'text-rose-600 dark:text-rose-400' : undefined },
    { label: 'Savings rate', value: savingsRate === null ? '—' : `${savingsRate.toFixed(0)}%`, note: savingsRate === null ? 'No income this month' : 'of income kept' },
  ]

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {tiles.map((t) => (
        <div key={t.label} className="card p-5">
          <p className="flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
            {t.swatch && <span className="size-2.5 rounded-sm" style={{ background: t.swatch }} aria-hidden />}
            {t.label}
          </p>
          <p className={clsx('mt-2 text-2xl font-semibold tracking-tight tabular-nums', t.valueClass)}>{t.value}</p>
          {t.note && <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{t.note}</p>}
        </div>
      ))}
    </div>
  )
}

function TrendCard({ data }: { data: Dashboard }) {
  const code = data.currency.code
  const chartData = data.trend.map((t) => ({
    ...t,
    label: new Date(t.month + '-01T00:00').toLocaleDateString(undefined, { month: 'short' }),
  }))
  const hasData = data.trend.some((t) => t.income > 0 || t.expenses > 0)

  return (
    <section className="card p-5 lg:col-span-3" aria-labelledby="trend-title">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id="trend-title" className="font-semibold">
          Income vs expenses
        </h2>
        <div className="flex items-center gap-4 text-xs text-zinc-600 dark:text-zinc-400">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: 'var(--series-income)' }} aria-hidden /> Income
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: 'var(--series-expense)' }} aria-hidden /> Expenses
          </span>
        </div>
      </div>
      {hasData ? (
        <div className="h-64" role="img" aria-label="Bar chart of income and expenses over the last six months">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} barGap={2} barCategoryGap="28%" margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: 'var(--chart-axis)', fontSize: 12 }} />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={56}
                tick={{ fill: 'var(--chart-axis)', fontSize: 12 }}
                tickFormatter={(v: number) => formatMoney(v, code, { compact: true })}
              />
              <Tooltip
                cursor={{ fill: 'var(--chart-grid)', opacity: 0.5 }}
                content={({ active, payload, label }) =>
                  active && payload?.length ? (
                    <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
                      <p className="mb-1 font-medium">{label}</p>
                      {payload.map((p) => (
                        <p key={String(p.dataKey)} className="flex items-center gap-2 tabular-nums">
                          <span className="size-2 rounded-sm" style={{ background: p.color }} aria-hidden />
                          <span className="text-zinc-500">{p.dataKey === 'income' ? 'Income' : 'Expenses'}</span>
                          <span className="ml-auto pl-3 font-medium">{formatMoney(Number(p.value), code)}</span>
                        </p>
                      ))}
                    </div>
                  ) : null
                }
              />
              <Bar dataKey="income" fill="var(--series-income)" radius={[4, 4, 0, 0]} maxBarSize={28} />
              <Bar dataKey="expenses" fill="var(--series-expense)" radius={[4, 4, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <EmptyState icon={<Receipt className="size-5" />} title="Nothing to chart yet" description="Add some income and expenses to see the trend." />
      )}
    </section>
  )
}

function CategoryCard({ data }: { data: Dashboard }) {
  const max = Math.max(...data.byCategory.map((c) => c.total), 0)
  return (
    <section className="card p-5 lg:col-span-2" aria-labelledby="cat-title">
      <h2 id="cat-title" className="mb-4 font-semibold">
        Spending by category
      </h2>
      {data.byCategory.length ? (
        <ul className="space-y-3.5">
          {data.byCategory.slice(0, 7).map((c) => (
            <li key={c.categoryId}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 truncate">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: c.color }} aria-hidden />
                  {c.name}
                </span>
                <span className="shrink-0 tabular-nums">
                  <span className="font-medium">{formatMoney(c.total, data.currency.code)}</span>
                  <span className="ml-2 text-xs text-zinc-500">{((c.total / data.totalExpenses) * 100).toFixed(0)}%</span>
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800">
                <div className="h-full rounded-full" style={{ width: `${(c.total / max) * 100}%`, background: c.color }} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-10 text-center text-sm text-zinc-500">No expenses this month.</p>
      )}
    </section>
  )
}

function BudgetsCard({ budgets }: { budgets: Budget[] }) {
  return (
    <section className="card p-5" aria-labelledby="budgets-title">
      <div className="mb-4 flex items-center justify-between">
        <h2 id="budgets-title" className="font-semibold">
          Budgets
        </h2>
        <Link to="/budgets" className="text-xs font-medium text-brand-600 hover:underline">
          Manage
        </Link>
      </div>
      {budgets.length ? (
        <ul className="space-y-4">
          {budgets.slice(0, 5).map((b) => {
            const pct = (b.spent / b.limit) * 100
            return (
              <li key={b.id}>
                <div className="mb-1.5 flex justify-between gap-2 text-sm">
                  <span className="truncate">{b.categoryName}</span>
                  <span className="shrink-0 text-xs text-zinc-500 tabular-nums">
                    {formatMoney(b.spent, b.currencyCode)} / {formatMoney(b.limit, b.currencyCode)}
                  </span>
                </div>
                <ProgressBar value={pct} />
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="py-6 text-center text-sm text-zinc-500">
          No budgets yet.{' '}
          <Link to="/budgets" className="font-medium text-brand-600 hover:underline">
            Create one
          </Link>
        </p>
      )}
    </section>
  )
}

function RecentCard({ data }: { data: Dashboard }) {
  return (
    <section className="card p-5" aria-labelledby="recent-title">
      <div className="mb-4 flex items-center justify-between">
        <h2 id="recent-title" className="font-semibold">
          Recent activity
        </h2>
        <Link to="/expenses" className="text-xs font-medium text-brand-600 hover:underline">
          View all
        </Link>
      </div>
      {data.recent.length ? (
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {data.recent.map((a) => (
            <li key={a.kind + a.id} className="flex items-center gap-3 py-2.5">
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ background: a.kind === 'income' ? 'var(--series-income)' : (a.color ?? 'var(--series-expense)') }}
                aria-hidden
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{a.title}</p>
                <p className="text-xs text-zinc-500">{formatDate(a.date, { day: 'numeric', month: 'short' })}</p>
              </div>
              <span className={clsx('text-sm font-medium tabular-nums', a.amount > 0 && 'text-emerald-600 dark:text-emerald-400')}>
                {a.amount > 0 ? '+' : '−'}
                {formatMoney(Math.abs(a.amount), data.currency.code)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-6 text-center text-sm text-zinc-500">Nothing yet.</p>
      )}
    </section>
  )
}

function UpcomingCard({ data }: { data: Dashboard }) {
  return (
    <section className="card p-5" aria-labelledby="upcoming-title">
      <h2 id="upcoming-title" className="mb-4 font-semibold">
        Coming up (30 days)
      </h2>
      {data.upcoming.length ? (
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {data.upcoming.map((u) => (
            <li key={u.kind + u.id} className="flex items-center gap-3 py-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-500 dark:bg-zinc-800">
                {u.kind === 'subscription' ? <CalendarClock className="size-4" /> : <Repeat className="size-4" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{u.name}</p>
                <p className="text-xs text-zinc-500">{formatDate(u.date, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
              </div>
              <span className="text-sm font-medium tabular-nums">
                {u.currencySymbol}
                {u.amount.toFixed(2)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-6 text-center text-sm text-zinc-500">No renewals or recurring payments due.</p>
      )}
    </section>
  )
}
