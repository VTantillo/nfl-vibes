with latest_season as (
  select max(season) as season
  from ref_game
  where week is not null
)
select
  g.id as game_id
, g.season as season
, g.week as week
, g.away_team_id as away_team_id
, g.home_team_id as home_team_id
, gr.result_status as result_status
, gr.winning_team_id as winning_team_id
, gr.home_score as home_score
, gr.away_score as away_score
from ref_game g
join latest_season ls on ls.season = g.season
left join game_result gr on gr.id = g.id
where g.week is not null
  and g.id is not null
order by g.week, g.id
;
