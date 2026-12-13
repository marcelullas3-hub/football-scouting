# Opinball: plan de mejoras v3 (diseño cerrado, 12 dic 2026)

Base: bloques 5, 1, 2 y 4 publicados (PR #2). Pendiente del v2: bloque 3, ficha de jugador, seguimiento, borrador local, modo rápido.
Diseños de todo este plan: lienzo "Opinball" (https://claude.ai/artifact/UYF7Eb9doCCpMU9bE4Mg36), filas "Pasaporte de estadios", "Archivo" y "Añadir y calendario".

## Navegación (decidido 10 dic)
- Barra inferior de 5 pestañas, de izquierda a derecha: Social · Pasaporte · Añadir · Tú · Calendario. El Archivo y las estadísticas siguen dentro de "Tú".

## Orden de implementación (propuesto 10 dic)
1. Añadir más rápido + valoración separada del pronóstico (+ pronósticos inmutables, sugerencia sub-23).
2. Archivo (buscador, jugadores con filtros, ficha de jugador). Sustituye a "Base de datos".
3. Predicciones (tabla protegida + sección en ficha + pantalla nueva).
4. Pasaporte (tabla de estadios, sellos automáticos, de visitante, fotos y postal, mapa, pestaña propia).
5. Calendario (partidos vistos y previstos; apuntar partidos futuros a mano).
6. Enriquecimiento programado MENSUAL (marcadores + datos de jugadores + partidos programados de los equipos/competiciones elegidos para el calendario + desbloqueo de estadios/regiones del mapa). Conviene antes o junto al Archivo.

## 0. Enriquecimiento (decidido 10 dic)
- Proceso programado CADA MES que completa: datos de jugadores (fecha de nacimiento, pie, altura, nacionalidad, vínculos jugador-observación), marcadores de los partidos y calendario de partidos programados (equipo favorito y los equipos/competiciones que el usuario active).
- Consecuencia: la app NO pide el marcador al subir el partido; lo rellena el enriquecimiento. Hoy la mayoría de partidos de 2026/27 no tienen marcador.
- También carga en el mapa del pasaporte los estadios y regiones que se desbloquean con cada visita nueva.

## 6. Calendario (decidido 10 dic)
- Pestaña a la derecha de "Tú". Vista de mes normal con los partidos apuntados: vistos (azul), previstos por el usuario (naranja) y programados de tu equipo (círculo vacío). Hoy resaltado.
- Gran ventaja: apuntar partidos que piensas ver en el futuro ("+ Apuntar partido"), con cómo lo verás (p. ej. "Voy al campo"). Un partido programado de tu equipo se convierte en previsto con "Lo veré".
- "Añadir solos al calendario": el equipo favorito activado por defecto (RCD Espanyol); opcional otros equipos o competiciones. Lo rellena el enriquecimiento mensual.
- Cuando un partido previsto se juega, aparece en "Añadir" para subirlo en un toque (ya trae competición, equipos, fecha y cómo lo viste).
- Datos de ejemplo del diseño (calendario real del Espanyol según laliga.com, consultado 10 dic): 14 dic Espanyol–Celta 21:00 · 19 dic Valencia–Espanyol 16:15 · 2 ene Espanyol–Barça 21:00 · 10 ene Espanyol–Betis · 17 ene Levante–Espanyol · 24 ene Espanyol–Villarreal · 31 ene Atlético–Espanyol (horarios de enero por confirmar). El "Voy al campo" de Mestalla es solo un ejemplo.
- Modelo propuesto: matches con status 'planned' (o tabla aparte de partidos programados) + tabla de suscripciones del calendario (user_id, team_id o competition_id).

## 1. Pasaporte de estadios
- NOMBRE: "Pasaporte" (decidido). Pestaña propia en la barra inferior, la segunda por la izquierda.
- Tres vistas con selector arriba: MAPA · SELLOS · POSTALES (decidido 12 dic). Pantallas del lienzo: Pasaporte · Mapa, Pasaporte (sellos), Pasaporte · Postales, Estadio, Postal. Estilo de la app publicada (Inter, #2048FF, fondo claro).
- Base visual original: "Football Passport" (https://claude.ai/artifact/PpLPynYwdZughzD5ACKERH).
- Sellos automáticos: cada partido con viewing_method = 'in_person' sella el estadio.
- Cuenta y luce el número de ESTADIOS distintos. Un sello por estadio; visitas repetidas = contador (×3).
- Bloque "ESPANYOL ON TOURS" (nombre decidido 12 dic): desplazamientos siguiendo a tu equipo, separado de "Otros estadios". Muestra "16 desplazamientos · 14 estadios diferentes" en texto mediano (no titular grande), la tira de resultados V/E/D y el balance. Regla: de visitante = partido en el campo cuyo equipo VISITANTE es el favorito n.º 1 (hoy el Espanyol). El título usa el nombre del equipo favorito.
- Acompañantes: nota del partido (matches.general_note, "Con Tosta y Pau"), visibles bajo cada visita.
- Postales por PARTIDO; 1–2 fotos por visita (Supabase Storage, privado, comprimidas en el móvil). Postal de visitante: "Desplazamiento n.º X con el Espanyol".
- Estadio de casa (Cornellà ×61) no domina.
- Necesita: tabla de estadios (nombre, ciudad, país, región, provincia, lat/lng, aforo) + estadio habitual por equipo + estadio por partido cuando no es el habitual.

### Mapa (decidido 12 dic)
- Navegable por niveles con zoom (+/−), toque y migas: Mundo → continentes → países (mapa político) → comunidades autónomas → provincias → estadios.
- Gris = sin desbloquear (nunca has visto un partido allí). Solo se cargan las zonas desbloqueadas: no hace falta cargar regiones grises.
- Puntos por llenar: en España ~70 estadios (Primera, Segunda y algunos de Primera RFEF); en los países extranjeros ya visitados, los clubes de primera división (Austria, Italia, Portugal). En Italia solo se cargan las regiones visitadas (Lombardía y Véneto).
- Punto relleno = visitado (naranja si es de visitante, azul si no); punto vacío = por llenar.
- Al tocar un estadio: sus visitas como un MAZO DE POSTALES FÍSICAS que se pasan una a una (p. ej. La Cerámica: 3 postales). Sin foto → solo el sello; con foto → la foto con el sello encima.
- Cada postal nueva (foto + estadio) desbloquea su zona al momento; el enriquecimiento carga el resto (estadios por llenar de esa zona).
- Diseño técnico: geometrías con world-atlas, es-atlas (comunidades y provincias) y d3-geo; en la app, guardar los contornos simplificados como estáticos y los estadios en la tabla.

### Estado del pasaporte (12 dic)
- 23 estadios, 4 países (España 19, Italia 2, Portugal 1, Austria 1), 92 visitas.
- Espanyol on tours: 16 desplazamientos, 14 estadios, 5 V · 5 E · 6 D (desde oct 2021).
- Asignaciones: Villarreal CF B (9 oct 2023) → La Cerámica (confirmado). CE Europa – UE Sant Andreu (14 nov 2026) → RCDE Stadium (confirmado). Espanyol B y Femenino → Ciutat Esportiva Dani Jarque (supuesto). Real Sociedad → Reale Arena. Alavés → Mendizorrotza. Athletic → San Mamés. Valencia → Mestalla. Elche → Martínez Valero. Real Madrid → Santiago Bernabéu.

## Desplazamientos con el Espanyol (lista de Marcel, 10 dic)
21/22 Elche 2–2 (23 oct 2021) · Villarreal 5–1 (27 feb 2022)
22/23 Athletic 1–0, Copa del Rey octavos (18 ene 2023) · Valencia 2–2 (28 may 2023)
23/24 Levante 1–4 · Villarreal B 3–1 · Huesca 1–1 · Oviedo 2–0 · Sporting 0–1 (play-off)
24/25 Valladolid 1–0 · Atlético 0–0 · Real Sociedad 2–1 (9 feb 2025; corregido de TV a en el campo) · Alavés 0–1 (23 feb 2025)
25/26 Girona 0–0 · Osasuna 1–2
26/27 Villarreal 0–1 (31 oct 2026; marcador añadido)
Correcciones en finalized_correction_log (applied_via 'chat_20261210'). Un duplicado del Athletic (Athletic Club de Brasil) se borró con delete_finalized_match.

## Otros partidos históricos añadidos (en el campo, sin valoración ni observaciones)
- 2 ago 2009 Espanyol 3–0 Liverpool (inauguración del estadio) · 10 jun 2018 Sant Andreu 1–1 Castellón (play-off a Segunda B; en "Tercera Federación - ES", fase knockout añadida).
- 9 mar 2019 Barça 3–1 Rayo · 6 abr 2019 Barça 2–0 Atlético (confirmado por Marcel) · 23 nov 2021 Barça 0–0 Benfica · 10 mar 2022 Barça 0–0 Galatasaray · 14 abr 2022 Barça 2–3 Eintracht · 12 oct 2022 Barça 3–3 Inter.
- 19 dic 2022 Sporting CP 5–0 Braga (Taça da Liga) · 24 ago 2023 Rapid 1–0 Fiorentina · 17 sep 2024 Milan 1–3 Liverpool · 30 oct 2024 Venezia 3–2 Udinese · 30 nov 2024 Milan 3–0 Empoli.
- 5 abr 2025 Real Madrid 1–2 Valencia (LaLiga, Santiago Bernabéu; añadido 12 dic).
- Catálogo ampliado: "Empoli", "Taça da Liga - PT". Notas: matches.phase es NOT NULL (amistosos con 'league_phase'); hay dos "Athletic Club" (Bilbao y Brasil).

## 2. Búsqueda → "Archivo"
- Pantallas: Archivo · Partidos, Archivo · Jugadores, Ficha de jugador, Nueva predicción.
- Buscador único + pestañas Partidos · Jugadores · Observaciones.
- Partidos: chips temporada, "En el campo", "Con observaciones", "Más filtros"; lista por mes con competición, cómo lo viste, valoración y nº de observaciones.
- Jugadores: chips Posición · Edad · Pie · Proyección · Más filtros; fila con club actual, posición, edad, último pronóstico y nº de observaciones. Sin fecha de nacimiento → "edad ?".
- Ficha de jugador: datos que faltan, resumen, línea de tiempo con el pronóstico de cada observación (sube/baja), predicciones y bloque "¿Acertaste?" + "Seguir a este jugador".

## 3 + 4. Añadir más rápido y valoración separada del pronóstico
- Añadir partido en UNA pantalla: competición en chips (LaLiga, Champions, LaLiga 2, Copa del Rey, Otra…), local y visitante con favoritos a mano, "¿Cómo lo ves?" (Campo / TV directo / Diferido) y fecha automática (en diferido se elige). Temporada y fase automáticas. Sin marcador (lo pone el enriquecimiento). Los partidos previstos del calendario aparecen aquí listos para subir.
- Observación: jugadores sugeridos del equipo en cuadrícula, posición de hoy, VALORACIÓN DEL PARTIDO 1–10 (lo normal), nota opcional.
- "Pronóstico (opcional)" plegado: llegará a (Profesional … Estrella), potencial en estrellas, posición futura.
- DECIDIDO: la app sugiere abrir el pronóstico solo con menores de 23 (si hay fecha de nacimiento); con el resto queda cerrado.
- Uso actual (86 obs.): rendimiento 83, potencial 77, nivel 78, posición proyectada 12.

## 5. Evolución del pronóstico y predicciones
- Un pronóstico NUNCA se modifica ni se borra. Cada observación guarda el suyo; si cambias de opinión, pones otro en la siguiente observación. La ficha muestra la línea de tiempo con las sensaciones de cada partido y si el pronóstico sube o baja.
- Predicciones: frases cerradas sobre un jugador con plazo, p. ej. "Ganará un Balón de Oro antes de cumplir 25 años". Plantillas (Balón de Oro, Champions, capitán de su selección, jugar en otro club de Europa, Mundial) o texto libre.
- Plazo por EDAD (si hay fecha de nacimiento) o por FECHA.
- Inmutables. Estados: abierta → acertada o fallada, una sola vez (lo marca el usuario o el enriquecimiento).
- Modelo propuesto: tabla predictions (prediction_id, user_id, player_id, statement, template, deadline_age null, deadline_date, created_at, status 'open'|'hit'|'miss', resolved_at, resolved_by) + trigger que impide editar frase/plazo y permite pasar de open a hit/miss una sola vez.
