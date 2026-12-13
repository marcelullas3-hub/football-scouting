-- Opinball v3 · Bloque 2: Pasaporte (estadios, estadio por partido, fotos)

-- 1) Catálogo de estadios (común, solo lectura para usuarios)
create table if not exists public.stadiums (
  stadium_id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null,
  country_id uuid references public.countries(country_id),
  region text,
  province text,
  lat double precision,
  lon double precision,
  capacity integer,
  created_at timestamptz not null default now(),
  unique (name, city)
);
alter table public.stadiums enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename='stadiums' and policyname='stadiums_read') then
    create policy stadiums_read on public.stadiums for select to authenticated using (true);
  end if;
end $$;
revoke all on public.stadiums from anon;
grant select on public.stadiums to authenticated;

-- 2) Estadio habitual del equipo y estadio del partido (si no es el habitual)
alter table public.teams add column if not exists home_stadium_id uuid references public.stadiums(stadium_id);
alter table public.matches add column if not exists stadium_id uuid references public.stadiums(stadium_id);

-- 3) Datos: estadios visitados (+ Nou Sardenya, casa del CE Europa)
with c as (select country_id, canonical_name from public.countries)
insert into public.stadiums (name, city, country_id, region, province, lat, lon)
select v.name, v.city, (select country_id from c where c.canonical_name = v.country), v.region, v.province, v.lat, v.lon
from (values
  ('RCDE Stadium','Cornellà de Llobregat','Spain','Cataluña','Barcelona',41.347,2.076),
  ('Ciutat Esportiva Dani Jarque','Sant Adrià de Besòs','Spain','Cataluña','Barcelona',41.430,2.230),
  ('Camp Nou','Barcelona','Spain','Cataluña','Barcelona',41.381,2.123),
  ('Narcís Sala','Barcelona','Spain','Cataluña','Barcelona',41.436,2.190),
  ('Nou Sardenya','Barcelona','Spain','Cataluña','Barcelona',41.410,2.161),
  ('Montilivi','Girona','Spain','Cataluña','Girona',41.961,2.829),
  ('Estadio de la Cerámica','Vila-real','Spain','Comunitat Valenciana','Castellón',39.944,-0.104),
  ('Mestalla','València','Spain','Comunitat Valenciana','Valencia',39.475,-0.358),
  ('Ciutat de València','València','Spain','Comunitat Valenciana','Valencia',39.495,-0.364),
  ('Martínez Valero','Elche','Spain','Comunitat Valenciana','Alicante',38.267,-0.663),
  ('San Mamés','Bilbao','Spain','País Vasco','Bizkaia',43.264,-2.949),
  ('Reale Arena','San Sebastián','Spain','País Vasco','Gipuzkoa',43.301,-1.974),
  ('Mendizorrotza','Vitoria-Gasteiz','Spain','País Vasco','Araba/Álava',42.837,-2.688),
  ('El Sadar','Pamplona','Spain','Navarra','Navarra',42.797,-1.637),
  ('El Alcoraz','Huesca','Spain','Aragón','Huesca',42.131,-0.425),
  ('Carlos Tartiere','Oviedo','Spain','Asturias','Asturias',43.361,-5.870),
  ('El Molinón','Gijón','Spain','Asturias','Asturias',43.536,-5.637),
  ('José Zorrilla','Valladolid','Spain','Castilla y León','Valladolid',41.645,-4.761),
  ('Metropolitano','Madrid','Spain','Comunidad de Madrid','Madrid',40.436,-3.600),
  ('Santiago Bernabéu','Madrid','Spain','Comunidad de Madrid','Madrid',40.453,-3.688),
  ('San Siro','Milán','Italy','Lombardía','Milano',45.478,9.124),
  ('Pier Luigi Penzo','Venecia','Italy','Véneto','Venezia',45.428,12.363),
  ('José Alvalade','Lisboa','Portugal','Lisboa','Lisboa',38.761,-9.161),
  ('Allianz Stadion','Viena','Austria','Viena','Viena',48.198,16.266)
) v(name, city, country, region, province, lat, lon)
on conflict (name, city) do nothing;

