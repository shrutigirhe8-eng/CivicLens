import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { MouseEvent } from 'react'
import RegisterPage from './features/identity/RegisterPage'
import LoginPage from './features/identity/LoginPage'
import CitizenDashboard, { DashboardNavigation } from './features/identity/CitizenDashboard'
import CitizenAccountActions from './features/identity/CitizenAccountActions'
import ComplaintPage from './features/complaints/ComplaintPage'
import ProfilePage from './features/identity/ProfilePage'
import { profileInitials } from './features/identity/identity-profile-fields'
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

function followAccountLink(event: MouseEvent<HTMLAnchorElement>) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  navigate(event.currentTarget.pathname)
}

function App() {
  const path = useSyncExternalStore(subscribe, () => window.location.pathname)
  const [message, setMessage] = useState('')
  const [logoutStatus, setLogoutStatus] = useState<'success' | 'failed' | null>(null)
  const [complaintRestore, setComplaintRestore] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const landingHeading = useRef<HTMLHeadingElement>(null)
  const returnToComplaint = useRef(false)

  const isLanding = path === '/'
  const isLogin = path === '/login'
  const isDashboard = path === '/dashboard'
  const isProfile = path === '/profile'
  const isComplaint = path === '/complaints/new'
  const protectedRoute = isDashboard || isProfile || isComplaint
  const isRegistration = !isLanding && !isLogin && !protectedRoute
  const auth = useCitizenAuth(isLanding || isLogin || protectedRoute, isProfile || isComplaint || isLanding)
  const { checkRestoredSession } = auth
  const citizen = auth.state.status === 'authenticated' ? auth.state.citizen : null
  const profileAccountId = auth.state.status === 'authenticated' ? auth.state.citizen.id : auth.state.profileAccountId

  useEffect(() => {
    if (isDashboard && citizen && window.location.hash === '#recent-complaints') {
      document.getElementById('recent-complaints')?.scrollIntoView()
    }
  }, [isDashboard, citizen])

  useEffect(() => {
    const onPopState = () => {
      setMessage('')
      setLogoutStatus(null)
    }
    window.addEventListener('popstate', onPopState)
    window.addEventListener(navigationEvent, onPopState)
    return () => {
      window.removeEventListener('popstate', onPopState)
      window.removeEventListener(navigationEvent, onPopState)
    }
  }, [])

  useEffect(() => {
    const root = document.documentElement
    const onHide = () => {
      // A cached document can paint before React handles the restore event.
      if (protectedRoute) root.dataset.protectedSnapshot = ''
    }
    const onShow = (event: PageTransitionEvent) => {
      if (!checkRestoredSession()) return
      if (isComplaint && event.persisted) setComplaintRestore(previous => previous + 1)
      else delete root.dataset.protectedSnapshot
    }
    window.addEventListener('pagehide', onHide)
    window.addEventListener('pageshow', onShow)
    return () => {
      window.removeEventListener('pagehide', onHide)
      window.removeEventListener('pageshow', onShow)
    }
  }, [checkRestoredSession, protectedRoute, isComplaint])

  useLayoutEffect(() => {
    if (complaintRestore) delete document.documentElement.dataset.protectedSnapshot
  }, [complaintRestore])

  useLayoutEffect(() => {
    if (!protectedRoute || !citizen) delete document.documentElement.dataset.protectedSnapshot
  }, [protectedRoute, citizen])

  useEffect(() => {
    if (isLanding && logoutStatus) landingHeading.current?.focus()
  }, [isLanding, logoutStatus])

  useEffect(() => {
    if (protectedRoute && auth.state.status === 'anonymous' && window.location.pathname === path) {
      returnToComplaint.current = path === '/complaints/new'
      navigate('/login', true)
    }
    if (isLogin && auth.state.status === 'authenticated') {
      const destination = returnToComplaint.current ? '/complaints/new' : '/dashboard'
      returnToComplaint.current = false
      navigate(destination, true)
    }
    if (!isLogin && !protectedRoute) returnToComplaint.current = false
    if (isLogin && auth.state.status === 'anonymous') heading.current?.focus()
  }, [auth.state.status, protectedRoute, isLogin, path])

  function logout() {
    const removed = auth.logout()
    navigate('/', true)
    setLogoutStatus(removed ? 'success' : 'failed')
  }

  function goToLogin(success = '') {
    navigate('/login')
    setMessage(success)
  }

  const headerActions = citizen ? (
    <CitizenAccountActions key={path} initials={profileInitials(citizen.fullName)} displayName={citizen.fullName}
      onProfile={followAccountLink} onLogout={logout} />
  ) : isLanding ? (
    <nav aria-label="Account">
      <a className="site-header-link" href="/login" onClick={followAccountLink}>Login</a>
      <a className="site-header-link primary-link" href="/register" onClick={followAccountLink}>Sign Up</a>
    </nav>
  ) : isRegistration ? (
    <details className="account-help">
      <summary><span aria-hidden="true">?</span> Help</summary>
      <p>Use a valid email address and a 10-digit Indian mobile number to create an account.</p>
    </details>
  ) : undefined

  const checkingLogin = isLogin && (auth.state.status === 'checking' || auth.state.status === 'authenticated')
  const protectedPending = protectedRoute && !citizen
  const retry = auth.state.status === 'retry'
  const denied = auth.state.status === 'denied'

  return (
    <>
      <SiteHeader
        brandHref={protectedRoute || citizen ? '/dashboard' : '/'}
        onBrandClick={protectedRoute || citizen ? followAccountLink : undefined}
        tagline={isLanding || protectedRoute || citizen ? undefined : 'Your voice for better communities'}
        navigation={citizen ? <DashboardNavigation onNavigate={followAccountLink} path={path} />
          : isLanding ? <LandingNavigation /> : undefined}
        actions={headerActions}
      />
      {isLanding && <LandingPage heading={landingHeading} logoutStatus={logoutStatus}
        onReport={citizen ? followAccountLink : undefined}
        onRetryLogout={() => { if (auth.retryLogout()) setLogoutStatus('success') }} />}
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
      {(checkingLogin || protectedPending) && (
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
      {isDashboard && citizen && <CitizenDashboard citizen={citizen} onNavigate={followAccountLink} />}
      {isComplaint && citizen && <ComplaintPage key={citizen.id + ':' + complaintRestore} onDashboard={() => navigate('/dashboard')}
        submit={(payload, key, isCurrent) => auth.submitComplaint(payload, key,
          () => window.location.pathname === '/complaints/new' && isCurrent())} />}
      {isProfile && profileAccountId !== undefined && (
        <div hidden={!citizen}>
          <ProfilePage key={profileAccountId} accountId={profileAccountId} active={Boolean(citizen)}
            request={auth.profile} onDashboard={followAccountLink} />
        </div>
      )}
    </>
  )
}

export default App
