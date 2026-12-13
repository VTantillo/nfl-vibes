with latest_season as (
  select max(season) as season
  from ref_game
  where week is not null
)
select
  g.id as game_id
, g.season as season
, g.week as week
, g.kickoff_at as kickoff_at
, g.away_team_id as away_team_id
, a_team.short_name as away_short_name
, a_team.name as away_full_name
, g.home_team_id as home_team_id
, h_team.short_name as home_short_name
, h_team.name as home_full_name
, gr.result_status as result_status
, gr.winning_team_id as winning_team_id
, gr.home_score as home_score
, gr.away_score as away_score
from ref_game g
join latest_season ls on ls.season = g.season
join ref_team a_team on a_team.id = g.away_team_id
join ref_team h_team on h_team.id = g.home_team_id
left join game_result gr on gr.id = g.id
where g.week is not null
  and g.id is not null
order by g.week, g.kickoff_at is null, g.kickoff_at, g.id
;
