select
  p.id as pick_id
, p.player_id as player_id
, pl.league_id as league_id
, p.game_id as game_id
, p.team_id as team_id
, p.created_at as created_at
, g.week as week
from pick p
join player pl on pl.id = p.player_id
join ref_game g on g.id = p.game_id
where g.season = :season::int
  and p.invalidated_at is null
  and p.id is not null
order by p.player_id asc, p.game_id asc
;
