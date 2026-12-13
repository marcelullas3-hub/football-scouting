import { useEffect, useState } from 'react'
import { ArrowLeft, Star } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../shared/supabaseClient'
import { useMatch } from '../../shared/hooks/useMatch'
import './Observations.css'

const PROJECTED_LEVELS = [
  ['lower_level', 'Profesional'],
  ['second_division', 'Segunda'],
  ['first_division', 'Primera'],
  ['european_level', 'Europa'],
  ['elite', 'Élite'],
  ['star', 'Estrella'],
]

const POSITION_CODES = [
  'GK', 'DFC', 'DFD_35', 'DFD_4', 'DFI_35', 'DFI_4', 'LD', 'LI', 'CAD', 'CAI',
  'MCD', 'MC', 'MVD', 'MVI', 'MD', 'MI', 'MCO', 'DC', 'SD', 'ED', 'EI',
]

const RATINGS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
const STARS = [1, 2, 3, 4, 5]

// Posición orientativa en el campo (x desde la izquierda, y desde arriba, ataque hacia arriba).
const POSITION_LAYOUT = [
  ['DC', 50, 10], ['SD', 50, 22], ['EI', 14, 16], ['ED', 86, 16],
  ['MCO', 50, 34], ['MI', 14, 40], ['MD', 86, 40],
  ['MVI', 32, 50], ['MC', 50, 48], ['MVD', 68, 50], ['MCD', 50, 61],
  ['CAI', 9, 60], ['CAD', 91, 60],
  ['LI', 12, 75], ['DFI_4', 36, 79], ['DFD_4', 64, 79], ['LD', 88, 75],
  ['DFI_35', 26, 88], ['DFC', 50, 88], ['DFD_35', 74, 88],
  ['GK', 50, 96],
]

function positionShort(code) {
  if (code === 'GK') return 'POR'
  if (code === 'DFI_4' || code === 'DFI_35') return 'DFI'
  if (code === 'DFD_4' || code === 'DFD_35') return 'DFD'
  return code
}

const POSITION_NAMES = {
  GK: 'Portero', DFC: 'Central', DFD_4: 'Lateral derecho', DFI_4: 'Lateral izquierdo',
  DFD_35: 'Central derecho', DFI_35: 'Central izquierdo', LD: 'Carrilero derecho', LI: 'Carrilero izquierdo',
  CAD: 'Carrilero alto derecho', CAI: 'Carrilero alto izquierdo', MCD: 'Mediocentro defensivo', MC: 'Mediocentro',
  MVD: 'Mediocentro derecho', MVI: 'Mediocentro izquierdo', MD: 'Interior derecho', MI: 'Interior izquierdo',
  MCO: 'Mediapunta', DC: 'Delantero centro', SD: 'Segundo delantero', ED: 'Extremo derecho', EI: 'Extremo izquierdo',
}

const EMPTY_FORM = {
  team_id: '',
  player_id: '',
  dorsal: '',
  position_observed: [],
  performance_rating: '',
  potential: '',
  projected_level: '',
  projected_position: [],
  note: '',
}

function ageAt(dob, onDate) {
  if (!dob) return null
  const birth = new Date(`${dob}T00:00:00`)
  const ref = onDate ? new Date(`${onDate}T00:00:00`) : new Date()
  if (Number.isNaN(birth.getTime()) || Number.isNaN(ref.getTime())) return null
  let age = ref.getFullYear() - birth.getFullYear()
  const beforeBirthday = ref.getMonth() < birth.getMonth() || (ref.getMonth() === birth.getMonth() && ref.getDate() < birth.getDate())
  if (beforeBirthday) age -= 1
  return age
}

