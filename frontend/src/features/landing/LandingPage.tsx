import { useEffect, useRef, useState } from 'react'
import type { MouseEventHandler, Ref } from 'react'
import { categories } from '../complaints/complaint-fields'
import park from '../../../../docs/images/landing.png'
import './landing.css'

const icons = {
  shield: 'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z',
  chart: 'M3 3v18h18M7 15l4-4 4 3 5-6m-4 0h4v4',
  people: 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m18 0v-2a4 4 0 0 0-3-4M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm3-4a4 4 0 0 1 0 8',
  megaphone: 'M3 11v4h4l11 4V7L7 11H3Zm4 4 2 6h3l-2-5m11-5 2-1m-2 5 2 1',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
}

const highlights = [
  { icon: 'shield', title: 'Report Issues', description: 'Street lights, roads, cleanliness and more' },
  { icon: 'chart', title: 'Track Progress', description: 'Stay informed with real-time updates' },
  { icon: 'people', title: 'Make an Impact', description: 'Help your community get better' },
] as const

const services = [
  { icon: 'megaphone', title: 'Report a Complaint', description: 'Raise civic issues in your area with details and evidence.' },
  { icon: 'pin', title: 'Track Resolution', description: 'Follow the status and progress of your complaints.' },
  { icon: 'people', title: 'Be Part of the Change', description: 'Verify resolutions and help build more accountable civic services.' },
] as const

function FeatureIcon({ name }: { name: keyof typeof icons }) {
  return <span className="landing-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]} /></svg></span>
}

const links = [
  ['Home', 'home'], ['About', 'about'], ['Features', 'features'],
  ['How It Works', 'how-it-works'], ['Impact', 'impact'], ['FAQs', 'faqs'],
]

export function LandingNavigation() {
  return (
    <>
      <nav className="landing-navigation" aria-label="Main">
        {links.map(([label, target]) => <a href={`#${target}`} key={target}>{label}</a>)}
      </nav>
      <details className="landing-mobile-navigation">
        <summary aria-label="Open page navigation">☰</summary>
        <nav aria-label="Main">
          {links.map(([label, target]) => (
            <a href={`#${target}`} key={target}
              onClick={event => event.currentTarget.closest('details')?.removeAttribute('open')}>{label}</a>
          ))}
        </nav>
      </details>
    </>
  )
}

const steps = [
  ['megaphone', 'Report', 'Describe a civic issue and enter its location.'],
  ['chart', 'Analyze', 'AI-assisted categorization is intended to help route reports.'],
  ['pin', 'Track', 'Follow updates as the issue progresses.'],
  ['shield', 'Resolve', 'See when the issue has been addressed.'],
] as const

const benefits = [
  ['shield', 'Cleaner & Safer Cities', 'Make everyday civic problems easier to report.'],
  ['chart', 'Clearer Updates', 'Follow progress from submission to resolution.'],
  ['people', 'Citizen-First Platform', 'Keep civic participation easy and accessible.'],
  ['pin', 'Stronger Communities', 'Work together for a better local environment.'],
] as const

const examples = [
  ['Street lighting', 'Report a broken streetlight and share its location.', 'pin'],
  ['Road maintenance', 'Describe a pothole and enter its location.', 'megaphone'],
  ['Neighborhood cleanliness', 'Flag a litter hotspot and follow the response.', 'people'],
  ['Public spaces', 'Share a park maintenance issue and check for updates.', 'shield'],
] as const

const questions = [
  ['What can I use today?', 'Create a citizen account, log in, and submit a civic complaint. Tracking is planned.'],
  ['What kinds of issues will CivicLens support?', 'The reporting workflow is designed for local issues such as road damage, broken streetlights, and neighborhood cleanliness.'],
  ['Will I be able to track my report?', 'The planned workflow lets citizens follow a report from submission through resolution.'],
]

function SectionTitle({ children }: { children: string }) {
  return <h2 className="landing-section-title">{children}</h2>
}

