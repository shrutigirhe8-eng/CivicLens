import { useRef, useState } from 'react'
import type { FormEvent, Ref } from 'react'
import { login, validateLogin } from './login'
import type { Citizen, LoginErrors, LoginFields } from './login'
import './register-page.css'
import './login-page.css'

type Props = { onSuccess: (token: string, citizen: Citizen) => void; message: string; heading: Ref<HTMLHeadingElement> }

export default function LoginPage({ onSuccess, message, heading }: Props) {
  const [fields, setFields] = useState<LoginFields>({ email: '', password: '' })
  const [errors, setErrors] = useState<LoginErrors>({})
  const [failure, setFailure] = useState('')
  const [retryAfter, setRetryAfter] = useState<number>()
  const [visible, setVisible] = useState(false)
  const [loading, setLoading] = useState(false)
  const submitting = useRef(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return
    setFailure('')
    setRetryAfter(undefined)
    const next = validateLogin(fields)
    setErrors(next)
    const firstInvalid = next.email ? 'email' : next.password ? 'password' : null
    if (firstInvalid) {
      event.currentTarget.querySelector<HTMLInputElement>(`[name=${firstInvalid}]`)?.focus()
      return
    }
    submitting.current = true
    setLoading(true)
    try {
      const result = await login(fields)
      if (result.success) {
        setFields({ email: '', password: '' })
        onSuccess(result.token, result.citizen)
      } else {
        setErrors(result.errors)
        setFailure(result.message)
        setRetryAfter(result.retryAfter)
      }
    } catch {
      setFailure('Unable to save authentication in this browser. Please try again.')
    } finally {
      submitting.current = false
      setLoading(false)
    }
  }

  return (
    <section className="register citizen-login" aria-labelledby="login-heading">
      <div className="register-intro">
        <span className="register-emblem" aria-hidden="true">
          <svg className="register-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 10h14v11H5zm3 0V7a4 4 0 0 1 8 0v3m-4 5v2" /></svg>
        </span>
        <h1 ref={heading} id="login-heading" tabIndex={-1}>Welcome back</h1>
        <p>Log in to your CivicLens account.</p>
      </div>
      {message && <p role="status" className="success">{message}</p>}
      <form noValidate onSubmit={submit} aria-busy={loading}>
        <div className="field">
          <label htmlFor="login-email">Email address</label>
          <div className="input-row">
            <input id="login-email" name="email" type="text" inputMode="email" autoComplete="username"
              placeholder="Enter your email address" value={fields.email} readOnly={loading} required
              onChange={event => setFields({ ...fields, email: event.target.value })}
              aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'login-email-error' : undefined} />
          </div>
          {errors.email && <p id="login-email-error" role="alert" className="error">{errors.email}</p>}
        </div>
        <div className="field">
          <label htmlFor="login-password">Password</label>
          <div className="input-row">
            <input id="login-password" name="password" type={visible ? 'text' : 'password'} autoComplete="current-password"
              placeholder="Enter your password" value={fields.password} readOnly={loading} required
              onChange={event => setFields({ ...fields, password: event.target.value })}
              aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? 'login-password-error' : undefined} />
            <button type="button" className="login-visibility" aria-label={visible ? 'Hide password' : 'Show password'}
              onClick={() => setVisible(!visible)}>{visible ? 'Hide' : 'Show'}</button>
          </div>
          {errors.password && <p id="login-password-error" className="error" role="alert">{errors.password}</p>}
        </div>
        {(failure || retryAfter) && <p role="alert" className="error">{failure}{retryAfter ? ` Retry after ${retryAfter} seconds.` : ''}</p>}
        <button className="primary" type="submit" disabled={loading}>{loading ? 'Logging in…' : 'Login'}</button>
      </form>
      <p className="login-link"><span>New to CivicLens? <a href="/register">Sign Up</a></span></p>
    </section>
  )
}
