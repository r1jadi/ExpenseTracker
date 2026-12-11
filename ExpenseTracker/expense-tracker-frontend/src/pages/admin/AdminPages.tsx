import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Coins, FolderTree, ShieldCheck, Trash2, Users } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useAuth } from '../../auth/useAuth'
import { ResourcePage } from '../../components/ResourcePage'
import type { FieldDef } from '../../components/ResourceForm'
import { str } from '../../lib/formValues'
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, IconButton, PageHeader, Spinner } from '../../components/ui'
import { api, errorMessage } from '../../lib/api'
import type { AdminUser, Category, Currency } from '../../lib/types'

export function UsersPage() {
  const { user: me } = useAuth()
  const queryClient = useQueryClient()
  const users = useQuery({ queryKey: ['/admin/users'], queryFn: () => api.get<AdminUser[]>('/admin/users') })
  const [deleting, setDeleting] = useState<AdminUser | null>(null)
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['/admin/users'] })

  const setRoles = useMutation({
    mutationFn: ({ id, roles }: { id: string; roles: string[] }) => api.put(`/admin/users/${id}/roles`, { roles }),
    onSuccess: () => {
      refresh()
      toast.success('Roles updated')
    },
    onError: (err) => toast.error(errorMessage(err)),
  })

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/users/${id}`),
    onSuccess: () => {
      refresh()
      setDeleting(null)
      toast.success('User deleted')
    },
    onError: (err) => toast.error(errorMessage(err)),
  })

  return (
    <div>
      <PageHeader title="Users" description="Everyone with an account. Admins can manage users, categories and currencies." />
      <div className="card overflow-hidden">
        {users.isPending ? (
          <Spinner />
        ) : users.isError ? (
          <ErrorState message={errorMessage(users.error)} onRetry={() => users.refetch()} />
        ) : !users.data.length ? (
          <EmptyState icon={<Users className="size-5" />} title="No users" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50/80 text-xs font-medium tracking-wide text-zinc-500 uppercase dark:border-zinc-800 dark:bg-zinc-900/50">
                <tr>
                  <th className="px-4 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {users.data.map((u) => {
                  const isAdmin = u.roles.includes('Admin')
                  const isMe = u.id === me?.id
                  return (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <p className="font-medium">
                          {u.userName} {isMe && <span className="text-xs font-normal text-zinc-500">(you)</span>}
                        </p>
                        <p className="text-xs text-zinc-500">{u.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1.5">
                          {isAdmin ? <Badge tone="amber">Admin</Badge> : <Badge>User</Badge>}
                          {u.isLockedOut && <Badge tone="red">Locked</Badge>}
                        </div>
                      </td>
                      <td className="px-4 py-2 text-right whitespace-nowrap">
                        {!isMe && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              icon={<ShieldCheck className="size-3.5" />}
                              loading={setRoles.isPending && setRoles.variables?.id === u.id}
                              onClick={() => setRoles.mutate({ id: u.id, roles: isAdmin ? ['User'] : ['User', 'Admin'] })}
                            >
                              {isAdmin ? 'Remove admin' : 'Make admin'}
                            </Button>
                            <IconButton label={`Delete ${u.userName}`} onClick={() => setDeleting(u)} className="hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10">
                              <Trash2 className="size-4" />
                            </IconButton>
                          </>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete user?"
        message={
          <>
            <span className="font-medium text-zinc-900 dark:text-zinc-100">{deleting?.userName}</span> and all of their expenses, income, budgets
            and goals will be permanently deleted. This can't be undone.
          </>
        }
        confirmLabel="Delete user"
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        onClose={() => setDeleting(null)}
      />
    </div>
  )
}

export function CategoriesPage() {
  const fields: FieldDef[] = [
    { name: 'name', label: 'Name', type: 'text', required: true },
    { name: 'color', label: 'Colour', type: 'color', required: true },
    { name: 'description', label: 'Description', type: 'text', full: true },
  ]
  return (
    <ResourcePage<Category>
      title="Categories"
      description="Shared by all users. Categories in use can't be deleted."
      path="/categories"
      noun="category"
      icon={<FolderTree className="size-5" />}
      fields={fields}
      emptyValues={{ name: '', color: '#64748b', description: '' }}
      toValues={(c) => ({ name: c.name, color: c.color, description: c.description ?? '' })}
      toBody={(v) => ({ name: str(v.name) ?? '', color: v.color, description: str(v.description) })}
      itemLabel={(c) => c.name}
      columns={[
        {
          header: 'Name',
          cell: (c) => (
            <span className="inline-flex items-center gap-2 font-medium">
              <span className="size-3 rounded-full" style={{ background: c.color }} aria-hidden />
              {c.name}
            </span>
          ),
        },
        { header: 'Description', cell: (c) => c.description ?? <span className="text-zinc-400">—</span> },
      ]}
    />
  )
}

export function CurrenciesPage() {
  const fields: FieldDef[] = [
    { name: 'code', label: 'ISO code', type: 'text', required: true, placeholder: 'EUR' },
    { name: 'symbol', label: 'Symbol', type: 'text', required: true, placeholder: '€' },
    { name: 'name', label: 'Name', type: 'text', required: true, placeholder: 'Euro', full: true },
  ]
  return (
    <ResourcePage<Currency>
      title="Currencies"
      description="Shared by all users. Currencies in use can't be deleted."
      path="/currencies"
      noun="currency"
      icon={<Coins className="size-5" />}
      fields={fields}
      emptyValues={{ code: '', symbol: '', name: '' }}
      toValues={(c) => ({ code: c.code, symbol: c.symbol, name: c.name })}
      toBody={(v) => ({ code: str(v.code) ?? '', symbol: str(v.symbol) ?? '', name: str(v.name) ?? '' })}
      itemLabel={(c) => c.code}
      columns={[
        { header: 'Code', cell: (c) => <span className="font-mono font-medium">{c.code}</span> },
        { header: 'Symbol', cell: (c) => c.symbol },
        { header: 'Name', cell: (c) => c.name },
      ]}
    />
  )
}
