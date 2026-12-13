# Opinball v3 · Bloque 2: Pasaporte con fotos + ajustes de "Añadir" (1b)

Plan completo: docs/plan-mejoras-v3.md. Diseño de referencia en docs/diseno/ (maqueta, no código a copiar):
- Pasaporte.dc.html (Sellos) · PasaportePostales.dc.html · Estadio.dc.html · Postal.dc.html · AnadirFoto.dc.html
- AnadirRapido.dc.html y ObservacionRapida.dc.html para la parte 1b.

TODA la base de datos de este bloque YA ESTÁ APLICADA en producción. Solo copia los dos SQL a supabase/migrations/ tal cual (documentación):
- docs/20261213b_add_match_suggestions.sql → supabase/migrations/20261213b_add_match_suggestions.sql
- docs/20261214_pasaporte.sql → supabase/migrations/20261214_pasaporte.sql
Si necesitas cualquier otro cambio de BD, enséñame el SQL y no lo apliques.

---------------------------------------------------------------------
## PARTE A · Ajustes de "Añadir" (lo que estaba en docs/bloque-v3-1b.md, con la regla de los 5)

### A1. Competiciones: las 5 últimas usadas (MatchCreation.jsx)
- Chips de arriba = RPC `get_my_top_competitions(5)`: las 5 competiciones de los partidos más recientes del usuario (por fecha de partido). Devuelve competition_id, canonical_name, matches_total, matches_recent, last_match_date. Ya no usar get_my_favorite_competitions aquí.
- Mostrar el nombre sin el sufijo de país (" - ES", " - EU"…): "LaLiga", "Champions League". Al final, chip "Otra…" que abre el buscador de siempre.
- Hoy saldrían: Liga Profesional, Champions League, Segunda Federación, LaLiga, Copa Libertadores.

