with current_season as (
  select max(season) as season
  from ref_game
),
team_games as (
  select
    g.home_team_id as team_id,
    gr.home_score as points_for,
    gr.away_score as points_against
  from ref_game g
  join current_season s on s.season = g.season
  join game_result gr on gr.game_id = g.id
  where g.week between 1 and 18

  union all

  select
    g.away_team_id as team_id,
    gr.away_score as points_for,
    gr.home_score as points_against
  from ref_game g
  join current_season s on s.season = g.season
  join game_result gr on gr.game_id = g.id
  where g.week between 1 and 18
),
standings as (
  select
    s.season,
    d.id as division_id,
    d.name as division_name,
    t.id as team_id,
    t.name as team_name,
    t.abreviation as team_abbreviation,
    count(tg.team_id) filter (where tg.points_for > tg.points_against)::int as wins,
    count(tg.team_id) filter (where tg.points_for < tg.points_against)::int as losses,
    count(tg.team_id) filter (where tg.points_for = tg.points_against)::int as ties,
    count(tg.team_id)::int as games_played
  from ref_division d
  join ref_division_team dt on dt.division_id = d.id
  join ref_team t on t.id = dt.team_id
  cross join current_season s
  left join team_games tg on tg.team_id = t.id
  group by s.season, d.id, d.name, t.id, t.name, t.abreviation
)
select
  season,
  division_id,
  division_name,
  team_id,
  team_name,
  team_abbreviation,
  wins,
  losses,
  ties,
  games_played,
  case
    when games_played = 0 then 0::double precision
    else (wins + ties * 0.5)::double precision / games_played
  end as win_percentage
from standings
order by division_name, division_id, win_percentage desc, team_name, team_id;