update public.teams t set home_stadium_id = s.stadium_id
from (values
  ('e6059917-4d1e-4fe8-aabe-84977e306f1f','RCDE Stadium'),
  ('aea0837e-1687-43a0-a022-23de52a7c19e','Ciutat Esportiva Dani Jarque'),
  ('b69e182b-7333-4664-9248-37ec2d7dbd3a','Ciutat Esportiva Dani Jarque'),
  ('cf18e294-a3ab-4088-9427-fb586c5aaa9e','Camp Nou'),
  ('31784dd9-beb7-4a55-8536-9f219bf84c0b','Narcís Sala'),
  ('9a88ce35-0d6c-4164-ac1b-4aa8ec4c2561','Nou Sardenya'),
  ('6873f058-2675-4e2d-b76e-16e5f00bbf28','Montilivi'),
  ('ed0f4228-2add-49cf-85be-39aefc55ad30','Estadio de la Cerámica'),
  ('cbc6cc4f-8700-4094-b66e-495300e51755','Estadio de la Cerámica'),
  ('76a1cdc3-401f-47ef-90e9-bf3d7b6eef3d','Mestalla'),
  ('117fd65a-af7e-4dd3-bc83-984e738c1435','Ciutat de València'),
  ('17b93d93-2961-4821-bfe9-63cf97981599','Martínez Valero'),
  ('5eeaafce-3d3a-4242-9341-12236a99e408','San Mamés'),
  ('c376df14-4cc2-4eb9-aa9c-de381f805ec9','Reale Arena'),
  ('ece0b41a-60e4-4875-badc-3e7089250fce','Mendizorrotza'),
  ('ca5f5ce0-30d2-4c83-97b8-a4c5cf8cd8c8','El Sadar'),
  ('721cc3f9-de80-4aa8-b75a-da4c7d3c2ea8','El Alcoraz'),
  ('1bb4c36a-ddc8-414c-a8a3-4bd6a9f7ab84','Carlos Tartiere'),
  ('8b36343d-95b8-4a0c-87e1-ed7629333d69','El Molinón'),
  ('e51af0d7-2b39-4640-a4db-9de8a555b492','José Zorrilla'),
  ('aee2423e-1556-4517-b9ad-0827b212276e','Metropolitano'),
  ('775f3909-0026-4f6d-9656-b04826a516e0','Santiago Bernabéu'),
  ('36afba1f-8c7c-414e-bfad-742898f28dff','San Siro'),
  ('abdfc0c1-e9fd-48cf-91d5-181c52230a64','Pier Luigi Penzo'),
  ('556afd01-069b-455c-882d-73a0e0dcfdf9','José Alvalade'),
  ('599f6a2a-8677-491c-a91e-4d96da004260','Allianz Stadion')
) v(team_id, stadium) join public.stadiums s on s.name = v.stadium
where t.team_id = v.team_id::uuid;

-- 4) 'stadium_id' y 'general_note' corregibles en partidos finalizados
do $$
declare d text;
begin
  d := pg_get_functiondef('public.correct_finalized_field'::regproc);
  if position('''stadium_id''' in d) = 0 then
    d := replace(d, '(''observations'',''player_id'')) THEN',
                    '(''observations'',''player_id''), (''matches'',''stadium_id''), (''matches'',''general_note'')) THEN');
    execute d;
  end if;
end $$;

-- 5) CE Europa – Sant Andreu (14 nov 2026) se jugó en el RCDE Stadium
select set_config('app.finalized_correction', 'on', true);
with upd as (
  update public.matches m set stadium_id = (select stadium_id from public.stadiums where name = 'RCDE Stadium')
  where m.home_team_id = '9a88ce35-0d6c-4164-ac1b-4aa8ec4c2561' and m.match_date = '2026-11-14' and m.stadium_id is null
  returning m.match_id, m.user_id, m.stadium_id
)
insert into public.finalized_correction_log (table_name, row_id, field, old_value, new_value, reason, row_owner, corrected_by, applied_via)
select 'matches', u.match_id, 'stadium_id', null, to_jsonb(u.stadium_id), 'Partido jugado en el RCDE Stadium, no en el Nou Sardenya', u.user_id, null, 'migration_20261214'
from upd u;
select set_config('app.finalized_correction', 'off', true);

