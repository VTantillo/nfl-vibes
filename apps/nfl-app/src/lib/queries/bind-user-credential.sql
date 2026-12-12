update user
set
  display_name = :display_name
, auth_token_hash = :auth_token_hash
, updated_at = unixepoch()
where id = :user_id
;
