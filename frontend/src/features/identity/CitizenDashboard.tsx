import type { Citizen } from './login'
import type { MouseEventHandler } from 'react'
import { useRef, useState } from 'react'
import illustration from '../../../../docs/images/dashboard.png'
import './citizen-dashboard.css'

const totals = [
  ['Total Submitted', 12, '▤'], ['In Progress', 5, '◷'], ['Under Review', 2, '↻'],
  ['Resolved', 4, '✓'], ['Closed', 1, '×'],
] as const

const samples = [
  ['CL-7K9M2X4R8T6P', 'Street light not working near City Park', 'Street Lights', '26 Jan 2025, 10:24 AM', 'In Progress'],
  ['CL-3H8W5N2Y9D7F', 'Large pothole on MG Road', 'Roads & Potholes', '24 Jan 2025, 4:18 PM', 'Under Review'],
  ['CL-6R4T8K3M7X2C', 'Garbage not collected for 3 days', 'Garbage & Cleanliness', '22 Jan 2025, 9:07 AM', 'In Progress'],
  ['CL-9M2T6K8X4R7H', 'Water supply disruption in our area', 'Water Supply', '20 Jan 2025, 11:32 AM', 'Resolved'],
  ['CL-2Y8N4R6T3K9F', 'Encroachment on footpath near market', 'Encroachment', '18 Jan 2025, 2:15 PM', 'Resolved'],
] as const

export function DashboardNavigation({ onNavigate, path }: {
  onNavigate: MouseEventHandler<HTMLAnchorElement>
  path: string
}) {
  return <nav className="dashboard-navigation" aria-label="Dashboard navigation">
    <a href="/dashboard" aria-current={path === '/dashboard' ? 'page' : undefined} onClick={onNavigate}>Dashboard</a>
    <a href="/complaints/new" aria-current={path === '/complaints/new' ? 'page' : undefined} onClick={onNavigate}>Report Issue</a>
    <a href={path === '/dashboard' ? '#recent-complaints' : '/dashboard#recent-complaints'}>My Complaints</a>
    <a href="/profile" aria-current={path === '/profile' ? 'page' : undefined} onClick={onNavigate}>Profile</a>
  </nav>
}

export default function CitizenDashboard({ citizen, onNavigate }: { citizen: Citizen; onNavigate: MouseEventHandler<HTMLAnchorElement> }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [selected, setSelected] = useState<(typeof samples)[number]>()

  return (
    <main className="civic-container citizen-dashboard">
      <section className="dashboard-hero" aria-labelledby="dashboard-welcome">
        <img src={illustration} alt="" />
        <div>
          <h1 id="dashboard-welcome">Welcome, {citizen.fullName}</h1>
          <p>Help keep our city clean, safe and well maintained. Report a civic issue in your locality.</p>
          <a className="dashboard-report" href="/complaints/new" onClick={onNavigate}>Report a complaint <span aria-hidden="true">→</span></a>
        </div>
      </section>
      <section aria-labelledby="dashboard-overview">
        <h2 id="dashboard-overview">My Complaints at a Glance</h2>
        <p className="dashboard-preview">Preview data · These counts and complaints are examples.</p>
        <ul className="dashboard-metrics">
          {totals.map(([label, count, icon]) => <li key={label}>
            <span className="dashboard-metric-icon" aria-hidden="true">{icon}</span>
            <div><span>{label}</span><strong>{count}</strong></div>
          </li>)}
        </ul>
      </section>
      <section className="dashboard-recent" id="recent-complaints" aria-labelledby="dashboard-recent-heading">
        <h2 id="dashboard-recent-heading">Recent Complaints</h2>
        <p className="dashboard-preview">Sample complaints and their current status.</p>
        <div className="dashboard-table-scroll" role="region" aria-labelledby="dashboard-recent-heading" tabIndex={0}>
          <table>
            <thead><tr>{['Reference No.', 'Title', 'Category', 'Submitted On', 'Status', 'Actions'].map(label =>
              <th scope="col" key={label}>{label}</th>)}</tr></thead>
            <tbody>
              {samples.map(sample => <tr key={sample[0]}>
                <th scope="row">{sample[0]}</th><td>{sample[1]}</td><td>{sample[2]}</td><td>{sample[3]}</td>
                <td><span className={'dashboard-badge dashboard-badge-' + sample[4].toLowerCase().replace(' ', '-')}>{sample[4]}</span></td>
                <td><button type="button" aria-label={'View ' + sample[0]} onClick={() => {
                  setSelected(sample)
                  dialog.current?.showModal()
                }}>View</button></td>
              </tr>)}
            </tbody>
          </table>
        </div>
      </section>
      <dialog className="dashboard-detail" ref={dialog} aria-labelledby="dashboard-detail-title">
        <h2 id="dashboard-detail-title">{selected?.[1]}</h2>
        <p className="dashboard-preview">Sample complaint</p>
        {selected && <dl>
          {['Reference', 'Category', 'Submitted on', 'Status'].map((label, index) =>
            <div key={label}><dt>{label}</dt><dd>{selected[index === 0 ? 0 : index + 1]}</dd></div>)}
        </dl>}
        <form method="dialog"><button type="submit">Close</button></form>
      </dialog>
    </main>
  )
}
