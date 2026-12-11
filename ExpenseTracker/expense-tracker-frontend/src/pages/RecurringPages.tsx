import { CalendarClock, Repeat } from 'lucide-react'
import { ResourcePage } from '../components/ResourcePage'
import type { FieldDef } from '../components/ResourceForm'
import { num, str } from '../lib/formValues'
import { Badge } from '../components/ui'
import { formatDate, formatMoney, monthlyEquivalent, today } from '../lib/format'
import { useLookups } from '../lib/hooks'
import type { RecurringExpense, Subscription } from '../lib/types'

const intervals = ['Daily', 'Weekly', 'Monthly', 'Yearly'].map((i) => ({ value: i, label: i }))

/** "€12.99 / month" style monthly totals per currency for the active items. */
function MonthlySummary({ items }: { items: { amount: number; interval: string; currencyCode: string; isActive: boolean }[] }) {
  const totals = new Map<string, number>()
  for (const i of items.filter((x) => x.isActive)) {
    totals.set(i.currencyCode, (totals.get(i.currencyCode) ?? 0) + monthlyEquivalent(i.amount, i.interval))
  }
  if (!totals.size) return null
  return (
    <p className="mb-4 text-sm text-zinc-500 dark:text-zinc-400">
      About{' '}
      <span className="font-medium text-zinc-900 dark:text-zinc-100">
        {[...totals].map(([code, total]) => formatMoney(total, code)).join(' · ')}
      </span>{' '}
      per month for active items.
    </p>
  )
}

export function SubscriptionsPage() {
  const { currencies, defaultCurrencyId } = useLookups()

  const fields: FieldDef[] = [
    { name: 'serviceName', label: 'Service', type: 'text', required: true, placeholder: 'e.g. Netflix', full: true },
    { name: 'cost', label: 'Cost', type: 'number', required: true },
    { name: 'currencyId', label: 'Currency', type: 'select', required: true, options: currencies.map((c) => ({ value: c.id, label: c.code })) },
    { name: 'billingCycle', label: 'Billing cycle', type: 'select', required: true, options: intervals },
    { name: 'nextRenewalDate', label: 'Next renewal', type: 'date', required: true },
    { name: 'isActive', label: 'Active', type: 'checkbox' },
  ]

  return (
    <ResourcePage<Subscription>
      title="Subscriptions"
      description="Services you pay for regularly. You'll get a reminder 3 days before each renewal."
      path="/subscriptions"
      noun="subscription"
      icon={<CalendarClock className="size-5" />}
      emptyDescription="Track streaming, software and memberships so renewals never surprise you."
      fields={fields}
      emptyValues={{ serviceName: '', cost: '', currencyId: String(defaultCurrencyId ?? ''), billingCycle: 'Monthly', nextRenewalDate: today(), isActive: true }}
      toValues={(s) => ({
        serviceName: s.serviceName,
        cost: String(s.cost),
        currencyId: String(s.currencyId),
        billingCycle: s.billingCycle,
        nextRenewalDate: s.nextRenewalDate,
        isActive: s.isActive,
      })}
      toBody={(v) => ({
        serviceName: str(v.serviceName) ?? '',
        cost: num(v.cost),
        currencyId: num(v.currencyId),
        billingCycle: v.billingCycle || null,
        nextRenewalDate: v.nextRenewalDate || null,
        isActive: v.isActive === true,
      })}
      itemLabel={(s) => s.serviceName}
      toolbar={(items) => <MonthlySummary items={items.map((s) => ({ amount: s.cost, interval: s.billingCycle, currencyCode: s.currencyCode, isActive: s.isActive }))} />}
      columns={[
        { header: 'Service', cell: (s) => <span className="font-medium">{s.serviceName}</span> },
        { header: 'Cost', cell: (s) => <span className="tabular-nums">{formatMoney(s.cost, s.currencyCode)} <span className="text-zinc-500">/ {s.billingCycle.toLowerCase()}</span></span> },
        { header: 'Next renewal', hideOnMobile: true, cell: (s) => formatDate(s.nextRenewalDate) },
        { header: 'Status', cell: (s) => (s.isActive ? <Badge tone="green">Active</Badge> : <Badge>Paused</Badge>) },
      ]}
    />
  )
}

export function RecurringExpensesPage() {
  const { categories, currencies, defaultCurrencyId } = useLookups()

  const fields: FieldDef[] = [
    { name: 'description', label: 'Description', type: 'text', required: true, placeholder: 'e.g. Rent', full: true },
    { name: 'amount', label: 'Amount', type: 'number', required: true },
    { name: 'currencyId', label: 'Currency', type: 'select', required: true, options: currencies.map((c) => ({ value: c.id, label: c.code })) },
    { name: 'categoryId', label: 'Category', type: 'select', required: true, options: categories.map((c) => ({ value: c.id, label: c.name })) },
    { name: 'interval', label: 'Repeats', type: 'select', required: true, options: intervals },
    { name: 'nextDueDate', label: 'Next due date', type: 'date', required: true, hint: 'An expense is added automatically on this date.' },
    { name: 'isActive', label: 'Active', type: 'checkbox' },
  ]

  return (
    <ResourcePage<RecurringExpense>
      title="Recurring expenses"
      description="Bills that repeat. They're added to your expenses automatically when due."
      path="/recurring-expenses"
      noun="recurring expense"
      icon={<Repeat className="size-5" />}
      emptyDescription="Add rent, utilities or loan payments once and stop logging them by hand."
      fields={fields}
      emptyValues={{ description: '', amount: '', currencyId: String(defaultCurrencyId ?? ''), categoryId: '', interval: 'Monthly', nextDueDate: today(), isActive: true }}
      toValues={(r) => ({
        description: r.description,
        amount: String(r.amount),
        currencyId: String(r.currencyId),
        categoryId: String(r.categoryId),
        interval: r.interval,
        nextDueDate: r.nextDueDate,
        isActive: r.isActive,
      })}
      toBody={(v) => ({
        description: str(v.description) ?? '',
        amount: num(v.amount),
        currencyId: num(v.currencyId),
        categoryId: num(v.categoryId),
        interval: v.interval || null,
        nextDueDate: v.nextDueDate || null,
        isActive: v.isActive === true,
      })}
      itemLabel={(r) => r.description}
      toolbar={(items) => <MonthlySummary items={items.map((r) => ({ amount: r.amount, interval: r.interval, currencyCode: r.currencyCode, isActive: r.isActive }))} />}
      columns={[
        { header: 'Description', cell: (r) => <span className="font-medium">{r.description}</span> },
        { header: 'Category', hideOnMobile: true, cell: (r) => r.categoryName },
        { header: 'Amount', cell: (r) => <span className="tabular-nums">{formatMoney(r.amount, r.currencyCode)} <span className="text-zinc-500">/ {r.interval.toLowerCase()}</span></span> },
        { header: 'Next due', hideOnMobile: true, cell: (r) => formatDate(r.nextDueDate) },
        { header: 'Status', cell: (r) => (r.isActive ? <Badge tone="green">Active</Badge> : <Badge>Paused</Badge>) },
      ]}
    />
  )
}
