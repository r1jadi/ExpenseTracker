// Shapes returned by the API. Keep in sync with ExpenseTracker.API/Contracts.

export type BudgetPeriod = 'Weekly' | 'Monthly' | 'Yearly'
export type RecurrenceInterval = 'Daily' | 'Weekly' | 'Monthly' | 'Yearly'
export type PaymentMethodType = 'Cash' | 'Card' | 'BankTransfer' | 'Other'
export type NotificationType = 'Info' | 'Reminder' | 'BudgetWarning' | 'BudgetExceeded'

export interface User {
  id: string
  userName: string
  email: string
  roles: string[]
}

export interface AuthResponse {
  token: string
  expiresAt: string
  user: User
}

export interface Category {
  id: number
  name: string
  description: string | null
  color: string
}

export interface Currency {
  id: number
  code: string
  name: string
  symbol: string
}

export interface TagRef {
  id: number
  name: string
}

export interface Expense {
  id: number
  amount: number
  date: string
  description: string | null
  categoryId: number
  categoryName: string
  categoryColor: string
  currencyId: number
  currencyCode: string
  currencySymbol: string
  paymentMethodId: number | null
  paymentMethodName: string | null
  recurringExpenseId: number | null
  tags: TagRef[]
  createdAt: string
}

export interface Income {
  id: number
  amount: number
  date: string
  source: string
  description: string | null
  currencyId: number
  currencyCode: string
  currencySymbol: string
  createdAt: string
}

export interface Budget {
  id: number
  categoryId: number
  categoryName: string
  categoryColor: string
  currencyId: number
  currencyCode: string
  currencySymbol: string
  limit: number
  period: BudgetPeriod
  spent: number
}

export interface Goal {
  id: number
  name: string
  currencyId: number
  currencyCode: string
  currencySymbol: string
  targetAmount: number
  savedAmount: number
  dueDate: string | null
}

export interface Subscription {
  id: number
  serviceName: string
  currencyId: number
  currencyCode: string
  currencySymbol: string
  cost: number
  billingCycle: RecurrenceInterval
  nextRenewalDate: string
  isActive: boolean
}

export interface RecurringExpense {
  id: number
  description: string
  categoryId: number
  categoryName: string
  currencyId: number
  currencyCode: string
  currencySymbol: string
  amount: number
  interval: RecurrenceInterval
  nextDueDate: string
  isActive: boolean
}

export interface PaymentMethod {
  id: number
  name: string
  type: PaymentMethodType
  details: string | null
}

export interface Tag {
  id: number
  name: string
  expenseCount: number
}

export interface Notification {
  id: number
  message: string
  type: NotificationType
  isRead: boolean
  createdAt: string
}

export interface Settings {
  defaultCurrencyId: number | null
}

export interface AdminUser {
  id: string
  userName: string
  email: string
  roles: string[]
  isLockedOut: boolean
}

export interface Dashboard {
  currency: Currency
  availableCurrencies: Currency[]
  month: string
  totalIncome: number
  totalExpenses: number
  previousMonthExpenses: number
  byCategory: { categoryId: number; name: string; color: string; total: number }[]
  trend: { month: string; income: number; expenses: number }[]
  recent: {
    kind: 'expense' | 'income'
    id: number
    date: string
    title: string
    subtitle: string | null
    amount: number
    color: string | null
  }[]
  upcoming: {
    kind: 'subscription' | 'recurring'
    id: number
    name: string
    date: string
    amount: number
    currencySymbol: string
  }[]
}