-- 6) Fotos de cada visita (máx. 2 por partido)
create table if not exists public.match_photos (
  photo_id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  match_id uuid not null references public.matches(match_id) on delete cascade,
  slot smallint not null check (slot in (1, 2)),
  storage_path text not null unique,
  width integer,
  height integer,
  created_at timestamptz not null default now(),
  unique (match_id, slot)
);
alter table public.match_photos enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename='match_photos' and policyname='match_photos_own') then
    create policy match_photos_own on public.match_photos for all to authenticated
      using (user_id = auth.uid())
      with check (user_id = auth.uid() and exists (
        select 1 from public.matches m where m.match_id = match_photos.match_id
          and m.user_id = auth.uid() and m.viewing_method = 'in_person'));
  end if;
end $$;
revoke all on public.match_photos from anon;
grant select, insert, update, delete on public.match_photos to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('match-photos', 'match-photos', false, 3145728, array['image/jpeg','image/webp'])
on conflict (id) do nothing;

do $$ begin
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='match_photos_rw') then
    create policy match_photos_rw on storage.objects for all to authenticated
      using (bucket_id = 'match-photos' and (storage.foldername(name))[1] = auth.uid()::text)
      with check (bucket_id = 'match-photos' and (storage.foldername(name))[1] = auth.uid()::text);
  end if;
end $$;

-- 7) Una fila por partido visto en el campo, con todo lo que necesita el Pasaporte
create or replace function public.get_my_passport_visits()
returns table(match_id uuid, match_date date, season text, competition text,
  home_team text, away_team text, home_score smallint, away_score smallint,
  stadium_id uuid, stadium_name text, city text, country text, region text, lat double precision, lon double precision,
  is_away_trip boolean, trip_number integer, trip_result text, companions text,
  photo_count integer, cover_path text)
language sql stable set search_path = public, pg_temp as $$
  with fav as (select team_id from public.favorite_teams where user_id = auth.uid() and position = 1),
  v as (
    select m.*, coalesce(m.stadium_id, ht.home_stadium_id) as sid,
           ht.canonical_name as home_name, at.canonical_name as away_name, c.canonical_name as comp_name,
           (m.away_team_id in (select team_id from fav)) as away_trip
    from public.matches m
    join public.teams ht on ht.team_id = m.home_team_id
    join public.teams at on at.team_id = m.away_team_id
    join public.competitions c on c.competition_id = m.competition_id
    where m.user_id = auth.uid() and m.status = 'finalized' and m.viewing_method = 'in_person'
  )
  select v.match_id, v.match_date, v.season, v.comp_name, v.home_name, v.away_name,
         v.home_score::smallint, v.away_score::smallint,
         s.stadium_id, s.name, s.city, co.canonical_name, s.region, s.lat, s.lon,
         v.away_trip,
         case when v.away_trip then (row_number() over (partition by v.away_trip order by v.match_date nulls last, v.created_at))::int end,
         case when v.away_trip and v.home_score is not null and v.away_score is not null then
           case when v.away_score > v.home_score then 'V' when v.away_score = v.home_score then 'E' else 'D' end end,
         v.general_note,
         (select count(*) from public.match_photos p where p.match_id = v.match_id)::int,
         (select p.storage_path from public.match_photos p where p.match_id = v.match_id order by p.slot limit 1)
  from v
  left join public.stadiums s on s.stadium_id = v.sid
  left join public.countries co on co.country_id = s.country_id
  order by v.match_date desc nulls last, v.created_at desc;
$$;
revoke all on function public.get_my_passport_visits() from public, anon;
grant execute on function public.get_my_passport_visits() to authenticated, service_role;