function UseCases() {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [interacting, setInteracting] = useState(false)

  useEffect(() => {
    if (paused || interacting) return
    const timer = window.setInterval(() => setIndex(previous => (previous + 1) % examples.length), 6500)
    return () => window.clearInterval(timer)
  }, [paused, interacting])

  function move(direction: number) {
    setIndex(previous => (previous + direction + examples.length) % examples.length)
  }

  return (
    <section className="civic-container landing-block" aria-label="Example civic issues" data-reveal>
      <SectionTitle>How Citizens Can Use CivicLens</SectionTitle>
      <div className="landing-slider"
        onMouseEnter={() => setInteracting(true)}
        onMouseLeave={() => setInteracting(false)}
        onFocus={() => setInteracting(true)}
        onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setInteracting(false) }}>
        <button type="button" className="landing-slide-control" aria-label="Previous example" onClick={() => move(-1)}>‹</button>
        <ul className="landing-example-grid" aria-live={paused ? 'polite' : 'off'} key={index}>
          {[0, 1, 2].map(offset => {
            const [title, description, icon] = examples[(index + offset) % examples.length]
            return <li key={title}><FeatureIcon name={icon} /><div><h3>{title}</h3><p>{description}</p></div></li>
          })}
        </ul>
        <button type="button" className="landing-slide-control" aria-label="Next example" onClick={() => move(1)}>›</button>
      </div>
      <div className="landing-slider-indicators">
        {examples.map(([title], position) => <button type="button" key={title} aria-label={`Show ${title}`} aria-pressed={position === index} onClick={() => setIndex(position)} />)}
        <button type="button" className="landing-slider-pause" onClick={() => setPaused(!paused)}>{paused ? 'Play' : 'Pause'}</button>
      </div>
    </section>
  )
}

function ActionLinks({ banner = false, onReport }: { banner?: boolean; onReport?: MouseEventHandler<HTMLAnchorElement> }) {
  return (
    <div className="landing-actions">
      <a className="landing-button landing-solid" href={onReport ? '/complaints/new' : '/register'} onClick={onReport}>
        {onReport ? 'Report Issue' : banner ? 'Sign Up Now' : 'Get Started — Sign Up'} <span aria-hidden="true">→</span>
      </a>
      <a className="landing-button landing-outline" href="/login">{banner ? 'Login' : 'Login to Your Account'}</a>
    </div>
  )
}

type Props = {
  heading?: Ref<HTMLHeadingElement>
  logoutStatus?: 'success' | 'failed' | null
  onRetryLogout?: () => void
  onReport?: MouseEventHandler<HTMLAnchorElement>
}

