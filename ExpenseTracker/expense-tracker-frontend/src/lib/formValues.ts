export type FormValue = string | boolean | number[]
export type FormValues = Record<string, FormValue>

// Helpers for turning form values (inputs always hold strings) into request bodies.
export const num = (v: FormValue | undefined) => (v === '' || v === undefined ? null : Number(v))
export const str = (v: FormValue | undefined) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null)
export const ids = (v: FormValue | undefined) => (Array.isArray(v) ? v : [])
