select
  p.id as player_id
, p.league_id as league_id
, l.name as league_name
, l.created_by as owner_id
, owner_u.display_name as owner_name
, p.user_id as user_id
, u.display_name as display_name
, u.auth_token_hash as user_auth_token_hash
, p.invite_token_hash as invite_token_hash
from player p
join league l on l.id = p.league_id
join user u on u.id = p.user_id
join user owner_u on owner_u.id = l.created_by
where p.id = :player_id
limit 1
;
