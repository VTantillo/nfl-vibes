select id
from user
where auth_token_hash = :auth_token_hash
limit 1
;
