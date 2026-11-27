import { postJson } from '../../services/api'
import { emailError, trimOutside } from './identity-email'

export const initialFields = { fullName: '', email: '', phoneNumber: '', password: '', confirmPassword: '' }
export type Fields = typeof initialFields
export type Field = keyof Fields
export type Errors = Partial<Record<Field, string>>

const length = (value: string) => [...value].length

export function validate(fields: Fields): Errors {
  const errors: Errors = {}
  const name = trimOutside(fields.fullName)
  const phone = trimOutside(fields.phoneNumber)
  if (!name) errors.fullName = 'Full name is required'
  else if (length(name) < 2 || length(name) > 100 || /\p{Cc}/u.test(name)) {
    errors.fullName = 'Full name must contain 2 to 100 characters and no control characters'
  }
  const invalidEmail = emailError(fields.email)
  if (invalidEmail) errors.email = invalidEmail
  if (!phone) errors.phoneNumber = 'Mobile number is required'
  else if (!/^[6-9][0-9]{9}$/.test(phone)) errors.phoneNumber = 'Invalid mobile number'
  if (!fields.password) errors.password = 'Password is required'
  else if (length(fields.password) < 8) errors.password = 'Password must contain at least 8 characters'
  else if (length(fields.password) > 128) errors.password = 'Password must contain at most 128 characters'
  else if (/\p{Z}/u.test(fields.password)) errors.password = 'Password must not contain spaces'
  if (!fields.confirmPassword) errors.confirmPassword = 'Confirm password is required'
  else if (fields.confirmPassword !== fields.password) errors.confirmPassword = 'Passwords must match'
  return errors
}

type Result = { success: true; message: string } | { success: false; errors: Errors; message: string }
const unexpected = 'An unexpected error occurred'
const apiFields = ['fullName', 'email', 'phoneNumber', 'password'] as const

export async function register(fields: Fields): Promise<Result> {
  const { fullName, email, phoneNumber, password } = fields
  let response: Response
  try {
    response = await postJson('/api/v1/auth/register', { fullName, email, phoneNumber, password })
  } catch {
    return { success: false, errors: {}, message: 'Unable to reach CivicLens. Please try again.' }
  }
  const body = await response.json().catch(() => null)
  const message = typeof body?.message === 'string' ? body.message : unexpected
  if (response.status === 201 && body?.success === true) return { success: true, message }

  const errors: Errors = {}
  if (response.status === 400) {
    for (const field of apiFields) {
      const error = body?.errors?.[field]
      if (typeof error === 'string') errors[field] = error
    }
    if (typeof body?.errors?.request === 'string') {
      return { success: false, errors, message: body.errors.request }
    }
  }
  if (response.status === 409) {
    if (message === 'An account with this email already exists') errors.email = message
    if (message === 'An account with this mobile number already exists') errors.phoneNumber = message
  }
  return { success: false, errors, message: Object.keys(errors).length ? '' : message }
}
