import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Camera, Share2, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../../shared/supabaseClient'
import { useAuth } from '../../shared/AuthContext'
import { backendErrorMessage } from '../../shared/backendErrorMessage'
import {
  buildPostcard, deletePhoto, formatBytes, groupStadiums, onToursStats,
  passportStats, score, signedUrl, stampDate, uploadPhoto,
} from './passportUtils'
import './Passport.css'

const COUNTRY_CODES = { españa: 'ESP', spain: 'ESP', italia: 'ITA', italy: 'ITA', portugal: 'POR', austria: 'AUT' }
const ROTATIONS = ['-7deg', '4deg', '-3deg', '6deg', '-5deg', '2deg']

function countryCode(country) {
  if (!country) return ''
  return COUNTRY_CODES[country.toLowerCase()] || country.slice(0, 3).toUpperCase()
}

function Thumb({ path }) {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    let active = true
    signedUrl(path).then((value) => { if (active) setUrl(value) })
    return () => { active = false }
  }, [path])
  return <span className="pass-thumb" style={url ? { backgroundImage: `url(${url})` } : undefined} />
}

function PhotoManager({ matchId, uid, onChanged, autoOpen }) {
  const [photos, setPhotos] = useState([])
  const [uploading, setUploading] = useState(false)
  const [sizeNote, setSizeNote] = useState('')
  const [error, setError] = useState('')
  const inputRef = useRef(null)

  const load = useCallback(async () => {
    const { data } = await supabase.from('match_photos').select('*').eq('match_id', matchId).order('slot')
    setPhotos(data || [])
  }, [matchId])

  useEffect(() => { load() }, [load])
  useEffect(() => { if (autoOpen && inputRef.current && photos.length === 0) inputRef.current.focus() }, [autoOpen, photos.length])

  async function addPhoto(file) {
    if (!file) return
    const usedSlots = photos.map((photo) => photo.slot)
    const slot = usedSlots.includes(1) ? 2 : 1
    setUploading(true)
    setError('')
    try {
      const { originalSize, finalSize } = await uploadPhoto({ uid, matchId, slot, file })
      setSizeNote(`${formatBytes(originalSize)} → ${formatBytes(finalSize)}`)
      await load()
      onChanged?.()
    } catch (uploadError) {
      setError(backendErrorMessage(uploadError))
    }
    setUploading(false)
  }

  async function removePhoto(photo) {
    setError('')
    try {
      await deletePhoto(photo)
      await load()
      onChanged?.()
    } catch (deleteError) {
      setError(backendErrorMessage(deleteError))
    }
  }

  return (
    <div className="pass-photos">
      <span className="pass-photos-label">Fotos del recuerdo · máx. 2</span>
      <div className="pass-photo-grid">
        {[1, 2].map((slot) => {
          const photo = photos.find((item) => item.slot === slot) || photos[slot - 1]
          if (photo) {
            return (
              <div className="pass-photo-filled" key={photo.photo_id}>
                <Thumb path={photo.storage_path} />
                {photo.slot === 1 && <span className="pass-photo-cover">Portada</span>}
                <button type="button" className="pass-photo-remove" aria-label="Quitar foto" onClick={() => removePhoto(photo)}><X size={15} /></button>
              </div>
            )
          }
          if (photos.length >= 2) return null
          return (
            <label className="pass-photo-empty" key={`empty-${slot}`}>
              <Camera size={22} />
              <span>{uploading ? 'Subiendo…' : 'Añadir foto'}</span>
              <input ref={inputRef} type="file" accept="image/*" hidden disabled={uploading} onChange={(event) => addPhoto(event.target.files?.[0])} />
            </label>
          )
        })}
      </div>
      {sizeNote && <span className="pass-photos-size">{sizeNote}</span>}
      {error && <span className="pass-photos-error" role="alert">{error}</span>}
      <span className="pass-photos-note">Las fotos se reducen en el móvil y se guardan en privado.</span>
    </div>
  )
}

