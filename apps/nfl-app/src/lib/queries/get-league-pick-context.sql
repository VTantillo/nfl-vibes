select
  l.current_season as current_season
, l.current_week as current_week
, l.locks_at as locks_at
, l.bracket_locks_at as bracket_locks_at
, p.id as player_id
from league l
join player p on p.league_id = l.id and p.user_id = :user_id
where l.id = :league_id
  and p.id is not null
limit 1
;
