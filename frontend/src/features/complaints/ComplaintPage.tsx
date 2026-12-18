import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import EvidencePicker from './EvidencePicker'
import IssueLocation from './issue-location'
import type { Coordinates } from './issue-location'
import illustration from '../../../../docs/images/dashboard.png'
import { categories, emptyComplaint, normalizedText, textFields, validateComplaint } from './complaint-fields'
import type { ComplaintErrors, ComplaintFields } from './complaint-fields'
import './complaint-page.css'

const fieldOrder = ['title', 'category', 'description', 'address', 'city'] as const

type ComplaintSubmissionPayload = ComplaintFields & Partial<Coordinates> & {
  duplicateOverrideAcknowledged?: boolean
  distinctIssueReason?: string | null
}
type Submission = { key: string; payload: ComplaintSubmissionPayload; images: File[] }
type Receipt = { referenceNumber: string; status: 'SUBMITTED' }
type SubmissionResult = {
  status: number
  body: { success?: boolean; code?: string; data?: Partial<Receipt & Pick<ComplaintFields, 'address' | 'city' | 'pinCode'>>; errors?: Record<string, string>; message?: string } | null
}
type Props = {
  submit: (payload: object, key: string | null, isCurrent: () => boolean) => Promise<SubmissionResult | null>
  onDashboard: () => void
}