function PendingMatchObservations() {
  const { matchId } = useMatch()
  const navigate = useNavigate()
  const [context, setContext] = useState(null)
  const [observations, setObservations] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [suggested, setSuggested] = useState([])
  const [loadingSuggested, setLoadingSuggested] = useState(false)
  const [linkedPlayer, setLinkedPlayer] = useState(null)
  const [manualOpen, setManualOpen] = useState(false)
  const [newPlayerName, setNewPlayerName] = useState('')
  const [similar, setSimilar] = useState([])
  const [loadingSimilar, setLoadingSimilar] = useState(false)
  const [creatingPlayer, setCreatingPlayer] = useState(false)
  const [forecastOpen, setForecastOpen] = useState(false)
  const [futurePositionOpen, setFuturePositionOpen] = useState(false)
  const [sub23Pref, setSub23Pref] = useState(true)

  async function loadData() {
    if (!matchId) return
    setLoading(true)
    const [{ data: contextData, error: contextError }, { data: observationData, error: observationError }] = await Promise.all([
      supabase.from('v_match_context').select('*').eq('match_id', matchId).maybeSingle(),
      supabase.rpc('get_match_observations', { p_match_id: matchId }),
    ])
    const requestError = contextError || observationError
    if (requestError) setError(requestError.message)
    else {
      setContext(contextData)
      setObservations(observationData || [])
    }
    setLoading(false)
  }

  useEffect(() => {
    loadData()
  }, [matchId])

  useEffect(() => {
    let active = true
    supabase.from('user_settings').select('pronostico_sub23').maybeSingle().then(({ data }) => {
      if (active && data) setSub23Pref(data.pronostico_sub23)
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (context && context.status !== 'pending') {
      navigate('/add-match', { replace: true })
    }
  }, [context, navigate])

  useEffect(() => {
    if (!form.team_id) {
      setSuggested([])
      setLoadingSuggested(false)
      return undefined
    }
    let active = true
    setLoadingSuggested(true)
    supabase.rpc('get_team_suggested_players', { p_team_id: form.team_id }).then(({ data, error: requestError }) => {
      if (!active) return
      if (!requestError) setSuggested(data || [])
      setLoadingSuggested(false)
    })
    return () => { active = false }
  }, [form.team_id])

  useEffect(() => {
    const term = newPlayerName.trim()
    if (!manualOpen || term.length < 2) {
      setSimilar([])
      setLoadingSimilar(false)
      return undefined
    }
    let active = true
    const timer = setTimeout(async () => {
      setLoadingSimilar(true)
      const { data, error: requestError } = await supabase.rpc('search_similar_players', { p_name: term })
      if (!active) return
      if (!requestError) setSimilar(data || [])
      setLoadingSimilar(false)
    }, 250)
    return () => { active = false; clearTimeout(timer) }
  }, [manualOpen, newPlayerName])

  function updateForm(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
    setError('')
    setNotice('')
  }

  function togglePosition(field, code) {
    if (!form[field].includes(code) && form[field].length >= 4) {
      setNotice('Puedes seleccionar un máximo de 4 posiciones.')
      return
    }
    updateForm(field, form[field].includes(code)
      ? form[field].filter((item) => item !== code)
      : [...form[field], code])
  }

  function chooseTeam(teamId) {
    setLinkedPlayer(null)
    setManualOpen(false)
    setNewPlayerName('')
    setForm((current) => ({ ...current, team_id: teamId, player_id: '' }))
    setError('')
    setNotice('')
  }

  async function maybeOpenForecast(playerId) {
    if (!sub23Pref || !playerId) { setForecastOpen(false); return }
    const { data } = await supabase.from('players').select('date_of_birth').eq('player_id', playerId).maybeSingle()
    const age = ageAt(data?.date_of_birth, context?.match_date)
    setForecastOpen(age != null && age < 23)
  }

  function linkPlayer(player, { prefill = false } = {}) {
    setLinkedPlayer({ player_id: player.player_id, canonical_name: player.canonical_name })
    setForm((current) => ({
      ...current,
      player_id: player.player_id,
      dorsal: prefill && player.last_dorsal != null && current.dorsal === '' ? String(player.last_dorsal) : current.dorsal,
      position_observed: prefill && player.positions?.length && !current.position_observed.length ? player.positions : current.position_observed,
    }))
    setManualOpen(false)
    setNewPlayerName('')
    setSimilar([])
    setError('')
    setNotice('')
    maybeOpenForecast(player.player_id)
  }

  function unlinkPlayer() {
    setLinkedPlayer(null)
    setForm((current) => ({ ...current, player_id: '' }))
    setNotice('')
  }

  async function createAndLink() {
    const name = newPlayerName.trim()
    if (name.length < 2) {
      setError('Escribe el nombre del jugador (al menos 2 caracteres).')
      return
    }
    setCreatingPlayer(true)
    setError('')
    const { data, error: requestError } = await supabase.rpc('create_player', { p_name: name })
    setCreatingPlayer(false)
    if (requestError) {
      setError(requestError.message)
      return
    }
    linkPlayer({ player_id: data, canonical_name: name })
  }

  function resetForm() {
    setForm(EMPTY_FORM)
    setEditingId(null)
    setLinkedPlayer(null)
    setManualOpen(false)
    setNewPlayerName('')
    setSimilar([])
    setForecastOpen(false)
    setFuturePositionOpen(false)
  }

  async function saveObservation(event) {
    event.preventDefault()
    if (!form.team_id || !form.position_observed.length || (!form.player_id && !form.dorsal)) {
      setError('Elige equipo, al menos una posición y vincula un jugador o indica el dorsal.')
      return
    }

    const duplicateObservation = observations.some((observation) => {
      if (observation.observation_id === editingId) return false
      if (form.player_id && observation.player_id === form.player_id) return true
      if (form.dorsal !== '' && observation.team_id === form.team_id && Number(observation.dorsal) === Number(form.dorsal)) return true
      return false
    })
    if (duplicateObservation) {
      setError('Ya existe una observación con ese jugador o ese dorsal en este partido.')
      return
    }

    setSaving(true)
    setError('')
    const payload = {
      match_id: matchId,
      team_id: form.team_id,
      player_id: form.player_id || null,
      dorsal: form.dorsal === '' ? null : Number(form.dorsal),
      position_observed: form.position_observed,
      performance_rating: form.performance_rating === '' ? null : Number(form.performance_rating),
      potential: form.potential === '' ? null : Number(form.potential),
      projected_level: form.projected_level || null,
      projected_position: form.projected_position.length ? form.projected_position : null,
      note: form.note.trim() || null,
    }
    const response = editingId
      ? await supabase.from('observations').update(payload).eq('observation_id', editingId)
      : await supabase.from('observations').insert([payload])

    if (response.error) {
      const message = response.error.message || ''
      if (response.error.code === '23505' || message.includes('observations_uniq')) {
        setError('Ya existe una observación con ese jugador o ese dorsal en este partido.')
      } else if (message.includes('finalized')) {
        setError('El partido ya está cerrado y sus observaciones no se pueden modificar.')
      } else {
        setError(message)
      }
    } else {
      setNotice(editingId ? 'Observación actualizada.' : 'Observación registrada.')
      resetForm()
      await loadData()
    }
    setSaving(false)
  }

  function editObservation(observation) {
    setEditingId(observation.observation_id)
    setForm({
      team_id: observation.team_id,
      player_id: observation.player_id || '',
      dorsal: observation.dorsal ?? '',
      position_observed: observation.position_observed || [],
      performance_rating: observation.performance_rating ?? '',
      potential: observation.potential ?? '',
      projected_level: observation.projected_level || '',
      projected_position: observation.projected_position || [],
      note: observation.note || '',
    })
    setLinkedPlayer(observation.player_id ? { player_id: observation.player_id, canonical_name: observation.player_canonical_name || 'Jugador vinculado' } : null)
    setManualOpen(!observation.player_id || observation.dorsal != null)
    setNewPlayerName('')
    setForecastOpen(Boolean(observation.projected_level || observation.potential != null || observation.projected_position?.length))
    setFuturePositionOpen(Boolean(observation.projected_position?.length))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function deleteObservation(observationId) {
    const { error: deleteError } = await supabase.from('observations').delete().eq('observation_id', observationId)
    if (deleteError) {
      setError(deleteError.message.includes('finalized')
        ? 'El partido ya está cerrado y sus observaciones no se pueden modificar.'
        : deleteError.message)
    } else {
      setNotice('Observación eliminada.')
      await loadData()
    }
  }

  if (loading) return <section className="obs-page"><p className="obs-loading">Cargando partido…</p></section>
  if (!context) return <section className="obs-page"><p className="obs-loading">{error || 'No se encontró el partido.'}</p></section>
  if (context.status !== 'pending') return null

  const teamOptions = [
    [context.home_team_id, context.home_team_display_name],
    [context.away_team_id, context.away_team_display_name],
  ]
  const currentTeamName = teamOptions.find(([id]) => id === form.team_id)?.[1]

  return (
    <section className="obs-page">
      <div className="obs-topbar">
        <Link to={`/match/${matchId}/pending`} className="obs-back"><ArrowLeft size={16} /> Partido</Link>
        <h1>{context.home_team_display_name} – {context.away_team_display_name}</h1>
        <span>{context.competition_name} · {context.is_delayed ? 'En diferido' : ''} · {observations.length} {observations.length === 1 ? 'observación' : 'observaciones'}</span>
      </div>

      {error && <p className="obs-error" role="alert">{error}</p>}
      {notice && <p className="obs-notice" role="status">{notice}</p>}

      <form className="obs-form" onSubmit={saveObservation}>
        <div className="obs-field">
          <div className="obs-field-head">
            <span className="obs-label">JUGADOR{currentTeamName ? ` · ${currentTeamName.toUpperCase()}` : ''}</span>
          </div>
          <div className="obs-team-toggle">
            {teamOptions.map(([id, name]) => (
              <button key={id} type="button" className={form.team_id === id ? 'is-on' : ''} onClick={() => chooseTeam(id)}>{name}</button>
            ))}
          </div>

          {form.team_id && (linkedPlayer ? (
            <div className="player-linked"><span><strong>Jugador:</strong> {linkedPlayer.canonical_name}{form.dorsal ? ` · #${form.dorsal}` : ''}</span><button type="button" className="btn-secondary" onClick={unlinkPlayer}>Cambiar</button></div>
          ) : (
            <>
              {loadingSuggested ? <p className="player-hint">Cargando sugeridos…</p>
                : suggested.length ? <div className="player-grid">{suggested.map((player) => (
                    <button type="button" key={player.player_id} onClick={() => linkPlayer(player, { prefill: true })}>
                      <strong>{player.canonical_name}</strong>
                      <small>#{player.last_dorsal ?? '—'} · {player.positions?.join(', ') || 'sin posición'}</small>
                    </button>
                  ))}</div>
                : <p className="player-hint">No hay jugadores sugeridos para este equipo todavía.</p>}
              <button type="button" className="obs-link-toggle" onClick={() => { setManualOpen((open) => !open); setError('') }}>{manualOpen ? 'Cerrar' : '+ Otro jugador o solo dorsal'}</button>
              {manualOpen && (
                <div className="player-new">
                  <label className="obs-inline-field">Dorsal<input type="number" min="1" max="99" step="1" value={form.dorsal} onChange={(event) => updateForm('dorsal', event.target.value)} placeholder="Solo dorsal, sin jugador" /></label>
                  <label className="obs-inline-field">Nombre del jugador<input type="text" value={newPlayerName} onChange={(event) => setNewPlayerName(event.target.value)} placeholder="Nombre y apellidos" /></label>
                  {loadingSimilar && <p className="player-hint">Buscando parecidos…</p>}
                  {similar.length > 0 && <div className="player-similar"><p className="player-link-label">¿Es este?</p>{similar.map((player) => <button type="button" key={player.player_id} onClick={() => linkPlayer(player)}><strong>{player.canonical_name}</strong><small>vincular</small></button>)}</div>}
                  {newPlayerName.trim().length >= 2 && <button type="button" className="btn-primary" onClick={createAndLink} disabled={creatingPlayer}>{creatingPlayer ? 'Creando…' : `Crear y vincular «${newPlayerName.trim()}»`}</button>}
                </div>
              )}
            </>
          ))}
        </div>

        <div className="obs-field">
          <span className="obs-label">POSICIÓN HOY</span>
          <div className="obs-pitch" role="group" aria-label="Posición en el campo">
            <span className="obs-pitch-line obs-pitch-mid" aria-hidden="true" />
            <span className="obs-pitch-circle" aria-hidden="true" />
            <span className="obs-pitch-box obs-pitch-box-top" aria-hidden="true" />
            <span className="obs-pitch-box obs-pitch-box-bottom" aria-hidden="true" />
            {POSITION_LAYOUT.map(([code, x, y]) => (
              <button key={code} type="button" aria-label={POSITION_NAMES[code] || code} style={{ left: `${x}%`, top: `${y}%` }} className={`obs-pitch-pos${form.position_observed.includes(code) ? ' is-on' : ''}`} onClick={() => togglePosition('position_observed', code)}>{positionShort(code)}</button>
            ))}
          </div>
          {form.position_observed.length > 0 && (
            <p className="obs-pitch-chosen">{form.position_observed.map((code) => POSITION_NAMES[code] || code).join(' · ')}</p>
          )}
        </div>

        <div className="obs-field">
          <div className="obs-field-head">
            <span className="obs-label">VALORACIÓN DE SU PARTIDO</span>
            <strong className="obs-rating-value">{form.performance_rating ? `${form.performance_rating}/10` : '—'}</strong>
          </div>
          <div className="obs-rating-row">
            {RATINGS.map((n) => (
              <button key={n} type="button" className={Number(form.performance_rating) === n ? 'is-on' : ''} onClick={() => updateForm('performance_rating', Number(form.performance_rating) === n ? '' : n)}>{n}</button>
            ))}
          </div>
        </div>

        <div className="obs-forecast">
          <button type="button" className="obs-forecast-head" onClick={() => setForecastOpen((open) => !open)}>
            <span><strong>Pronóstico <em>(opcional)</em></strong><small>Para apostar por un jugador: hasta dónde llegará</small></span>
            <span className="obs-forecast-sign">{forecastOpen ? '−' : '+'}</span>
          </button>
          {forecastOpen && (
            <div className="obs-forecast-body">
              <div className="obs-sub">
                <span className="obs-sub-label">Llegará a</span>
                <div className="obs-pills">
                  {PROJECTED_LEVELS.map(([value, label]) => (
                    <button key={value} type="button" className={form.projected_level === value ? 'is-on' : ''} onClick={() => updateForm('projected_level', form.projected_level === value ? '' : value)}>{label}</button>
                  ))}
                </div>
              </div>
              <div className="obs-sub">
                <span className="obs-sub-label">Potencial</span>
                <div className="obs-stars">
                  {STARS.map((n) => (
                    <button key={n} type="button" aria-label={`Potencial ${n}`} className={Number(form.potential) >= n ? 'is-on' : ''} onClick={() => updateForm('potential', Number(form.potential) === n ? '' : n)}>
                      <Star size={24} fill={Number(form.potential) >= n ? 'currentColor' : 'none'} />
                    </button>
                  ))}
                </div>
              </div>
              <button type="button" className="obs-link-toggle" onClick={() => setFuturePositionOpen((open) => !open)}>{futurePositionOpen ? 'Quitar posición futura' : '+ Posición en el futuro'}</button>
              {futurePositionOpen && (
                <div className="obs-chips">
                  {POSITION_CODES.map((code) => (
                    <button key={code} type="button" className={form.projected_position.includes(code) ? 'is-on' : ''} onClick={() => togglePosition('projected_position', code)}>{code}</button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <label className="obs-inline-field">NOTA (OPCIONAL)<textarea rows="2" value={form.note} onChange={(event) => updateForm('note', event.target.value)} placeholder="Lo que te ha llamado la atención" /></label>

        <button className="obs-primary" type="submit" disabled={saving}>{saving ? 'Guardando…' : editingId ? 'Actualizar observación' : 'Guardar observación'}</button>
        {editingId ? (
          <button className="obs-secondary" type="button" onClick={resetForm}>Cancelar edición</button>
        ) : (
          <button className="obs-secondary" type="button" onClick={() => navigate(`/match/${matchId}/rate`)}>Terminar y subir partido</button>
        )}
      </form>

      {observations.length > 0 && (
        <div className="obs-list">
          <span className="obs-label">OBSERVACIONES</span>
          {observations.map((observation) => (
            <article className="obs-list-row" key={observation.observation_id}>
              <span className="obs-list-dorsal">{observation.dorsal ?? '—'}</span>
              <span className="obs-list-text"><strong>{observation.player_canonical_name || 'Sin identificar'}</strong><small>{observation.position_observed?.join(', ') || 'Sin posición'}</small></span>
              {observation.performance_rating != null && <span className="obs-list-rating">{observation.performance_rating}</span>}
              <span className="obs-list-actions">
                <button type="button" onClick={() => editObservation(observation)}>Editar</button>
                <button type="button" className="obs-list-delete" onClick={() => deleteObservation(observation.observation_id)}>Borrar</button>
              </span>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default PendingMatchObservations
