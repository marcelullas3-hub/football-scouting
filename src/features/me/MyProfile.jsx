import { useEffect, useState } from 'react'
import { ArrowLeft, Download, LoaderCircle, LogOut } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../shared/supabaseClient'
import { useAuth } from '../../shared/AuthContext'
import { backendErrorMessage } from '../../shared/backendErrorMessage'
import FavoriteSection from './FavoriteSection'
import './MyProfile.css'

const PREFERENCES = [
  { key: 'pronostico_sub23', title: 'Pronóstico solo a sub-23', sub: 'Se abre solo con jugadores menores de 23' },
  { key: 'calendar_favorite_team', title: 'Partidos de tu equipo en el calendario', sub: 'Los añade el enriquecimiento cada mes' },
  { key: 'postcard_prompt', title: 'Postal tras cada visita', sub: 'Te propone fotos al subir un partido en el campo' },
]

const DEFAULT_SETTINGS = { pronostico_sub23: true, calendar_favorite_team: true, postcard_prompt: true }

function favoriteRows(data) {
  if (!Array.isArray(data)) return []
  return data
    .filter((item) => item && (item.team_id || item.competition_id))
    .sort((first, second) => Number(first.favorite_position ?? 999) - Number(second.favorite_position ?? 999))
}

function toCsv(objects) {
  if (!objects.length) return ''
  const headers = [...objects.reduce((set, row) => { Object.keys(row).forEach((key) => set.add(key)); return set }, new Set())]
  const escape = (value) => {
    if (value == null) return ''
    const text = typeof value === 'object' ? JSON.stringify(value) : String(value)
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
  }
  return [headers.join(','), ...objects.map((row) => headers.map((header) => escape(row[header])).join(','))].join('\n')
}

function downloadCsv(filename, content) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export default function MyProfile() {
  const { session } = useAuth()
  const user = session?.user
  const navigate = useNavigate()
  const [teams, setTeams] = useState([])
  const [competitions, setCompetitions] = useState([])
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [savingPref, setSavingPref] = useState('')
  const [exporting, setExporting] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      const [teamResult, competitionResult, settingsResult] = await Promise.all([
        supabase.rpc('get_my_favorite_teams'),
        supabase.rpc('get_my_favorite_competitions'),
        supabase.from('user_settings').select('pronostico_sub23, calendar_favorite_team, postcard_prompt').maybeSingle(),
      ])
      if (!active) return
      const requestError = teamResult.error || competitionResult.error
      if (requestError) setError(backendErrorMessage(requestError))
      else {
        setTeams(favoriteRows(teamResult.data))
        setCompetitions(favoriteRows(competitionResult.data))
      }
      if (settingsResult.data) setSettings({ ...DEFAULT_SETTINGS, ...settingsResult.data })
      setLoading(false)
    }
    load()
    return () => { active = false }
  }, [])

  async function togglePreference(key) {
    const next = { ...settings, [key]: !settings[key] }
    setSettings(next)
    setSavingPref(key)
    setError('')
    const { error: saveError } = await supabase.from('user_settings').upsert({
      user_id: user?.id,
      ...next,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' })
    if (saveError) {
      setSettings((current) => ({ ...current, [key]: !current[key] }))
      setError(backendErrorMessage(saveError))
    }
    setSavingPref('')
  }

  async function exportData() {
    setExporting(true)
    setError('')
    const [matchesResult, observationsResult] = await Promise.all([
      supabase.from('matches').select('*'),
      supabase.from('observations').select('*'),
    ])
    const requestError = matchesResult.error || observationsResult.error
    if (requestError) {
      setError(backendErrorMessage(requestError))
    } else {
      const stamp = new Date().toISOString().slice(0, 10)
      downloadCsv(`opinball-partidos-${stamp}.csv`, toCsv(matchesResult.data || []))
      downloadCsv(`opinball-observaciones-${stamp}.csv`, toCsv(observationsResult.data || []))
    }
    setExporting(false)
  }

  async function signOut() {
    const { error: signOutError } = await supabase.auth.signOut()
    if (!signOutError) navigate('/login', { replace: true })
  }

  const name = user?.user_metadata?.full_name || user?.user_metadata?.name || (user?.email ? user.email.split('@')[0] : 'Tú')

  return (
    <section className="my-profile">
      <Link className="profile-back-link" to="/me"><ArrowLeft size={16} /> Tú</Link>
      <h1 className="profile-title">Mi perfil</h1>
      {error && <p className="profile-error" role="alert">{error}</p>}

      {loading ? (
        <div className="profile-loading"><LoaderCircle className="profile-spinner" size={20} /> Cargando perfil…</div>
      ) : (
        <>
          <div className="favorite-sections">
            <FavoriteSection kind="team" favorites={teams} onChange={setTeams} />
            <FavoriteSection kind="competition" favorites={competitions} onChange={setCompetitions} />
          </div>

          <section className="profile-block">
            <span className="profile-eyebrow">PREFERENCIAS</span>
            <div className="profile-card">
              {PREFERENCES.map(({ key, title, sub }) => (
                <div className="profile-pref" key={key}>
                  <span className="profile-pref-text"><strong>{title}</strong><small>{sub}</small></span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings[key]}
                    aria-label={title}
                    disabled={savingPref === key}
                    className={`profile-switch${settings[key] ? ' is-on' : ''}`}
                    onClick={() => togglePreference(key)}
                  >
                    <span className="profile-switch-knob" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="profile-block">
            <span className="profile-eyebrow">DATOS</span>
            <div className="profile-card">
              <div className="profile-row">
                <span className="profile-row-text"><strong>Enriquecimiento</strong><small>Cada mes completa marcadores, jugadores y calendario</small></span>
                <span className="profile-badge">Mensual</span>
              </div>
              <button type="button" className="profile-row profile-row-button" onClick={exportData} disabled={exporting}>
                <span className="profile-row-icon"><Download size={18} /></span>
                <span className="profile-row-text"><strong>Exportar mis datos</strong><small>{exporting ? 'Generando CSV…' : 'Partidos y observaciones en CSV'}</small></span>
              </button>
            </div>
          </section>

          <section className="profile-block">
            <div className="profile-card">
              <div className="profile-row">
                <span className="profile-avatar">{name.charAt(0).toUpperCase()}</span>
                <span className="profile-row-text"><strong>{name}</strong><small>Sesión iniciada</small></span>
              </div>
              <button type="button" className="profile-signout" onClick={signOut}><LogOut size={17} /> Cerrar sesión</button>
            </div>
          </section>
        </>
      )}
    </section>
  )
}
