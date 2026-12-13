with latest_season as (
  select max(season) as season
  from ref_game
  where week is null
)
select
  g.id as game_id
, g.season as season
, g.kickoff_at as kickoff_at
from ref_game g
join latest_season ls on ls.season = g.season
where g.week is null
  and g.id is not null
order by g.id
;
