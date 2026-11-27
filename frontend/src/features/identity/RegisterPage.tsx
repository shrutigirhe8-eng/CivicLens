import { useRef, useState } from 'react'
import type { FormEvent, MouseEvent } from 'react'
import { initialFields, register, validate } from './registration'
import type { Errors, Field } from './registration'
import './register-page.css'

const inputs = [
  { name: 'fullName', label: 'Full name', type: 'text', autocomplete: 'name', placeholder: 'Enter your full name', icon: 'person' },
  { name: 'email', label: 'Email address', type: 'email', autocomplete: 'email', placeholder: 'Enter your email address', icon: 'email' },
  { name: 'phoneNumber', label: 'Mobile number', type: 'tel', autocomplete: 'tel-national', placeholder: 'Enter 10-digit mobile number', icon: 'phone' },
  { name: 'password', label: 'Password', type: 'password', autocomplete: 'new-password', placeholder: 'Create a password', icon: 'lock' },
  { name: 'confirmPassword', label: 'Confirm password', type: 'password', autocomplete: 'new-password', placeholder: 'Re-enter your password', icon: 'lock' },
] as const

const iconPaths = {
  civic: 'm3 9 9-5 9 5H3Zm1 11h16M6 17v-5m6 5v-5m6 5v-5',
  person: 'M20 21v-2a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v2m12-14a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  email: 'M3 5h18v14H3zM3 6l9 7 9-7',
  phone: 'M5 3h4l2 5-3 2a13 13 0 0 0 6 6l2-3 5 2v4c0 1-1 2-2 2C10 21 3 14 3 5c0-1 1-2 2-2Z',
  lock: 'M6 10h12v11H6zm2 0V7a4 4 0 0 1 8 0v3m-4 5v2',
  eye: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  hidden: 'm3 3 18 18M10.4 6.1A11 11 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3 3.3m-3.3 2.1a11 11 0 0 1-3.7.6C5.5 18 2 12 2 12a17 17 0 0 1 4.1-4',
  add: 'M14 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M12 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm7 4v8m-4-4h8',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-10-1v6m0-10h.01',
}

function Icon({ name }: { name: keyof typeof iconPaths }) {
  return <svg className="register-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={iconPaths[name]} /></svg>
}

type Props = { onLogin: (message?: string) => void }

export default function RegisterPage({ onLogin }: Props) {
  const [fields, setFields] = useState(initialFields)
  const [errors, setErrors] = useState<Errors>({})
  const [visible, setVisible] = useState({ password: false, confirmPassword: false })
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const submitting = useRef(false)

  function focusError(form: HTMLFormElement, next: Errors) {
    const input = inputs.find(({ name }) => next[name])
    if (input) form.querySelector<HTMLInputElement>(`#${input.name}`)?.focus()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return
    const form = event.currentTarget
    setMessage('')
    const next = validate(fields)
    setErrors(next)
    if (Object.keys(next).length) {
      focusError(form, next)
      return
    }

    submitting.current = true
    setLoading(true)
    try {
      const result = await register(fields)
      if (result.success) {
        setFields(initialFields)
        onLogin(result.message)
      } else {
        setErrors(result.errors)
        setMessage(result.message)
        focusError(form, result.errors)
      }
    } finally {
      submitting.current = false
      setLoading(false)
    }
  }

  function update(name: Field, value: string) {
    setFields(previous => ({ ...previous, [name]: value }))
    setErrors(previous => ({ ...previous, [name]: undefined }))
  }

  function login(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onLogin()
  }

  return (
    <section className="register" aria-labelledby="registration-heading">
      <div className="register-intro">
        <span className="register-emblem"><Icon name="civic" /></span>
        <h1 id="registration-heading">Create your account</h1>
        <p>Join CivicLens and help improve your community.</p>
      </div>
      <form noValidate onSubmit={submit} aria-busy={loading}>
        {inputs.map(({ name, label, type, autocomplete, placeholder, icon }) => {
          const secret = name === 'password' || name === 'confirmPassword'
          return (
            <div className="field" key={name}>
              <div className="register-label"><label htmlFor={name}>{label}</label><span className="register-required" aria-hidden="true">*</span></div>
              <div className="input-row">
                <Icon name={icon} />
                {name === 'phoneNumber' && <span className="register-prefix" id="mobile-prefix">+91</span>}
                <input
                  id={name}
                  name={name}
                  type={secret && visible[name] ? 'text' : type}
                  autoComplete={autocomplete}
                  placeholder={placeholder}
                  value={fields[name]}
                  onChange={event => update(name, event.target.value)}
                  readOnly={loading}
                  required
                  aria-invalid={Boolean(errors[name])}
                  aria-describedby={errors[name] ? `${name}-error` : name === 'password' ? 'password-hint' : name === 'phoneNumber' ? 'mobile-prefix' : undefined}
                />
                {secret && (
                  <button
                    type="button"
                    className="visibility"
                    aria-label={`${visible[name] ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
                    onClick={() => setVisible(previous => ({ ...previous, [name]: !previous[name] }))}
                  >
                    <Icon name={visible[name] ? 'hidden' : 'eye'} />
                  </button>
                )}
              </div>
              {errors[name] && <p className="error" id={`${name}-error`} role="alert">{errors[name]}</p>}
              {name === 'password' && <p className="register-hint" id="password-hint"><Icon name="info" /> Use at least 8 characters with no spaces.</p>}
            </div>
          )
        })}
        <div role="alert" className="error">{message}</div>
        <button className="primary" type="submit" disabled={loading}>
          <Icon name="add" /> {loading ? 'Creating account…' : 'Create Account'}
        </button>
      </form>
      <p className="login-link"><span>Already have an account? <a href="/login" onClick={login}>Login</a></span></p>
    </section>
  )
}
