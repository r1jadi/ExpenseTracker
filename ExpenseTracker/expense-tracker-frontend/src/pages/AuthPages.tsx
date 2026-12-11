import { ChartPie, PiggyBank, Repeat, Target } from 'lucide-react'
import { useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { Button, TextField } from '../components/ui'
import { ApiError } from '../lib/api'

function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-brand-700 via-emerald-700 to-teal-800 p-12 text-white lg:flex lg:flex-col">
        <div className="flex items-center gap-2.5 text-lg font-semibold">
          <span className="flex size-9 items-center justify-center rounded-lg bg-white/15">
            <PiggyBank className="size-5" />
          </span>
          Expense Tracker
        </div>
        <div className="my-auto max-w-md">
          <h2 className="text-4xl leading-tight font-semibold tracking-tight">Know where your money goes.</h2>
          <p className="mt-4 text-emerald-50/80">
            Log expenses and income, set budgets that warn you before you overspend, and watch your savings goals grow.
          </p>
          <ul className="mt-10 space-y-4 text-sm">
            {[
              [<ChartPie key="a" className="size-4" />, 'Monthly budgets with alerts at 80% and 100%'],
              [<Repeat key="b" className="size-4" />, 'Recurring expenses that log themselves'],
              [<Target key="c" className="size-4" />, 'Savings goals with progress tracking'],
            ].map(([ic, text]) => (
              <li key={text as string} className="flex items-center gap-3">
                <span className="flex size-8 items-center justify-center rounded-lg bg-white/10">{ic}</span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <div className="pointer-events-none absolute -right-24 -bottom-24 size-96 rounded-full bg-white/5" aria-hidden />
      </div>

      <div className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 font-semibold lg:hidden">
            <span className="flex size-8 items-center justify-center rounded-lg bg-brand-600 text-white">
              <PiggyBank className="size-5" />
            </span>
            Expense Tracker
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-6 text-center text-sm text-zinc-500 dark:text-zinc-400">{footer}</p>
        </div>
      </div>
    </div>
  )
}

function useAuthForm<T extends Record<string, string>>(initial: T) {
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const bind = (name: keyof T & string) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      setValues((v) => ({ ...v, [name]: e.target.value }))
      setErrors((er) => ({ ...er, [name]: '' }))
    },
  })

  async function run(action: () => Promise<void>) {
    setSubmitting(true)
    setFormError(null)
    try {
      await action()
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) {
        setErrors(err.fieldErrors)
        if (err.fieldErrors['']) setFormError(err.fieldErrors[''])
      } else {
        setFormError(err instanceof Error ? err.message : 'Something went wrong.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return { values, bind, run, submitting, formError }
}

function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-400" role="alert">
      {message}
    </p>
  )
}

export function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'
  const form = useAuthForm({ email: '', password: '' })

  if (user) return <Navigate to={from} replace />

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    form.run(async () => {
      await login(form.values.email, form.values.password)
      navigate(from, { replace: true })
    })
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your account."
      footer={
        <>
          New here?{' '}
          <Link to="/register" className="font-medium text-brand-600 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <TextField label="Email" type="email" autoComplete="email" required autoFocus {...form.bind('email')} />
        <TextField label="Password" type="password" autoComplete="current-password" required {...form.bind('password')} />
        <FormError message={form.formError} />
        <Button type="submit" className="w-full" loading={form.submitting}>
          Sign in
        </Button>
      </form>
    </AuthLayout>
  )
}

export function RegisterPage() {
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const form = useAuthForm({ userName: '', email: '', password: '' })

  if (user) return <Navigate to="/" replace />

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    form.run(async () => {
      await register(form.values.userName, form.values.email, form.values.password)
      navigate('/', { replace: true })
    })
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="It takes less than a minute."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-brand-600 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <TextField
          label="Username"
          autoComplete="username"
          required
          minLength={3}
          maxLength={40}
          pattern="[a-zA-Z0-9._\-]+"
          hint="Letters, numbers, dots, dashes and underscores."
          autoFocus
          {...form.bind('userName')}
        />
        <TextField label="Email" type="email" autoComplete="email" required {...form.bind('email')} />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          hint="At least 8 characters."
          {...form.bind('password')}
        />
        <FormError message={form.formError} />
        <Button type="submit" className="w-full" loading={form.submitting}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  )
}
