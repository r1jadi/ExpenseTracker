import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import clsx from 'clsx'
import { AlertTriangle, Bell, BellRing, CheckCheck, Info, Trash2, TriangleAlert } from 'lucide-react'
import { useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { useAuth } from '../auth/useAuth'
import { Button, EmptyState, ErrorState, IconButton, PageHeader, SelectField, Spinner, TextField } from '../components/ui'
import { api, ApiError, errorMessage } from '../lib/api'
import { formatRelative } from '../lib/format'
import { useLookups } from '../lib/hooks'
import type { AuthResponse, Notification, NotificationType, Settings } from '../lib/types'

// ---------- Notifications ----------

const notificationStyle: Record<NotificationType, { icon: typeof Info; className: string; label: string }> = {
  Info: { icon: Info, className: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-400', label: 'Info' },
  Reminder: { icon: BellRing, className: 'bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-400', label: 'Reminder' },
  BudgetWarning: { icon: TriangleAlert, className: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400', label: 'Budget warning' },
  BudgetExceeded: { icon: AlertTriangle, className: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400', label: 'Over budget' },
}

export function NotificationsPage() {
  const queryClient = useQueryClient()
  const list = useQuery({ queryKey: ['/notifications'], queryFn: () => api.get<Notification[]>('/notifications') })
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['/notifications'] })

  const markRead = useMutation({ mutationFn: (id: number) => api.post(`/notifications/${id}/read`), onSuccess: refresh })
  const markAll = useMutation({ mutationFn: () => api.post('/notifications/read-all'), onSuccess: refresh })
  const remove = useMutation({ mutationFn: (id: number) => api.delete(`/notifications/${id}`), onSuccess: refresh })

  const items = list.data ?? []
  const unread = items.filter((n) => !n.isRead).length

  return (
    <div>
      <PageHeader
        title="Notifications"
        description="Budget alerts, renewal reminders and recurring expenses that were added for you."
        actions={
          unread > 0 && (
            <Button variant="secondary" icon={<CheckCheck className="size-4" />} loading={markAll.isPending} onClick={() => markAll.mutate()}>
              Mark all as read
            </Button>
          )
        }
      />
      <div className="card overflow-hidden">
        {list.isPending ? (
          <Spinner />
        ) : list.isError ? (
          <ErrorState message={errorMessage(list.error)} onRetry={() => list.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState icon={<Bell className="size-5" />} title="You're all caught up" description="Alerts about your budgets and upcoming payments will show up here." />
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {items.map((n) => {
              const style = notificationStyle[n.type]
              const Icon = style.icon
              return (
                <li key={n.id} className={clsx('flex items-start gap-4 px-5 py-4', !n.isRead && 'bg-brand-50/40 dark:bg-brand-500/5')}>
                  <span className={clsx('mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg', style.className)} title={style.label}>
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={clsx('text-sm', !n.isRead && 'font-medium')}>{n.message}</p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {style.label} · {formatRelative(n.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center">
                    {!n.isRead && (
                      <Button variant="ghost" size="sm" onClick={() => markRead.mutate(n.id)}>
                        Mark read
                      </Button>
                    )}
                    <IconButton label="Delete notification" onClick={() => remove.mutate(n.id)}>
                      <Trash2 className="size-4" />
                    </IconButton>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}

// ---------- Settings ----------

export function SettingsPage() {
  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" description="Your profile, password and preferences." />
      <div className="space-y-6">
        <PreferencesCard />
        <ProfileCard />
        <PasswordCard />
      </div>
    </div>
  )
}

function SettingsCard({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="card p-6">
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-1 mb-5 text-sm text-zinc-500 dark:text-zinc-400">{description}</p>
      {children}
    </section>
  )
}

function PreferencesCard() {
  const queryClient = useQueryClient()
  const { currencies } = useLookups()
  const settings = useQuery({ queryKey: ['/settings'], queryFn: () => api.get<Settings>('/settings') })
  const save = useMutation({
    mutationFn: (defaultCurrencyId: number | null) => api.put<Settings>('/settings', { defaultCurrencyId }),
    onSuccess: () => {
      queryClient.invalidateQueries()
      toast.success('Default currency saved')
    },
    onError: (err) => toast.error(errorMessage(err)),
  })

  return (
    <SettingsCard title="Preferences" description="Your default currency is pre-selected in forms and used on the dashboard.">
      <SelectField
        label="Default currency"
        className="max-w-xs"
        value={settings.data?.defaultCurrencyId ?? ''}
        disabled={settings.isPending || save.isPending}
        onChange={(e) => save.mutate(e.target.value ? Number(e.target.value) : null)}
      >
        <option value="">Not set</option>
        {currencies.map((c) => (
          <option key={c.id} value={c.id}>
            {c.code} — {c.name}
          </option>
        ))}
      </SelectField>
    </SettingsCard>
  )
}

function ProfileCard() {
  const { user, updateSession } = useAuth()
  const [values, setValues] = useState({ userName: user?.userName ?? '', email: user?.email ?? '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = useMutation({ mutationFn: () => api.put<AuthResponse>('/auth/me', values) })

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErrors({})
    try {
      updateSession(await save.mutateAsync())
      toast.success('Profile updated')
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors)
      toast.error(errorMessage(err))
    }
  }

  return (
    <SettingsCard title="Profile" description="How you sign in and how you appear in the app.">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Username" required minLength={3} value={values.userName} error={errors.userName} onChange={(e) => setValues({ ...values, userName: e.target.value })} />
          <TextField label="Email" type="email" required value={values.email} error={errors.email} onChange={(e) => setValues({ ...values, email: e.target.value })} />
        </div>
        <Button type="submit" loading={save.isPending}>
          Save profile
        </Button>
      </form>
    </SettingsCard>
  )
}

function PasswordCard() {
  const empty = { currentPassword: '', newPassword: '', confirm: '' }
  const [values, setValues] = useState(empty)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = useMutation({
    mutationFn: () => api.post('/auth/change-password', { currentPassword: values.currentPassword, newPassword: values.newPassword }),
  })

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (values.newPassword !== values.confirm) return setErrors({ confirm: "Passwords don't match." })
    setErrors({})
    try {
      await save.mutateAsync()
      setValues(empty)
      toast.success('Password changed')
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) {
        // Identity reports a wrong current password as a "password" error.
        const { password, ...rest } = err.fieldErrors
        setErrors(password ? { ...rest, currentPassword: password } : rest)
      } else toast.error(errorMessage(err))
    }
  }

  const bind = (name: keyof typeof empty) => ({
    value: values[name],
    error: errors[name],
    onChange: (e: ChangeEvent<HTMLInputElement>) => setValues({ ...values, [name]: e.target.value }),
  })

  return (
    <SettingsCard title="Password" description="Use at least 8 characters. A short phrase is easier to remember than symbols.">
      <form onSubmit={submit} className="space-y-4">
        <TextField label="Current password" type="password" autoComplete="current-password" required {...bind('currentPassword')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="New password" type="password" autoComplete="new-password" required minLength={8} {...bind('newPassword')} />
          <TextField label="Confirm new password" type="password" autoComplete="new-password" required {...bind('confirm')} />
        </div>
        <Button type="submit" loading={save.isPending}>
          Change password
        </Button>
      </form>
    </SettingsCard>
  )
}

export function NotFoundPage() {
  return (
    <EmptyState
      icon={<Info className="size-5" />}
      title="Page not found"
      description="The page you're looking for doesn't exist."
      action={
        <Link to="/" className="text-sm font-medium text-brand-600 hover:underline">
          Back to dashboard
        </Link>
      }
    />
  )
}
