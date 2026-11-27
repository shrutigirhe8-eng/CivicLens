import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import RegisterPage from './features/identity/RegisterPage'
import LoginPage from './features/identity/LoginPage'
import CitizenDashboard from './features/identity/CitizenDashboard'
import { useCitizenAuth } from './features/identity/useCitizenAuth'
import LandingPage, { LandingNavigation } from './features/landing/LandingPage'
import AccountFrame from './components/AccountFrame'
import SiteHeader from './components/SiteHeader'
import './App.css'

const navigationEvent = 'civiclens:navigate'

function subscribe(listener: () => void) {
  window.addEventListener(navigationEvent, listener)
  window.addEventListener('popstate', listener)
  return () => {
    window.removeEventListener(navigationEvent, listener)
    window.removeEventListener('popstate', listener)
  }
}

function navigate(path: string, replace = false) {
  if (window.location.pathname === path) return
  if (replace) window.history.replaceState(null, '', path)
  else window.history.pushState(null, '', path)
  window.dispatchEvent(new Event(navigationEvent))
}

function App() {
  const path = useSyncExternalStore(subscribe, () => window.location.pathname)
  const [message, setMessage] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)

  const isLanding = path === '/'
  const isLogin = path === '/login'
  const isDashboard = path === '/dashboard'
  const isRegistration = !isLanding && !isLogin && !isDashboard
  const auth = useCitizenAuth(isLogin || isDashboard)

  useEffect(() => {
    const onPopState = () => setMessage('')
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    if (isDashboard && auth.state.status === 'anonymous') navigate('/login', true)
    if (isLogin && auth.state.status === 'authenticated') navigate('/dashboard', true)
    if (isLogin && auth.state.status === 'anonymous') heading.current?.focus()
  }, [auth.state.status, isDashboard, isLogin])

  function goToLogin(success = '') {
    setMessage(success)
    navigate('/login')
  }

  const headerActions = isLanding ? (
    <nav aria-label="Account">
      <a className="site-header-link" href="/login">Login</a>
      <a className="site-header-link primary-link" href="/register">Sign Up</a>
    </nav>
  ) : isRegistration ? (
    <details className="account-help">
      <summary><span aria-hidden="true">?</span> Help</summary>
      <p>Use a valid email address and a 10-digit Indian mobile number to create an account.</p>
    </details>
  ) : undefined

  const checkingLogin = isLogin && (auth.state.status === 'checking' || auth.state.status === 'authenticated')
  const dashboardPending = isDashboard && auth.state.status !== 'authenticated'
  const retry = auth.state.status === 'retry'
  const denied = auth.state.status === 'denied'

  return (
    <>
      <SiteHeader
        tagline={isLanding ? undefined : 'Your voice for better communities'}
        navigation={isLanding ? <LandingNavigation /> : undefined}
        actions={headerActions}
      />
      {isLanding && <LandingPage />}
      {isRegistration && <AccountFrame><RegisterPage onLogin={goToLogin} /></AccountFrame>}
      {isLogin && !checkingLogin && (
        <AccountFrame>
          {retry && <p role="alert" className="error auth-route-status">Unable to verify authentication. <button type="button" onClick={auth.verify}>Retry</button></p>}
          {denied && <p role="alert" className="error">Access denied</p>}
          <LoginPage heading={heading} message={message} onSuccess={(token, citizen) => {
            auth.signIn(token, citizen)
            setMessage('')
          }} />
        </AccountFrame>
      )}
      {(checkingLogin || dashboardPending) && (
        <main className="page civic-container">
          <section className="card auth-route-status" aria-label="Authentication status">
            {denied ? <p role="alert">Access denied</p> : retry ? (
              <>
                <p role="alert">Unable to verify authentication. Please try again.</p>
                <button className="primary" type="button" onClick={auth.verify}>Retry</button>
              </>
            ) : <p role="status">Checking authentication…</p>}
          </section>
        </main>
      )}
      {isDashboard && auth.state.status === 'authenticated' && <CitizenDashboard citizen={auth.state.citizen} />}
    </>
  )
}

export default App
