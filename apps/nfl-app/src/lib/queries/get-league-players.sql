select
  p.id as player_id
, p.user_id as user_id
, u.display_name as display_name
, p.joined_at as joined_at
, case when l.created_by = p.user_id then 1 else 0 end as is_owner
from player p
join user u on u.id = p.user_id
join league l on l.id = p.league_id
where p.league_id = :league_id
  and p.id is not null
order by p.joined_at, u.display_name, p.id
;
