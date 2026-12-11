import { useMutation, useQueryClient } from '@tanstack/react-query'
import clsx from 'clsx'
import { CalendarDays, ChartPie, Pencil, PiggyBank, Target, Trash2 } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { ResourcePage, type RowActions } from '../components/ResourcePage'
import type { FieldDef } from '../components/ResourceForm'
import { num, str } from '../lib/formValues'
import { Badge, Button, IconButton, Modal, ProgressBar, TextField } from '../components/ui'
import { api, errorMessage } from '../lib/api'
import { formatDate, formatMoney, humanize, parseDate } from '../lib/format'
import { useLookups } from '../lib/hooks'
import type { Budget, Goal } from '../lib/types'

function CardActions<T>({ item, actions, label }: { item: T; actions: RowActions<T>; label: string }) {
  return (
    <div className="flex">
      <IconButton label={`Edit ${label}`} onClick={() => actions.edit(item)}>
        <Pencil className="size-4" />
      </IconButton>
      <IconButton label={`Delete ${label}`} onClick={() => actions.remove(item)} className="hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10">
        <Trash2 className="size-4" />
      </IconButton>
    </div>
  )
}

function CardGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
}

// ---------- Budgets ----------

export function BudgetsPage() {
  const { categories, currencies, defaultCurrencyId } = useLookups()

  const fields: FieldDef[] = [
    { name: 'categoryId', label: 'Category', type: 'select', required: true, options: categories.map((c) => ({ value: c.id, label: c.name })), full: true },
    { name: 'limit', label: 'Limit', type: 'number', required: true, placeholder: '0.00' },
    { name: 'currencyId', label: 'Currency', type: 'select', required: true, options: currencies.map((c) => ({ value: c.id, label: c.code })) },
    {
      name: 'period',
      label: 'Period',
      type: 'select',
      required: true,
      full: true,
      options: ['Weekly', 'Monthly', 'Yearly'].map((p) => ({ value: p, label: p })),
      hint: "You'll get a notification at 80% and when you go over.",
    },
  ]

  return (
    <ResourcePage<Budget>
      title="Budgets"
      description="Spending limits per category. Progress resets each week, month or year."
      path="/budgets"
      noun="budget"
      icon={<ChartPie className="size-5" />}
      emptyDescription="Set a monthly limit for a category like Food & Dining to keep spending in check."
      fields={fields}
      emptyValues={{ categoryId: '', limit: '', currencyId: String(defaultCurrencyId ?? ''), period: 'Monthly' }}
      toValues={(b) => ({ categoryId: String(b.categoryId), limit: String(b.limit), currencyId: String(b.currencyId), period: b.period })}
      toBody={(v) => ({ categoryId: num(v.categoryId), limit: num(v.limit), currencyId: num(v.currencyId), period: v.period || null })}
      itemLabel={(b) => `${b.categoryName} budget`}
      renderList={(items, actions) => (
        <CardGrid>
          {items.map((b) => {
            const pct = (b.spent / b.limit) * 100
            const left = b.limit - b.spent
            return (
              <article key={b.id} className="card p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="size-3 rounded-full" style={{ background: b.categoryColor }} aria-hidden />
                    <h3 className="font-semibold">{b.categoryName}</h3>
                  </div>
                  <CardActions item={b} actions={actions} label={`${b.categoryName} budget`} />
                </div>
                <p className="mt-1 text-xs text-zinc-500">{humanize(b.period)} budget</p>
                <p className="mt-4 text-2xl font-semibold tabular-nums">
                  {formatMoney(b.spent, b.currencyCode)}
                  <span className="text-sm font-normal text-zinc-500"> / {formatMoney(b.limit, b.currencyCode)}</span>
                </p>
                <div className="mt-3">
                  <ProgressBar value={pct} />
                </div>
                <p className={clsx('mt-2 text-xs', left < 0 ? 'font-medium text-rose-600 dark:text-rose-400' : 'text-zinc-500')}>
                  {left < 0 ? `${formatMoney(-left, b.currencyCode)} over budget` : `${formatMoney(left, b.currencyCode)} left · ${pct.toFixed(0)}% used`}
                </p>
              </article>
            )
          })}
        </CardGrid>
      )}
    />
  )
}

// ---------- Goals ----------

