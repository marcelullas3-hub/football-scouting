import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, LoaderCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { supabase } from '../../shared/supabaseClient'
import { backendErrorMessage } from '../../shared/backendErrorMessage'
import './MyStats.css'

function rows(data) {
  return Array.isArray(data) ? data : data ? [data] : []
}

function number(value) {
  return new Intl.NumberFormat('es-ES').format(Number(value || 0))
}

function average(value) {
  if (value == null || value === '') return '—'
  return new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 }).format(Number(value))
}

export default function MyStats() {
  const [allRows, setAllRows] = useState([])
  const [period, setPeriod] = useState('season')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      const { data, error: requestError } = await supabase.rpc('get_my_stats')
      if (!active) return
      if (requestError) setError(backendErrorMessage(requestError))
      else setAllRows(rows(data))
      setLoading(false)
    }
    load()
    return () => { active = false }
  }, [])

  const totalRow = useMemo(() => allRows.find((row) => row.scope === 'total') || {}, [allRows])
  const teamRows = useMemo(() => allRows.filter((row) => row.scope === 'team').sort((a, b) => Number(a.favorite_position ?? 99) - Number(b.favorite_position ?? 99)), [allRows])
  const competitionRows = useMemo(() => allRows.filter((row) => row.scope === 'competition').sort((a, b) => Number(a.favorite_position ?? 99) - Number(b.favorite_position ?? 99)), [allRows])

  const key = period
  const seasonLabel = totalRow.current_season || '2026/27'
  const tabs = [
    { id: 'season', name: seasonLabel },
    { id: 'year', name: 'Este año' },
    { id: 'total', name: 'Total' },
  ]
  const unrated = Number(totalRow[`matches_unrated_${key}`] || 0)
  const tiles = [
    { label: 'Partidos', value: number(totalRow[`matches_${key}`]), note: period === 'season' ? seasonLabel : period === 'year' ? `Este año (${totalRow.current_year || ''})` : 'Total', primary: false },
    { label: 'En el campo', value: number(totalRow[`in_person_${key}`]), note: 'Sellos en tu pasaporte', primary: false },
    { label: 'Valoración media', value: average(totalRow[`avg_rating_${key}`]), note: 'Solo partidos valorados', primary: true },
    { label: 'Observaciones', value: number(totalRow[`observations_${key}`]), note: unrated ? `${unrated} ${unrated === 1 ? 'partido' : 'partidos'} sin valorar` : 'Todos valorados', primary: false },
  ]

  function breakdownRow(row, index) {
    return (
      <div className="stats-row" key={row.entity_id || index}>
        <span className="stats-row-pos">{index + 1}</span>
        <span className="stats-row-text"><strong>{row.display_name || '—'}</strong><small>{number(row[`in_person_${key}`])} en el campo</small></span>
        <span className="stats-row-n">{number(row[`matches_${key}`])}</span>
      </div>
    )
  }

  return (
    <section className="my-stats">
      <Link className="stats-back" to="/me"><ArrowLeft size={16} /> Tú</Link>
      <h1>Mis estadísticas</h1>

      <div className="stats-tabs" role="tablist" aria-label="Periodo">
        {tabs.map((tab) => <button key={tab.id} type="button" role="tab" aria-selected={period === tab.id} className={period === tab.id ? 'is-active' : ''} onClick={() => setPeriod(tab.id)}>{tab.name}</button>)}
      </div>

      {error && <p className="stats-error" role="alert">{error}</p>}
      {loading ? (
        <div className="stats-loading"><LoaderCircle size={20} className="stats-spinner" /> Cargando estadísticas…</div>
      ) : (
        <>
          <div className="stats-tiles">
            {tiles.map((tile) => (
              <article className="stats-tile" key={tile.label}>
                <span>{tile.label}</span>
                <strong className={tile.primary ? 'is-primary' : ''}>{tile.value}</strong>
                <small>{tile.note}</small>
              </article>
            ))}
          </div>

          <section className="stats-breakdown">
            <span className="stats-eyebrow">TUS EQUIPOS</span>
            <div className="stats-rows">{teamRows.length ? teamRows.map(breakdownRow) : <p className="stats-empty">Añade equipos favoritos en Mi perfil.</p>}</div>
          </section>

          <section className="stats-breakdown">
            <span className="stats-eyebrow">TUS COMPETICIONES</span>
            <div className="stats-rows">{competitionRows.length ? competitionRows.map(breakdownRow) : <p className="stats-empty">Añade competiciones favoritas en Mi perfil.</p>}</div>
          </section>

          <p className="stats-footnote">La temporada va del 10 de agosto al 9 de agosto. Los torneos de verano cuentan en la temporada que acaba.</p>
        </>
      )}
    </section>
  )
}
