import { CreditCard, Tags } from 'lucide-react'
import { Link } from 'react-router'
import { ResourcePage } from '../components/ResourcePage'
import type { FieldDef } from '../components/ResourceForm'
import { str } from '../lib/formValues'
import { Badge } from '../components/ui'
import { humanize } from '../lib/format'
import type { PaymentMethod, Tag } from '../lib/types'

export function TagsPage() {
  const fields: FieldDef[] = [{ name: 'name', label: 'Name', type: 'text', required: true, placeholder: 'e.g. holiday-2026', full: true }]
  return (
    <ResourcePage<Tag>
      title="Tags"
      description="Labels you can attach to expenses, like #work or #holiday."
      path="/tags"
      noun="tag"
      icon={<Tags className="size-5" />}
      emptyDescription="Tags let you group expenses across categories — e.g. everything for one trip."
      fields={fields}
      emptyValues={{ name: '' }}
      toValues={(t) => ({ name: t.name })}
      toBody={(v) => ({ name: str(v.name) ?? '' })}
      itemLabel={(t) => `#${t.name}`}
      columns={[
        { header: 'Tag', cell: (t) => <span className="font-medium">#{t.name}</span> },
        {
          header: 'Expenses',
          cell: (t) =>
            t.expenseCount ? (
              <Link to="/expenses" className="text-brand-600 hover:underline">
                {t.expenseCount} {t.expenseCount === 1 ? 'expense' : 'expenses'}
              </Link>
            ) : (
              <span className="text-zinc-400">Not used yet</span>
            ),
        },
      ]}
    />
  )
}

export function PaymentMethodsPage() {
  const fields: FieldDef[] = [
    { name: 'name', label: 'Name', type: 'text', required: true, placeholder: 'e.g. Visa', full: true },
    { name: 'type', label: 'Type', type: 'select', required: true, options: ['Card', 'Cash', 'BankTransfer', 'Other'].map((t) => ({ value: t, label: humanize(t) })) },
    { name: 'details', label: 'Details', type: 'text', placeholder: 'e.g. ending 4242', hint: "Never enter a full card number." },
  ]
  return (
    <ResourcePage<PaymentMethod>
      title="Payment methods"
      description="Cards and accounts you pay with, so you can see how each expense was paid."
      path="/payment-methods"
      noun="payment method"
      icon={<CreditCard className="size-5" />}
      fields={fields}
      emptyValues={{ name: '', type: 'Card', details: '' }}
      toValues={(p) => ({ name: p.name, type: p.type, details: p.details ?? '' })}
      toBody={(v) => ({ name: str(v.name) ?? '', type: v.type || null, details: str(v.details) })}
      itemLabel={(p) => p.name}
      columns={[
        { header: 'Name', cell: (p) => <span className="font-medium">{p.name}</span> },
        { header: 'Type', cell: (p) => <Badge tone="blue">{humanize(p.type)}</Badge> },
        { header: 'Details', cell: (p) => p.details ?? <span className="text-zinc-400">—</span> },
      ]}
    />
  )
}
