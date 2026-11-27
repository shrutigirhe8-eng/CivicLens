import type { Citizen } from './login'

const services = ['Report a complaint', 'Track complaints', 'Profile']

export default function CitizenDashboard({ citizen }: { citizen: Citizen }) {
  return (
    <main className="civic-container citizen-dashboard">
      <nav aria-label="Dashboard navigation"><a href="/">Home</a></nav>
      <h1>Welcome, {citizen.fullName}</h1>
      <ul className="citizen-dashboard-grid" aria-label="Citizen services">
        {services.map(service => <li key={service}><h2>{service}</h2><p>Coming soon</p></li>)}
      </ul>
    </main>
  )
}
