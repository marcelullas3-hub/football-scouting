import { supabase } from '../../shared/supabaseClient'

const MONTHS3 = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC']
const BUCKET = 'match-photos'
const urlCache = new Map()

export function stampDate(iso) {
  if (!iso) return ''
  const [year, month, day] = iso.split('-').map(Number)
  return `${day} ${MONTHS3[month - 1]} ${String(year).slice(-2)}`
}

export function longDate(iso) {
  if (!iso) return 'Fecha sin indicar'
  const date = new Date(`${iso}T00:00:00`)
  return Number.isNaN(date.getTime()) ? iso : new Intl.DateTimeFormat('es-ES', { dateStyle: 'long' }).format(date)
}

export function score(visit) {
  if (visit.home_score == null || visit.away_score == null) return null
  return `${visit.home_score}–${visit.away_score}`
}

export function groupStadiums(visits) {
  const map = new Map()
  for (const visit of visits) {
    const key = visit.stadium_id || visit.stadium_name || 'unknown'
    if (!map.has(key)) {
      map.set(key, { stadium_id: visit.stadium_id, name: visit.stadium_name || 'Estadio', city: visit.city, country: visit.country, visits: [], isAway: false })
    }
    const stadium = map.get(key)
    stadium.visits.push(visit)
    if (visit.is_away_trip) stadium.isAway = true
  }
  const list = [...map.values()].map((stadium) => {
    const dates = stadium.visits.map((visit) => visit.match_date).filter(Boolean).sort()
    return { ...stadium, firstDate: dates[0] || null, count: stadium.visits.length }
  })
  list.sort((a, b) => (a.firstDate || '').localeCompare(b.firstDate || ''))
  return list
}

export function passportStats(visits) {
  const stadiums = new Set(visits.map((visit) => visit.stadium_id || visit.stadium_name).filter(Boolean))
  const countries = new Set(visits.map((visit) => visit.country).filter(Boolean))
  return { stadiums: stadiums.size, countries: countries.size, visits: visits.length }
}

export function onToursStats(visits) {
  const trips = visits.filter((visit) => visit.is_away_trip)
    .sort((a, b) => Number(a.trip_number ?? 0) - Number(b.trip_number ?? 0))
  const results = trips.map((trip) => trip.trip_result).filter(Boolean)
  const wins = results.filter((result) => result === 'V').length
  const draws = results.filter((result) => result === 'E').length
  const losses = results.filter((result) => result === 'D').length
  const stadiums = new Set(trips.map((trip) => trip.stadium_id || trip.stadium_name)).size
  const dates = trips.map((trip) => trip.match_date).filter(Boolean).sort()
  const since = dates[0] ? `${MONTHS3[Number(dates[0].split('-')[1]) - 1].toLowerCase()} ${dates[0].split('-')[0]}` : ''
  return { trips, results, wins, draws, losses, stadiums, count: trips.length, since }
}

export async function signedUrl(path) {
  if (!path) return null
  if (urlCache.has(path)) return urlCache.get(path)
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600)
  const url = data?.signedUrl || null
  if (url) urlCache.set(path, url)
  return url
}

export async function resizeImage(file, maxSide = 1600, quality = 0.8) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height)
  bitmap.close?.()
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
  return { blob, width, height }
}

export async function uploadPhoto({ uid, matchId, slot, file }) {
  const { blob, width, height } = await resizeImage(file)
  const path = `${uid}/${matchId}/${slot}-${Date.now()}.jpg`
  const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: false })
  if (uploadError) throw uploadError
  const { data, error } = await supabase.from('match_photos').insert({ match_id: matchId, slot, storage_path: path, width, height }).select().single()
  if (error) {
    await supabase.storage.from(BUCKET).remove([path])
    throw error
  }
  return { row: data, originalSize: file.size, finalSize: blob.size }
}

export async function deletePhoto(photo) {
  const { error } = await supabase.from('match_photos').delete().eq('photo_id', photo.photo_id)
  if (error) throw error
  urlCache.delete(photo.storage_path)
  await supabase.storage.from(BUCKET).remove([photo.storage_path])
}

export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return ''
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toLocaleString('es-ES', { maximumFractionDigits: 1 })} MB`
  return `${Math.round(bytes / 1024)} KB`
}

// Genera la postal (vertical) en un canvas y devuelve un Blob.
export async function buildPostcard(visit, photoUrl, favoriteName) {
  const width = 1080
  const height = 1350
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')

  if (photoUrl) {
    const image = await loadImage(photoUrl)
    const scale = Math.max(width / image.width, height / image.height)
    const dw = image.width * scale
    const dh = image.height * scale
    ctx.drawImage(image, (width - dw) / 2, (height - dh) / 2, dw, dh)
    const gradient = ctx.createLinearGradient(0, height * 0.45, 0, height)
    gradient.addColorStop(0, 'rgba(10,15,30,0)')
    gradient.addColorStop(1, 'rgba(10,15,30,0.82)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)
  } else {
    ctx.fillStyle = '#171b25'
    ctx.fillRect(0, 0, width, height)
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'
    ctx.lineWidth = 8
    ctx.beginPath()
    ctx.arc(width / 2, height / 2 - 60, 220, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.font = '800 72px "Inter Tight", sans-serif'
    ctx.fillText((visit.stadium_name || '').toUpperCase(), width / 2, height / 2 - 40)
  }

  // Matasellos (ciudad y fecha)
  ctx.save()
  ctx.translate(width - 230, 180)
  ctx.rotate(-0.12)
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.arc(0, 0, 120, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.font = '700 30px "Inter", sans-serif'
  ctx.fillText((visit.city || '').toUpperCase(), 0, -8)
  ctx.font = '800 26px "Inter", sans-serif'
  ctx.fillText(stampDate(visit.match_date), 0, 34)
  ctx.restore()

  // Texto inferior
  ctx.textAlign = 'left'
  ctx.fillStyle = '#ffffff'
  ctx.font = '800 64px "Inter Tight", sans-serif'
  ctx.fillText(visit.stadium_name || '', 70, height - 300)
  ctx.font = '500 36px "Inter", sans-serif'
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.fillText(`${visit.city || ''} · ${visit.country || ''}`, 70, height - 246)

  const result = score(visit)
  ctx.fillStyle = '#ffffff'
  ctx.font = '700 44px "Inter", sans-serif'
  ctx.fillText(`${visit.home_team} ${result ? result : '–'} ${visit.away_team}`, 70, height - 180)

  if (visit.is_away_trip && visit.trip_number) {
    ctx.fillStyle = '#ff8c7d'
    ctx.font = '800 34px "Inter", sans-serif'
    ctx.fillText(`Desplazamiento n.º ${visit.trip_number} con el ${favoriteName || 'equipo'}`, 70, height - 124)
  }

  ctx.fillStyle = 'rgba(255,255,255,0.9)'
  ctx.font = '800 34px "Inter Tight", sans-serif'
  ctx.fillText('opinball', 70, height - 64)

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = url
  })
}
