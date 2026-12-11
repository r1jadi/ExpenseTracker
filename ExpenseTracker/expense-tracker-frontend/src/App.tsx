import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createBrowserRouter, Outlet, RouterProvider } from 'react-router'
import { Toaster } from 'sonner'
import { AuthProvider, RequireAdmin, RequireAuth } from './auth/AuthContext'
import { Layout } from './components/Layout'
import { ApiError } from './lib/api'
import { NotFoundPage, NotificationsPage, SettingsPage } from './pages/AccountPages'
import { CategoriesPage, CurrenciesPage, UsersPage } from './pages/admin/AdminPages'
import { LoginPage, RegisterPage } from './pages/AuthPages'
import { ExpensesPage, IncomePage } from './pages/MoneyPages'
import { PaymentMethodsPage, TagsPage } from './pages/OrganizePages'
import { BudgetsPage, GoalsPage } from './pages/PlanningPages'
import { RecurringExpensesPage, SubscriptionsPage } from './pages/RecurringPages'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Don't retry client errors (401/403/404/validation); do retry network blips.
      retry: (count, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 2,
    },
  },
})

/** Providers that need to live inside the router (AuthProvider uses navigation helpers). */
function Root() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  )
}

const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      {
        element: (
          <RequireAuth>
            <Layout />
          </RequireAuth>
        ),
        children: [
          // The dashboard pulls in the charting library, so it's loaded on demand.
          { index: true, lazy: () => import('./pages/DashboardPage').then((m) => ({ Component: m.DashboardPage })) },
          { path: 'expenses', element: <ExpensesPage /> },
          { path: 'income', element: <IncomePage /> },
          { path: 'budgets', element: <BudgetsPage /> },
          { path: 'goals', element: <GoalsPage /> },
          { path: 'subscriptions', element: <SubscriptionsPage /> },
          { path: 'recurring', element: <RecurringExpensesPage /> },
          { path: 'tags', element: <TagsPage /> },
          { path: 'payment-methods', element: <PaymentMethodsPage /> },
          { path: 'notifications', element: <NotificationsPage /> },
          { path: 'settings', element: <SettingsPage /> },
          {
            path: 'admin',
            element: (
              <RequireAdmin>
                <Outlet />
              </RequireAdmin>
            ),
            children: [
              { path: 'users', element: <UsersPage /> },
              { path: 'categories', element: <CategoriesPage /> },
              { path: 'currencies', element: <CurrenciesPage /> },
            ],
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster richColors position="top-right" closeButton />
    </QueryClientProvider>
  )
}