### A2. Local y visitante: los 5 últimos equipos de ESA competición
- QUITAR los accesos "Tus favoritos" bajo local y visitante (permitían meter, p. ej., al Manchester United en LaLiga saltándose el filtro del buscador).
- Al elegir competición, debajo de local/visitante: RPC `get_my_competition_teams(competition_id, 5)`. Devuelve los 5 equipos más recientes del usuario en esa competición; si el favorito n.º 1 ha jugado esa competición, va el primero con favorite_position = 1.
- Favorito → chip AZUL (#2048FF, texto blanco). Resto → chip GRIS (#F1F3F7, texto #171B25). Sin partidos previos en esa competición → no se muestra nada.
- Ejemplo real: LaLiga → RCD Espanyol (azul) · Real Madrid · Real Sociedad · Getafe · Athletic Club.
- Tocar un chip rellena el primer hueco libre (local y luego visitante). Un equipo no puede estar en los dos lados. El buscador sigue igual (filtrado por competición).

### A3. Botón ⇅ para intercambiar local y visitante
- Entre los dos campos, a la derecha, botón redondo con flechas arriba/abajo, aria-label "Intercambiar local y visitante". Intercambia los equipos (también si uno está vacío).

### A4. "Posición hoy" en un campo dibujado (PendingMatchObservations.jsx)
- Mini terreno de juego vertical (ataque hacia arriba), verde con líneas blancas, ancho completo, ~300 px de alto. Cada posición es un círculo tocable (mín. 36 px) con su sigla. Seleccionado = azul #2048FF con texto blanco; sin seleccionar = blanco semitransparente. Máx. 4 (aviso corto si intenta una quinta).
- Debajo, en texto, las elegidas con su nombre completo (usa las etiquetas que ya existan).
- Posición orientativa en % (x desde la izquierda, y desde arriba); ajusta para que no se pisen:
  - DC 50,10 · SD 50,22 · EI 14,16 · ED 86,16
  - MCO 50,34 · MI 14,40 · MD 86,40
  - MVI 32,50 · MC 50,48 · MVD 68,50 · MCD 50,61
  - CAI 9,60 · CAD 91,60
  - LI 12,75 · DFI_4 36,79 · DFD_4 64,79 · LD 88,75
  - DFI_35 26,88 · DFC 50,88 · DFD_35 74,88
  - GK 50,96
- Siglas en el círculo: DFI_4/DFI_35 → "DFI", DFD_4/DFD_35 → "DFD", GK → "POR".
- Las posiciones del jugador sugerido se siguen preseleccionando al elegirlo.

### A5. Texto
- "Valoración del partido" → "Valoración de su partido" en la observación.

---------------------------------------------------------------------
## PARTE B · Pasaporte (pestaña 2 de la barra; sustituye al "Próximamente")

### Base de datos (ya creada)
- `stadiums` (catálogo, solo lectura): stadium_id, name, city, country_id, region, province, lat, lon, capacity.
- `teams.home_stadium_id` y `matches.stadium_id` (estadio del partido cuando no es el habitual; p. ej. CE Europa–Sant Andreu se jugó en el RCDE Stadium). Estadio efectivo = coalesce(matches.stadium_id, equipo local.home_stadium_id).
- `match_photos` (RLS por usuario; solo partidos propios con viewing_method = 'in_person'): photo_id, user_id, match_id, slot (1 o 2, único por partido), storage_path, width, height.
- Bucket de Storage privado `match-photos` (máx. 3 MB, image/jpeg o image/webp). Ruta obligatoria: `<auth.uid()>/<match_id>/<slot>-<timestamp>.jpg` (la política exige que la primera carpeta sea el uid).
- RPC `get_my_passport_visits()`: una fila por partido finalizado visto en el campo, ordenadas de más reciente a más antigua: match_id, match_date, season, competition, home_team, away_team, home_score, away_score, stadium_id, stadium_name, city, country, region, lat, lon, is_away_trip, trip_number (n.º de desplazamiento, 1 = el más antiguo), trip_result ('V'/'E'/'D' desde el punto de vista del favorito; null sin marcador), companions (matches.general_note), photo_count, cover_path.
- Comprobado con los datos reales: 92 visitas, 23 estadios, 4 países, 16 desplazamientos en 14 estadios, resultados EDDEVDEDVDEDVEVV.
- "De visitante" = partido en el campo cuyo VISITANTE es el favorito n.º 1. El título del bloque usa su nombre corto: "ESPANYOL ON TOURS".

### B1. Pasaporte · Sellos (diseño Pasaporte.dc.html)
- Selector arriba: Mapa · Sellos · Postales. "Mapa" de momento muestra "Próximamente" (bloque 6).
- Cifras: estadios distintos, países, visitas.
- Bloque oscuro "<EQUIPO> ON TOURS": "16 desplazamientos · 14 estadios diferentes" en texto mediano, tira de píldoras V/E/D por orden y el balance "5 victorias · 5 empates · 6 derrotas · desde oct 2021" (calcúlalo, no lo escribas fijo).
- Dos grupos de sellos: "De visitante" (estadios con algún desplazamiento) y "Otros estadios". Un sello por estadio con nombre, ciudad, fecha de la primera visita y contador ×N si hay más de una. Ordenados por primera visita.
- Tocar un sello → ficha del estadio.

### B2. Estadio (diseño Estadio.dc.html)
- Nombre, ciudad y país, n.º de visitas, primera y última. Lista de visitas (más reciente primero): fecha, partido con marcador, competición, etiqueta "Desplazamiento n.º X" si aplica, acompañantes, miniaturas de fotos y botones "Añadir foto" (si tiene menos de 2) y "Ver postal".

### B3. Añadir fotos (diseño AnadirFoto.dc.html)
- 2 huecos por visita. El vacío es un <input type="file" accept="image/*"> (sin capture, para que el iPhone ofrezca Fototeca / Hacer foto / Archivos).
- Antes de subir: reducir en el cliente con canvas (lado mayor 1600 px, JPEG calidad 0.8; respeta la orientación EXIF, createImageBitmap con imageOrientation: 'from-image'). Mostrar progreso "Subiendo…" y el tamaño final.
- Subir a Storage (ruta de arriba) e insertar la fila en match_photos. Quitar foto = borrar la fila y el objeto. La primera es la portada.
- Para mostrarlas: createSignedUrl (bucket privado), con caché en memoria.
- Aviso: "Las fotos se reducen en el móvil y se guardan en privado".

### B4. Postales (diseño PasaportePostales.dc.html)
- Muro de visitas, la más reciente primero. Filtros: Todas / De visitante / Con fotos.
- Cada post: sello pequeño + estadio, ciudad y país, fecha; la foto de portada con el matasellos (ciudad, fecha, país) encima, puntos si hay 2; si no hay foto, hueco "Añade una foto de este día" que lleva a B3. Debajo: partido con marcador, píldora V/E/D si es de visitante, competición y temporada, etiqueta "Desplazamiento n.º X" y acompañantes. Botones "Ver postal" y "Compartir".

### B5. Postal (diseño Postal.dc.html)
- Imagen vertical generada en el cliente con canvas: la foto (o, sin foto, un fondo liso con el sello grande), matasellos con ciudad y fecha, estadio, ciudad y país, partido con marcador, "Desplazamiento n.º X con el <equipo>" si aplica y la marca opinball.
- "Guardar imagen" (descarga) y "Compartir" (navigator.share con el archivo si existe; si no, descarga).

### B6. Enganches con lo que ya existe
- En "Subir partido", la tarjeta "Fuiste al campo: añade fotos" deja de ser "Próximamente": tras subir el partido abre B3 de ese partido si la preferencia "Postal tras cada visita" (user_settings.postcard_prompt) está activa.
- En "Tú", la fila Pasaporte muestra "N estadios · N países · N visitas" reales.

---------------------------------------------------------------------
## Cierre
- npm run lint y npm run build sin errores nuevos.
- Rama feat/v3-bloque-2 desde main (git pull antes). Commit(s), después fusiona en main con --no-ff y push (Vercel publica solo).
- Resumen corto en español de qué cambia para mí.
