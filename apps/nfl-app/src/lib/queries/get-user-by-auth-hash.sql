select user_id as id
from user_session
where token_hash = :auth_token_hash
limit 1
;
