import { BookUser, CalendarDays, MessageCircle, Plus, UserRound } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import './AppLayout.css'

const navigation = [
  { to: '/social', label: 'Social', Icon: MessageCircle },
  { to: '/pasaporte', label: 'Pasaporte', Icon: BookUser },
  { to: '/add-match', label: 'Añadir', Icon: Plus },
  { to: '/me', label: 'Tú', Icon: UserRound },
  { to: '/calendario', label: 'Calendario', Icon: CalendarDays },
]

export default function AppLayout() {
  return (
    <div className="app-shell">
      <header className="app-header">
        <NavLink to="/add-match" className="app-wordmark" aria-label="Opinball, añadir partido">
          <span className="wordmark-symbol">O</span>
          <span>opinball</span>
        </NavLink>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
      <nav className="bottom-navigation" aria-label="Navegación principal">
        {navigation.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => `bottom-nav-item${isActive ? ' is-active' : ''}`}>
            <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
