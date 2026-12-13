select
  pk.id as pick_id
, pk.player_id as player_id
, pk.game_id as game_id
, pk.team_id as team_id
, pk.created_at as created_at
from pick pk
join player p on p.id = pk.player_id
join ref_game g on g.id = pk.game_id
where p.league_id = :league_id
  and g.season = :season
  and g.week is not null
  and pk.invalidated_at is null
  and pk.id is not null
order by g.week, pk.game_id, pk.player_id
;
