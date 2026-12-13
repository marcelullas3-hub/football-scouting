import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import './App.css'
import AddMatch from './features/add-match/MatchCreation'
import PendingMatch from './features/pending-match/PendingMatch'
import PendingMatchObservations from './features/pending-match/PendingMatchObservations'
import RateMatch from './features/rate-match/RateMatch'
import Login from './features/auth/Login'
import PwaUpdateNotice from './features/auth/PwaUpdateNotice'
import { AuthProvider, useAuth } from './shared/AuthContext'
import AppLayout from './shared/AppLayout'
import MeHome from './features/me/MeHome'
import MyProfile from './features/me/MyProfile'
import MyStats from './features/me/MyStats'
import DatabasePage from './features/database/PendingDatabase'
import SocialPage from './features/social/SocialPage'
import ComingSoon from './shared/ComingSoon'

function ProtectedRoute({ children }) {
  const { session, loading } = useAuth()
  const location = useLocation()

  if (loading) return <main className="auth-loading">Cargando sesión…</main>
  if (!session) return <Navigate to="/login" replace state={{ from: location }} />
  return children
}

function AppRoutes() {
  return (
    <>
      <PwaUpdateNotice />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
          <Route path="/" element={<Navigate to="/add-match" replace />} />
          <Route path="/add-match" element={<AddMatch />} />
          <Route path="/me" element={<MeHome />} />
          <Route path="/me/profile" element={<MyProfile />} />
          <Route path="/me/stats" element={<MyStats />} />
          <Route path="/database" element={<DatabasePage />} />
          <Route path="/social" element={<SocialPage />} />
          <Route path="/pasaporte" element={<ComingSoon eyebrow="OPINBALL · PASAPORTE" title="Pasaporte de estadios" description="Sellos de los campos a los que vas, desplazamientos con tu equipo, postales y mapa." />} />
          <Route path="/calendario" element={<ComingSoon eyebrow="OPINBALL · CALENDARIO" title="Calendario de partidos" description="Partidos vistos y previstos, y apuntar a mano los que piensas ver." />} />
          <Route path="/predicciones" element={<ComingSoon eyebrow="OPINBALL · PREDICCIONES" title="Tus predicciones" description="Frases con plazo sobre jugadores: ¿acertaste?" />} />
          <Route path="/match/:matchId/pending" element={<PendingMatch />} />
          <Route path="/match/:matchId/pending/observations" element={<PendingMatchObservations />} />
          <Route path="/match/:matchId/rate" element={<RateMatch />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
