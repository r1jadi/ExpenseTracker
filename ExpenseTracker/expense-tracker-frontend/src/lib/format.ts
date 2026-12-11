const moneyFormatters = new Map<string, Intl.NumberFormat>()

/** Formats an amount in the given ISO currency, e.g. formatMoney(12.5, 'EUR') → "€12.50". */
export function formatMoney(amount: number, currencyCode: string, opts: { compact?: boolean } = {}) {
  const key = currencyCode + (opts.compact ? ':c' : '')
  let formatter = moneyFormatters.get(key)
  if (!formatter) {
    try {
      formatter = new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency: currencyCode,
        notation: opts.compact ? 'compact' : 'standard',
        maximumFractionDigits: opts.compact ? 1 : 2,
      })
    } catch {
      // Unknown currency code: fall back to a plain number with the code.
      formatter = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      const plain = formatter
      return `${plain.format(amount)} ${currencyCode}`
    }
    moneyFormatters.set(key, formatter)
  }
  return formatter.format(amount)
}

/** Parses an API date ("2026-12-09") as a local date (not UTC midnight, which can shift the day). */
export function parseDate(value: string) {
  const [y, m, d] = value.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function formatDate(value: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  return parseDate(value).toLocaleDateString(undefined, opts)
}

export function formatMonth(value: string) {
  return parseDate(value + '-01').toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
}

export function formatRelative(isoDateTime: string) {
  const seconds = (Date.now() - new Date(isoDateTime).getTime()) / 1000
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  if (seconds < 60) return 'just now'
  if (seconds < 3600) return rtf.format(-Math.round(seconds / 60), 'minute')
  if (seconds < 86400) return rtf.format(-Math.round(seconds / 3600), 'hour')
  if (seconds < 86400 * 30) return rtf.format(-Math.round(seconds / 86400), 'day')
  return new Date(isoDateTime).toLocaleDateString()
}

/** Today's date as yyyy-MM-dd in the user's time zone. */
export function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function currentMonth() {
  return today().slice(0, 7)
}

export function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** Adds spaces to enum values: "BankTransfer" → "Bank transfer". */
export function humanize(value: string) {
  const spaced = value.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

/** Roughly what a recurring cost works out to per month. */
export function monthlyEquivalent(amount: number, interval: string) {
  switch (interval) {
    case 'Daily':
      return (amount * 365) / 12
    case 'Weekly':
      return (amount * 52) / 12
    case 'Yearly':
      return amount / 12
    default:
      return amount
  }
}
