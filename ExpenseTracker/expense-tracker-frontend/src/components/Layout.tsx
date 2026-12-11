import { useQuery } from '@tanstack/react-query'
import clsx from 'clsx'
import {
  Bell,
  CalendarClock,
  ChartPie,
  Coins,
  CreditCard,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PiggyBank,
  Receipt,
  Repeat,
  Settings,
  Sun,
  SunMoon,
  Tags,
  Target,
  TrendingUp,
  Users,
  X,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { api } from '../lib/api'
import { useTheme, type Theme } from '../lib/theme'
import type { Notification } from '../lib/types'
import { IconButton } from './ui'

interface NavItem {
  to: string
  label: string
  icon: ReactNode
}

const icon = 'size-4 shrink-0'

const sections: { title: string; items: NavItem[]; admin?: boolean }[] = [
  {
    title: 'Overview',
    items: [{ to: '/', label: 'Dashboard', icon: <LayoutDashboard className={icon} /> }],
  },
  {
    title: 'Money',
    items: [
      { to: '/expenses', label: 'Expenses', icon: <Receipt className={icon} /> },
      { to: '/income', label: 'Income', icon: <TrendingUp className={icon} /> },
      { to: '/budgets', label: 'Budgets', icon: <ChartPie className={icon} /> },
      { to: '/goals', label: 'Savings goals', icon: <Target className={icon} /> },
    ],
  },
  {
    title: 'Recurring',
    items: [
      { to: '/subscriptions', label: 'Subscriptions', icon: <CalendarClock className={icon} /> },
      { to: '/recurring', label: 'Recurring expenses', icon: <Repeat className={icon} /> },
    ],
  },
  {
    title: 'Organize',
    items: [
      { to: '/tags', label: 'Tags', icon: <Tags className={icon} /> },
      { to: '/payment-methods', label: 'Payment methods', icon: <CreditCard className={icon} /> },
    ],
  },
  {
    title: 'Admin',
    admin: true,
    items: [
      { to: '/admin/users', label: 'Users', icon: <Users className={icon} /> },
      { to: '/admin/categories', label: 'Categories', icon: <FolderTree className={icon} /> },
      { to: '/admin/currencies', label: 'Currencies', icon: <Coins className={icon} /> },
    ],
  },
]

export function Layout() {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="min-h-dvh lg:pl-64">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>

      {/* Sidebar: fixed on desktop, slide-over on mobile */}
      <div
        className={clsx('fixed inset-0 z-30 bg-zinc-950/40 lg:hidden', menuOpen ? 'block' : 'hidden')}
        onClick={() => setMenuOpen(false)}
        aria-hidden
      />
      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-zinc-200 bg-white transition-transform dark:border-zinc-800 dark:bg-zinc-900',
          menuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        )}
        aria-label="Main navigation"
        // Close the mobile menu when any link inside it is followed.
        onClick={(e) => (e.target as HTMLElement).closest('a') && setMenuOpen(false)}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Link to="/" className="flex items-center gap-2.5 font-semibold">
            <span className="flex size-8 items-center justify-center rounded-lg bg-brand-600 text-white">
              <PiggyBank className="size-5" />
            </span>
            Expense Tracker
          </Link>
          <IconButton label="Close menu" className="lg:hidden" onClick={() => setMenuOpen(false)}>
            <X className="size-4" />
          </IconButton>
        </div>
        <Nav />
        <UserCard />
      </aside>

      <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-zinc-200 bg-zinc-50/80 px-4 backdrop-blur sm:px-6 lg:px-8 dark:border-zinc-800 dark:bg-zinc-950/80">
        <IconButton label="Open menu" className="lg:hidden" onClick={() => setMenuOpen(true)}>
          <Menu className="size-5" />
        </IconButton>
        <div className="flex-1" />
        <ThemeToggle />
        <NotificationBell />
      </header>

      <main id="main" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <Outlet />
      </main>
    </div>
  )
}

function Nav() {
  const { isAdmin } = useAuth()
  return (
    <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-2">
      {sections
        .filter((s) => !s.admin || isAdmin)
        .map((section) => (
          <div key={section.title}>
            <p className="mb-1.5 px-3 text-xs font-medium tracking-wide text-zinc-400 uppercase">{section.title}</p>
            <ul className="space-y-0.5">
              {section.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      clsx(
                        'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-500'
                          : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100',
                      )
                    }
                  >
                    {item.icon}
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
    </nav>
  )
}

function UserCard() {
  const { user, logout } = useAuth()
  if (!user) return null
  return (
    <div className="border-t border-zinc-200 p-3 dark:border-zinc-800">
      <div className="flex items-center gap-3 rounded-lg px-2 py-2">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-sm font-semibold text-zinc-700 uppercase dark:bg-zinc-800 dark:text-zinc-200">
          {user.userName.slice(0, 2)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{user.userName}</p>
          <p className="truncate text-xs text-zinc-500">{user.email}</p>
        </div>
      </div>
      <div className="mt-1 grid grid-cols-2 gap-1">
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            clsx(
              'flex items-center justify-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium',
              isActive ? 'bg-zinc-100 dark:bg-zinc-800' : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800',
            )
          }
        >
          <Settings className="size-3.5" /> Settings
        </NavLink>
        <button
          type="button"
          onClick={logout}
          className="flex items-center justify-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
        >
          <LogOut className="size-3.5" /> Sign out
        </button>
      </div>
    </div>
  )
}

const themeOrder: Theme[] = ['light', 'dark', 'system']

function ThemeToggle() {
  const [theme, setTheme] = useTheme()
  const next = themeOrder[(themeOrder.indexOf(theme) + 1) % themeOrder.length]
  const Icon = theme === 'light' ? Sun : theme === 'dark' ? Moon : SunMoon
  return (
    <IconButton label={`Theme: ${theme}. Switch to ${next}`} onClick={() => setTheme(next)}>
      <Icon className="size-4" />
    </IconButton>
  )
}

function NotificationBell() {
  const { data } = useQuery({
    queryKey: ['/notifications', 'unread'],
    queryFn: () => api.get<Notification[]>('/notifications?unreadOnly=true'),
    refetchInterval: 60_000,
  })
  const count = data?.length ?? 0
  return (
    <Link
      to="/notifications"
      aria-label={count ? `Notifications, ${count} unread` : 'Notifications'}
      className="relative inline-flex size-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
    >
      <Bell className="size-4" />
      {count > 0 && (
        <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold text-white">
          {count > 9 ? '9+' : count}
        </span>
      )}
    </Link>
  )
}
