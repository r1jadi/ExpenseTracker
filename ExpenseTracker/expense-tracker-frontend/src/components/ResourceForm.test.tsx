import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api'
import { ResourceForm, type FieldDef } from './ResourceForm'

// jsdom doesn't implement <dialog>.showModal yet.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true
}
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false
}

const fields: FieldDef[] = [
  { name: 'name', label: 'Name', type: 'text', required: true },
  { name: 'amount', label: 'Amount', type: 'number', required: true },
]

describe('ResourceForm', () => {
  it('submits the entered values', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const onClose = vi.fn()
    render(<ResourceForm open title="Add thing" fields={fields} initialValues={{ name: '', amount: '' }} onSubmit={onSubmit} onClose={onClose} />)

    await userEvent.type(screen.getByLabelText('Name'), 'Coffee')
    await userEvent.type(screen.getByLabelText('Amount'), '3.5')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(onSubmit).toHaveBeenCalledWith({ name: 'Coffee', amount: '3.5' })
    expect(onClose).toHaveBeenCalled()
  })

  it('shows validation errors from the API next to the matching field', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new ApiError(400, 'Invalid', { amount: 'Amount must be positive.' }))
    render(<ResourceForm open title="Add thing" fields={fields} initialValues={{ name: 'x', amount: '1' }} onSubmit={onSubmit} onClose={() => {}} />)

    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Amount must be positive.')).toBeInTheDocument()
    expect(screen.getByLabelText('Amount')).toHaveAttribute('aria-invalid', 'true')
  })
})
