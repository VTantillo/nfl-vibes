select
  pk.id as pick_id
, pk.player_id as player_id
, pk.game_id as game_id
, pk.team_id as team_id
, pk.created_at as created_at
, pk.invalidated_at as invalidated_at
, pk.invalidated_reason as invalidated_reason
, g.week as week
, g.away_team_id as away_team_id
, g.home_team_id as home_team_id
from pick pk
join player p on p.id = pk.player_id
join ref_game g on g.id = pk.game_id
where p.league_id = :league_id
  and g.season = :season
  and pk.id is not null
order by pk.player_id, pk.game_id, pk.created_at asc, pk.id asc
;
