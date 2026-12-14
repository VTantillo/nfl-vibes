select
  u.id as id
, u.display_name as display_name
, u.is_admin as is_admin
from user_session s
join user u on u.id = s.user_id
where s.token_hash = :auth_token_hash
  and u.id is not null
limit 1
;
