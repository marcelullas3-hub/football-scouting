# Opinball v3 · Bloque 1: Añadir rápido, subir partido y "Tú"

Plan completo: docs/plan-mejoras-v3.md. Diseño de referencia en docs/diseno/ (HTML con los estilos inline y el comportamiento en el script del final; úsalos como maqueta, no como código a copiar):
- AnadirRapido.dc.html · ObservacionRapida.dc.html · SubirPartido.dc.html
- TuInicio.dc.html · MisEstadisticas.dc.html · MiPerfilNuevo.dc.html

## Objetivo
Que añadir un partido y observar a un jugador sea rápido, que lo normal sea solo valorar (pronóstico opcional y plegado), y estrenar la navegación nueva con la pantalla "Tú" rehecha.

## 1. Añadir partido en UNA pantalla (src/features/add-match/MatchCreation.jsx)
- Sustituir los 3 pasos por una sola pantalla, en este orden:
  1. Competición en chips: las competiciones favoritas del usuario (get_my_favorite_competitions) + la última usada, y "Otra…" que abre el buscador actual.
  2. Local y visitante: el buscador actual de equipos (search_teams) con los equipos favoritos como accesos rápidos debajo.
  3. "¿Cómo lo ves?": selector de 3 opciones (Campo / TV directo / Diferido), mapeado a viewing_method + is_delayed como hoy.
  4. Fecha: automática (hoy, con la lógica de madrugada → ayer que ya existe). En Diferido se elige fecha exacta o "Solo temporada" como ahora.
  5. Botón "Crear partido" → abre directamente el partido pendiente.
- Temporada y fase: igual que ahora (calculate_season; fase con selector solo si la competición tiene más de una).
- NO pedir marcador: lo rellenará el enriquecimiento mensual.
- Mantener: amistosos con fecha exacta, validaciones actuales, mensajes de error de backendErrorMessage.

## 2. Observación (src/features/pending-match/PendingMatchObservations.jsx)
- Orden nuevo del formulario:
  1. Jugador: sugeridos del equipo (get_team_suggested_players) en cuadrícula de 2 columnas, "+ Otro jugador o solo dorsal" (jugador nuevo / dorsal, como ya existe).
  2. "Posición hoy": chips (obligatorio ≥1).
  3. "Valoración del partido" 1–10: fila de 10 botones (performance_rating). Opcional en BD, pero visible y principal.
  4. "Pronóstico (opcional)": bloque PLEGADO por defecto con: "Llegará a" (projected_level: Profesional, Segunda, Primera, Europa, Élite, Estrella), "Potencial" en 5 estrellas (potential) y "+ Posición en el futuro" (projected_position).
  5. Nota opcional, "Guardar observación" y debajo "Terminar y subir partido" (va a la pantalla del punto 3).
- Sugerencia sub-23: si la preferencia "Pronóstico solo a sub-23" está activa (punto 7) y el jugador vinculado tiene date_of_birth y menos de 23 años a la fecha del partido, el bloque Pronóstico sale abierto. Si no hay fecha de nacimiento o tiene 23 o más, cerrado.
- Campos vacíos se envían como null (nunca 0).
- Pronósticos que no se editan: cada observación guarda el suyo; mientras el partido está pendiente se puede corregir (es la misma observación); al subir el partido queda fijo (ya lo garantiza el trigger de partidos finalizados).

## 3. Subir partido (src/features/rate-match/RateMatch.jsx) · diseño SubirPartido.dc.html
- Cabecera con el partido (equipos, fecha, competición, cómo lo viste) y la lista corta de sus observaciones (dorsal, nombre, posición, nota).
- "¿Qué tal el partido?" 1–10 en una rejilla de 5×2, opcional; volver a tocar el número lo deselecciona.
- Nota opcional (overall_note o el campo que ya use la pantalla).
- Si viewing_method = 'in_person': tarjeta "Fuiste al campo: añade fotos". En este bloque solo se muestra deshabilitada con "Próximamente" (las fotos llegan con el Pasaporte, bloque 2).
- Botón principal "Subir partido · 8" (muestra la nota elegida). "Subir sin valorar" abre una hoja de confirmación: «El partido contará como sin valorar y ya no podrás ponerle nota después» → "Sí, subir sin valorar" / "Volver y valorar". Reutiliza la lógica que ya existe del bloque v2-1.

