select
  l.id as league_id
, l.name as league_name
, l.created_by as owner_id
, u.id as user_id
, u.display_name as display_name
from user u
join player p on p.user_id = u.id
join league l on l.id = p.league_id
where u.auth_token_hash = :auth_token_hash
  and l.id = :league_id
limit 1
;