export default function Passport() {
  const { session } = useAuth()
  const uid = session?.user?.id
  const [searchParams, setSearchParams] = useSearchParams()
  const [visits, setVisits] = useState([])
  const [favoriteName, setFavoriteName] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [view, setView] = useState('sellos')
  const [selectedStadiumId, setSelectedStadiumId] = useState(null)
  const [postcardVisit, setPostcardVisit] = useState(null)
  const [postcardUrl, setPostcardUrl] = useState(null)
  const [postcardBlob, setPostcardBlob] = useState(null)
  const [postalFilter, setPostalFilter] = useState('all')

  const load = useCallback(async () => {
    const [visitsResult, teamsResult] = await Promise.all([
      supabase.rpc('get_my_passport_visits'),
      supabase.rpc('get_my_favorite_teams'),
    ])
    if (visitsResult.error) setError(backendErrorMessage(visitsResult.error))
    else setVisits(visitsResult.data || [])
    const favorites = Array.isArray(teamsResult.data) ? teamsResult.data : []
    const favorite = favorites.find((team) => Number(team.favorite_position) === 1) || favorites[0]
    setFavoriteName(favorite?.display_name || favorite?.canonical_name || '')
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const fotoParam = searchParams.get('foto')
  useEffect(() => {
    if (!fotoParam || !visits.length) return
    const visit = visits.find((item) => item.match_id === fotoParam)
    if (visit) {
      setView('sellos')
      setSelectedStadiumId(visit.stadium_id || visit.stadium_name)
    }
    setSearchParams({}, { replace: true })
  }, [fotoParam, visits, setSearchParams])

  const stats = passportStats(visits)
  const tours = onToursStats(visits)
  const stadiums = groupStadiums(visits)
  const awayStadiums = stadiums.filter((stadium) => stadium.isAway)
  const otherStadiums = stadiums.filter((stadium) => !stadium.isAway)
  const selectedStadium = stadiums.find((stadium) => (stadium.stadium_id || stadium.name) === selectedStadiumId) || null

  async function openPostcard(visit) {
    setPostcardVisit(visit)
    setPostcardUrl(null)
    setPostcardBlob(null)
    const coverUrl = visit.cover_path ? await signedUrl(visit.cover_path) : null
    const blob = await buildPostcard(visit, coverUrl, favoriteName)
    setPostcardBlob(blob)
    setPostcardUrl(URL.createObjectURL(blob))
  }

  function downloadPostcard() {
    if (!postcardUrl) return
    const anchor = document.createElement('a')
    anchor.href = postcardUrl
    anchor.download = `postal-${postcardVisit?.stadium_name || 'opinball'}.jpg`
    anchor.click()
  }

  async function sharePostcard() {
    if (!postcardBlob) return
    const file = new File([postcardBlob], 'postal-opinball.jpg', { type: 'image/jpeg' })
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Opinball' }) } catch { /* cancelado */ }
    } else {
      downloadPostcard()
    }
  }

  function Stamp({ stadium }) {
    const color = stadium.isAway ? '#ff6b58' : '#2048ff'
    const rotation = ROTATIONS[(stadium.name?.length || 0) % ROTATIONS.length]
    return (
      <button type="button" className="pass-stamp" onClick={() => setSelectedStadiumId(stadium.stadium_id || stadium.name)}>
        <span className="pass-stamp-seal" style={{ borderColor: color, color, transform: `rotate(${rotation})` }}>
          <span className="pass-stamp-dash" style={{ borderColor: color }} />
          <span className="pass-stamp-code">{countryCode(stadium.country)}</span>
          <span className="pass-stamp-name">{stadium.name}</span>
          <span className="pass-stamp-date" style={{ borderColor: color }}>{stampDate(stadium.firstDate)}</span>
        </span>
        <span className="pass-stamp-city">{stadium.city}{stadium.count > 1 ? ` · ×${stadium.count}` : ''}</span>
      </button>
    )
  }

  if (loading) return <section className="pass-page"><p className="pass-loading">Cargando pasaporte…</p></section>

  if (selectedStadium) {
    return (
      <section className="pass-page">
        <button type="button" className="pass-back" onClick={() => setSelectedStadiumId(null)}><ArrowLeft size={16} /> Pasaporte</button>
        <header className="pass-stadium-head">
          <h1>{selectedStadium.name}</h1>
          <span>{selectedStadium.city} · {selectedStadium.country}</span>
          <span>{selectedStadium.count} {selectedStadium.count === 1 ? 'visita' : 'visitas'}</span>
        </header>
        {selectedStadium.visits.map((visit) => (
          <article className="pass-visit" key={visit.match_id}>
            <div className="pass-visit-top">
              <span className="pass-visit-meta">{stampDate(visit.match_date)} · {visit.competition}</span>
              {visit.is_away_trip && <span className="pass-visit-away">Desplazamiento n.º {visit.trip_number}</span>}
            </div>
            <div className="pass-visit-score">
              <span>{visit.home_team}</span>
              <strong>{score(visit) || '–'}</strong>
              <span className="pass-visit-score-away">{visit.away_team}</span>
            </div>
            {visit.companions && <p className="pass-visit-companions">{visit.companions}</p>}
            <PhotoManager matchId={visit.match_id} uid={uid} onChanged={load} autoOpen={fotoParam === visit.match_id} />
            <button type="button" className="pass-visit-postal" onClick={() => openPostcard(visit)}>Ver postal</button>
          </article>
        ))}
        {renderPostcard()}
      </section>
    )
  }

  return (
    <section className="pass-page">
      <div className="pass-heading">
        <span className="pass-eyebrow">TU PASAPORTE</span>
        <h1>Estadios</h1>
      </div>

      <div className="pass-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={view === 'mapa'} className={view === 'mapa' ? 'is-active' : ''} onClick={() => setView('mapa')}>Mapa</button>
        <button type="button" role="tab" aria-selected={view === 'sellos'} className={view === 'sellos' ? 'is-active' : ''} onClick={() => setView('sellos')}>Sellos · {stats.stadiums}</button>
        <button type="button" role="tab" aria-selected={view === 'postales'} className={view === 'postales' ? 'is-active' : ''} onClick={() => setView('postales')}>Postales · {stats.visits}</button>
      </div>

      {error && <p className="pass-error" role="alert">{error}</p>}

      {view === 'mapa' && <p className="pass-soon">El mapa navegable llega en un próximo bloque.</p>}

      {view === 'sellos' && (
        <>
          <div className="pass-stats">
            <div><strong className="pass-stats-blue">{stats.stadiums}</strong><span>estadios</span></div>
            <div><strong>{stats.countries}</strong><span>países</span></div>
            <div><strong>{stats.visits}</strong><span>visitas</span></div>
          </div>

          {tours.count > 0 && (
            <div className="pass-tours">
              <div className="pass-tours-head">
                <span className="pass-tours-title">{(favoriteName || 'EQUIPO').toUpperCase()} ON TOURS</span>
                <span className="pass-tours-sub"><b>{tours.count}</b> desplazamientos · <b>{tours.stadiums}</b> estadios diferentes</span>
              </div>
              <div className="pass-tours-strip">
                {tours.results.map((result, index) => (
                  <span key={index} className={`pass-tours-pill is-${result}`}>{result}</span>
                ))}
              </div>
              <div className="pass-tours-balance">
                <span><b>{tours.wins}</b> victorias · <b>{tours.draws}</b> empates · <b>{tours.losses}</b> derrotas</span>
                {tours.since && <span>desde {tours.since}</span>}
              </div>
            </div>
          )}

          {awayStadiums.length > 0 && (
            <>
              <div className="pass-section-head"><h2>De visitante</h2><span>{awayStadiums.length} sellos</span></div>
              <div className="pass-stamp-grid">{awayStadiums.map((stadium) => <Stamp key={stadium.stadium_id || stadium.name} stadium={stadium} />)}</div>
            </>
          )}

          {otherStadiums.length > 0 && (
            <>
              <div className="pass-section-head"><h2>Otros estadios</h2><span>{otherStadiums.length} sellos</span></div>
              <div className="pass-stamp-grid">{otherStadiums.map((stadium) => <Stamp key={stadium.stadium_id || stadium.name} stadium={stadium} />)}</div>
            </>
          )}
        </>
      )}

      {view === 'postales' && (
        <>
          <div className="pass-postal-filters">
            {[['all', 'Todas'], ['away', 'De visitante'], ['photos', 'Con fotos']].map(([id, label]) => (
              <button key={id} type="button" className={postalFilter === id ? 'is-active' : ''} onClick={() => setPostalFilter(id)}>{label}</button>
            ))}
          </div>
          <div className="pass-postal-wall">
            {visits
              .filter((visit) => postalFilter === 'all' || (postalFilter === 'away' ? visit.is_away_trip : visit.photo_count > 0))
              .map((visit) => (
                <article className="pass-post" key={visit.match_id}>
                  <div className="pass-post-head">
                    <strong>{visit.stadium_name}</strong>
                    <span>{visit.city} · {visit.country} · {stampDate(visit.match_date)}</span>
                  </div>
                  {visit.cover_path ? <Thumb path={visit.cover_path} /> : (
                    <button type="button" className="pass-post-empty" onClick={() => setSelectedStadiumId(visit.stadium_id || visit.stadium_name)}>Añade una foto de este día</button>
                  )}
                  <div className="pass-post-foot">
                    <span className="pass-post-match">{visit.home_team} {score(visit) || '–'} {visit.away_team}</span>
                    {visit.is_away_trip && visit.trip_result && <span className={`pass-tours-pill is-${visit.trip_result}`}>{visit.trip_result}</span>}
                  </div>
                  <span className="pass-post-comp">{visit.competition} · {visit.season}{visit.is_away_trip ? ` · Desplazamiento n.º ${visit.trip_number}` : ''}</span>
                  <div className="pass-post-actions">
                    <button type="button" onClick={() => openPostcard(visit)}>Ver postal</button>
                  </div>
                </article>
              ))}
          </div>
        </>
      )}

      {renderPostcard()}
    </section>
  )

  function renderPostcard() {
    if (!postcardVisit) return null
    return (
      <div className="pass-postcard-backdrop" role="presentation" onClick={() => setPostcardVisit(null)}>
        <div className="pass-postcard" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
          <button type="button" className="pass-postcard-close" aria-label="Cerrar" onClick={() => setPostcardVisit(null)}><X size={18} /></button>
          {postcardUrl ? <img src={postcardUrl} alt={`Postal de ${postcardVisit.stadium_name}`} /> : <p className="pass-postcard-loading">Generando postal…</p>}
          <div className="pass-postcard-actions">
            <button type="button" className="pass-postcard-save" disabled={!postcardUrl} onClick={downloadPostcard}>Guardar imagen</button>
            <button type="button" className="pass-postcard-share" disabled={!postcardBlob} onClick={sharePostcard}><Share2 size={16} /> Compartir</button>
          </div>
        </div>
      </div>
    )
  }
}
