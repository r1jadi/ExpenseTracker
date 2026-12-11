import clsx from 'clsx'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { errorMessage } from '../lib/api'
import { useResource } from '../lib/hooks'
import { ResourceForm, type FieldDef, type FormValues } from './ResourceForm'
import { Button, ConfirmDialog, EmptyState, ErrorState, IconButton, PageHeader, Spinner } from './ui'

export interface Column<T> {
  header: string
  cell: (item: T) => ReactNode
  className?: string
  /** Hide on small screens to keep the table readable. */
  hideOnMobile?: boolean
}

export interface RowActions<T> {
  edit: (item: T) => void
  remove: (item: T) => void
}

interface ResourcePageProps<T extends { id: number }> {
  title: string
  description: string
  /** API collection, e.g. "/incomes". */
  path: string
  /** Optional query string for the list, e.g. "?from=2026-01-01". */
  query?: string
  /** Singular noun used in buttons and dialogs, e.g. "income". */
  noun: string
  icon: ReactNode
  fields: FieldDef[]
  emptyValues: FormValues
  toValues: (item: T) => FormValues
  toBody: (values: FormValues) => unknown
  itemLabel: (item: T) => string
  /** Table columns. Ignored when renderList is given. */
  columns?: Column<T>[]
  /** Custom list layout (e.g. cards) instead of a table. */
  renderList?: (items: T[], actions: RowActions<T>) => ReactNode
  /** Rendered between the header and the list (filters, summaries). */
  toolbar?: (items: T[]) => ReactNode
  emptyDescription?: string
  canCreate?: boolean
  headerActions?: ReactNode
}

/** A full "list + add/edit/delete" screen for one kind of record. */
export function ResourcePage<T extends { id: number }>(props: ResourcePageProps<T>) {
  const { list, save, remove } = useResource<T>(props.path, props.query)
  const [searchParams, setSearchParams] = useSearchParams()
  // "?new=1" (e.g. from the dashboard's "Add expense" button) opens the add form straight away.
  const [editing, setEditing] = useState<T | 'new' | null>(() => (searchParams.has('new') ? 'new' : null))
  useEffect(() => {
    if (searchParams.has('new')) setSearchParams({}, { replace: true })
  }, [searchParams, setSearchParams])
  const [deleting, setDeleting] = useState<T | null>(null)
  const canCreate = props.canCreate ?? true

  const actions: RowActions<T> = { edit: setEditing, remove: setDeleting }
  const items = list.data ?? []
  const capitalNoun = props.noun.charAt(0).toUpperCase() + props.noun.slice(1)

  async function handleDelete() {
    if (!deleting) return
    try {
      await remove.mutateAsync(deleting.id)
      toast.success(`${capitalNoun} deleted`)
      setDeleting(null)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const addButton = canCreate && (
    <Button icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
      Add {props.noun}
    </Button>
  )

  return (
    <div>
      <PageHeader
        title={props.title}
        description={props.description}
        actions={
          <>
            {props.headerActions}
            {addButton}
          </>
        }
      />

      {props.toolbar?.(items)}

      {list.isPending ? (
        <div className="card">
          <Spinner />
        </div>
      ) : list.isError ? (
        <div className="card">
          <ErrorState message={errorMessage(list.error)} onRetry={() => list.refetch()} />
        </div>
      ) : items.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={props.icon}
            title={props.query ? `No ${props.title.toLowerCase()} match these filters` : `No ${props.title.toLowerCase()} yet`}
            description={props.emptyDescription}
            action={!props.query && addButton}
          />
        </div>
      ) : props.renderList ? (
        props.renderList(items, actions)
      ) : (
        <ResourceTable items={items} columns={props.columns ?? []} actions={actions} itemLabel={props.itemLabel} />
      )}

      <ResourceForm
        // A new-item form restarts when its defaults change (e.g. the default currency finishes loading).
        key={editing === 'new' ? JSON.stringify(props.emptyValues) : 'edit'}
        open={editing !== null}
        title={editing === 'new' ? `Add ${props.noun}` : `Edit ${props.noun}`}
        fields={props.fields}
        initialValues={editing && editing !== 'new' ? props.toValues(editing) : props.emptyValues}
        submitLabel={editing === 'new' ? `Add ${props.noun}` : 'Save changes'}
        onClose={() => setEditing(null)}
        onSubmit={async (values) => {
          await save.mutateAsync({ id: editing && editing !== 'new' ? editing.id : undefined, body: props.toBody(values) })
          toast.success(editing === 'new' ? `${capitalNoun} added` : 'Changes saved')
        }}
      />

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${props.noun}?`}
        message={
          <>
            <span className="font-medium text-zinc-900 dark:text-zinc-100">{deleting && props.itemLabel(deleting)}</span> will be
            permanently deleted.
          </>
        }
        loading={remove.isPending}
        onConfirm={handleDelete}
        onClose={() => setDeleting(null)}
      />
    </div>
  )
}

function ResourceTable<T extends { id: number }>({
  items,
  columns,
  actions,
  itemLabel,
}: {
  items: T[]
  columns: Column<T>[]
  actions: RowActions<T>
  itemLabel: (item: T) => string
}) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50/80 text-xs font-medium tracking-wide text-zinc-500 uppercase dark:border-zinc-800 dark:bg-zinc-900/50">
            <tr>
              {columns.map((c) => (
                <th key={c.header} scope="col" className={clsx('px-4 py-3 font-medium', c.hideOnMobile && 'hidden md:table-cell', c.className)}>
                  {c.header}
                </th>
              ))}
              <th scope="col" className="w-24 px-4 py-3">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {items.map((item) => (
              <tr key={item.id} className="group hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40">
                {columns.map((c) => (
                  <td key={c.header} className={clsx('px-4 py-3 align-middle', c.hideOnMobile && 'hidden md:table-cell', c.className)}>
                    {c.cell(item)}
                  </td>
                ))}
                <td className="px-4 py-2 text-right whitespace-nowrap">
                  <IconButton label={`Edit ${itemLabel(item)}`} onClick={() => actions.edit(item)}>
                    <Pencil className="size-4" />
                  </IconButton>
                  <IconButton
                    label={`Delete ${itemLabel(item)}`}
                    onClick={() => actions.remove(item)}
                    className="hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                  >
                    <Trash2 className="size-4" />
                  </IconButton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
