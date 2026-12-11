import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api'
import type { Category, Currency, PaymentMethod, Settings, Tag } from './types'

/** Reference data used by many forms. Cached for a few minutes. */
export function useLookups() {
  const opts = { staleTime: 5 * 60_000 }
  const categories = useQuery({ queryKey: ['/categories'], queryFn: () => api.get<Category[]>('/categories'), ...opts })
  const currencies = useQuery({ queryKey: ['/currencies'], queryFn: () => api.get<Currency[]>('/currencies'), ...opts })
  const paymentMethods = useQuery({ queryKey: ['/payment-methods'], queryFn: () => api.get<PaymentMethod[]>('/payment-methods'), ...opts })
  const tags = useQuery({ queryKey: ['/tags'], queryFn: () => api.get<Tag[]>('/tags'), ...opts })
  const settings = useQuery({ queryKey: ['/settings'], queryFn: () => api.get<Settings>('/settings'), ...opts })

  return {
    categories: categories.data ?? [],
    currencies: currencies.data ?? [],
    paymentMethods: paymentMethods.data ?? [],
    tags: tags.data ?? [],
    defaultCurrencyId: settings.data?.defaultCurrencyId ?? currencies.data?.[0]?.id ?? null,
  }
}

/** List + create/update/delete for one API collection, e.g. useResource<Income>('/incomes'). */
export function useResource<T extends { id: number }>(path: string, query = '') {
  const queryClient = useQueryClient()
  const list = useQuery({
    queryKey: [path, query],
    queryFn: () => api.get<T[]>(path + query),
    placeholderData: (previous) => previous, // keep showing old rows while a new filter loads
  })

  // Saving one thing can change others (budgets' "spent", the dashboard, notifications), so refresh everything.
  const invalidate = () => queryClient.invalidateQueries()

  const save = useMutation({
    mutationFn: ({ id, body }: { id?: number; body: unknown }) => (id ? api.put<T>(`${path}/${id}`, body) : api.post<T>(path, body)),
    onSuccess: invalidate,
  })

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`${path}/${id}`),
    onSuccess: invalidate,
  })

  return { list, save, remove }
}
