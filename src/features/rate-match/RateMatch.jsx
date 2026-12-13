import { useEffect, useState } from 'react'
import { ArrowLeft, Camera, ChevronRight } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../shared/supabaseClient'
import { useMatch } from '../../shared/hooks/useMatch'
import { backendErrorMessage } from '../../shared/backendErrorMessage'
import './RateMatch.css'

const RATINGS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

function ratingTone(value) {
  if (value >= 7) return 'good'
  if (value >= 5) return 'mid'
  return 'low'
}

function formatDate(match) {
  if (!match?.match_date) return match?.season || 'Fecha sin indicar'
  const date = new Date(`${match.match_date}T00:00:00`)
  return Number.isNaN(date.getTime()) ? match.match_date : new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium' }).format(date)
}

function viewingLabel(match) {
  if (match?.viewing_method === 'in_person') return 'En el campo'
  return match?.is_delayed ? 'En diferido' : 'TV en directo'
}

function RateMatch() {
  const { match, loading, error: matchError, matchId } = useMatch()
  const navigate = useNavigate()
  const [context, setContext] = useState(null)
  const [observations, setObservations] = useState([])
  const [rating, setRating] = useState(null)
  const [note, setNote] = useState('')
  const [penaltyTie, setPenaltyTie] = useState(false)
  const [homePenalties, setHomePenalties] = useState('')
  const [awayPenalties, setAwayPenalties] = useState('')
  const [confirmUnrated, setConfirmUnrated] = useState(false)
  const [postcardPrompt, setPostcardPrompt] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!matchId) return
    let active = true
    Promise.all([
      supabase.from('v_match_context').select('*').eq('match_id', matchId).maybeSingle(),
      supabase.rpc('get_match_observations', { p_match_id: matchId }),
      supabase.from('user_settings').select('postcard_prompt').maybeSingle(),
    ]).then(([contextResult, observationsResult, settingsResult]) => {
      if (!active) return
      if (!contextResult.error) setContext(contextResult.data)
      if (!observationsResult.error) setObservations(observationsResult.data || [])
      if (settingsResult.data) setPostcardPrompt(settingsResult.data.postcard_prompt)
    })
    return () => { active = false }
  }, [matchId])

  useEffect(() => {
    if (match && match.status !== 'pending') {
      navigate('/add-match', { replace: true })
    }
  }, [match, navigate])

  async function finalize(ratingValue) {
    const hasHomePenalties = homePenalties !== ''
    const hasAwayPenalties = awayPenalties !== ''
    if (penaltyTie && (!hasHomePenalties || !hasAwayPenalties)) {
      setConfirmUnrated(false)
      setError('Indica los penaltis de ambos equipos.')
      return
    }
    if (penaltyTie && Number(homePenalties) === Number(awayPenalties)) {
      setConfirmUnrated(false)
      setError('La tanda de penaltis debe tener un ganador.')
      return
    }

    setSaving(true)
    setError('')
    const update = {
      status: 'finalized',
      overall_rating: ratingValue == null ? null : Number(ratingValue),
      overall_note: note.trim() || null,
    }
    if (match.phase === 'knockout' && penaltyTie) {
      update.home_penalties = Number(homePenalties)
      update.away_penalties = Number(awayPenalties)
    }

    const { error: updateError } = await supabase
      .from('matches')
      .update(update)
      .eq('match_id', matchId)
      .eq('status', 'pending')

    if (updateError) {
      setError(backendErrorMessage(updateError))
      setSaving(false)
      return
    }
    if (context?.viewing_method === 'in_person' && postcardPrompt) {
      navigate(`/pasaporte?foto=${matchId}`)
    } else {
      navigate('/')
    }
  }

  function confirmUnratedSubmit() {
    setConfirmUnrated(false)
    finalize(null)
  }

  if (loading) return <section className="subir-page"><p className="subir-loading">Cargando partido…</p></section>
  if (!match) return <section className="subir-page"><p className="subir-loading">{matchError?.message || 'No se encontró el partido.'}</p></section>

  const homeName = context?.home_team_display_name || match.home_team_display_name || match.home_team_id
  const awayName = context?.away_team_display_name || match.away_team_display_name || match.away_team_id

  return (
    <section className="subir-page">
      <Link to={`/match/${matchId}/pending/observations`} className="subir-back"><ArrowLeft size={16} /> Observaciones</Link>

      <div className="subir-heading">
        <span className="subir-eyebrow">SUBIR PARTIDO</span>
        <h1>{homeName} – {awayName}</h1>
        <span className="subir-sub">{formatDate(context || match)} · {context?.competition_name || ''} · {viewingLabel(context || match)}</span>
      </div>

      {error && <p className="subir-error" role="alert">{error}</p>}

      <div className="subir-observations">
        <span className="subir-observations-count">{observations.length} {observations.length === 1 ? 'observación' : 'observaciones'}</span>
        {observations.map((observation) => (
          <div className="subir-observation-row" key={observation.observation_id}>
            <span className="subir-observation-dorsal">{observation.dorsal ?? '—'}</span>
            <span className="subir-observation-name">{observation.player_canonical_name || 'Sin identificar'}</span>
            <span className="subir-observation-pos">{observation.position_observed?.join(', ') || ''}</span>
            {observation.performance_rating != null && <span className={`subir-pill is-${ratingTone(observation.performance_rating)}`}>{observation.performance_rating}</span>}
          </div>
        ))}
      </div>

      <div className="subir-field">
        <div className="subir-field-head"><strong>¿Qué tal el partido?</strong><span>Opcional</span></div>
        <div className="subir-rating-grid">
          {RATINGS.map((value) => (
            <button key={value} type="button" aria-pressed={rating === value} className={`subir-rating-button${rating === value ? ` is-on is-${ratingTone(value)}` : ''}`} onClick={() => { setRating(rating === value ? null : value); setError('') }}>{value}</button>
          ))}
        </div>
      </div>

      <label className="subir-note">
        <span>Nota <em>· opcional</em></span>
        <textarea rows="2" value={note} onChange={(event) => { setNote(event.target.value); setError('') }} placeholder="Ambiente, tiempo, lo que quieras recordar" />
      </label>

      {match.phase === 'knockout' && (
        <fieldset className="subir-penalties">
          <legend>Desempate</legend>
          <label className="subir-penalty-check"><input type="checkbox" checked={penaltyTie} onChange={(event) => { setPenaltyTie(event.target.checked); setHomePenalties(''); setAwayPenalties(''); setError('') }} /> Acabó empatado y se decidió en penaltis</label>
          {penaltyTie && (
            <div className="subir-penalty-fields">
              <label>{homeName}<input type="number" min="0" step="1" value={homePenalties} onChange={(event) => setHomePenalties(event.target.value)} /></label>
              <label>{awayName}<input type="number" min="0" step="1" value={awayPenalties} onChange={(event) => setAwayPenalties(event.target.value)} /></label>
            </div>
          )}
        </fieldset>
      )}

      {context?.viewing_method === 'in_person' && (
        <div className="subir-photo" aria-disabled="true">
          <span className="subir-photo-icon"><Camera size={20} /></span>
          <span className="subir-photo-text"><strong>Fuiste al campo: añade fotos</strong><small>Al subir el partido podrás añadir hasta 2 fotos y crear la postal</small></span>
          <ChevronRight size={16} className="subir-photo-chevron" />
        </div>
      )}

      <div className="subir-actions">
        <button type="button" className="subir-primary" disabled={saving} onClick={() => finalize(rating)}>{saving ? 'Subiendo…' : `Subir partido${rating ? ` · ${rating}` : ''}`}</button>
        <button type="button" className="subir-secondary" disabled={saving} onClick={() => { setError(''); setConfirmUnrated(true) }}>Subir sin valorar</button>
        <span className="subir-hint">Una vez subido, la valoración y las observaciones no se pueden cambiar.</span>
      </div>

      {confirmUnrated && (
        <div className="subir-sheet-backdrop" role="presentation" onClick={() => setConfirmUnrated(false)}>
          <div className="subir-sheet" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
            <strong>¿Subir sin valorar?</strong>
            <span>El partido contará en tus estadísticas como «sin valorar» y ya no podrás ponerle nota después.</span>
            <button type="button" className="subir-sheet-confirm" onClick={confirmUnratedSubmit} disabled={saving}>Sí, subir sin valorar</button>
            <button type="button" className="subir-sheet-cancel" onClick={() => setConfirmUnrated(false)}>Volver y valorar</button>
          </div>
        </div>
      )}
    </section>
  )
}

export default RateMatch
