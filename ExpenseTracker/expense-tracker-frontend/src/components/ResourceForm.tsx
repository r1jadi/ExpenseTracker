import clsx from 'clsx'
import { useState, type FormEvent } from 'react'
import { ApiError } from '../lib/api'
import { Button, Field, Modal } from './ui'

import type { FormValue, FormValues } from '../lib/formValues'

export type { FormValue, FormValues }

export interface FieldDef {
  name: string
  label: string
  type: 'text' | 'number' | 'date' | 'select' | 'checkbox' | 'color' | 'tags' | 'textarea'
  options?: { value: string | number; label: string }[]
  required?: boolean
  placeholder?: string
  hint?: string
  step?: string
  min?: string
  /** Take the full width of the two-column form grid. */
  full?: boolean
}

interface ResourceFormProps {
  open: boolean
  title: string
  fields: FieldDef[]
  initialValues: FormValues
  submitLabel?: string
  onSubmit: (values: FormValues) => Promise<unknown>
  onClose: () => void
}

/** A modal form built from field definitions. Shows the API's validation errors next to each field. */
export function ResourceForm(props: ResourceFormProps) {
  // Remount the inner form whenever it opens so it starts from fresh values.
  return (
    <Modal open={props.open} onClose={props.onClose} title={props.title}>
      {props.open && <FormBody {...props} />}
    </Modal>
  )
}

function FormBody({ fields, initialValues, submitLabel = 'Save', onSubmit, onClose }: ResourceFormProps) {
  const [values, setValues] = useState<FormValues>(initialValues)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const set = (name: string, value: FormValue) => {
    setValues((v) => ({ ...v, [name]: value }))
    setErrors((e) => ({ ...e, [name]: '' }))
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setFormError(null)
    try {
      await onSubmit(values)
      onClose()
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) {
        const known = new Set(fields.map((f) => f.name))
        setErrors(err.fieldErrors)
        const unmatched = Object.entries(err.fieldErrors).filter(([k]) => !known.has(k))
        if (unmatched.length) setFormError(unmatched[0][1])
      } else {
        setFormError(err instanceof Error ? err.message : 'Something went wrong.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate={false}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {fields.map((field) => (
          <FieldInput
            key={field.name}
            field={field}
            value={values[field.name]}
            error={errors[field.name]}
            onChange={(v) => set(field.name, v)}
          />
        ))}
      </div>
      {formError && (
        <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-400" role="alert">
          {formError}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={submitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}

function FieldInput({
  field,
  value,
  error,
  onChange,
}: {
  field: FieldDef
  value: FormValue | undefined
  error?: string
  onChange: (v: FormValue) => void
}) {
  const span = clsx(field.full || field.type === 'tags' || field.type === 'textarea' ? 'sm:col-span-2' : '')

  if (field.type === 'checkbox') {
    return (
      <label className={clsx('flex items-center gap-2.5 self-end pb-2 text-sm', span)}>
        <input
          type="checkbox"
          className="size-4 rounded border-zinc-300 accent-brand-600"
          checked={value === true}
          onChange={(e) => onChange(e.target.checked)}
        />
        {field.label}
      </label>
    )
  }

  if (field.type === 'tags') {
    const selected = Array.isArray(value) ? value : []
    return (
      <fieldset className={span}>
        <legend className="mb-1.5 text-sm font-medium text-zinc-700 dark:text-zinc-300">{field.label}</legend>
        {field.options?.length ? (
          <div className="flex flex-wrap gap-2">
            {field.options.map((opt) => {
              const id = Number(opt.value)
              const on = selected.includes(id)
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onChange(on ? selected.filter((x) => x !== id) : [...selected, id])}
                  className={clsx(
                    'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                    on
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : 'border-zinc-300 text-zinc-600 hover:border-zinc-400 dark:border-zinc-700 dark:text-zinc-300',
                  )}
                >
                  #{opt.label}
                </button>
              )
            })}
          </div>
        ) : (
          <p className="text-xs text-zinc-500">{field.hint ?? 'No options yet.'}</p>
        )}
        {error && <p className="mt-1.5 text-xs text-rose-600">{error}</p>}
      </fieldset>
    )
  }

  return (
    <Field label={field.label + (field.required ? '' : ' (optional)')} error={error} hint={field.hint} className={span}>
      {(id, describedBy) => {
        const common = {
          id,
          'aria-invalid': !!error,
          'aria-describedby': describedBy,
          required: field.required,
          className: 'input',
        }
        if (field.type === 'select') {
          return (
            <select {...common} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)}>
              {!field.required && <option value="">None</option>}
              {field.required && value === '' && (
                <option value="" disabled>
                  Choose…
                </option>
              )}
              {field.options?.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          )
        }
        if (field.type === 'textarea') {
          return (
            <textarea {...common} rows={3} placeholder={field.placeholder} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
          )
        }
        if (field.type === 'color') {
          return (
            <div className="flex gap-2">
              <input type="color" aria-label={field.label} className="h-9 w-12 cursor-pointer rounded-lg border border-zinc-300 bg-white p-1 dark:border-zinc-700 dark:bg-zinc-900" value={String(value || '#64748b')} onChange={(e) => onChange(e.target.value)} />
              <input {...common} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
            </div>
          )
        }
        return (
          <input
            {...common}
            type={field.type}
            inputMode={field.type === 'number' ? 'decimal' : undefined}
            step={field.step ?? (field.type === 'number' ? '0.01' : undefined)}
            min={field.min ?? (field.type === 'number' ? '0' : undefined)}
            placeholder={field.placeholder}
            value={String(value ?? '')}
            onChange={(e) => onChange(e.target.value)}
          />
        )
      }}
    </Field>
  )
}
