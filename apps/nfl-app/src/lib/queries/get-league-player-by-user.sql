select id
from player
where league_id = :league_id
  and user_id = :user_id
limit 1
;