export default function ComplaintPage({ submit, onDashboard }: Props) {
  const [fields, setFields] = useState(emptyComplaint)
  const [images, setImages] = useState<File[]>([])
  const [checkingPhotos, setCheckingPhotos] = useState(false)
  const [location, setLocation] = useState<Coordinates | null>(null)
  const [imageError, setImageError] = useState('')
  const [locationError, setLocationError] = useState('')
  const [lookupMessage, setLookupMessage] = useState('')
  const [lookupPending, setLookupPending] = useState(false)
  const lookupTimer = useRef<number | undefined>(undefined)
  const locationRevision = useRef(0)
  const [errors, setErrors] = useState<ComplaintErrors>({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [uncertain, setUncertain] = useState<Submission>()
  const [receipt, setReceipt] = useState<Receipt>()
  const [duplicateAttempt, setDuplicateAttempt] = useState<Submission>()
  const [duplicateReason, setDuplicateReason] = useState('')
  const active = useRef(false)
  const pending = useRef(false)
  const form = useRef<HTMLFormElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const confirmation = useRef<HTMLDialogElement>(null)
  const [confirmAction, setConfirmAction] = useState<'discard' | 'modified'>('discard')
  function resetForAnotherComplaint() {
    window.clearTimeout(lookupTimer.current)
    locationRevision.current++
    pending.current = false
    setBusy(false)
    setUncertain(undefined)
    setFields({ ...emptyComplaint })
    setImages([])
    setCheckingPhotos(false)
    setLocation(null)
    setImageError('')
    setLocationError('')
    setLookupMessage('')
    setLookupPending(false)
    setErrors({})
    setMessage('')
    setReceipt(undefined)
    setDuplicateAttempt(undefined)
    setDuplicateReason('')
  }
  const invalidateLocation = useCallback(() => {
    locationRevision.current++
    window.clearTimeout(lookupTimer.current)
    setLocation(null)
    setLookupMessage('')
    setLookupPending(false)
    setFields(previous => ({ ...previous, address: '', city: '', pinCode: '' }))
  }, [])

  useLayoutEffect(() => {
    active.current = true
    const depart = () => {
      active.current = false
      window.clearTimeout(lookupTimer.current)
    }
    window.addEventListener('pagehide', depart)
    return () => {
      depart()
      window.removeEventListener('pagehide', depart)
    }
  }, [])

  useEffect(() => { heading.current?.focus() }, [receipt])

  function showErrors(next: ComplaintErrors) {
    setErrors(next)
    const field = Object.keys(next)[0]
    if (field) (form.current?.elements.namedItem(field) as HTMLElement | null)?.focus()
  }

  function edit(field: keyof ComplaintFields, value: string) {
    setFields(previous => ({ ...previous, [field]: value }))
  }

  function confirmLocation(point: Coordinates, immediate = false) {
    invalidateLocation()
    const revision = locationRevision.current
    setLocation(point)
    setLocationError('')
    setLookupPending(true)
    setLookupMessage('Fetching address…')
    if (immediate) void fetchAddress(point, revision)
    else lookupTimer.current = window.setTimeout(() => void fetchAddress(point, revision), 350)
  }

  async function fetchAddress(point: Coordinates, revision: number) {
    const isCurrent = () => active.current && revision === locationRevision.current
    if (!isCurrent()) return
    try {
      const response = await submit(point, null, isCurrent)
      if (!isCurrent()) return
      const data = response?.body?.success ? response.body.data : undefined
      const address = typeof data?.address === 'string' ? data.address : ''
      const city = typeof data?.city === 'string' ? data.city : ''
      const pinCode = typeof data?.pinCode === 'string' ? data.pinCode : ''
      setFields(previous => ({ ...previous, address, city, pinCode }))
      setLookupMessage(address || city || pinCode
        ? 'Address details populated. Review them and fill in any missing fields.'
        : response?.body?.message || 'Address lookup is unavailable. Enter the address manually.')
    } catch {
      if (isCurrent()) setLookupMessage('Address lookup is unavailable. Enter the address manually.')
    } finally {
      if (isCurrent()) setLookupPending(false)
    }
  }

  async function send(attempt: Submission) {
    if (pending.current || lookupPending) return
    pending.current = true
    setBusy(true)
    setMessage('')
    try {
      const multipart = new FormData()
      multipart.append('complaint', new Blob([JSON.stringify(attempt.payload)], { type: 'application/json' }), 'complaint.json')
      for (const image of attempt.images) multipart.append('images', image)
      setImageError('')
      setLocationError('')
      const response = await submit(multipart, attempt.key, () => active.current)
      if (!response || !active.current) return
      const { body } = response
      if (response.status === 201 && body?.success === true
          && typeof body.data?.referenceNumber === 'string' && body.data.status === 'SUBMITTED') {
        setReceipt({ referenceNumber: body.data.referenceNumber, status: body.data.status })
        setUncertain(undefined)
      } else if (response.status === 409 && body?.code === 'GEOGRAPHICAL_DUPLICATE') {
        setDuplicateAttempt(attempt)
        setDuplicateReason('')
        setMessage(body.message ?? 'A similar issue has already been reported near this location.')
      } else if (response.status >= 500 || response.status === 201) {
        setUncertain(attempt)
        setMessage('We could not confirm submission. Please retry the original submission.')
      } else {
        setImageError(body?.errors?.images ?? '')
        setLocationError(body?.errors?.latitude ?? body?.errors?.longitude ?? '')
        const next: ComplaintErrors = {}
        for (const field of Object.keys(emptyComplaint) as (keyof ComplaintFields)[]) {
          if (typeof body?.errors?.[field] === 'string') next[field] = body.errors[field]
        }
        showErrors(next)
        setMessage(body?.errors?.request ?? body?.message ?? 'Unable to submit the complaint.')
      }
    } catch {
      if (active.current) {
        setUncertain(attempt)
        setMessage('We could not confirm submission. Your complaint may already exist.')
      }
    } finally {
      pending.current = false
      if (active.current) setBusy(false)
    }
  }

  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current || checkingPhotos || lookupPending) return
    const { payload, errors: invalid } = validateComplaint(fields)
    showErrors(invalid)
    setImageError(images.length ? '' : 'Add at least one photo.')
    setLocationError(location ? '' : 'Confirm the issue location.')
    if (Object.keys(invalid).length || !images.length || !location) return
    const enriched = { ...payload, ...location }
    if (uncertain) {
      if (JSON.stringify(enriched) === JSON.stringify(uncertain.payload)
          && images.length === uncertain.images.length
          && images.every((image, index) => image === uncertain.images[index])) void send(uncertain)
      else {
        setConfirmAction('modified')
        confirmation.current?.showModal()
      }
      return
    }
    void send({ key: crypto.randomUUID(), payload: enriched, images })
  }

  function cancel() {
    if (Object.values(fields).some(Boolean) || images.length || location) {
      setConfirmAction('discard')
      confirmation.current?.showModal()
    } else onDashboard()
  }

  if (receipt) return (
    <main className="complaint-scene">
      <section className="card complaint-receipt">
        <h1 ref={heading} tabIndex={-1}>Complaint submitted</h1>
        <p role="status">Reference <strong>{receipt.referenceNumber}</strong> · {receipt.status}</p>
        <div className="complaint-actions">
          <button type="button" onClick={onDashboard}>Back to Dashboard</button>
          <button type="button" className="primary" onClick={() => {
            resetForAnotherComplaint()
          }}>Report Another Issue</button>
        </div>
      </section>
    </main>
  )

  return (
    <main className="complaint-scene">
      <div className="civic-container complaint-page">
        <header className="complaint-intro">
          <img className="complaint-intro-art" src={illustration} alt="" />
          <span className="complaint-intro-icon" aria-hidden="true">!</span>
          <div>
            <h1 ref={heading} tabIndex={-1}>Report an Issue</h1>
            <p>Raise a civic complaint about public services in your area.</p>
          </div>
        </header>
        <div className="complaint-layout">
          <form className="card complaint-form" ref={form} onSubmit={submitForm} noValidate>
            <h2>Complaint Details</h2>
            {message && <p role="alert" className="error">{message}</p>}
            <fieldset disabled={busy}>
              <legend className="complaint-visually-hidden">Complaint details</legend>
              {fieldOrder.map(key => {
                if (key === 'category') return (
                  <div key={key} className="complaint-field complaint-field-category">
                    <label htmlFor="complaint-category">Category</label>
                    <select id="complaint-category" name="category" required value={fields.category}
                      aria-invalid={Boolean(errors.category)} aria-describedby={errors.category ? 'complaint-category-error' : undefined}
                      onChange={event => setFields({ ...fields, category: event.target.value })}>
                      <option value="">Select a category</option>
                      {Object.entries(categories).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                    </select>
                    {errors.category && <span className="error" id="complaint-category-error">{errors.category}</span>}
                  </div>
                )
                const { label, max, multiline } = textFields[key]
                const props = {
                  id: 'complaint-' + key, name: key, value: fields[key], required: true,
                  disabled: lookupPending && (key === 'address' || key === 'city'),
                  'aria-invalid': Boolean(errors[key]),
                  'aria-describedby': 'complaint-' + key + '-help',
                  onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
                    edit(key, event.target.value),
                }
                return (
                  <Fragment key={key}>
                  {key === 'address' && <>
                    <EvidencePicker files={images} onChange={files => { setImages(files); setImageError('') }}
                      onChecking={setCheckingPhotos} error={imageError} />
                    <IssueLocation value={location} onChange={confirmLocation} onClear={invalidateLocation} error={locationError} />
                    {lookupMessage && <p role="status" className="complaint-lookup">{lookupMessage}</p>}
                  </>}
                  <div className={`complaint-field complaint-field-${key}`}>
                    <label htmlFor={props.id}>{label}</label>
                    {multiline ? <textarea {...props} rows={key === 'description' ? 3 : 2}
                      placeholder={key === 'description' ? 'Describe the issue in detail' : 'Street, area or nearby landmark'} />
                      : <input {...props} placeholder={key === 'title' ? 'Give the issue a short title' : 'Enter the city'} />}
                    <span id={props['aria-describedby']}>
                      <span>{[...normalizedText(fields[key])].length}/{max} characters</span>
                      {errors[key] && <span className="error"> {errors[key]}</span>}
                    </span>
                  </div>
                  </Fragment>
                )
              })}
              <div className="complaint-field complaint-field-pin">
                <label htmlFor="complaint-pin">PIN code</label>
                <input id="complaint-pin" name="pinCode" inputMode="numeric" placeholder="e.g. 411001" required value={fields.pinCode}
                  disabled={lookupPending}
                  aria-invalid={Boolean(errors.pinCode)} aria-describedby={errors.pinCode ? 'complaint-pin-error' : undefined}
                  onChange={event => edit('pinCode', event.target.value)} />
                {errors.pinCode && <span className="error" id="complaint-pin-error">{errors.pinCode}</span>}
              </div>
            </fieldset>
            {busy && <p role="status">Submitting complaint…</p>}
            <div className="complaint-actions">
              <button type="button" disabled={busy} onClick={cancel}>Cancel</button>
              {uncertain && <button type="button" disabled={busy || lookupPending} onClick={() => { void send(uncertain) }}>Retry original submission</button>}
              <button type="submit" disabled={busy || checkingPhotos || lookupPending} className="primary">Submit Complaint</button>
            </div>
          </form>
          <aside className="complaint-help" aria-label="Reporting guidance">
            <section className="card">
              <div className="complaint-steps">
                <h2>How it works</h2>
                <ol>
                  <li>Select the category that best matches the issue.</li>
                  <li>Give the issue a title and describe what happened.</li>
                  <li>Enter the address, city and six-digit PIN code.</li>
                  <li>Submit and keep your complaint reference number.</li>
                </ol>
              </div>
            </section>
            <section className="card">
              <h2>Important Information</h2>
              <ul>
                <li>All fields are required.</li>
                <li>Include a nearby landmark if it helps locate the issue.</li>
                <li>Your reference number appears after submission.</li>
              </ul>
            </section>
          </aside>
        </div>
        <dialog ref={confirmation} className="card complaint-confirmation" aria-labelledby="complaint-confirm-title">
          <h2 id="complaint-confirm-title">{confirmAction === 'discard' ? 'Discard this draft?' : 'Start a modified submission?'}</h2>
          {confirmAction === 'modified' && <p>The original complaint may already exist. Continuing creates a new submission.</p>}
          <div className="complaint-actions">
            <button type="button" onClick={() => confirmation.current?.close()}>Go back</button>
            <button type="button" className="primary" onClick={() => {
              confirmation.current?.close()
              if (confirmAction === 'discard') onDashboard()
              else {
                const { payload } = validateComplaint(fields)
                setUncertain(undefined)
              void send({ key: crypto.randomUUID(), payload: { ...payload, ...location }, images })
              }
            }}>{confirmAction === 'discard' ? 'Discard draft' : 'Acknowledge and submit'}</button>
          </div>
        </dialog>
        <dialog className="card complaint-confirmation" open={Boolean(duplicateAttempt)} aria-labelledby="duplicate-title">
          <h2 id="duplicate-title">A similar issue was reported nearby</h2>
          <p role="status">A similar issue has already been reported near this location. If this is genuinely different, explain why before submitting.</p>
          <label htmlFor="distinct-issue-reason">Why is this a separate issue?</label>
          <textarea id="distinct-issue-reason" rows={4} value={duplicateReason}
            onChange={event => setDuplicateReason(event.target.value)} minLength={20} maxLength={500} />
          <p>{[...duplicateReason.trim()].length}/500 characters (minimum 20)</p>
          <div className="complaint-actions">
            <button type="button" onClick={() => { setDuplicateAttempt(undefined); setDuplicateReason('') }}>Cancel</button>
            <button type="button" className="primary" disabled={duplicateReason.trim().length < 20 || busy}
              onClick={() => {
                if (!duplicateAttempt) return
                const attempt = duplicateAttempt
                setDuplicateAttempt(undefined)
                void send({ ...attempt, payload: { ...attempt.payload, duplicateOverrideAcknowledged: true, distinctIssueReason: duplicateReason.trim() } })
              }}>Submit as separate issue</button>
          </div>
        </dialog>
      </div>
    </main>
  )
}
