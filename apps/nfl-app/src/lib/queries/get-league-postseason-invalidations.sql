select
  pk.player_id as player_id
, pk.game_id as game_id
, pk.team_id as team_id
, pk.invalidated_at as invalidated_at
, pk.invalidated_reason as invalidated_reason
from pick pk
join player p on p.id = pk.player_id
join ref_game g on g.id = pk.game_id
where p.league_id = :league_id
  and g.season = :season
  and g.week is null
  and pk.invalidated_at is not null
  and pk.invalidated_reason = 'projected_matchup_changed'
  and pk.id is not null
order by pk.player_id, pk.invalidated_at desc, pk.id desc
;