export default function LandingPage({ heading, logoutStatus, onRetryLogout, onReport }: Props) {
  const landing = useRef<HTMLDivElement>(null)
  const [progress, setProgress] = useState(1)

  useEffect(() => {
    const root = landing.current
    if (!root || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let frame = 0
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('landing-enter')
        observer.unobserve(entry.target)
        if (entry.target.id !== 'impact') continue
        const start = performance.now()
        const animate = (now: number) => {
          const ratio = Math.min((now - start) / 850, 1)
          setProgress(ratio)
          if (ratio < 1) frame = requestAnimationFrame(animate)
        }
        setProgress(0)
        frame = requestAnimationFrame(animate)
      }
    }, { threshold: 0.15 })
    root.querySelectorAll('[data-reveal]').forEach(node => observer.observe(node))
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <div className="landing" ref={landing}>
      <main>
        {logoutStatus && <div className="civic-container landing-logout-feedback">
          <p role={logoutStatus === 'failed' ? 'alert' : 'status'}>
            {logoutStatus === 'success' ? 'You’ve been logged out.' : 'Saved sign-in could not be cleared.'}
          </p>
          {logoutStatus === 'failed' && <button type="button" onClick={onRetryLogout}>Retry clearing saved sign-in</button>}
        </div>}
        <section id="home" className="landing-hero" aria-labelledby="landing-title">
          <div className="civic-container landing-hero-grid">
            <div className="landing-hero-copy">
              <p className="landing-eyebrow"><span aria-hidden="true">✦</span> AI-Powered Civic Engagement</p>
              <h1 id="landing-title" ref={heading} tabIndex={-1}>Report Civic Issues.<br /><span>Build Better Communities.</span></h1>
              <p className="landing-intro">CivicLens empowers citizens to report civic problems, track their resolution, and work together for cleaner, safer and more livable neighborhoods.</p>
              <ActionLinks onReport={onReport} />
              <ul className="landing-highlights">
                {highlights.map(({ icon, title, description }) => (
                  <li key={title}><FeatureIcon name={icon} /><div><strong>{title}</strong><p>{description}</p></div></li>
                ))}
              </ul>
            </div>
            <div className="landing-illustration">
              <img src={park} width="1788" height="888" alt="Illustrated neighborhood park with a bench, city hall and skyline" />
              <span className="landing-leaf leaf-one" aria-hidden="true" />
              <span className="landing-leaf leaf-two" aria-hidden="true" />
              <span className="landing-leaf leaf-three" aria-hidden="true" />
            </div>
          </div>
        </section>
        <section id="features" className="civic-container landing-block" data-reveal>
          <SectionTitle>Civic Services at Your Fingertips</SectionTitle>
          <ul className="landing-service-grid">
            {services.map(({ icon, title, description }) => (
              <li key={title}><FeatureIcon name={icon} /><h3>{title}</h3><p>{description}</p></li>
            ))}
            <li><span className="landing-ai-icon" aria-hidden="true">✦</span><h3>AI-Powered Insights</h3><p>Help categorize reports and route them to the right team.</p></li>
          </ul>
          <p>Complaint categories · {Object.values(categories).join(' · ')}</p>
        </section>
        <section id="how-it-works" className="landing-process" data-reveal>
          <div className="civic-container landing-process-inner">
            <div><h2>How CivicLens Works</h2><p>The planned reporting process, from submission to resolution.</p><a className="landing-button landing-solid" href="#faqs">Learn More <span aria-hidden="true">→</span></a></div>
            <ol className="landing-step-grid">
              {steps.map(([icon, title, description], step) => (
                <li key={title}><FeatureIcon name={icon} /><h3><span>{step + 1}</span> {title}</h3><p>{description}</p></li>
              ))}
            </ol>
          </div>
        </section>
        <section id="about" className="civic-container landing-block" data-reveal>
          <SectionTitle>Why Choose CivicLens?</SectionTitle>
          <ul className="landing-benefit-grid">
            {benefits.map(([icon, title, description]) => <li key={title}><FeatureIcon name={icon} /><div><h3>{title}</h3><p>{description}</p></div></li>)}
          </ul>
        </section>
        <section id="impact" className="civic-container landing-impact" data-reveal aria-labelledby="impact-title">
          <h2 id="impact-title">CivicLens at a Glance</h2>
          <dl>
            {[[4, 'Reporting steps'], [3, 'Ways to participate'], [1, 'Citizen platform']].map(([value, label]) => (
              <div key={label}><dt>{label}</dt><dd aria-label={String(value)}><span aria-hidden="true">{Math.round(Number(value) * progress)}</span></dd></div>
            ))}
          </dl>
        </section>
        <UseCases />
        <section id="faqs" className="civic-container landing-block landing-faq" data-reveal>
          <SectionTitle>Frequently Asked Questions</SectionTitle>
          {questions.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
        </section>
        <section className="civic-container landing-banner" data-reveal>
          <div className="landing-phone" aria-hidden="true"><span>CivicLens</span><b>✓</b></div>
          <div><h2>Be a Responsible Citizen</h2><p>Help build a cleaner, safer and more livable city.</p><ActionLinks banner onReport={onReport} /></div>
        </section>
      </main>
      <footer className="landing-footer">
        <div className="civic-container landing-footer-inner">
          <div><a className="landing-footer-brand" href="/">CivicLens</a><p>A citizen-driven platform for cleaner, safer communities.</p></div>
          <nav aria-label="Quick links"><strong>Quick Links</strong><a href="#home">Home</a><a href="#about">About</a><a href="#faqs">FAQs</a></nav>
          <nav aria-label="Account links"><strong>Get Started</strong><a href="/register">Create an account</a><a href="/login">Log in</a></nav>
          <p className="landing-footer-copy">© 2026 CivicLens. All rights reserved.</p>
        </div>
      </footer>
    </div>
  )
}
