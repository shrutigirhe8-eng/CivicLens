import { useEffect, useRef, useState } from 'react'
import type { FormEvent, MouseEventHandler } from 'react'
import type { Profile, ProfileResult } from './profile'
import { profileInitials, validateProfileFields } from './identity-profile-fields'
import type { ProfileErrors, ProfileFields } from './identity-profile-fields'
import { trimOutside } from './identity-email'
import './profile-page.css'

type Props = {
  accountId: number
  active: boolean
  request: (accountId: number, changes?: Partial<ProfileFields>, signal?: AbortSignal) => Promise<ProfileResult>
  onDashboard: MouseEventHandler<HTMLAnchorElement>
}

export default function ProfilePage({ accountId, active, request, onDashboard }: Props) {
  const [saved, setSaved] = useState<Profile | null>(null)
  const [draft, setDraft] = useState<ProfileFields>({ fullName: '', phoneNumber: '' })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<ProfileErrors>({})
  const [loadError, setLoadError] = useState('')
  const [failure, setFailure] = useState('')
  const [success, setSuccess] = useState('')
  const [mayRetrySave, setMayRetrySave] = useState(false)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const form = useRef<HTMLFormElement>(null)
  const pending = useRef(false)

  useEffect(() => {
    if (!active || saved) return
    const controller = new AbortController()
    void request(accountId, undefined, controller.signal).then(result => {
      if (controller.signal.aborted || result.kind === 'ignored') return
      setLoading(false)
      if (result.kind === 'error') {
        setLoadError(result.message)
        return
      }
      setLoadError('')
      setSaved(result.profile)
      setDraft({ fullName: result.profile.fullName, phoneNumber: result.profile.phoneNumber })
    })
    return () => controller.abort()
  }, [accountId, active, request, loadAttempt, saved])

  function focusError(next: ProfileErrors) {
    const first = next.fullName ? 'fullName' : next.phoneNumber ? 'phoneNumber' : null
    if (first) form.current?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus()
  }

  async function save(event?: FormEvent) {
    event?.preventDefault()
    if (!saved || pending.current) return
    setFailure('')
    setSuccess('')
    setMayRetrySave(false)
    const normalized = { fullName: trimOutside(draft.fullName), phoneNumber: trimOutside(draft.phoneNumber) }
    const next = validateProfileFields(normalized)
    setErrors(next)
    if (Object.keys(next).length) {
      focusError(next)
      return
    }
    const changes: Partial<ProfileFields> = {}
    if (normalized.fullName !== saved.fullName) changes.fullName = normalized.fullName
    if (normalized.phoneNumber !== saved.phoneNumber) changes.phoneNumber = normalized.phoneNumber
    if (!Object.keys(changes).length) {
      setDraft(normalized)
      setSuccess('No profile changes to save.')
      return
    }

    pending.current = true
    setSaving(true)
    try {
      const result = await request(accountId, changes)
      if (result.kind === 'ok') {
        setSaved(result.profile)
        setDraft({ fullName: result.profile.fullName, phoneNumber: result.profile.phoneNumber })
        setSuccess(result.message)
      } else if (result.kind === 'error') {
        setErrors(result.errors)
        setFailure(Object.keys(result.errors).length ? '' : result.message)
        setMayRetrySave(result.retryable)
        focusError(result.errors)
      }
    } finally {
      pending.current = false
      setSaving(false)
    }
  }

  function cancel() {
    if (!saved || pending.current) return
    setDraft({ fullName: saved.fullName, phoneNumber: saved.phoneNumber })
    setErrors({})
    setFailure('')
    setSuccess('')
    setMayRetrySave(false)
  }

  return (
    <main className="civic-container citizen-profile">
      <h1 className="profile-page-heading">My Profile</h1>
      {loading && <p role="status">Loading profile…</p>}
      {loadError && <div><p role="alert">{loadError}</p><button type="button" onClick={() => {
        setLoadError('')
        setLoading(true)
        setLoadAttempt(value => value + 1)
      }}>Retry loading profile</button></div>}
      {saved && (
        <div className="profile-layout">
          <section className="profile-summary" aria-labelledby="profile-summary">
            <span className="profile-avatar profile-summary-avatar" aria-hidden="true">{profileInitials(saved.fullName)}</span>
            <div>
              <h2 id="profile-summary">{saved.fullName}</h2>
              <p>Citizen account</p>
            </div>
          </section>
          <section className="profile-panel" aria-labelledby="profile-edit">
            <h2 id="profile-edit">Personal information</h2>
            <form ref={form} onSubmit={save} noValidate aria-busy={saving}>
              <div className="profile-fields">
                <div className="field">
                  <label htmlFor="profile-name">Full name</label>
                  <input id="profile-name" name="fullName" autoComplete="name" value={draft.fullName}
                    readOnly={saving} required aria-invalid={Boolean(errors.fullName)}
                    aria-describedby={errors.fullName ? 'profile-name-error' : undefined}
                    onChange={event => setDraft({ ...draft, fullName: event.target.value })} />
                  {errors.fullName && <p className="error" id="profile-name-error" role="alert">{errors.fullName}</p>}
                </div>
                <div className="field">
                  <label htmlFor="profile-email">Email address</label>
                  <div className="profile-email">
                    <input id="profile-email" type="email" value={saved.email} readOnly aria-describedby="profile-email-note" />
                    <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M6 10h12v11H6zm2 0V7a4 4 0 0 1 8 0v3m-4 5v2" />
                    </svg>
                  </div>
                  <p className="profile-field-note" id="profile-email-note">Your registered email cannot be changed.</p>
                </div>
                <div className="field">
                  <label htmlFor="profile-phone">Mobile number</label>
                  <div className="profile-phone">
                    <span id="profile-country-code">+91</span>
                    <input id="profile-phone" name="phoneNumber" type="tel" autoComplete="tel-national" value={draft.phoneNumber}
                      readOnly={saving} required aria-invalid={Boolean(errors.phoneNumber)}
                      aria-describedby={errors.phoneNumber ? 'profile-country-code profile-phone-error' : 'profile-country-code'}
                      onChange={event => setDraft({ ...draft, phoneNumber: event.target.value })} />
                  </div>
                  {errors.phoneNumber && <p className="error" id="profile-phone-error" role="alert">{errors.phoneNumber}</p>}
                </div>
                <dl className="profile-membership">
                  <dt>Member since</dt>
                  <dd><time dateTime={saved.createdAt}>{new Date(saved.createdAt)
                    .toLocaleDateString(undefined, { year: 'numeric', month: 'long' })}</time></dd>
                </dl>
              </div>
              {failure && <p className="error" role="alert">{failure}</p>}
              {success && <p className="success" role="status">{success}</p>}
              <div className="profile-actions">
                <a className="profile-back" href="/dashboard" onClick={onDashboard}>Back to dashboard</a>
                <button type="button" className="profile-secondary" onClick={cancel} disabled={saving}>Cancel</button>
                <button type="submit" className="primary" disabled={saving}>{saving ? 'Saving…' : 'Save Changes'}</button>
                {mayRetrySave && <button type="button" className="profile-secondary" onClick={() => { void save() }}>Retry save</button>}
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  )
}
