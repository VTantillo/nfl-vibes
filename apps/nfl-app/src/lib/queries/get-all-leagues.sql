select
  l.id as league_id
, l.name as league_name
, l.created_by as owner_id
, l.current_season as current_season
, l.current_week as current_week
, l.locks_at as locks_at
, l.bracket_locks_at as bracket_locks_at
from league l
where l.id is not null
order by l.name asc, l.id asc
;
