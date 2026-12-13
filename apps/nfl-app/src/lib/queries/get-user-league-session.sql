select
  l.id as league_id
, l.name as league_name
, l.created_by as owner_id
, u.id as user_id
, u.display_name as display_name
from user_session s
join user u on u.id = s.user_id
join player p on p.user_id = u.id
join league l on l.id = p.league_id
where s.token_hash = :auth_token_hash
order by p.joined_at asc, l.id asc
limit 1
;
