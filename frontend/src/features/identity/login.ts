import { postJson } from '../../services/api'
import { emailError } from './identity-email'

export type Citizen = { id: number; fullName: string; email: string; role: 'CITIZEN' }
export type LoginFields = { email: string; password: string }
export type LoginErrors = Partial<Record<keyof LoginFields, string>>
type LoginResult =
  | { success: true; token: string; citizen: Citizen }
  | { success: false; errors: LoginErrors; message: string; retryAfter?: number }

export function validateLogin(fields: LoginFields): LoginErrors {
  const errors: LoginErrors = {}
  const invalidEmail = emailError(fields.email)
  if (invalidEmail) errors.email = invalidEmail
  if (!fields.password) errors.password = 'Password is required'
  else if ([...fields.password].length > 128) errors.password = 'Password must contain at most 128 characters'
  return errors
}

export function readCitizen(data: unknown): Citizen | null {
  if (!data || typeof data !== 'object') return null
  const { id, fullName, email, role } = data as Partial<Citizen>
  if (typeof id !== 'number' || typeof fullName !== 'string' || typeof email !== 'string' || role !== 'CITIZEN') return null
  return { id, fullName, email, role }
}

export async function login(fields: LoginFields): Promise<LoginResult> {
  let response: Response
  try {
    response = await postJson('/api/v1/auth/login', fields, 'error')
  } catch {
    return { success: false, errors: {}, message: 'Unable to reach CivicLens. Please try again.' }
  }
  const body = await response.json().catch(() => null)
  if (response.status === 200 && body?.success === true && body.data?.tokenType === 'Bearer') {
    const citizen = readCitizen(body.data)
    const token = body.data.accessToken
    if (citizen && typeof token === 'string' && token) return { success: true, token, citizen }
  }

  const errors: LoginErrors = {}
  const responseMessage = typeof body?.message === 'string' && response.status !== 200
    ? body.message : 'An unexpected error occurred'
  let message = responseMessage
  if (response.status === 400) {
    for (const field of ['email', 'password'] as const) {
      if (typeof body?.errors?.[field] === 'string') errors[field] = body.errors[field]
    }
    if (typeof body?.errors?.request === 'string') message = body.errors.request
    else if (Object.keys(errors).length) message = ''
  }
  const retry = Number(response.headers.get('Retry-After'))
  return { success: false, errors, message, retryAfter: response.status === 429 && retry > 0 ? retry : undefined }
}