export function GoalsPage() {
  const { currencies, defaultCurrencyId } = useLookups()
  const [contributing, setContributing] = useState<Goal | null>(null)

  const fields: FieldDef[] = [
    { name: 'name', label: 'Goal', type: 'text', required: true, placeholder: 'e.g. Emergency fund', full: true },
    { name: 'targetAmount', label: 'Target amount', type: 'number', required: true },
    { name: 'currencyId', label: 'Currency', type: 'select', required: true, options: currencies.map((c) => ({ value: c.id, label: c.code })) },
    { name: 'savedAmount', label: 'Saved so far', type: 'number' },
    { name: 'dueDate', label: 'Target date', type: 'date' },
  ]

  return (
    <>
      <ResourcePage<Goal>
        title="Savings goals"
        description="Things you're saving up for."
        path="/goals"
        noun="goal"
        icon={<Target className="size-5" />}
        emptyDescription="Create a goal — a trip, a new laptop, an emergency fund — and track your progress."
        fields={fields}
        emptyValues={{ name: '', targetAmount: '', currencyId: String(defaultCurrencyId ?? ''), savedAmount: '0', dueDate: '' }}
        toValues={(g) => ({ name: g.name, targetAmount: String(g.targetAmount), currencyId: String(g.currencyId), savedAmount: String(g.savedAmount), dueDate: g.dueDate ?? '' })}
        toBody={(v) => ({ name: str(v.name) ?? '', targetAmount: num(v.targetAmount), currencyId: num(v.currencyId), savedAmount: num(v.savedAmount) ?? 0, dueDate: v.dueDate || null })}
        itemLabel={(g) => g.name}
        renderList={(items, actions) => (
          <CardGrid>
            {items.map((g) => {
              const pct = (g.savedAmount / g.targetAmount) * 100
              const done = pct >= 100
              const daysLeft = g.dueDate ? Math.ceil((parseDate(g.dueDate).getTime() - Date.now()) / 86_400_000) : null
              return (
                <article key={g.id} className="card flex flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold">{g.name}</h3>
                    <CardActions item={g} actions={actions} label={g.name} />
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-zinc-500">
                    {done ? (
                      <Badge tone="green">Reached 🎉</Badge>
                    ) : g.dueDate ? (
                      <span className={clsx('flex items-center gap-1', daysLeft !== null && daysLeft < 0 && 'text-rose-600')}>
                        <CalendarDays className="size-3.5" />
                        {formatDate(g.dueDate)}
                        {daysLeft !== null && (daysLeft < 0 ? ' · overdue' : ` · ${daysLeft} days left`)}
                      </span>
                    ) : (
                      'No target date'
                    )}
                  </div>
                  <p className="mt-4 text-2xl font-semibold tabular-nums">
                    {formatMoney(g.savedAmount, g.currencyCode)}
                    <span className="text-sm font-normal text-zinc-500"> / {formatMoney(g.targetAmount, g.currencyCode)}</span>
                  </p>
                  <div className="mt-3">
                    <ProgressBar value={pct} color={done ? undefined : 'var(--color-brand-500)'} />
                  </div>
                  <p className="mt-2 text-xs text-zinc-500">{pct.toFixed(0)}% saved</p>
                  <Button variant="secondary" size="sm" className="mt-4 self-start" icon={<PiggyBank className="size-3.5" />} onClick={() => setContributing(g)}>
                    Add money
                  </Button>
                </article>
              )
            })}
          </CardGrid>
        )}
      />
      <ContributeDialog goal={contributing} onClose={() => setContributing(null)} />
    </>
  )
}

function ContributeDialog({ goal, onClose }: { goal: Goal | null; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [amount, setAmount] = useState('')
  const [withdraw, setWithdraw] = useState(false)
  const [error, setError] = useState<string>()

  const mutation = useMutation({
    mutationFn: (value: number) => api.post<Goal>(`/goals/${goal!.id}/contribute`, { amount: value }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['/goals'] }),
  })

  function close() {
    setAmount('')
    setWithdraw(false)
    setError(undefined)
    onClose()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const value = Number(amount)
    if (!(value > 0)) return setError('Enter an amount greater than zero.')
    try {
      await mutation.mutateAsync(withdraw ? -value : value)
      toast.success(withdraw ? 'Withdrawn from goal' : 'Added to goal')
      close()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <Modal open={goal !== null} onClose={close} title={goal ? `Update "${goal.name}"` : ''} size="sm">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-zinc-100 p-1 text-sm dark:bg-zinc-800">
          {[false, true].map((w) => (
            <button
              key={String(w)}
              type="button"
              aria-pressed={withdraw === w}
              onClick={() => setWithdraw(w)}
              className={clsx('rounded-md py-1.5 font-medium', withdraw === w ? 'bg-white shadow-xs dark:bg-zinc-900' : 'text-zinc-500')}
            >
              {w ? 'Withdraw' : 'Add'}
            </button>
          ))}
        </div>
        <TextField
          label={`Amount (${goal?.currencyCode ?? ''})`}
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0"
          autoFocus
          value={amount}
          error={error}
          onChange={(e) => {
            setAmount(e.target.value)
            setError(undefined)
          }}
        />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            {withdraw ? 'Withdraw' : 'Add money'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
