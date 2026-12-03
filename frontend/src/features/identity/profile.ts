import { getProfile, patchProfile } from '../../services/api'
import { readCitizen } from './login'
import type { Citizen } from './login'
import type { ProfileErrors, ProfileFields } from './identity-profile-fields'

export type Profile = Citizen & { phoneNumber: string; createdAt: string }
export type ProfileResult =
  | { kind: 'ok'; profile: Profile; message: string }
  | { kind: 'ignored' }
  | { kind: 'error'; status: number; message: string; errors: ProfileErrors; retryable: boolean }

export async function requestProfile(token: string, changes?: Partial<ProfileFields>, signal?: AbortSignal): Promise<ProfileResult> {
  try {
    const response = changes ? await patchProfile(token, changes) : await getProfile(token, signal)
    if (signal?.aborted) return { kind: 'ignored' }
    const body = await response.json().catch(() => null)
    const data = body?.data
    const message = typeof body?.message === 'string' ? body.message : 'An unexpected error occurred'
    const citizen = readCitizen(data)
    if (response.ok && body?.success === true && citizen
      && typeof data.phoneNumber === 'string' && typeof data.createdAt === 'string'
      && Number.isFinite(Date.parse(data.createdAt))) {
      return { kind: 'ok', profile: { ...citizen, phoneNumber: data.phoneNumber, createdAt: data.createdAt }, message }
    }
    const errors: ProfileErrors = {}
    if (response.status === 400) {
      if (typeof body?.errors?.fullName === 'string') errors.fullName = body.errors.fullName
      if (typeof body?.errors?.phoneNumber === 'string') errors.phoneNumber = body.errors.phoneNumber
    }
    if (response.status === 409) errors.phoneNumber = message
    return { kind: 'error', status: response.status, errors,
      message: typeof body?.errors?.request === 'string' ? body.errors.request : message,
      retryable: response.status >= 500 || response.ok }
  } catch {
    return signal?.aborted ? { kind: 'ignored' } :
      { kind: 'error', status: 0, errors: {}, message: 'Unable to reach CivicLens. Please try again.', retryable: true }
  }
}
