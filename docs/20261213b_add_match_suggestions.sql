-- Opinball v3 · Bloque 1b: sugerencias al añadir partido (regla de los 5)
-- Ya aplicado en producción. Últimas 5 competiciones usadas y últimos 5 equipos de esa competición
-- (el equipo favorito n.º 1 primero si ha jugado esa competición).

create or replace function public.get_my_top_competitions(p_limit integer default 5)
returns table(competition_id uuid, canonical_name text, matches_total bigint, matches_recent bigint, last_match_date date)
language sql stable set search_path = public, pg_temp as $$
  select c.competition_id, c.canonical_name,
         count(*) as matches_total,
         count(*) filter (where m.match_date >= current_date - 120) as matches_recent,
         max(m.match_date) as last_match_date
  from public.matches m join public.competitions c using (competition_id)
  where m.user_id = auth.uid() and not c.is_friendly
  group by c.competition_id, c.canonical_name
  order by max(m.match_date) desc nulls last, max(m.created_at) desc
  limit greatest(p_limit, 1);
$$;

create or replace function public.get_my_competition_teams(p_competition_id uuid, p_limit integer default 5)
returns table(team_id uuid, canonical_name text, matches bigint, last_match_date date, favorite_position smallint)
language sql stable set search_path = public, pg_temp as $$
  with my as (
    select m.match_date, m.created_at, x.team_id
    from public.matches m
    cross join lateral (values (m.home_team_id), (m.away_team_id)) x(team_id)
    where m.user_id = auth.uid() and m.competition_id = p_competition_id
  ),
  agg as (select team_id, count(*) n, max(match_date) last, max(created_at) last_added from my group by team_id),
  fav as (select team_id, position::smallint pos from public.favorite_teams where user_id = auth.uid() and position = 1),
  ranked as (
    select a.*, f.pos, row_number() over (order by (f.pos is null), a.last desc nulls last, a.last_added desc) rn
    from agg a left join fav f using (team_id)
  )
  select r.team_id, t.canonical_name, r.n, r.last, r.pos
  from ranked r join public.teams t using (team_id)
  where r.rn <= greatest(p_limit, 1)
  order by r.rn;
$$;

revoke all on function public.get_my_top_competitions(integer), public.get_my_competition_teams(uuid, integer) from public, anon;
grant execute on function public.get_my_top_competitions(integer), public.get_my_competition_teams(uuid, integer) to authenticated, service_role;
