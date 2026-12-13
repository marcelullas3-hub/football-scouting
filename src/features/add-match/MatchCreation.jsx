import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, ArrowUpDown, CalendarDays } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../shared/supabaseClient'
import PendingMatchesList from '../pending-match/PendingMatchesList'
import EntitySearch from './EntitySearch'
import { getDisplayName, getPhaseOptions, getSeasonValues, isFriendlyCompetition, sortFavoriteOptions } from './addMatchRules'
import './AddMatch.css'

const MIN_DATE = '1850-01-01'
function localDateISO(daysAgo = 0) {
  const date = new Date()
  date.setDate(date.getDate() - daysAgo)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function formatLongDate(iso) {
  const [year, month, day] = iso.split('-').map(Number)
  return new Intl.DateTimeFormat('es-ES', { dateStyle: 'long' }).format(new Date(year, month - 1, day))
}

function stripCountrySuffix(name) {
  return (name || '').replace(/\s*[-–]\s*[A-Z]{2,3}$/, '').trim()
}

function errorMessage(error) {
  if (error?.code === '23505') return 'Ya registraste este partido.'
  if (error?.status === 401) return 'Tu sesión ha caducado. Inicia sesión de nuevo.'
  if (error?.status === 403) return 'No tienes permiso para guardar este partido.'
  return error?.message || 'No se pudo guardar el partido.'
}

const VIEWING_OPTIONS = [
  ['in_person', 'Campo'],
  ['live', 'TV directo'],
  ['delayed', 'Diferido'],
]

export default function MatchCreation() {
  const navigate = useNavigate()
  const [competitions, setCompetitions] = useState([])
  const [topCompetitions, setTopCompetitions] = useState([])
  const [competitionTeams, setCompetitionTeams] = useState([])
  const [competitionSearch, setCompetitionSearch] = useState('')
  const [competitionSearchOpen, setCompetitionSearchOpen] = useState(false)
  const [competitionId, setCompetitionId] = useState('')
  const [homeSearch, setHomeSearch] = useState('')
  const [awaySearch, setAwaySearch] = useState('')
  const [homeTeam, setHomeTeam] = useState(null)
  const [awayTeam, setAwayTeam] = useState(null)
  const [homeOptions, setHomeOptions] = useState([])
  const [awayOptions, setAwayOptions] = useState([])
  const [teamError, setTeamError] = useState('')
  const [viewingMethod, setViewingMethod] = useState('')
  const [isDelayed, setIsDelayed] = useState(false)
  const [delayedMode, setDelayedMode] = useState('')
  const [matchDate, setMatchDate] = useState('')
  const [lateNight, setLateNight] = useState(false)
  const [seasonOptions, setSeasonOptions] = useState([])
  const [seasonChoice, setSeasonChoice] = useState('')
  const [customSeason, setCustomSeason] = useState('')
  const [calculatedSeason, setCalculatedSeason] = useState('')
  const [phase, setPhase] = useState('')
  const [loadingCompetitions, setLoadingCompetitions] = useState(true)
  const [loadingHome, setLoadingHome] = useState(false)
  const [loadingAway, setLoadingAway] = useState(false)
  const [loadingSeasons, setLoadingSeasons] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const competition = competitions.find((item) => item.competition_id === competitionId) || null
  const friendly = isFriendlyCompetition(competition)
  const phaseOptions = useMemo(() => {
    const available = getPhaseOptions(competition?.available_phases)
    return available.length ? available : (competition && !friendly ? ['league_phase'] : [])
  }, [competition, friendly])
  const showPhaseSelector = phaseOptions.length > 1
  const seasonOnlyMode = isDelayed && delayedMode === 'season'
  const finalSeason = seasonOnlyMode
    ? (seasonChoice === '__custom__' ? customSeason.trim() : seasonChoice)
    : calculatedSeason
  const filteredCompetitions = useMemo(() => {
    const query = competitionSearch.trim().toLocaleLowerCase()
    const sorted = sortFavoriteOptions(competitions)
    return (query ? sorted.filter((item) => item.canonical_name.toLocaleLowerCase().includes(query)) : sorted).slice(0, 4)
  }, [competitionSearch, competitions])

  useEffect(() => {
    let active = true
    async function loadOptions() {
      const [competitionResult, topResult] = await Promise.all([
        supabase
          .from('v_competition_options')
          .select('competition_id, canonical_name, available_phases, season_rule, country_id, competition_type, scope, confederation, age_category, gender, allow_reserve_teams, is_favorite, favorite_position')
          .order('canonical_name'),
        supabase.rpc('get_my_top_competitions', { p_limit: 5 }),
      ])
      if (!active) return
      if (competitionResult.error) setError(errorMessage(competitionResult.error))
      else setCompetitions(sortFavoriteOptions(competitionResult.data || []))
      if (!topResult.error) setTopCompetitions(topResult.data || [])
      setLoadingCompetitions(false)
    }
    loadOptions()
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    if (!competitionId) {
      setCompetitionTeams([])
      return undefined
    }
    supabase.rpc('get_my_competition_teams', { p_competition_id: competitionId, p_limit: 5 }).then(({ data, error: requestError }) => {
      if (!active) return
      if (!requestError) setCompetitionTeams(data || [])
    })
    return () => { active = false }
  }, [competitionId])

  useEffect(() => {
    let active = true
    const searches = [
      { value: homeSearch, setOptions: setHomeOptions, setLoading: setLoadingHome },
      { value: awaySearch, setOptions: setAwayOptions, setLoading: setLoadingAway },
    ].filter(({ value }) => value.trim())
    if (!competition || searches.length === 0) {
      setHomeOptions([])
      setAwayOptions([])
      setLoadingHome(false)
      setLoadingAway(false)
      return undefined
    }
    const timer = setTimeout(async () => {
      setTeamError('')
      await Promise.all(searches.map(async ({ value, setOptions, setLoading }) => {
        setLoading(true)
        const { data, error: requestError } = await supabase.rpc('search_teams', {
          term: value.trim(),
          max_results: 20,
          p_competition_type: competition.competition_type || null,
          p_confederation: competition.scope === 'international' ? competition.confederation : null,
          p_age_category: competition.age_category || null,
          p_gender: competition.gender || null,
          p_country_id: competition.scope === 'national' ? competition.country_id : null,
          p_allow_reserve_teams: competition.allow_reserve_teams ?? true,
        })
        if (!active) return
        if (requestError) setTeamError(errorMessage(requestError))
        else setOptions(sortFavoriteOptions(data || []))
        setLoading(false)
      }))
    }, 250)
    return () => { active = false; clearTimeout(timer) }
  }, [homeSearch, awaySearch, competition])

  useEffect(() => {
    let active = true
    if (friendly || !seasonOnlyMode) {
      setSeasonOptions([])
      return undefined
    }
    async function loadSeasons() {
      setLoadingSeasons(true)
      const { data, error: requestError } = await supabase.rpc('get_my_seasons')
      if (!active) return
      if (requestError) setError(errorMessage(requestError))
      else setSeasonOptions(getSeasonValues(data))
      setLoadingSeasons(false)
    }
    loadSeasons()
    return () => { active = false }
  }, [friendly, seasonOnlyMode])

  useEffect(() => {
    let active = true
    if (friendly || seasonOnlyMode || !competitionId || !matchDate) {
      setCalculatedSeason('')
      return undefined
    }
    async function calculateSeason() {
      setLoadingSeasons(true)
      const { data, error: requestError } = await supabase.rpc('calculate_season', {
        p_date: matchDate,
        p_competition_id: competitionId,
      })
      if (!active) return
      if (requestError) {
        setCalculatedSeason('')
        setError(errorMessage(requestError))
      } else {
        setCalculatedSeason(typeof data === 'string' ? data : data?.season || '')
      }
      setLoadingSeasons(false)
    }
    calculateSeason()
    return () => { active = false }
  }, [friendly, seasonOnlyMode, competitionId, matchDate])

  function chooseCompetition(item) {
    setCompetitionId(item.competition_id)
    setCompetitionSearch(item.canonical_name)
    setCompetitionSearchOpen(false)
    setHomeSearch('')
    setAwaySearch('')
    setHomeTeam(null)
    setAwayTeam(null)
    setSeasonChoice('')
    setCustomSeason('')
    setCalculatedSeason('')
    setPhase(getPhaseOptions(item.available_phases)[0] || (isFriendlyCompetition(item) ? '' : 'league_phase'))
    setError('')
  }

  function chooseTopCompetition(topItem) {
    const full = competitions.find((item) => item.competition_id === topItem.competition_id)
    if (full) chooseCompetition(full)
  }

  function pickCompetitionTeam(team) {
    const obj = { team_id: team.team_id, canonical_name: team.canonical_name }
    if (homeTeam?.team_id === team.team_id || awayTeam?.team_id === team.team_id) return
    if (!homeTeam) { setHomeTeam(obj); setHomeSearch(getDisplayName(obj)) }
    else if (!awayTeam) { setAwayTeam(obj); setAwaySearch(getDisplayName(obj)) }
    setError('')
  }

  function swapTeams() {
    setHomeTeam(awayTeam)
    setAwayTeam(homeTeam)
    setHomeSearch(awaySearch)
    setAwaySearch(homeSearch)
    setError('')
  }

  function chooseViewing(method) {
    setViewingMethod(method)
    setIsDelayed(method === 'delayed')
    setDelayedMode(method === 'delayed' && !friendly ? '' : 'date')
    const isLateNight = method !== 'delayed' && new Date().getHours() < 6
    setLateNight(isLateNight)
    setMatchDate(method === 'delayed' ? '' : localDateISO(isLateNight ? 1 : 0))
    setSeasonChoice('')
    setCustomSeason('')
    setCalculatedSeason('')
    setError('')
  }

  function validateDetails() {
    if (!competitionId) return 'Elige una competición.'
    if (!homeTeam || !awayTeam) return 'Selecciona el equipo local y el visitante.'
    if (homeTeam.team_id === awayTeam.team_id) return 'Los equipos deben ser distintos.'
    if (!viewingMethod) return 'Elige cómo lo ves.'
    if (friendly && (!matchDate || delayedMode !== 'date')) return 'Los amistosos necesitan una fecha exacta.'
    if (isDelayed && !delayedMode) return 'Indica la fecha exacta o la temporada.'
    if (delayedMode === 'date' && (!matchDate || matchDate < MIN_DATE || matchDate > localDateISO())) return 'La fecha debe estar entre el 1 de enero de 1850 y hoy.'
    if (!friendly && !seasonOnlyMode && !finalSeason) return 'No se pudo calcular la temporada para esta fecha.'
    if (!friendly && seasonOnlyMode && !finalSeason) return 'Indica la temporada del partido.'
    return ''
  }

  async function saveMatch(event) {
    event.preventDefault()
    const validationError = validateDetails()
    if (validationError) return setError(validationError)
    const payload = {
      match_date: isDelayed && delayedMode === 'season' ? null : matchDate,
      competition_id: competitionId,
      home_team_id: homeTeam.team_id,
      away_team_id: awayTeam.team_id,
      season: friendly ? null : finalSeason,
      phase: friendly ? null : phase || null,
      viewing_method: viewingMethod === 'in_person' ? 'in_person' : 'screen',
      is_delayed: isDelayed,
    }
    setSaving(true)
    setError('')
    const { data, error: insertError } = await supabase.from('matches').insert([payload]).select('match_id')
    if (insertError) {
      setError(errorMessage(insertError))
      setSaving(false)
      return
    }
    const matchId = data?.[0]?.match_id
    if (matchId) navigate(`/match/${matchId}/pending`)
    else {
      setError('El partido se guardó, pero no se pudo abrir su pantalla pendiente.')
      setSaving(false)
    }
  }

  const showCompetitionSearch = competitionSearchOpen || (competition && !topCompetitions.some((item) => item.competition_id === competitionId))

  return (
    <section className="match-create-page">
      <div className="match-create-heading"><h1>Nuevo partido</h1></div>

      <form className="match-step-content" onSubmit={saveMatch}>
        <div className="match-field-group">
          <span className="match-label">COMPETICIÓN</span>
          <div className="match-chips">
            {topCompetitions.map((item) => (
              <button key={item.competition_id} type="button" className={`match-chip${competitionId === item.competition_id ? ' is-on' : ''}`} onClick={() => chooseTopCompetition(item)}>{stripCountrySuffix(item.canonical_name)}</button>
            ))}
            <button type="button" className="match-chip is-dashed" onClick={() => setCompetitionSearchOpen((open) => !open)}>Otra…</button>
          </div>
          {showCompetitionSearch && (
            <EntitySearch label="Buscar competición" placeholder="Toca para buscar una competición" value={competitionSearch} selected={competition} options={competitionSearchOpen ? filteredCompetitions : []} loading={loadingCompetitions} error={!loadingCompetitions && !competitions.length ? error : ''} getOptionLabel={(item) => item.canonical_name} onOpen={() => setCompetitionSearchOpen(true)} onFocus={() => setCompetitionSearchOpen(true)} onChange={(value) => { setCompetitionSearch(value); setCompetitionId(''); setHomeTeam(null); setAwayTeam(null); setCompetitionSearchOpen(true) }} onSelect={chooseCompetition} />
          )}
          {competition && <div className="selected-competition">{competition.canonical_name}</div>}
        </div>

        <div className="match-teams-card">
          <EntitySearch label="Local" placeholder={competition ? 'Buscar equipo local' : 'Elige una competición primero'} value={homeSearch} selected={homeTeam} options={homeOptions} loading={loadingHome} disabled={!competition} getOptionLabel={getDisplayName} onChange={(value) => { setHomeSearch(value); setHomeTeam(null) }} onSelect={(team) => { setHomeTeam(team); setHomeSearch(getDisplayName(team)) }} />
          <div className="match-swap-row">
            <button type="button" className="match-swap" aria-label="Intercambiar local y visitante" onClick={swapTeams}><ArrowUpDown size={17} /></button>
          </div>
          <EntitySearch label="Visitante" placeholder={competition ? 'Buscar equipo visitante' : 'Elige una competición primero'} value={awaySearch} selected={awayTeam} options={awayOptions} loading={loadingAway} disabled={!competition} getOptionLabel={getDisplayName} onChange={(value) => { setAwaySearch(value); setAwayTeam(null) }} onSelect={(team) => { setAwayTeam(team); setAwaySearch(getDisplayName(team)) }} />
          {competition && competitionTeams.length > 0 && (
            <div className="match-team-chips">
              {competitionTeams.map((team) => {
                const used = homeTeam?.team_id === team.team_id || awayTeam?.team_id === team.team_id
                return <button type="button" key={team.team_id} className={`match-team-chip${Number(team.favorite_position) === 1 ? ' is-fav' : ''}${used ? ' is-used' : ''}`} disabled={used} onClick={() => pickCompetitionTeam(team)}>{getDisplayName(team)}</button>
              })}
            </div>
          )}
          {teamError && <p className="match-form-error" role="alert">{teamError}</p>}
        </div>

        <div className="match-field-group">
          <span className="match-label">¿CÓMO LO VES?</span>
          <div className="match-segmented">
            {VIEWING_OPTIONS.map(([value, label]) => (
              <button key={value} type="button" className={viewingMethod === value ? 'is-on' : ''} onClick={() => chooseViewing(value)}>{label}</button>
            ))}
          </div>

          {viewingMethod && isDelayed && !friendly && (
            <fieldset className="delayed-mode-options"><legend>¿Qué dato recuerdas?</legend>
              <label><input type="radio" name="delayedMode" checked={delayedMode === 'date'} onChange={() => { setDelayedMode('date'); setMatchDate(''); setSeasonChoice(''); setCalculatedSeason('') }} /> Fecha exacta</label>
              <label><input type="radio" name="delayedMode" checked={delayedMode === 'season'} onChange={() => { setDelayedMode('season'); setMatchDate(''); setSeasonChoice(''); setCalculatedSeason('') }} /> Solo temporada</label>
            </fieldset>
          )}
          {viewingMethod && isDelayed && (friendly || delayedMode === 'date') && (
            <label className="match-field">Fecha exacta<input type="date" min={MIN_DATE} max={localDateISO()} value={matchDate} onChange={(event) => setMatchDate(event.target.value)} required /></label>
          )}
          {viewingMethod && !isDelayed && !lateNight && (
            <div className="match-current-date"><CalendarDays size={18} /><span>Fecha: <strong>hoy, {formatLongDate(localDateISO())}</strong></span></div>
          )}
          {viewingMethod && !isDelayed && lateNight && (
            <fieldset className="delayed-mode-options"><legend>¿Qué día empezó el partido?</legend>
              <label><input type="radio" name="lateNightDate" checked={matchDate === localDateISO(1)} onChange={() => setMatchDate(localDateISO(1))} /> Ayer ({formatLongDate(localDateISO(1))})</label>
              <label><input type="radio" name="lateNightDate" checked={matchDate === localDateISO()} onChange={() => setMatchDate(localDateISO())} /> Hoy ({formatLongDate(localDateISO())})</label>
            </fieldset>
          )}
          {viewingMethod && !friendly && showPhaseSelector && (
            <label className="match-field">Fase<select value={phase} onChange={(event) => setPhase(event.target.value)}>{phaseOptions.map((option) => <option key={option} value={option}>{option.replaceAll('_', ' ')}</option>)}</select></label>
          )}
          {viewingMethod && !friendly && seasonOnlyMode && (
            <label className="match-field">Temporada<select value={seasonChoice} onChange={(event) => setSeasonChoice(event.target.value)} disabled={loadingSeasons}><option value="">{loadingSeasons ? 'Cargando temporadas…' : 'Seleccionar temporada'}</option>{seasonOptions.map((season) => <option key={season} value={season}>{season}</option>)}<option value="__custom__">Indicar otra temporada</option></select>{seasonChoice === '__custom__' && <input aria-label="Escribir temporada" placeholder="Ej. 2025/26" value={customSeason} onChange={(event) => setCustomSeason(event.target.value)} required />}</label>
          )}
          {viewingMethod && friendly && <p className="friendly-note">Amistoso · sin fase ni temporada</p>}
        </div>

        {error && <p className="match-form-error" role="alert">{error}</p>}
        <button className="match-primary-button" type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Crear partido'} <ArrowRight size={18} /></button>
        <p className="match-help">La temporada y la fase se calculan solas. El marcador lo completa el enriquecimiento.</p>
        <PendingMatchesList compact />
      </form>
    </section>
  )
}
