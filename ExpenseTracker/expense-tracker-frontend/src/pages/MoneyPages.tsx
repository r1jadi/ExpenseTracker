import { Receipt, Repeat, Search, TrendingUp, X } from 'lucide-react'
import { useDeferredValue, useState } from 'react'
import { ResourcePage } from '../components/ResourcePage'
import type { FieldDef } from '../components/ResourceForm'
import { ids, num, str } from '../lib/formValues'
import { Badge, Button } from '../components/ui'
import { formatDate, formatMoney, today } from '../lib/format'
import { useLookups } from '../lib/hooks'
import type { Expense, Income } from '../lib/types'

/** Sums amounts per currency, e.g. "€120.00 · $40.00". Never adds different currencies together. */
function totalsByCurrency(items: { amount: number; currencyCode: string }[]) {
  const totals = new Map<string, number>()
  for (const i of items) totals.set(i.currencyCode, (totals.get(i.currencyCode) ?? 0) + i.amount)
  return [...totals].map(([code, total]) => formatMoney(total, code)).join(' · ')
}

export function ExpensesPage() {
  const { categories, currencies, paymentMethods, tags, defaultCurrencyId } = useLookups()
  const [filters, setFilters] = useState({ from: '', to: '', categoryId: '', tagId: '', search: '' })
  const search = useDeferredValue(filters.search)

  const params = new URLSearchParams()
  for (const [key, value] of Object.entries({ ...filters, search })) if (value) params.set(key, value)
  const query = params.size ? `?${params}` : ''
  const hasFilters = Object.values(filters).some(Boolean)

  const fields: FieldDef[] = [
    { name: 'amount', label: 'Amount', type: 'number', required: true, placeholder: '0.00' },
    { name: 'currencyId', label: 'Currency', type: 'select', required: true, options: currencies.map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` })) },
    { name: 'date', label: 'Date', type: 'date', required: true },
    { name: 'categoryId', label: 'Category', type: 'select', required: true, options: categories.map((c) => ({ value: c.id, label: c.name })) },
    { name: 'description', label: 'Description', type: 'text', placeholder: 'e.g. Groceries at the market', full: true },
    { name: 'paymentMethodId', label: 'Paid with', type: 'select', options: paymentMethods.map((p) => ({ value: p.id, label: p.name })), full: true },
    { name: 'tagIds', label: 'Tags', type: 'tags', options: tags.map((t) => ({ value: t.id, label: t.name })), hint: 'Create tags on the Tags page to group expenses.' },
  ]

  return (
    <ResourcePage<Expense>
      title="Expenses"
      description="Everything you've spent, newest first."
      path="/expenses"
      query={query}
      noun="expense"
      icon={<Receipt className="size-5" />}
      emptyDescription="Log your first expense to start seeing where your money goes."
      fields={fields}
      emptyValues={{ amount: '', currencyId: String(defaultCurrencyId ?? ''), date: today(), categoryId: '', description: '', paymentMethodId: '', tagIds: [] }}
      toValues={(e) => ({
        amount: String(e.amount),
        currencyId: String(e.currencyId),
        date: e.date,
        categoryId: String(e.categoryId),
        description: e.description ?? '',
        paymentMethodId: e.paymentMethodId ? String(e.paymentMethodId) : '',
        tagIds: e.tags.map((t) => t.id),
      })}
      toBody={(v) => ({
        amount: num(v.amount),
        currencyId: num(v.currencyId),
        date: v.date || null,
        categoryId: num(v.categoryId),
        description: str(v.description),
        paymentMethodId: num(v.paymentMethodId),
        tagIds: ids(v.tagIds),
      })}
      itemLabel={(e) => e.description ?? e.categoryName}
      toolbar={(items) => (
        <div className="card mb-4 p-4">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-[1.5fr_1fr_1fr_1fr_1fr_auto]">
            <label className="relative col-span-2 xl:col-span-1">
              <span className="sr-only">Search</span>
              <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-zinc-400" />
              <input className="input pl-9" placeholder="Search descriptions…" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
            </label>
            <select aria-label="Category" className="input" value={filters.categoryId} onChange={(e) => setFilters({ ...filters, categoryId: e.target.value })}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select aria-label="Tag" className="input" value={filters.tagId} onChange={(e) => setFilters({ ...filters, tagId: e.target.value })}>
              <option value="">All tags</option>
              {tags.map((t) => (
                <option key={t.id} value={t.id}>
                  #{t.name}
                </option>
              ))}
            </select>
            <input aria-label="From date" type="date" className="input" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
            <input aria-label="To date" type="date" className="input" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} />
            {hasFilters ? (
              <Button variant="ghost" icon={<X className="size-4" />} onClick={() => setFilters({ from: '', to: '', categoryId: '', tagId: '', search: '' })}>
                Clear
              </Button>
            ) : (
              <span />
            )}
          </div>
          {items.length > 0 && (
            <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
              {items.length} {items.length === 1 ? 'expense' : 'expenses'} · total <span className="font-medium text-zinc-900 dark:text-zinc-100">{totalsByCurrency(items)}</span>
            </p>
          )}
        </div>
      )}
      columns={[
        { header: 'Date', cell: (e) => <span className="whitespace-nowrap text-zinc-500">{formatDate(e.date)}</span> },
        {
          header: 'Description',
          cell: (e) => (
            <div className="min-w-40">
              <p className="flex items-center gap-1.5 font-medium">
                {e.description ?? <span className="text-zinc-400">—</span>}
                {e.recurringExpenseId && <Repeat className="size-3.5 text-zinc-400" aria-label="From a recurring expense" />}
              </p>
              {e.tags.length > 0 && (
                <p className="mt-0.5 flex flex-wrap gap-1">
                  {e.tags.map((t) => (
                    <span key={t.id} className="text-xs text-zinc-500">
                      #{t.name}
                    </span>
                  ))}
                </p>
              )}
            </div>
          ),
        },
        {
          header: 'Category',
          cell: (e) => (
            <span className="inline-flex items-center gap-2 whitespace-nowrap">
              <span className="size-2.5 rounded-full" style={{ background: e.categoryColor }} aria-hidden />
              {e.categoryName}
            </span>
          ),
        },
        { header: 'Paid with', hideOnMobile: true, cell: (e) => e.paymentMethodName ?? <span className="text-zinc-400">—</span> },
        { header: 'Amount', className: 'text-right', cell: (e) => <span className="font-medium whitespace-nowrap tabular-nums">{formatMoney(e.amount, e.currencyCode)}</span> },
      ]}
    />
  )
}

export function IncomePage() {
  const { currencies, defaultCurrencyId } = useLookups()

  const fields: FieldDef[] = [
    { name: 'source', label: 'Source', type: 'text', required: true, placeholder: 'e.g. Salary', full: true },
    { name: 'amount', label: 'Amount', type: 'number', required: true, placeholder: '0.00' },
    { name: 'currencyId', label: 'Currency', type: 'select', required: true, options: currencies.map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` })) },
    { name: 'date', label: 'Date', type: 'date', required: true },
    { name: 'description', label: 'Note', type: 'text' },
  ]

  return (
    <ResourcePage<Income>
      title="Income"
      description="Salary, freelance work, gifts — anything coming in."
      path="/incomes"
      noun="income"
      icon={<TrendingUp className="size-5" />}
      emptyDescription="Add your income to see your net balance and savings rate on the dashboard."
      fields={fields}
      emptyValues={{ source: '', amount: '', currencyId: String(defaultCurrencyId ?? ''), date: today(), description: '' }}
      toValues={(i) => ({ source: i.source, amount: String(i.amount), currencyId: String(i.currencyId), date: i.date, description: i.description ?? '' })}
      toBody={(v) => ({ source: str(v.source) ?? '', amount: num(v.amount), currencyId: num(v.currencyId), date: v.date || null, description: str(v.description) })}
      itemLabel={(i) => i.source}
      toolbar={(items) =>
        items.length > 0 && (
          <p className="mb-4 text-sm text-zinc-500 dark:text-zinc-400">
            Total: <span className="font-medium text-zinc-900 dark:text-zinc-100">{totalsByCurrency(items)}</span>
          </p>
        )
      }
      columns={[
        { header: 'Date', cell: (i) => <span className="whitespace-nowrap text-zinc-500">{formatDate(i.date)}</span> },
        { header: 'Source', cell: (i) => <span className="font-medium">{i.source}</span> },
        { header: 'Note', hideOnMobile: true, cell: (i) => i.description ?? <span className="text-zinc-400">—</span> },
        {
          header: 'Amount',
          className: 'text-right',
          cell: (i) => (
            <Badge tone="green">
              <span className="tabular-nums">+{formatMoney(i.amount, i.currencyCode)}</span>
            </Badge>
          ),
        },
      ]}
    />
  )
}