## 4. Barra inferior de 5 pestañas
- De izquierda a derecha: Social · Pasaporte · Añadir · Tú · Calendario (iconos y estilo de los diseños).
- Pasaporte y Calendario aún no existen: llevan a una pantalla sencilla "Próximamente" con una línea de qué será. Social sigue como está.

## 5. Tú (diseño TuInicio.dc.html) · sustituye a la pantalla "Tú" actual
- Cabecera: inicial en círculo, nombre del usuario, "Temporada 2026/27 · <equipo favorito n.º 1>" y botón de ajustes → Mi perfil.
- Tres tarjetas: temporada actual (destacada en azul), este año y total, de get_my_summary (matches_seen_season, matches_seen_year, matches_seen).
- "Último partido": el finalizado más reciente con fecha, equipos, competición, cómo lo viste, nº de observaciones y nota en color.
- Lista "Lo tuyo": Archivo (de momento la pantalla "Base de datos" actual), Mis estadísticas, Pasaporte (Próximamente), Predicciones (Próximamente) y Mi perfil.

## 6. Mis estadísticas (diseño MisEstadisticas.dc.html)
- Selector 2026/27 · Este año · Total que cambia todo.
- Cuatro tarjetas: Partidos, En el campo, Valoración media (solo valorados), Observaciones (+ "N partidos sin valorar"). Todo sale de get_my_stats (scope 'total' y columnas *_season / *_year / *_total, incluidas matches_unrated_*).
- "Tus equipos" y "Tus competiciones": filas de get_my_stats con scope 'team' / 'competition', en orden de favorite_position, con nº de partidos y "N en el campo".
- Pie: "La temporada va del 10 de agosto al 9 de agosto. Los torneos de verano cuentan en la temporada que acaba."

## 7. Mi perfil (diseño MiPerfilNuevo.dc.html)
- Equipos favoritos y competiciones favoritas con su orden (favorite_position), "+ Añadir", quitar y reordenar (arrastrar o flechas arriba/abajo). Texto: "El n.º 1 es el que sigues de visitante". Usa las tablas/RPC de favoritos que ya existen.
- Preferencias (3 interruptores), guardadas en la tabla nueva public.user_settings (SQL abajo; lo aplica Claude en Cowork, tú solo crea el archivo de migración):
  - "Pronóstico solo a sub-23" (pronostico_sub23, por defecto true).
  - "Partidos del <equipo n.º 1> en el calendario" (calendar_favorite_team, por defecto true; aún sin efecto, lo usará el bloque 5).
  - "Postal tras cada visita" (postcard_prompt, por defecto true; lo usará el bloque 2).
- Datos: "Enriquecimiento · Mensual" (solo informativo) y "Exportar mis datos" (CSV de partidos y observaciones generado en el cliente).
- Cuenta: nombre y "Cerrar sesión".

### Migración supabase/migrations/20261213_user_settings.sql
```sql
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  pronostico_sub23 boolean not null default true,
  calendar_favorite_team boolean not null default true,
  postcard_prompt boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.user_settings enable row level security;
create policy user_settings_own on public.user_settings
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update on public.user_settings to authenticated;
```
- En la app: leer con select; si no hay fila, usar los valores por defecto; guardar con upsert al cambiar un interruptor.
- Si ves otra necesidad de base de datos, enséñame el SQL antes; no lo apliques.

## Fuera de este bloque
- Pasaporte, fotos y postales (bloque 2), Archivo nuevo (3), Predicciones (4), Calendario y apuntar partido (5), mapa (6), enriquecimiento (7).

## Cierre
- npm run lint y npm run build sin errores nuevos.
- Rama feat/v3-bloque-1 desde main (git pull antes), commit y push. El PR lo abre Claude (Cowork) por Chrome.
- Resumen corto en español de qué cambia para mí en la app.
