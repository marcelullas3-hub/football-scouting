import { useEffect, useState } from 'react'
import { BarChart3, BookUser, ChevronRight, Database, LoaderCircle, Settings, Sparkles, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { supabase } from '../../shared/supabaseClient'
import { useAuth } from '../../shared/AuthContext'
import { backendErrorMessage } from '../../shared/backendErrorMessage'
import { getDisplayName } from '../add-match/addMatchRules'
import './MeHome.css'

const MONTHS = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC']

function firstRow(data) {
  if (Array.isArray(data)) return data[0] || null
  return data || null
}

function userName(user) {
  const meta = user?.user_metadata || {}
  return meta.full_name || meta.name || (user?.email ? user.email.split('@')[0] : 'Tú')
}

function ratingTone(value) {
  if (value == null) return null
  if (value >= 7) return 'good'
  if (value >= 5) return 'mid'
  return 'low'
}

function viewingLabel(match) {
  if (match.viewing_method === 'in_person') return 'En el campo'
  return match.is_delayed ? 'En diferido' : 'TV en directo'
}

export default function MeHome() {
  const { session } = useAuth()
  const user = session?.user
  const [summary, setSummary] = useState(null)
  const [favoriteTeam, setFavoriteTeam] = useState(null)
  const [lastMatch, setLastMatch] = useState(null)
  const [passport, setPassport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      const [summaryResult, teamsResult, contextResult, passportResult] = await Promise.all([
        supabase.rpc('get_my_summary'),
        supabase.rpc('get_my_favorite_teams'),
        supabase.from('v_match_context').select('*').eq('status', 'finalized').order('match_date', { ascending: false, nullsFirst: false }).limit(1).maybeSingle(),
        supabase.rpc('get_my_passport_visits'),
      ])
      if (!active) return
      const requestError = summaryResult.error || teamsResult.error || contextResult.error
      if (requestError) {
        setError(backendErrorMessage(requestError))
        setLoading(false)
        return
      }
      setSummary(firstRow(summaryResult.data) || {})
      const favorites = Array.isArray(teamsResult.data) ? teamsResult.data : []
      setFavoriteTeam(favorites.find((team) => Number(team.favorite_position) === 1) || favorites[0] || null)
      if (!passportResult.error) {
        const list = passportResult.data || []
        setPassport({
          stadiums: new Set(list.map((visit) => visit.stadium_id || visit.stadium_name).filter(Boolean)).size,
          countries: new Set(list.map((visit) => visit.country).filter(Boolean)).size,
          visits: list.length,
        })
      }

      const context = contextResult.data
      if (context?.match_id) {
        const [{ data: ratingRow }, observationsResult] = await Promise.all([
          supabase.from('matches').select('overall_rating').eq('match_id', context.match_id).maybeSingle(),
          supabase.rpc('get_match_observations', { p_match_id: context.match_id }),
        ])
        if (!active) return
        setLastMatch({
          ...context,
          overall_rating: ratingRow?.overall_rating ?? null,
          observations_count: Array.isArray(observationsResult.data) ? observationsResult.data.length : 0,
        })
      }
      setLoading(false)
    }
    load()
    return () => { active = false }
  }, [])

  const name = userName(user)
  const initial = name.charAt(0).toUpperCase()
  const season = summary?.current_season || '2026/27'
  const favoriteName = favoriteTeam ? getDisplayName(favoriteTeam) : null
  const shortcuts = [
    { to: '/database', Icon: Database, title: 'Archivo', sub: 'Partidos, jugadores y observaciones' },
    { to: '/me/stats', Icon: BarChart3, title: 'Mis estadísticas', sub: 'Temporada, este año y total' },
    { to: '/pasaporte', Icon: BookUser, title: 'Pasaporte', sub: passport ? `${passport.stadiums} estadios · ${passport.countries} países · ${passport.visits} visitas` : 'Estadios, sellos y postales' },
    { to: '/predicciones', Icon: Sparkles, title: 'Predicciones', sub: 'Tus frases con plazo sobre jugadores' },
    { to: '/me/profile', Icon: UserRound, title: 'Mi perfil', sub: 'Favoritos, preferencias y cuenta' },
  ]

  return (
    <section className="tu-home">
      <header className="tu-identity">
        <span className="tu-avatar">{initial}</span>
        <div className="tu-identity-text">
          <h1>{name}</h1>
          <span>Temporada {season}{favoriteName ? ` · ${favoriteName}` : ''}</span>
        </div>
        <Link to="/me/profile" className="tu-settings" aria-label="Mi perfil"><Settings size={19} /></Link>
      </header>

      {error && <p className="tu-error" role="alert">{error}</p>}

      {loading ? (
        <div className="tu-loading"><LoaderCircle size={20} className="tu-spinner" /> Cargando…</div>
      ) : (
        <>
          <div className="tu-tiles">
            <article className="tu-tile is-primary"><span>{season}</span><strong>{summary?.matches_seen_season ?? 0}</strong><small>partidos</small></article>
            <article className="tu-tile"><span>Este año</span><strong>{summary?.matches_seen_year ?? 0}</strong><small>partidos</small></article>
            <article className="tu-tile"><span>Total</span><strong>{summary?.matches_seen ?? 0}</strong><small>partidos</small></article>
          </div>

          {lastMatch && (
            <section className="tu-section">
              <span className="tu-eyebrow">ÚLTIMO PARTIDO</span>
              <div className="tu-last-match">
                <div className="tu-last-date">
                  <strong>{lastMatch.match_date ? new Date(`${lastMatch.match_date}T00:00:00`).getDate() : '—'}</strong>
                  <span>{lastMatch.match_date ? MONTHS[new Date(`${lastMatch.match_date}T00:00:00`).getMonth()] : lastMatch.season || ''}</span>
                </div>
                <div className="tu-last-body">
                  <strong>{lastMatch.home_team_display_name} – {lastMatch.away_team_display_name}</strong>
                  <span>{lastMatch.competition_name} · {viewingLabel(lastMatch)} · {lastMatch.observations_count} {lastMatch.observations_count === 1 ? 'observación' : 'observaciones'}</span>
                </div>
                {lastMatch.overall_rating != null && <span className={`tu-rating-pill is-${ratingTone(lastMatch.overall_rating)}`}>{lastMatch.overall_rating}</span>}
              </div>
            </section>
          )}

          <section className="tu-section">
            <span className="tu-eyebrow">LO TUYO</span>
            <nav className="tu-list" aria-label="Lo tuyo">
              {shortcuts.map(({ to, Icon, title, sub }) => (
                <Link key={to} to={to} className="tu-list-item">
                  <span className="tu-list-icon"><Icon size={19} /></span>
                  <span className="tu-list-text"><strong>{title}</strong><small>{sub}</small></span>
                  <ChevronRight size={16} className="tu-list-chevron" />
                </Link>
              ))}
            </nav>
          </section>
        </>
      )}
    </section>
  )
}
