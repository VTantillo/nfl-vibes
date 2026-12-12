select
  pk.player_id as player_id
, pk.game_id as game_id
, pk.team_id as team_id
from pick pk
join player p on p.id = pk.player_id
join ref_game g on g.id = pk.game_id
where p.league_id = :league_id
  and g.season = :season
  and g.week is not null
  and pk.invalidated_at is null
order by g.week, pk.game_id, pk.player_id
;
