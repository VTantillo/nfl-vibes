select
  pk.id as pick_id
, pk.game_id as game_id
, pk.team_id as team_id
from pick pk
join ref_game g on g.id = pk.game_id
where pk.player_id = :player_id
  and g.season = :season
  and g.week between 1 and 18
  and pk.invalidated_at is null
  and pk.id is not null
order by g.week, pk.game_id
;
